#!/usr/bin/env python3
"""Local-only transport proof. No platform credentials or external endpoints.
Requires ffmpeg/ffprobe on PATH. Uses synthetic bars and silent audio.
"""
import json
import pathlib
import subprocess as sp
import tempfile
import time

def receiver(port, path, log):
    return sp.Popen(["ffmpeg","-hide_banner","-loglevel","warning","-y","-listen","1","-timeout","20","-i",f"rtmp://127.0.0.1:{port}/live/test","-c","copy",str(path)],stdout=log,stderr=log)

def send(ports, seconds, failure_isolation=False):
    targets = "|".join(f"[f=flv:onfail={'ignore' if failure_isolation and i else 'abort'}]rtmp://127.0.0.1:{p}/live/test" for i,p in enumerate(ports))
    t=time.monotonic()
    result=sp.run(["ffmpeg","-hide_banner","-loglevel","warning","-re","-f","lavfi","-i",f"testsrc2=duration={seconds}:size=640x360:rate=25","-f","lavfi","-i","anullsrc=r=48000:cl=stereo","-t",str(seconds),"-map","0:v","-map","1:a","-c:v","libx264","-preset","veryfast","-tune","zerolatency","-pix_fmt","yuv420p","-g","50","-c:a","aac","-b:a","96k","-f","tee",targets],capture_output=True,text=True,timeout=40,check=True)
    return result, round(time.monotonic()-t,3)

def probe(path, min_duration):
    assert path.is_file() and path.stat().st_size>5000
    info=json.loads(sp.check_output(["ffprobe","-v","error","-show_streams","-show_format","-of","json",str(path)],text=True))
    codecs={s["codec_type"]:s["codec_name"] for s in info["streams"]}
    duration=float(info["format"]["duration"])
    assert codecs=={"video":"h264","audio":"aac"} and duration>=min_duration
    return {"seconds":round(duration,3),"bytes":path.stat().st_size,"codecs":codecs}

def wait_receivers(procs):
    for p in procs:
        try: p.wait(timeout=8)
        except sp.TimeoutExpired:
            p.terminate(); p.wait(timeout=3)

def run(root):
    procs=[]; logs=[]
    try:
        for i,port in enumerate((19355,19356),1):
            f=(root/f"receiver{i}.log").open("w"); logs.append(f)
            procs.append(receiver(port,root/f"receive{i}.flv",f))
        time.sleep(1)
        sent,wall=send((19355,19356),7)
        wait_receivers(procs)
        assert all(p.returncode==0 for p in procs)
        success={"status":"PASS_LOCAL_RTMP_FANOUT","sender_seconds":wall,"receivers":[probe(root/f"receive{i}.flv",6.5) for i in (1,2)]}
        f=(root/"survivor.log").open("w");logs.append(f)
        survivor=receiver(19357,root/"survivor.flv",f);procs.append(survivor)
        time.sleep(1)
        # 19358 intentionally has no receiver. Never provide an external destination.
        failed,wall=send((19357,19358),4,True);wait_receivers([survivor])
        assert "Connection refused" in failed.stderr, "The deliberate missing destination was not observed."
        isolated={"status":"PASS_DESTINATION_FAILURE_ISOLATION","sender_seconds":wall,"healthy_receiver":probe(root/"survivor.flv",3.5)}
        print(json.dumps({"test":"LOCAL ONLY","fanout":success,"failure_isolation":isolated},indent=2))
    finally:
        for p in procs:
            if p.poll() is None: p.terminate()
        for f in logs: f.close()

if __name__=="__main__":
    with tempfile.TemporaryDirectory(prefix="azozo-rtmp-smoke-") as tmp:
        run(pathlib.Path(tmp))
