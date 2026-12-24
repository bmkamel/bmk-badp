"""Generate and verify a 30-second vertical synthetic A/V smoke fixture (not an AI film)."""
import hashlib, json, pathlib, shutil, subprocess, sys
ROOT=pathlib.Path(__file__).resolve().parents[1]
def call(cmd):
    return subprocess.run(cmd,check=True,capture_output=True,text=True,timeout=120).stdout
def main():
    out=ROOT/"artifacts"
    out.mkdir(exist_ok=True)
    ffmpeg,ffprobe=shutil.which("ffmpeg"),shutil.which("ffprobe")
    if not ffmpeg or not ffprobe: raise RuntimeError("Install FFmpeg and FFprobe first")
    video=out/"smoke.mp4"
    # Synthetic source intentionally avoids third-party media rights and GPU usage.
    call([ffmpeg,"-hide_banner","-loglevel","error","-y","-f","lavfi","-i",
          "testsrc2=size=720x1280:rate=24","-f","lavfi","-i","sine=frequency=440:sample_rate=48000",
          "-t","30","-c:v","libx264","-preset","ultrafast","-pix_fmt","yuv420p",
          "-c:a","aac","-b:a","96k","-movflags","+faststart",str(video)])
    meta=json.loads(call([ffprobe,"-v","error","-show_streams","-show_format","-of","json",str(video)]))
    v=next(s for s in meta["streams"] if s["codec_type"]=="video")
    a=next(s for s in meta["streams"] if s["codec_type"]=="audio")
    duration=float(meta["format"]["duration"])
    if (v["width"],v["height"])!=(720,1280) or not 29.9<=duration<=30.1 or a["codec_name"]!="aac":
        raise RuntimeError("Unexpected output format")
    call([ffmpeg,"-v","error","-i",str(video),"-f","null","-"])
    report={"status":"passed","fixture":"synthetic test pattern + tone, not AI-generated media",
            "width":v["width"],"height":v["height"],"seconds":duration,"video_codec":v["codec_name"],
            "audio_codec":a["codec_name"],"bytes":video.stat().st_size,
            "sha256":hashlib.sha256(video.read_bytes()).hexdigest()}
    (out/"smoke.json").write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report,indent=2))
if __name__=="__main__": main()
