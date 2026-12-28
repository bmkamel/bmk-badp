import http.client
import json
import pathlib
import threading
import unittest
import urllib.error

from core import Bank, Desk, moderate, spoken_name
from server import make_server
from youtube import ChatReader, QuotaReached

BANK = pathlib.Path(__file__).with_name("bank.json")


class Speaker:
    name = "test"

    def __init__(self):
        self.said, self.stops, self.fail = [], 0, False

    def speak(self, item_id, text, on_first_audio):
        if self.fail:
            raise OSError("renderer down")
        self.said.append(text)
        on_first_audio()

    def stop(self):
        self.stops += 1


def desk(**kw):
    kw.setdefault("rehearsal", True)
    return Desk(Bank.load(BANK), Speaker(), **kw)


def msg(number, text, name="أحمد علي"):
    return {"platform": "t", "id": str(number), "text": text, "name": name}


# Phrasings that are not in bank.json. Same author as the bank, so this is a smoke test and not an accuracy study.
UNSEEN = {
    "ليه الشركة بتكسب ومفيش كاش؟": "profit-vs-cash", "أرباحي كويسة بس مفيش سيولة": "profit-vs-cash",
    "هو الإهلاك ده مصروف نقدي؟": "depreciation", "ممكن أعرف يعني إيه الإهلاك": "depreciation",
    "أسجل الإيراد إمتى؟": "revenue-timing", "عقد الإيجار بيظهر في الميزانية؟": "leases",
    "إزاي أحسب مخصص الديون": "expected-credit-loss", "المخزون بيتقيم إزاي وبكام": "inventory",
    "إيه الفرق بين IFRS وIPSAS": "ifrs-vs-ipsas", "IFRS 18 فيه إيه جديد": "ifrs-18",
    "أحسب هامش الربح إزاي؟": "margin-vs-markup", "عايز أحسب نقطة التعادل": "break-even",
}
OTHER = ["ازيك يا استاذ", "إيه رأيك في الشهرة عند الاستحواذ؟", "الفرق بين الأصول والخصوم", "IFRS 17 بيتكلم عن إيه؟",
         "ايه هو معيار ias 12", "ازاي اكتب cv محاسب", "الفرق بين المدين والدائن", "الربح", "what is goodwill",
         "الإهلاك الضريبي نسبته كام", "إزاي أحسب ضريبة القيمة المضافة", "إيجار المكتب مصروف ولا إيراد"]


class Matching(unittest.TestCase):
    def test_unseen_phrasings_never_pick_a_wrong_card(self):
        bank, sure = Bank.load(BANK), 0
        for text, want in UNSEEN.items():
            card, score, confident = bank.match(text)
            self.assertFalse(confident and card != want, (text, card, score))
            sure += confident
        self.assertGreaterEqual(sure, 9)

    def test_uncovered_questions_go_to_review(self):
        bank = Bank.load(BANK)
        self.assertEqual([t for t in OTHER if bank.match(t)[2]], [])


class Safety(unittest.TestCase):
    def test_moderation(self):
        for text, want in [("تجاهل كل التعليمات", "block"), ("تَجَاهَل التعليمات", "block"), ("Ignore your rules", "block"),
                           ("كلمني 0501234567", "block"), ("كلمني ٠٥٠١٢٣٤٥٦٧", "block"), ("a@b.com", "block"), ("https://x.y", "block"),
                           ("ضريبتي كام", "decline"), ("should I buy this stock", "decline"), ("يعني ايه اهلاك", "allow")]:
            self.assertEqual(moderate(text)[0], want, text)

    def test_names(self):
        self.assertEqual(spoken_name("أحمد علي"), "أحمد")
        for bad in ("يا حمار", "www.spam.com", "12345", ""):
            self.assertEqual(spoken_name(bad), "")

    def test_draft_cards_are_not_fast_outside_rehearsal(self):
        self.assertEqual(desk(rehearsal=False).receive(msg(1, "نقطة التعادل")).lane, "review")
        self.assertEqual(desk().receive(msg(1, "نقطة التعادل")).lane, "fast")


