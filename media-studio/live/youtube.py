"""Read-only YouTube live chat reader. Uses the official liveChatMessages.list endpoint and never writes to chat."""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request

API = "https://www.googleapis.com/youtube/v3/"
LIST_COST, VIDEO_COST = 5, 1


class QuotaReached(RuntimeError):
    pass


def _get(path, params, key):
    request = urllib.request.Request(API + path + "?" + urllib.parse.urlencode(params), headers={"X-Goog-Api-Key": key})
    with urllib.request.urlopen(request, timeout=15) as response:
        return json.load(response)


class ChatReader:
    """key comes from YOUTUBE_API_KEY. budget is this run's own unit limit, below the 10,000 daily default."""

    def __init__(self, video_id, key=None, budget=8000, min_interval=2.0, get=_get, sleep=time.sleep, clock=time.monotonic):
        self.key = key or os.environ.get("YOUTUBE_API_KEY", "")
        if not self.key:
            raise RuntimeError("YOUTUBE_API_KEY is not set")
        self.video_id, self.budget, self.min_interval = video_id, budget, min_interval
        self.get, self.sleep, self.clock = get, sleep, clock
        self.used, self.running = 0, True

    def _call(self, path, params, cost):
        if self.used + cost > self.budget:
            raise QuotaReached(f"unit budget reached: {self.used}")
        self.used += cost
        return self.get(path, params, self.key)

    def chat_id(self):
        found = self._call("videos", {"part": "liveStreamingDetails", "id": self.video_id}, VIDEO_COST).get("items", [])
        chat = found[0].get("liveStreamingDetails", {}).get("activeLiveChatId") if found else None
        if not chat:
            raise RuntimeError("no active live chat for this video")
        return chat

    def messages(self):
        chat, page, first, failures = self.chat_id(), None, True, 0
        while self.running:
            params = {"liveChatId": chat, "part": "id,snippet,authorDetails", "maxResults": 200}
            if page:
                params["pageToken"] = page
            try:
                data = self._call("liveChat/messages", params, LIST_COST)
                failures = 0
            except urllib.error.HTTPError as error:
                if error.code < 500 and error.code != 429:
                    raise
                failures += 1
                if failures > 5:
                    raise
                self.sleep(min(60, 2 ** failures))
                continue
            page = data.get("nextPageToken")
            # The first page is history from before the programme joined, so it is not answered.
            if not first:
                for entry in data.get("items", []):
                    snippet = entry.get("snippet", {})
                    if snippet.get("type") == "textMessageEvent":
                        yield {"platform": "youtube", "id": entry["id"], "text": snippet.get("displayMessage", ""),
                               "name": entry.get("authorDetails", {}).get("displayName", ""), "received": self.clock()}
            first = False
            if data.get("offlineAt") or not page:
                return
            self.sleep(max(self.min_interval, data.get("pollingIntervalMillis", 0) / 1000))
