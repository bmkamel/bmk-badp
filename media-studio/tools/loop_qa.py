"""Offline motion-loop QA for local MP4 exports. Python 3.10+, NumPy and FFmpeg.

python loop_qa.py --self-test
python loop_qa.py EXPORT.mp4 > report.json
For fixed split layouts add --presenter-side left or right to also scan
that half. Choose the side manually. Repeated graphics inside that region
can flag too. No face recognition or product verification is performed.
JSON goes to stdout, operator summary to stderr. Exit 0 PASS covers loop
screening only, 1 FAIL blocks release, 2 NEEDS_HUMAN_REVIEW is inconclusive.
Always complete the manual checks. No samples or filenames in reports.

Scan half-second offsets from 5 through 180 seconds. Require at least eight
matching moving transitions in a 5-10 second window, at least 80% agreement
among active pairs and six distinct matched poses. Static cards alone cannot
fail. Intentional repeated animations, pans or cut sequences may still flag.
Small gestures, overlays, speed changes, heavy compression, off-grid repeats
and brief or longer-period loops can escape. Times approximate, relative to
each stream start. Audio correlation is descriptive and sensitive to shifts.
Maximum one hour per input. Use trusted local media on an offline machine.
"""
import argparse
import json
from pathlib import Path
import subprocess
import sys
import tempfile

import numpy as np

CHECKS = [
    "Watch each speaker at normal and reduced speed for lip sync and listener silence.",
    "Check continuous natural movement, cuts, repeated gestures and frozen faces.",
    "Verify readable product screens show actual actions and results. Label concepts.",
]


def decode(path, args, limit):
    cmd = ["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-protocol_whitelist",
           "file", "-f", "mov", "-i", str(path.resolve()), "-t", "3602", *args, "-"]
    data = subprocess.check_output(cmd, stderr=subprocess.DEVNULL, timeout=900)
    if len(data) > limit:
        raise ValueError("duration")
    return data


def evidence(frames, audio, active, lag):
    # Compare both appearance and signed motion to reject similar backgrounds.
    delta = frames[lag:] - frames[:-lag]
    near = np.abs(delta).mean(1) <= 1.5
    moving = active[lag:] | active[:-lag]
    hit = (active[lag:] & active[:-lag] & near[1:] & near[:-1]
           & (np.abs(np.diff(delta, axis=0)).mean(1) <= 1.25))
    if hit.sum() < 8:
        return
    # Short windows catch inserts surrounded by unrelated motion.
    # Keep longer windows for shots containing intermittent pauses.
    spans = []
    for size in sorted({min(n, lag, len(hit)) for n in (10, 20)}):
        kernel = np.ones(size, dtype=int)
        counts = np.convolve(hit, kernel, "valid")
        starts = np.flatnonzero((counts >= 8) &
                                (5 * counts >= 4 * np.convolve(moving, kernel, "valid")))
        for start in map(int, starts):
            indices = np.flatnonzero(hit[start:start+size])
            spans.append((start + int(indices[0]), start + int(indices[-1]) + 1))
    end = -1
    for start, stop in sorted(spans):
        if start > end:
            if end >= 0:
                yield from describe(frames, audio, moving, hit, lag, first, end)
            first = start
        end = max(end, stop)
    if end >= 0:
        yield from describe(frames, audio, moving, hit, lag, first, end)


def describe(frames, audio, moving, hit, lag, first, end):
    idx = np.flatnonzero(hit[first:end]) + first
    poses = []
    for i in idx:
        if all(np.abs(frames[i] - p).mean() > 2 for p in poses):
            poses.append(frames[i])
            if len(poses) >= 6:
                break
    if len(poses) < 6:
        return
    a, b = int(idx[0]), int(idx[-1]) + 1
    valid = idx[idx + lag < len(audio)]
    x, y = audio[valid], audio[valid + lag]
    norms = np.linalg.norm(x, axis=1) * np.linalg.norm(y, axis=1)
    usable = norms > 0
    corr = (x[usable] * y[usable]).sum(1) / norms[usable]
    yield dict(offset_s=lag/2, original_s=[a/2, b/2], repeat_s=[(a+lag)/2, (b+lag)/2],
               matched_motion=len(idx), active_pairs=int(moving[a:b].sum()),
               audio_pairs=len(corr), median_audio_similarity=(
                   round(float(np.median(np.abs(corr))), 4) if len(corr) >= 4 else None))


