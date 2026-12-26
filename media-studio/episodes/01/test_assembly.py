"""Private loopback only. Run with the verified board export directory."""
from assemble import *
import array, sys
from copy import deepcopy
import tempfile

art=Path(sys.argv[1]).resolve()
scenes,caps=assets(art)
rows=[dict(turnId=t['id'],speakerId=t['cue']['speakerId'],inMs=0,outMs=t['targetMs']+i*37,rights='approved',review='approved') for i,t in enumerate(T)]
m=dict(episode=PACK['id'],cueSHA256=PINS['cues.json'],turns=rows,mode='synthetic-test')
plan=timeline(T,identity(m,T),scenes,caps)
assert [len(plan[k]) for k in ('cuts','states','captions')]==[66,29,338]
assert [s['id'] for s in plan['states']]==[s['id'] for s in scenes]
assert plan['durationMs']==sum(x['endMs']-x['cutMs'] for x in plan['cuts'])
assert plan['durationMs']!=PACK['targetMs']
for s in plan['states']:
    c=next(r for r in plan['cuts'] if r['turnId']==s['turnId'])
    if s['id'].endswith('answer') and c['boardId'] in ['09','11','14']:assert s['startMs']==c['speechMs']
    if s['id'].endswith('hold'):assert s['endMs']-s['startMs']==10000
    if s['id']=='EP01-B10-detail':assert abs((s['startMs']-c['speechMs'])/(c['endSpeechMs']-c['speechMs'])-.62)<.002
assert [c['turnId'] for c in plan['cuts']]==[t['id'] for t in T]
print('PASS simulated 66 durations, 29 reveals, 338 captions',plan['durationMs'])
def reject(fn):
    try:fn()
    except (ValueError,FileNotFoundError):return
    raise AssertionError('unexpected acceptance')
for change in [lambda r:r.pop(),lambda r:r.reverse(),lambda r:r.insert(1,r[0]),
               lambda r:r[0].update(review='pending'),lambda r:r[1].update(rights='pending'),
               lambda r:r[0].update(speakerId='unknown'),lambda r:r[1].update(turnId='T001')]:
    bad=deepcopy(m);change(bad['turns']);reject(lambda:identity(bad,T))

