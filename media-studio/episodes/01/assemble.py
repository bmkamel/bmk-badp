"""Private EP01 edit decision list and FFmpeg assembly. No publishing."""
import array, argparse, hashlib, json, os, subprocess
from pathlib import Path
from fractions import Fraction
from boards import PACK,T,PINS,stamp
from audit_gate import audit

FPS=50
FRAME=1000//FPS
RATE=48000
SOURCES={'scenes.estimated.json':'2ceb0535e07746d64abc114f1abfd27de926206a4984a160eb7ff16a9c4bf35b',
         'captions.estimated.json':'ea19be4ebeb2ececb8bcb38de8b458c39ea03ba4e97ab60b4f7b4b664ac4a8b7'}

def check(ok,why):
    if not ok:raise ValueError(why)

def sha(path):
    with path.open('rb') as f:
        h=hashlib.sha256()
        for buf in iter(lambda:f.read(1048576),b''):h.update(buf)
    return h.hexdigest()

def unique(items):
    check(len(dict(items))==len(items),'duplicate JSON key')
    return dict(items)

def load(path):
    return json.loads(path.read_text(encoding='utf8'),object_pairs_hook=unique)

def local(root,name):
    check(isinstance(name,str) and not Path(name).is_absolute(),'relative input required')
    path=(root/name).resolve(strict=True)
    check(path.is_relative_to(root.resolve()) and path.is_file(),'outside input root')
    return path

def assets(root):
    for name,digest in SOURCES.items():
        check(sha(local(root,name))==digest,'wrong board or caption manifest')
    scenes=load(root/'scenes.estimated.json')['scenes']
    captions=load(root/'captions.estimated.json')['segments']
    check(len(scenes)==29 and len(captions)==338,'source counts')
    for scene in scenes:
        path=local(root,scene['assets']['png'])
        with path.open('rb') as f:head=f.read(24)
        check(head[:8]==b'\x89PNG\r\n\x1a\n' and head[16:24]==bytes.fromhex('0000078000000438'),'1920x1080 PNG required')
        scene['pngSHA256']=sha(path)
    return scenes,captions

def probe(path):
    info=json.loads(subprocess.check_output(['ffprobe','-v','error','-protocol_whitelist','file',
        '-show_streams','-show_format','-of','json',str(path)]))
    check(set(info['format']['format_name'].split(',')) & {'mov','mp4','wav','flac','matroska','webm'},'unsupported container')
    return info['streams']

def track(streams,kind):
    found=[s for s in streams if s['codec_type']==kind]
    check(len(found)==1,'need exactly one '+kind)
    s=found[0]
    check(not s.get('disposition',{}).get('attached_pic'),'cover image')
    check('duration' in s and ('start_time' in s or s['codec_name'].startswith(('pcm','flac'))),'missing track timing')
    check(abs(float(s.get('start_time',0)))<=.020,'non-zero track origin')
    ms=round(float(s['duration'])*1000)
    check(ms>0,'empty media')
    return s,ms

def template():
    return dict(episode=PACK['id'],cueSHA256=PINS['cues.json'],mode='private-review',
                academicReview='pending',reviewRecord='',turns=[
        dict(turnId=t['id'],speakerId=t['cue']['speakerId'],video=t['id']+'.mov',
             videoSHA256='',layout='panel',rights='pending',review='pending') for t in T])

def identity(m,expected):
    check(m.get('episode')==PACK['id'] and m.get('cueSHA256')==PINS['cues.json'],'wrong episode version')
    rows=m['turns']
    check(len(rows)==len(expected),'missing or extra turn')
    for row,t in zip(rows,expected):
        check(row['turnId']==t['id'] and row['speakerId']==t['cue']['speakerId'],'order, duplicate or speaker')
        check(row.get('layout','panel') in ('panel','program'),'unknown shot layout')
        check(row['rights']=='approved' and row['review']=='approved','media approval missing')
    return rows

