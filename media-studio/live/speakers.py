"""Speaker contract: speak(id, text, on_first_audio) starts output and returns; stop() silences at once.
Both are called while the desk is locked: return promptly, and never wait for a thread that calls back into the desk.

A real voice and face renderer plugs in here after it passes the local speed and quality test.
"""
import threading


class CaptionOnly:
    """Shows the approved text on the stage page. Produces no voice and no mouth movement."""

    name = "caption_only"

    def __init__(self):
        self.on_done = None
        self._timer = None

    def speak(self, item_id, text, on_first_audio):
        on_first_audio()
        self._timer = threading.Timer(max(3.0, len(text.split()) / 2.2), lambda: self.on_done and self.on_done(item_id))
        self._timer.daemon = True
        self._timer.start()

    def stop(self):
        if self._timer:
            self._timer.cancel()