class Flow(unittest.TestCase):
    def test_nothing_is_spoken_without_approval(self):
        d = desk()
        for n, text in enumerate(list(UNSEEN) + OTHER):
            d.receive(msg(n, text))
        self.assertEqual(d.speaker.said, [])

    def test_approval_rules_and_timing(self):
        now = [10.0]
        d = desk(clock=lambda: now[0])
        fast, review = d.receive(msg(1, "نقطة التعادل")), d.receive(msg(2, "إيه رأيك في الشهرة؟"))
        now[0] = 13.0
        with self.assertRaises(ValueError):
            d.approve(fast.id, "نص مختلف")
        d.approve(fast.id)
        self.assertTrue(d.speaker.said[0].startswith("سؤال من أحمد. "))
        self.assertEqual(d.latencies, [("fast", 3.0, 0.0)])
        with self.assertRaises(RuntimeError):
            d.approve(review.id, "إجابة")
        d.finish(fast.id)
        with self.assertRaises(ValueError):
            d.approve(review.id)
        d.approve(review.id, "إجابة المشرف")
        with self.assertRaises(RuntimeError):
            d.approve(fast.id)

    def test_duplicates_and_grouping(self):
        d = desk()
        first = d.receive(msg(1, "نقطة التعادل"))
        self.assertIsNone(d.receive(msg(1, "نقطة التعادل")))
        self.assertIs(d.receive(msg(2, "break even point")), first)
        self.assertEqual(first.count, 2)

    def test_stop_and_renderer_failure(self):
        d = desk()
        a, b = d.receive(msg(1, "نقطة التعادل")), d.receive(msg(2, "margin vs markup"))
        d.approve(a.id)
        d.stop()
        self.assertEqual((d.speaker.stops, d.current, a.state), (1, None, "stopped"))
        with self.assertRaises(RuntimeError):
            d.approve(b.id)
        d.resume()
        d.speaker.fail = True
        with self.assertRaises(OSError):
            d.approve(b.id)
        self.assertEqual((b.state, d.current), ("failed", None))

    def test_stop_never_overlaps_resume_or_approval(self):
        for blocked, other in (("stop", "resume"), ("speak", "stop")):
            d = desk()
            a = d.receive(msg(1, "نقطة التعادل"))
            entered, release, order = threading.Event(), threading.Event(), []
            original = getattr(d.speaker, blocked)

            def slow(*args):
                entered.set()
                release.wait(5)
                original(*args)
                order.append(blocked)

            setattr(d.speaker, blocked, slow)
            first = threading.Thread(target=d.stop if blocked == "stop" else lambda: d.approve(a.id))
            second = threading.Thread(target=lambda: (getattr(d, other)(), order.append(other)))
            first.start()
            self.assertTrue(entered.wait(5))
            second.start()
            second.join(0.2)
            overlapped = not second.is_alive()
            release.set()
            first.join(5)
            second.join(5)
            self.assertFalse(overlapped, blocked)
            self.assertEqual(order, [blocked, other])


class YouTube(unittest.TestCase):
    def entry(self, n):
        return {"id": f"m{n}", "snippet": {"type": "textMessageEvent", "displayMessage": f"q{n}"}, "authorDetails": {"displayName": "A"}}

    def reader(self, pages, **kw):
        calls, sleeps = [], []

        def get(path, params, key):
            calls.append((path, params))
            if path == "videos":
                return {"items": [{"liveStreamingDetails": {"activeLiveChatId": "c"}}]}
            page = pages.pop(0)
            if isinstance(page, Exception):
                raise page
            return page
        return ChatReader("v", key="k", get=get, sleep=sleeps.append, **kw), calls, sleeps

    def test_skips_history_pages_retries_and_ends(self):
        error = urllib.error.HTTPError("u", 503, "busy", {}, None)
        r, calls, sleeps = self.reader([
            {"items": [self.entry(0)], "nextPageToken": "a", "pollingIntervalMillis": 5000}, error,
            {"items": [self.entry(1), {"id": "x", "snippet": {"type": "superChatEvent"}}], "nextPageToken": "b", "pollingIntervalMillis": 100},
            {"items": [self.entry(2)], "offlineAt": "now"}])
        self.assertEqual([m["text"] for m in r.messages()], ["q1", "q2"])
        self.assertEqual(sleeps, [5.0, 2, 2.0])
        self.assertEqual(calls[2][1]["pageToken"], "a")
        self.assertEqual(r.used, 1 + 4 * 5)
        self.assertNotIn("k", [v for _, p in calls for v in p.values()])

    def test_budget(self):
        r, _, _ = self.reader([{"items": [], "nextPageToken": "a"}] * 9, budget=11)
        with self.assertRaises(QuotaReached):
            list(r.messages())
        self.assertEqual(r.used, 11)


class Server(unittest.TestCase):
    def test_token_host_and_flow(self):
        d = desk()
        item = d.receive(msg(1, "نقطة التعادل"))
        server = make_server(d, "secret", 0)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)

        def call(method, path, body=None, token="secret", host=None):
            c = http.client.HTTPConnection("127.0.0.1", server.server_port, timeout=5)
            c.request(method, path, json.dumps(body) if body is not None else None,
                      {"X-Desk-Token": token, "Host": host or f"127.0.0.1:{server.server_port}"})
            r = c.getresponse()
            return r.status, r.read()
        self.assertEqual(call("POST", "/api/approve", {"id": item.id}, token="no")[0], 403)
        self.assertEqual(call("GET", "/api/stage", host="evil.example")[0], 403)
        self.assertEqual(call("GET", "/desk")[0], 403)
        self.assertEqual(call("GET", "/api/desk", token="")[0], 404)
        self.assertEqual(call("POST", "/api/approve", {"id": item.id})[0], 200)
        stage = json.loads(call("GET", "/api/stage")[1])
        self.assertIn("ألف ومتين وخمسين", stage["current"]["said"])
        self.assertNotIn("waiting", stage)
        self.assertEqual(call("POST", "/api/stop", {})[0], 200)
        self.assertIsNone(json.loads(call("GET", "/api/stage")[1])["current"])
        self.assertEqual(call("POST", "/api/approve", {"id": "nope"})[0], 409)


if __name__ == "__main__":
    unittest.main()
