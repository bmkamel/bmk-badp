"""Offline shot handoff. No downloads, network, media upload or automatic dispatch."""
import argparse, hashlib, json, shutil, subprocess, sys
from pathlib import Path
from boards import T,PINS

PIN='339dd1d7e6927d17ec4f2ef5838bf043996b3b58'
MT='69963839c0cdb66f63a6530c98a329dc3015138b'

def require(ok,why):
    if not ok:raise ValueError(why)

def doctor(root):
    gpu=shutil.which('nvidia-smi')
    info=subprocess.run([gpu,'--query-gpu=name,memory.total','--format=csv,noheader'],capture_output=True,text=True,timeout=10).stdout.strip() if gpu else ''
    script=root/'wgp.py'
    rev=subprocess.run(['git','-C',str(root),'rev-parse','HEAD'],capture_output=True,text=True).stdout.strip() if script.is_file() else ''
    cuda=subprocess.run([sys.executable,'-c','import torch;print(torch.cuda.is_available())'],capture_output=True,text=True).stdout.strip()=='True'
    checks=dict(nvidia=info or None,cuda=cuda,ffprobe=bool(shutil.which('ffprobe')),
                ffmpeg=bool(shutil.which('ffmpeg')),pinnedRuntime=rev==PIN and 'WanGP_version = "24.01"' in script.read_text(encoding='utf8'))
    print(json.dumps(dict(checks,python=sys.version.split()[0],freeGiB=shutil.disk_usage(root).free//2**30,
                          weightsVerified=False,renderAuthorized=False)))
    return 0 if all(checks.values()) else 2

def bank():
    return dict(wangp=PIN,musetalk=MT,cues=PINS['cues.json'],shots=[
        dict(id=t['id']+'-01',turnId=t['id'],speakerId=t['cue']['speakerId'],
             camera=t['cue']['cameraId'],board=t['cue']['boardId'],action=t['cue']['action'],
             seed=71001+i,portrait='',driver='',settings='',speech='',rights='pending')
        for i,t in enumerate(T)])

def validate(m):
    spec=bank()
    require(all(m[k]==spec[k] for k in ('wangp','musetalk','cues')),'revision')
    known={s['turnId']:s for s in spec['shots']}
    ids=set()
    seeds=set()
    require(m['shots'],'empty bank')
    for s in m['shots']:
        t=known[s['turnId']]
        require(all(s[k]==t[k] for k in ['speakerId','camera','action','board']),'cue mismatch')
        require(s['id'].startswith(s['turnId']+'-') and s['id'][5:].isascii() and s['id'][5:].isdigit(),'shot ID')
        require(s['id'] not in ids and type(s['seed']) is int and 0<=s['seed']<2**31 and s['seed'] not in seeds,'duplicate shot or seed')
        ids.add(s['id'])
        seeds.add(s['seed'])

def local(root,name):
    p=(root/name).resolve(strict=True)
    require(not Path(name).is_absolute() and p.is_relative_to(root) and p.is_file(),'private relative file required')
    return p

def digest(path):
    with path.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()

def plan(source,out):
    m=json.loads(source.read_text(encoding='utf8'))
    validate(m)
    root=source.resolve().parent
    jobs=[]
    used=set()
    for s in m['shots']:
        require(s['rights']=='approved','rights pending')
        files={k:local(root,s[k]) for k in ['driver','portrait','settings']}
        if s['speech']:files['speech']=local(root,s['speech'])
        hashes={k:digest(v) for k,v in files.items()}
        require(hashes['driver'] not in used,'reused motion segment')
        used.add(hashes['driver'])
        cfg=json.loads(files['settings'].read_text(encoding='utf8'))
        require(cfg.get('model_type')=='animate' and cfg.get('video_prompt_type'),'export original Wan Animate settings')
        require(cfg.get('image_refs') and cfg.get('video_guide'),'missing reference or driver slot')
        # Keep only generation controls. Never propagate source audio, plugins or output paths.
        fields='model_type video_prompt_type prompt negative_prompt resolution video_length sliding_window_size sliding_window_overlap num_inference_steps guidance_scale flow_shift mask_expand remove_background_images_ref'.split()
        cfg={k:cfg[k] for k in fields if k in cfg}
        require(isinstance(cfg.get('prompt'),str) and cfg['prompt'].strip(),'missing shot prompt')
        require(type(cfg.get('video_length')) is int and cfg['video_length']>0,'missing frame count')
        cfg.update(image_refs=[str(files['portrait'])],video_guide=str(files['driver']),seed=s['seed'],
                   audio_prompt_type='',force_fps='control')
        folder=out.resolve()/s['id']
        command=['python','wgp.py','--process',str(folder/'settings.json'),'--output-dir',str(folder/'renders')]
        jobs.append((folder,cfg,dict(shot=s,sha256=hashes,validate=command+['--dry-run'],render=command,
                                    speechStage='pending private single-face review',assemblyReview='pending')))
    out.mkdir(mode=0o700)
    for folder,cfg,job in jobs:
        folder.mkdir(mode=0o700)
        for name,obj in [('settings',cfg),('job',job)]:
            (folder/(name+'.json')).write_text(json.dumps(obj,ensure_ascii=False,indent=2),encoding='utf8')

def main(args):
    parser=argparse.ArgumentParser()
    sub=parser.add_subparsers(dest='mode',required=True)
    sub.add_parser('doctor').add_argument('root',type=Path,nargs='?',default=Path.cwd())
    sub.add_parser('template')
    p=sub.add_parser('plan')
    p.add_argument('source',type=Path)
    p.add_argument('out',type=Path)
    a=parser.parse_args(args)
    if a.mode=='doctor':return doctor(a.root)
    if a.mode=='template':print(json.dumps(bank(),ensure_ascii=False,indent=2))
    else:plan(a.source,a.out)
    return 0