def scan(path, side=None):
    if path.suffix.lower() != ".mp4" or not path.is_file():
        raise ValueError("input")
    raw = decode(path, ["-map", "0:V:0", "-vf",
                        "setpts=PTS-STARTPTS,fps=2,scale=32:18:flags=area,format=gray",
                        "-f", "rawvideo"], 7200*576)
    frames = np.frombuffer(raw, np.uint8).reshape(-1, 576).astype(np.int16)
    try:
        pcm = decode(path, ["-map", "0:a:0", "-ac", "1", "-ar", "2000",
                            "-f", "s16le"], 14400000)
    except subprocess.CalledProcessError:
        pcm = b""
    # Half-second zero-mean waveform fingerprints. Ignore near-silence.
    audio = np.frombuffer(pcm[:len(pcm)//2000*2000], "<i2").reshape(-1, 1000).astype("f")
    audio -= audio.mean(1, keepdims=True)
    audio[audio.std(1) < 32] = 0
    regions = {"full": frames}
    if side:
        start = 0 if side == "left" else 16
        regions[side] = frames.reshape(-1, 18, 32)[:, :, start:start+16].reshape(-1, 288)
    matches = []
    motion = {}
    for region, pixels in regions.items():
        active = np.abs(np.diff(pixels, axis=0)).mean(1) >= 2
        motion[region] = int(active.sum())
        for lag in range(10, min(361, len(active)-7)):
            for row in evidence(pixels, audio, active, lag):
                matches.append(dict(region=region, **row))
    matches.sort(key=lambda r: -r["matched_motion"])
    reasons = []
    if len(frames) < 20 or min(motion.values()) < 16:
        reasons.append("insufficient motion or duration")
    if abs(len(audio)-len(frames)) > 2 or np.count_nonzero(audio.any(1)) < 8:
        reasons.append("missing, short, silent or unreadable audio")
    status = "FAIL" if matches else "NEEDS_HUMAN_REVIEW" if reasons else "PASS"
    return dict(status=status, reasons=reasons, samples_2hz=len(frames),
                moving=motion["full"], motion_by_region=motion, audio_windows=len(audio),
                ranges_found=len(matches), strongest=matches[:20])


def self_test():
    with tempfile.TemporaryDirectory() as directory:
        for name, video, code in [
            ("repeat", "testsrc2=s=160x90:r=15:d=90,loop=loop=1:size=1350:start=0", 1),
            ("partial", "testsrc2=s=160x90:r=15:d=40,split=3[x][y][z];"
             "[x]trim=end=26[a];[y]trim=start=6:end=12,setpts=PTS-STARTPTS[b];"
             "[z]trim=start=32,setpts=PTS-STARTPTS[c];[a][b][c]concat=n=3:v=1:a=0", 1),
            ("split", "testsrc2=s=160x90:r=15:d=12,loop=loop=1:size=180:start=0[l];"
             "testsrc2=s=160x90:r=15:d=24,hflip[r];[l][r]hstack", 0),
            ("unique", "testsrc2=s=160x90:r=15:d=30", 0),
            ("card", "smptebars=s=160x90:r=15:d=30", 2),
        ]:
            path = Path(directory) / (name + ".mp4")
            subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", video,
                            "-f", "lavfi", "-i", "anoisesrc=seed=42:r=16000:d=180",
                            "-shortest", "-c:v", "libx264", "-preset", "ultrafast",
                            "-crf", "15", "-c:a", "aac", str(path)], check=True)
            run = subprocess.run([sys.executable, __file__, str(path)], capture_output=True)
            result = json.loads(run.stdout)
            print(name, result)
            if run.returncode != code or bytes(str(path), "utf8") in run.stdout + run.stderr:
                raise RuntimeError(name)
            if name == "split":
                for side, expected in [("left", 1), ("right", 0)]:
                    check = subprocess.run([sys.executable, __file__, str(path),
                                            "--presenter-side", side], capture_output=True)
                    data = json.loads(check.stdout)
                    print(side, data["status"], data["strongest"])
                    if check.returncode != expected:
                        raise RuntimeError(side)
                    if expected and (data["strongest"][0]["region"] != side or
                                     data["strongest"][0]["offset_s"] != 12):
                        raise RuntimeError("wrong region or lag")
            if code == 1:
                top = result["strongest"][0]
                if name == "partial" and (top["original_s"] != [6, 11.5] or
                                          top["repeat_s"] != [26, 31.5]):
                    raise RuntimeError("wrong insert boundaries")
                if top["offset_s"] != (20 if name == "partial" else 90) or top["median_audio_similarity"] >= .1:
                    raise RuntimeError("motion/audio mismatch missed")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("file", nargs="?", type=Path)
    parser.add_argument("--presenter-side", choices=("left", "right"))
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    if args.self_test:
        return self_test()
    if not args.file:
        parser.error("provide an MP4 or --self-test")
    try:
        report = scan(args.file, args.presenter_side)
    except (OSError, ValueError, subprocess.SubprocessError):
        report = dict(status="NEEDS_HUMAN_REVIEW", reasons=["input or decoder error / duration limit"])
    print(json.dumps(dict(report, manual_checks=CHECKS, release_approved=False)))
    print(report["status"], "motion scan only", *report["reasons"], file=sys.stderr)
    for row in report.get("strongest", [])[:3]:
        print(row["region"], row["original_s"], "->", row["repeat_s"], "seconds, offset", row["offset_s"],
              "matches", row["matched_motion"], "/", row["active_pairs"],
              "audio similarity", row["median_audio_similarity"], file=sys.stderr)
    for check in CHECKS:
        print("[ ]", check, file=sys.stderr)
    return {"PASS": 0, "FAIL": 1, "NEEDS_HUMAN_REVIEW": 2}[report["status"]]


if __name__ == "__main__":
    sys.exit(main())
