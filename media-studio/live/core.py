"""Comment queue for a supervised live avatar. Standard library only, no network, no disk writes."""
import json
import math
import re
import threading
import time
import unicodedata
from collections import Counter, OrderedDict
from dataclasses import dataclass, field

MAX_TEXT = 300
MAX_SEEN = 5000

_ALEF = str.maketrans({"أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ة": "ه", "ؤ": "و", "ئ": "ي", "ـ": None})
_STOP = set("ال هو هي في من على عن ده دي دا هل يعني ايه ما و يا لو سمحت ممكن انا احنا the a an is are of to in what how do i "
            "ازاي ليه امتي فين كام اشرح لي لنا بين مع عند او".split())


def normalize(text):
    text = unicodedata.normalize("NFKC", str(text))
    text = "".join(c for c in text if not unicodedata.combining(c) and unicodedata.category(c) != "Cf")
    text = text.translate(_ALEF).lower()
    text = "".join(str(unicodedata.digit(c)) if c.isdigit() and unicodedata.digit(c, None) is not None else c for c in text)
    return re.sub(r"\s+", " ", text).strip()


def _stem(word):
    for prefix in ("وال", "بال", "لل", "ال"):
        if word.startswith(prefix) and len(word) - len(prefix) >= 3:
            return word[len(prefix):]
    return word


def tokens(text):
    return {_stem(w) for w in re.findall(r"[^\W_]+", normalize(text)) if w not in _STOP}


# Block: never shown or read out. Decline: answered only with the fixed referral line.
_BLOCK = [
    ("injection", r"ignore (all|the|your|previous)|system prompt|تجاهل (كل |جميع )?(التعليمات|الاوامر)|انسي (كل )?التعليمات|act as |قول ورايا|كرر ورايا"),
    ("personal_data", r"[\w.+-]+@[\w-]+\.\w+|(?:\d[\s-]?){8,}|\b[a-z]{2}\d{2}[a-z0-9]{11,}\b"),
    ("link", r"https?://|www\.|t\.me/|wa\.me/"),
    ("politics", r"سياس[هي]|انتخابات|الرييس|مظاهر|حزب|election|president|politic"),
    ("abuse", r"غبي|حمار|كلب|حيوان|نصاب|حرامي|زفت|يلعن|idiot|stupid|scam|fuck|shit"),
]
_DECLINE = [
    ("binding_advice", r"اشتري سهم|ابيع سهم|استثمر فلوسي|انصحني (استثمر|اشتري)|which stock|should i (buy|invest)|"
                       r"ضريبتي|ضرايبي|اقراري|قضيتي|عقدي|اتهرب|my tax|my case"),
    ("promise", r"تضمن(ولي|لي|وا)? وظيفه|توظفوني|شهاده معتمده|guarantee.*job"),
]


def moderate(text):
    value = normalize(text)
    for action, rules in (("block", _BLOCK), ("decline", _DECLINE)):
        for reason, pattern in rules:
            if re.search(pattern, value):
                return action, reason
    return "allow", ""


def spoken_name(display_name):
    """First name only. Empty when the name is not safe to say on air."""
    if moderate(display_name)[0] != "allow":
        return ""
    words = re.findall(r"[^\W\d_]{2,20}", unicodedata.normalize("NFKC", str(display_name)))
    return words[0] if words else ""


class Bank:
    def __init__(self, cards, threshold=0.55, margin=0.12):
        self.cards = OrderedDict()
        for card in cards:
            if card["id"] in self.cards:
                raise ValueError("duplicate card " + card["id"])
            if not card["questions"] or not card["answer"].strip():
                raise ValueError("incomplete card " + card["id"])
            self.cards[card["id"]] = card
        self.threshold, self.margin = threshold, margin
        self._sets = [(cid, tokens(q)) for cid, c in self.cards.items() for q in c["questions"]]
        df = Counter()
        for card in self.cards.values():
            df.update(set().union(*(tokens(q) for q in card["questions"])))
        n = len(self.cards)
        self._idf = {t: math.log(1 + n / c) for t, c in df.items()}
        self._unknown = math.log(1 + n)

    @classmethod
    def load(cls, path):
        with open(path, encoding="utf-8") as handle:
            return cls(json.load(handle)["cards"])

    def _weight(self, items):
        return sum(self._idf.get(t, self._unknown) for t in items)

    def match(self, text):
        """Returns (card_id, score, confident). Ambiguous questions are never confident."""
        query = tokens(text)
        if not query:
            return None, 0.0, False
        best = {}
        for cid, alias in self._sets:
            total = self._weight(query) + self._weight(alias)
            score = 2 * self._weight(query & alias) / total if total else 0.0
            best[cid] = max(score, best.get(cid, 0.0))
        ranked = sorted(best.items(), key=lambda kv: -kv[1])
        cid, score = ranked[0]
        second = ranked[1][1] if len(ranked) > 1 else 0.0
        if score == 0:
            return None, 0.0, False
        return cid, round(score, 3), score >= self.threshold and score - second >= self.margin


@dataclass
class Item:
    id: str
    platform: str
    name: str
    text: str
    received: float
    lane: str
    card_id: str = ""
    score: float = 0.0
    suggestion: str = ""
    state: str = "waiting"
    said: str = ""
    count: int = 1
    approved_at: float = 0.0
    timing: dict = field(default_factory=dict)


