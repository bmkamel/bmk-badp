"""Fetch upstream code for assessment; never execute third-party setup code automatically."""
import argparse, concurrent.futures, json, os, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
def run(cmd):
    return subprocess.run(cmd, text=True, capture_output=True, check=True, timeout=900,
                          env={**os.environ, "GIT_TERMINAL_PROMPT":"0"}).stdout.strip()
def fetch(entry, dest):
    name, url = entry["id"], entry["url"]
    if not re.fullmatch(r"[a-z0-9-]+", name) or not re.fullmatch(r"https://github\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+\.git", url):
        raise ValueError("Invalid upstream registry entry")
    target = dest / name
    record = dict(entry)
    try:
        if not target.exists():
            run(["git", "clone", "--depth", "1", "--filter=blob:none", "--no-tags", url, str(target)])
        if run(["git","-C",str(target),"remote","get-url","origin"]) != url:
            raise ValueError("Existing checkout has unexpected origin")
        record.update(status="source_checked_out", revision=run(["git","-C",str(target),"rev-parse","HEAD"]),
                      licenses=[p.name for p in target.iterdir() if p.name.lower().startswith(("license","copying"))])
    except (subprocess.SubprocessError, ValueError, OSError) as exc:
        record.update(status="failed", detail=str(exc) or type(exc).__name__)
    return record
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--profile",choices=["cpu","gpu","service","all"],default="all")
    p.add_argument("--dest",type=pathlib.Path,default=ROOT/"vendor")
    p.add_argument("--report",type=pathlib.Path,default=ROOT/"artifacts"/"upstreams.json")
    args=p.parse_args()
    entries=[e for e in json.loads((ROOT/"config/upstreams.json").read_text()) if args.profile in ("all",e["profile"])]
    args.dest.mkdir(parents=True,exist_ok=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        results=list(pool.map(lambda e: fetch(e,args.dest),entries))
    args.report.parent.mkdir(parents=True,exist_ok=True)
    args.report.write_text(json.dumps(results,indent=2)+"\n")
    for r in results: print(r["id"],r["status"],r.get("revision",""))
    return int(any(r["status"]!="source_checked_out" for r in results))
if __name__=="__main__": sys.exit(main())
