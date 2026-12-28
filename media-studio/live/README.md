# Live comment desk (local rehearsal)

Reads comments, filters them, matches them to a reviewed answer bank and waits for a supervisor. It opens no outgoing stream and never writes to chat.

```text
python server.py --rehearsal --demo    # invented comments, draft answers allowed
python -m unittest                     # tests, no network
```

Python 3.10+, standard library only. The terminal prints the supervisor link and the OBS browser-source address, both on 127.0.0.1.

| File | Role |
|---|---|
| `core.py` | Moderation, matching, queue, approval, stop |
| `bank.json` | Ten draft answers. All have `approved: false` |
| `youtube.py` | Read-only YouTube chat reader with its own unit budget |
| `speakers.py` | Contract for the voice and face renderer |
| `server.py`, `desk.html`, `stage.html` | Supervisor desk and stage page |

Rules in code:
- Nothing is said without a supervisor action. Stop blocks all output until resume.
- Only cards marked `approved` use the fast lane. Draft cards work with `--rehearsal`, which refuses a real YouTube source.
- A new question needs an answer typed or confirmed by the supervisor.
- Comments and names stay in memory and are not written to disk.

Not done yet:
- No voice or face. `CaptionOnly` shows text only, so its timings say nothing about avatar latency.
- The YouTube reader is tested with fake responses only. It polls every 2 seconds or slower, so arrival takes longer than the 1-second target in the design. At 5 units a call, 2-second polling uses 9,000 units an hour, and the run's default budget is 8,000. The official `streamList` method is the planned replacement.
- The moderation word list is small, and matching was tested on phrasings by the same author. Both need independent review.