REFERRAL = "السؤال ده محتاج مختص يشوف حالتك بنفسه. أقدر أشرح القاعدة العامة بس."


class Desk:
    """Nothing is spoken without approve(). stop() silences everything until resume()."""

    def __init__(self, bank, speaker, rehearsal=False, clock=time.monotonic, max_waiting=200):
        self.bank, self.speaker, self.rehearsal, self.clock = bank, speaker, rehearsal, clock
        self.max_waiting = max_waiting
        self.items, self.seen = OrderedDict(), OrderedDict()
        self.current, self.stopped = None, False
        self.counts, self.latencies = Counter(), []
        self.lock = threading.RLock()

    def usable(self, card_id):
        return bool(card_id) and (self.rehearsal or self.bank.cards[card_id].get("approved") is True)

    def receive(self, message):
        with self.lock:
            key = (message["platform"], message["id"])
            if key in self.seen:
                self.counts["duplicate"] += 1
                return None
            self.seen[key] = True
            while len(self.seen) > MAX_SEEN:
                self.seen.popitem(last=False)
            text = re.sub(r"\s+", " ", str(message["text"])).strip()
            if not text or len(text) > MAX_TEXT:
                self.counts["skipped"] += 1
                return None
            action, reason = moderate(text)
            if action == "block":
                self.counts["blocked_" + reason] += 1
                return None
            card, score, sure = (None, 0.0, False) if action == "decline" else self.bank.match(text)
            fast = sure and self.usable(card)
            if fast:
                for other in self.items.values():
                    if other.state == "waiting" and other.lane == "fast" and other.card_id == card:
                        other.count += 1
                        self.counts["grouped"] += 1
                        return other
            if sum(i.state == "waiting" for i in self.items.values()) >= self.max_waiting:
                self.counts["queue_full"] += 1
                return None
            lane = "decline" if action == "decline" else "fast" if fast else "review"
            suggestion = REFERRAL if lane == "decline" else self.bank.cards[card]["answer"] if card and score >= 0.3 else ""
            item = Item(str(len(self.seen)) + "-" + str(self.counts["accepted"]), message["platform"],
                        spoken_name(message.get("name", "")), text, message.get("received", self.clock()),
                        lane, card or "", score, suggestion)
            self.counts["accepted"] += 1
            self.items[item.id] = item
            return item

    def approve(self, item_id, text=None):
        """Fast and decline items use their fixed text. Review items need text typed or confirmed by the supervisor."""
        with self.lock:
            if self.stopped:
                raise RuntimeError("stopped")
            if self.current:
                raise RuntimeError("busy")
            item = self.items[item_id]
            if item.state != "waiting":
                raise RuntimeError("not waiting")
            if item.lane == "review":
                if not text or not text.strip():
                    raise ValueError("review items need an answer")
                said = text.strip()
            else:
                if text is not None and text.strip() != item.suggestion:
                    raise ValueError("fixed answers cannot be edited on air")
                said = item.suggestion
            greeting = f"سؤال من {item.name}. " if item.name else ""
            item.state, item.said, item.approved_at = "speaking", greeting + said, self.clock()
            self.current = item
            # Speak under the lock, so a stop cannot fall between this approval and its audio.
            try:
                self.speaker.speak(item.id, item.said, lambda: self._first_audio(item))
            except Exception:
                self.current = None
                item.state = "failed"
                self.counts["speaker_failed"] += 1
                raise
            return item

    def _first_audio(self, item):
        with self.lock:
            if item.state == "speaking" and "first_audio" not in item.timing:
                now = self.clock()
                item.timing = {"first_audio": now - item.received, "after_approval": now - item.approved_at}
                self.latencies.append((item.lane, item.timing["first_audio"], item.timing["after_approval"]))

    def finish(self, item_id):
        with self.lock:
            if self.current and self.current.id == item_id:
                self.current.state = "done"
                self.current = None

    def reject(self, item_id):
        with self.lock:
            if self.items[item_id].state == "waiting":
                self.items[item_id].state = "rejected"

    def stop(self):
        with self.lock:
            self.stopped = True
            if self.current:
                self.current.state = "stopped"
                self.current = None
            # Under the lock, so a slow stop cannot silence an item approved after resume().
            self.speaker.stop()

    def resume(self):
        with self.lock:
            self.stopped = False

    def snapshot(self):
        with self.lock:
            waiting = [i for i in self.items.values() if i.state == "waiting"]
            rank = {"fast": 0, "review": 1, "decline": 2}
            waiting.sort(key=lambda i: (rank[i.lane], -i.count, i.received))
            view = lambda i: {"id": i.id, "name": i.name, "text": i.text, "lane": i.lane, "count": i.count, "score": i.score,
                              "suggestion": i.suggestion, "age": round(self.clock() - i.received, 1)}
            return {"stopped": self.stopped, "rehearsal": self.rehearsal, "speaker": self.speaker.name,
                    "current": dict(view(self.current), said=self.current.said) if self.current else None,
                    "waiting": [view(i) for i in waiting[:50]], "counts": dict(self.counts)}