def measure(m,root,expected):
    rows=identity(m,expected)
    cache={};last={};out=[]
    for row in rows:
        files={}
        for key in ('video','audio'):
            name=row.get(key,row['video'])
            path=local(root,name)
            if path not in cache:cache[path]=(sha(path),probe(path))
            digest,streams=cache[path]
            check(row[key+'SHA256' if key in row else 'videoSHA256']==digest,'media changed')
            s,length=track(streams,key)
            if key=='video':
                if row.get('layout')=='program':
                    check(s['width']*9==s['height']*16 and row.get('screenReview')=='approved','program requires verified 16:9 board composition')
                check(Fraction(s['avg_frame_rate'])>=20 and s['width']>0,'invalid video')
            files[key]=(digest,length)
        v,a=files['video'][1],files['audio'][1]
        check(abs(v-a)<=50,'A/V duration mismatch')
        start=row.get('inMs',0);stop=row.get('outMs',a)
        check(('inMs'in row)==('outMs'in row),'incomplete cut')
        check(type(start)==type(stop)==int and 0<=start<stop<=a and stop<=v+50 and start<v,'bad scene interval')
        for key,(digest,_) in files.items():
            check(start>=last.get((key,digest),0),'reused or reversed media interval')
            last[key,digest]=stop
        if 'leadVideo' in row:
            path=local(root,row['leadVideo'])
            check(sha(path)==row['leadSHA256'] and row.get('leadReview')=='approved' and row.get('leadRights')=='approved','staging approval')
            _,duration=track(probe(path),'video')
            check(abs(duration-expected[len(out)]['cue']['holdMs'])<=FRAME,'staging duration')
        out.append(dict(row,measuredVideoMs=v,measuredAudioMs=a,inMs=start,outMs=stop))
    return out