with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp)
    # Whole CLI preflight on a single synthetic scene with 66 ordered edit ranges.
    sample=root/'SYNTHETIC.mov'
    subprocess.run(ff('-f','lavfi','-i','color=purple:s=320x180:r=50',
        '-f','lavfi','-i','sine=frequency=440:sample_rate=48000','-t','66',
        '-vf','drawtext=text=SYNTHETIC_PLAN:fontsize=18:fontcolor=white:x=10:y=22',
        '-c:v','libx264','-bf','0','-c:a','pcm_s16le',sample),check=True)
    draft=template()
    digest=sha(sample)
    for i,row in enumerate(draft['turns']):
        row.update(video=sample.name,videoSHA256=digest,inMs=i*1000,outMs=(i+1)*1000,rights='approved',review='approved')
    form=root/'plan-test.json'
    form.write_text(json.dumps(draft))
    assert all(r['rights']=='pending' for r in template()['turns'])
    wrong=deepcopy(draft)
    wrong['turns'][0]['layout']='program'
    reject(lambda:measure(wrong,root,T))
    reject(lambda:build(form,art,root/'blocked',True))
    form.write_text(json.dumps(dict(draft,academicReview='approved',reviewRecord='self-attestation')))
    reject(lambda:build(form,art,root/'self-approved',True))
    form.write_text(json.dumps(draft))
    subprocess.run([sys.executable,str(Path(__file__).with_name('assemble.py')),form,art,root/'plan'],check=True)
    full=load(root/'plan/plan.json')
    assert len(full['ffmpegArgv'])==67 and len(full['states'])==29 and len(full['captions'])==338
    assert not full['publicationAllowed'] and not (root/'plan/private-review.mp4').exists()
    # Exercise a measured mid-sentence board change through the real filter graph.
    subprocess.run(full['ffmpegArgv'][27],check=True)
    cut=full['cuts'][27]
    verify(root/'plan/T028.mov',cut['endMs']-cut['cutMs'])
    silent=root/'silence.wav'
    subprocess.run(ff('-f','lavfi','-i','anullsrc=r=8000:cl=mono','-t','1',silent),check=True)
    reject(lambda:audio_qc(silent,[dict(turnId='T001',cutMs=0,speechMs=0,endSpeechMs=1000,endMs=1000)]))
    subset=T[55:59]
    m['turns']=rows[55:59]
    # Two independent clips, then a shared two-turn scene cut at 1.2 seconds.
    for j,color in enumerate(['red','green','blue','yellow']):
        path=root/f'test{j}.mov'
        subprocess.run(ff('-f','lavfi','-i',f'color={color}:size=320x480:rate=50',
            '-f','lavfi','-i',f'sine=frequency={400+j*200}:sample_rate=48000',
            '-t',str(0.8+j*.2),'-vf',f'drawtext=text=SYNTHETIC_{j}:fontsize=18:fontcolor=white:x=20:y=40',
            '-c:v','libx264','-bf','0','-c:a','pcm_s16le',path),check=True)
        row=m['turns'][j]
        del row['inMs'],row['outMs']
        row.update(video=path.name,videoSHA256=sha(path))
    audio=root/'separate.wav'
    subprocess.run(ff('-i',root/'test0.mov','-vn',audio),check=True)
    m['turns'][0].update(audio=audio.name,audioSHA256=sha(audio))
    files=root/'files.txt';files.write_text("file 'test2.mov'\nfile 'test3.mov'\n")
    scene=root/'scene.mov'
    subprocess.run(ff('-f','concat','-safe','1','-i',files,'-c','copy',scene),check=True)
    for row,lo,hi in zip(m['turns'][2:],[0,1200],[1200,2600]):
        row.update(video=scene.name,videoSHA256=sha(scene),inMs=lo,outMs=hi)
    for i,delta in [(0,dict(audio='missing.wav')),(0,dict(audioSHA256='bad')),
                    (3,dict(inMs=1000)),(2,dict(outMs=3000)),(0,dict(audio='test1.mov',audioSHA256=sha(root/'test1.mov')))]:
        bad=deepcopy(m);bad['turns'][i].update(delta)
        reject(lambda:measure(bad,root,subset))
    lead=root/'synthetic-lead.mov'
    subprocess.run(ff('-f','lavfi','-i','color=black:s=640x360:r=50','-t','1.8',
        '-vf','drawtext=text=SYNTHETIC_STAGE:fontsize=24:fontcolor=white:x=90:y=40','-c:v','libx264',lead),check=True)
    m['turns'][0].update(leadVideo=lead.name,leadSHA256=sha(lead),leadReview='approved',leadRights='approved')
    manifest=root/'input.json';manifest.write_text(json.dumps(m))
    out=root/'qc'
    reject(lambda:build(manifest,art,out,True))
    plan=build(manifest,art,out,True,fixture=True)
    print(load(out/'qc.json'))
    assert [c['outMs']-c['inMs'] for c in plan['cuts']]==[800,1000,1200,1400]
    assert len(plan['cuts'])==4 and len(plan['states'])==3
    assert (out/'review.srt').read_text().count('-->')==len(plan['captions'])==(out/'review.vtt').read_text().count('-->')
    # Decode independent picture and sound markers, not only container duration.
    video=out/'SYNTHETIC_TEST.mp4'
    rgb=subprocess.check_output(ff('-i',video,'-an','-vf','crop=16:16:192:532,scale=1:1','-pix_fmt','rgb24','-f','rawvideo','-'))
    pcm=array.array('h',subprocess.check_output(ff('-i',video,'-vn','-ac','1','-ar','48000','-f','s16le','-')))
    assert len(rgb)//3==plan['durationMs']//FRAME
    for j,c in enumerate(plan['cuts']):
        lo=c['speechMs'];hi=c['endSpeechMs']
        sig=pcm[(lo+100)*48:(hi-100)*48]
        hz=sum(x<=0<y for x,y in zip(sig,sig[1:]))*RATE/len(sig)
        assert abs(hz-(400+j*200))<4,hz
        def is_color(k):
            r,g,b=rgb[k*3:k*3+3]
            return [r>185 and g<60,g>80 and r<60 and b<60,b>185 and r<60,r>180 and g>180 and b<60][j]
        active=[k for k in range(c['cutMs']//FRAME,c['endMs']//FRAME) if is_color(k)]
        assert active and abs(active[0]*FRAME-lo)<=FRAME and abs((active[-1]+1)*FRAME-hi)<=FRAME,(lo,hi,active[:3],active[-3:])
        onset=next(k for k in range(c['cutMs']*48,hi*48) if abs(pcm[k])>500)/48
        assert abs(onset-active[0]*FRAME)<=FRAME
        print(c['turnId'],'Hz',round(hz),'A/V onset delta ms',round(onset-active[0]*FRAME,2))
    hold=plan['states'][1]
    assert hold['endMs']-hold['startMs']==10000
    assert max(map(abs,pcm[(hold['startMs']+50)*48:(hold['endMs']-50)*48]))<100
    print('PASS synthetic four turns, silence, cuts, separate WAV and shared scene')