def timeline(expected,rows,scenes,captions):
    check(len(expected)==len(rows),'duration count')
    cursor=holdError=0;cuts=[];states=[];subs=[]
    for t,row in zip(expected,rows):
        check(t['id']==row['turnId'],'wrong measured turn')
        cue=t['cue'];length=row['outMs']-row['inMs']
        hold=cue['holdMs']+holdError
        lead=((hold+FRAME//2)//FRAME)*FRAME
        holdError=hold-lead
        start=cursor+lead;end=start+length
        post=cue['pauseMs']
        padded=((end+FRAME-1)//FRAME)*FRAME
        cut=dict(row,cutMs=cursor,speechMs=start,endSpeechMs=end,postMs=post,
                 padMs=padded-end,endMs=padded+post,boardId=cue['boardId'],camera=cue['cameraId'])
        cuts.append(cut)
        for s in scenes:
            if s['turnId']!=t['id']:continue
            anchor=s['anchor']
            offset=s['offsetMs']
            if anchor=='speechMs' and offset:
                offset=round(offset*length/t['targetMs']/FRAME)*FRAME
                check(0<offset<length,'reveal outside speech')
            when={'atMs':cursor,'speechMs':start,'endSpeech':padded}[anchor]+offset
            states.append(dict(id=s['id'],startMs=when,turnId=t['id'],anchor=anchor,offsetMs=offset,
                               png=s['assets']['png'],pngSHA256=s['pngSHA256']))
        pieces=[c for c in captions if c['turnId']==t['id']]
        check(' '.join(c['text'].replace('\n',' ') for c in pieces)==t['text'],'caption mismatch')
        def retime(x):return start+round((x-t['speechMs'])*length/t['targetMs'])
        for c in pieces:
            x,y=retime(c['startMs']),retime(c['endMs'])
            check(c['speakerId']==row['speakerId'] and start<=x<y<=end,'caption time or role')
            subs.append(dict(c,startMs=x,endMs=y))
        check(subs[-len(pieces)]['startMs']==start and subs[-1]['endMs']==end,'caption edges')
        cursor=cut['endMs']
    check(states and states[0]['startMs']==0,'missing initial screen')
    for i,s in enumerate(states):
        s['endMs']=states[i+1]['startMs'] if i+1<len(states) else cursor
        check(s['startMs']<s['endMs'] and s['startMs']%FRAME==0,'screen timing')
    check(all(a['endMs']<=b['startMs'] for a,b in zip(subs,subs[1:])),'overlapping captions')
    return dict(durationMs=cursor,publicationAllowed=False,cuts=cuts,states=states,captions=subs,
                captionTiming='measured turn boundaries; estimated within turns',fps=FPS,sampleRate=RATE)

def subtitles(plan,out):
    vtt='WEBVTT\n\nNOTE PRIVATE REVIEW - proportional within each measured turn\n\n';srt=''
    for i,c in enumerate(plan['captions'],1):
        times=stamp(c['startMs'])+' --> '+stamp(c['endMs'])
        vtt+=f"{c['id']}\n{times}\n<v {c['speakerId']}>{c['text']}</v>\n\n"
        srt+=f"{i}\n{times.replace('.',',')}\n{c['text']}\n\n"
    (out/'review.vtt').write_text(vtt,encoding='utf8')
    (out/'review.srt').write_text(srt,encoding='utf8')

def ff(*args):
    return ['ffmpeg','-nostdin','-n','-v','error','-xerror','-filter_complex_threads','2',*map(str,args)]

def clip(row,states,root,art,target,synthetic):
    # Full-size board during staging and writing. During speech preserve the entire shot in a side panel.
    lead=row['speechMs']-row['cutMs']
    total=row['endMs']-row['cutMs']
    speech=total-lead-row['postMs']
    start=row['inMs']/1000;length=(row['outMs']-row['inMs'])/1000
    args=[];filters=[];parts=[]
    for key in ('video','audio'):
        name=row.get(key,row['video'])
        args+=['-protocol_whitelist','file','-ss',str(start),'-t',str(length),'-i',str(local(root,name))]
    for s in states:
        lo=max(s['startMs'],row['cutMs']);hi=min(s['endMs'],row['endMs'])
        if hi<=lo:continue
        png=local(art,s['png'])
        check(sha(png)==s['pngSHA256'],'changed board')
        j=len(parts)
        args+=['-loop','1','-framerate',str(FPS),'-t',str((hi-lo)/1000),'-i',str(png)]
        filters.append(f'[{2+j}:v]trim=end_frame={(hi-lo)//FRAME},setpts=PTS-STARTPTS,format=yuv420p[b{j}]')
        parts.append(f'[b{j}]')
    check(parts,'empty board range')
    filters.append(''.join(parts)+f'concat=n={len(parts)}:v=1:a=0,split[full][small]')
    filters.append('[small]scale=1440:810,pad=1920:1080:480:135:color=0x0c2434[layout]')
    width=1920 if row.get('layout')=='program' else 480
    filters.append(f'[0:v]setpts=PTS-STARTPTS,fps={FPS},scale={width}:1080:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1,setpts=PTS+{lead}/{1000}/TB[shot]')
    filters.append(f'[layout][shot]overlay=x=({width}-w)/2:y=(1080-h)/2:eof_action=pass[side]')
    base='full'
    if 'leadVideo' in row:
        args+=['-protocol_whitelist','file','-i',str(local(root,row['leadVideo']))]
        filters.append(f'[{2+len(parts)}:v]setpts=PTS-STARTPTS,fps={FPS},scale=1920:1080:force_original_aspect_ratio=decrease,setsar=1[stage]')
        filters.append(f"[full][stage]overlay=x=(W-w)/2:y=(H-h)/2:enable='lt(n,{lead//FRAME})':eof_action=pass[staged]")
        base='staged'
    label=',drawtext=text=SYNTHETIC_TEST:fontsize=32:fontcolor=white:box=1:boxcolor=black:x=10:y=12' if synthetic else ''
    filters.append(f"[{base}][side]overlay=enable='gte(n,{lead//FRAME})*lt(n,{(lead+speech)//FRAME})':eof_action=pass{label},fps={FPS},format=yuv420p[v]")
    filters.append(f'[1:a]asetpts=PTS-STARTPTS,aresample={RATE},aformat=channel_layouts=stereo,adelay={lead}:all=1,apad,atrim=end_sample={total*48}[a]')
    return ff(*args,'-filter_complex',';'.join(filters),'-map','[v]','-map','[a]','-map_metadata','-1',
              '-c:v','libx264','-threads','3','-preset','veryfast','-crf','16','-bf','0','-c:a','pcm_s16le',target)

def verify(path,ms,final=False):
    streams=probe(path)
    v,vm=track(streams,'video');a,am=track(streams,'audio')
    check(v['codec_name']=='h264' and a['codec_name']==('aac' if final else 'pcm_s16le'),'codec')
    check((v['width'],v['height'])==(1920,1080) and int(a['sample_rate'])==RATE,'output format')
    check(int(v['nb_frames'])==ms//FRAME and vm==ms and abs(am-ms)<=FRAME,'duration/frame mismatch')
    return {'videoMs':vm,'audioMs':am,'frames':int(v['nb_frames']),'video':'h264','audio':a['codec_name']}

def audio_qc(path,cuts):
    # One sequential decode. Silence is intentional during staging, not an entire turn.
    peaks={}
    with subprocess.Popen(ff('-i',path,'-vn','-ac','1','-ar','8000','-f','s16le','-'),stdout=subprocess.PIPE) as proc:
        try:
            for cut in cuts:
                samples=proc.stdout.read((cut['endMs']-cut['cutMs'])*16)
                start=(cut['speechMs']-cut['cutMs'])*16
                stop=(cut['endSpeechMs']-cut['cutMs'])*16
                check(len(samples)>=stop,'truncated audio')
                peak=max(map(abs,array.array('h',samples[start:stop])))
                check(peak>64,'missing or very quiet speech: '+cut['turnId'])
                peaks[cut['turnId']]=peak
            proc.stdout.read()
            check(proc.wait()==0,'audio decode failed')
        finally:
            if proc.poll() is None:proc.kill()
    return peaks

def build(manifest,art,out,execute=False,fixture=False):
    check(not out.exists(),'use a fresh private output directory')
    m=load(manifest);root=manifest.resolve().parent
    expected=T[55:59] if fixture else T
    identity(m,expected)
    check(m.get('mode')==('synthetic-test' if fixture else 'private-review'),'wrong mode')
    audit(release=execute and not fixture)
    if execute and not fixture:
        check(m.get('academicReview')=='approved' and isinstance(m.get('reviewRecord'),str)
              and m['reviewRecord'].strip(),'human review pending')
        check('leadVideo' in m['turns'][6],'T007 needs approved walk-to-screen staging')
    scenes,caps=assets(art)
    plan=timeline(expected,measure(m,root,expected),scenes,caps)
    check(fixture or (len(plan['states'])==29 and len(plan['captions'])==338),'incomplete timeline')
    plan.update(reviewRecord=m.get('reviewRecord'),mode=m['mode'],academicReview=m.get('academicReview','pending'),sourceSHA256=PINS)
    out=out.resolve()
    out.mkdir(mode=0o700,parents=True)
    subtitles(plan,out)
    clips=[r['turnId']+'.mov' for r in plan['cuts']]
    (out/'clips.txt').write_text(''.join(f"file '{name}'\n" for name in clips))
    cmds=[clip(row,plan['states'],root,art,out/name,fixture) for row,name in zip(plan['cuts'],clips)]
    target=out/('SYNTHETIC_TEST.mp4' if fixture else 'private-review.mp4')
    tmp=out/'incomplete.mp4'
    cmds.append(ff('-f','concat','-safe','1','-i',out/'clips.txt','-map','0:v','-map','0:a','-c:v','copy',
                   '-c:a','aac','-b:a','192k','-movflags','+faststart',tmp))
    plan['ffmpegArgv']=cmds
    (out/'plan.json').write_text(json.dumps(plan,ensure_ascii=False,indent=2))
    if execute:
        for cmd,row,name in zip(cmds[:-1],plan['cuts'],clips,strict=True):
            for key in ('video','audio','leadVideo'):
                if key in row:
                    pin='leadSHA256' if key=='leadVideo' else key+'SHA256'
                    check(sha(local(root,row[key]))==row[pin],'media changed after planning')
            subprocess.run(cmd,check=True)
            verify(out/name,row['endMs']-row['cutMs'])
        subprocess.run(cmds[-1],check=True)
        report=verify(tmp,plan['durationMs'],True)
        subprocess.run(ff('-i',tmp,'-f','null','-'),check=True)
        report['turnPeaksS16']=audio_qc(tmp,plan['cuts'])
        tmp.rename(target)
        (out/'qc.json').write_text(json.dumps(report,indent=2))
    return plan

if __name__=='__main__':
    os.umask(0o077)
    import sys
    if sys.argv[1:2]==["wangp"]:
        from wangp import main
        raise SystemExit(main(sys.argv[2:]))
    if sys.argv[1:]==['--template']:
        print(json.dumps(template(),indent=2))
        raise SystemExit
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('manifest',type=Path)
    parser.add_argument('boards',type=Path)
    parser.add_argument('out',type=Path)
    parser.add_argument('--render',action='store_true')
    args=parser.parse_args()
    result=build(args.manifest,args.boards,args.out,args.render)
    print('Private plan:',len(result['cuts']),'turns,',result['durationMs'],'ms')
