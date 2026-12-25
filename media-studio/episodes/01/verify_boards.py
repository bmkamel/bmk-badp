"""Render offline, validate both forms, then write private delivery archive."""
import os,sys,json,itertools,zipfile
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from boards import export,T,PACK,ROOT

out=Path(sys.argv[1]).resolve()
scenes=export(out)
assert len(scenes)==29 and len(set(s['id'] for s in scenes))==29
assert [b for b,_ in itertools.groupby(s['boardId'] for s in scenes)]==[f'{i:02}' for i in range(1,22)]
assert scenes[0]['startMs']==0 and scenes[-1]['endMs']==PACK['targetMs']
assert all(x['startMs']<x['endMs']==y['startMs'] for x,y in zip(scenes,scenes[1:]))
for bid,minms in [('09',5000),('11',6000),('14',5000),('19',10000)]:
    group=[s for s in scenes if s['boardId']==bid]
    assert group[0]['state']=='question' and group[-1]['state']=='answer'
    assert group[-2]['endMs']-group[-2]['startMs']>=minms
    assert not group[0]['fields']
    xml=(out/group[0]['assets']['svg']).read_text()
    assert all(x not in xml for x in ['80,000','رصيد الفاتورة','شروط التسليم','24,000','تسعمائة فحص'])
for b in PACK['boards']:
    if b['entry']:
        assert sum(row[1]-row[2] for row in b['entry'])==0
        file=[s for s in scenes if s['boardId']==b['id']][-1]['assets']['svg']
        xml=(out/file).read_text()
        for row in b['entry']:
            assert row[0] in xml and f'>{max(row[1:]):,}<' in xml
assert 120000-40000==80000 and 120000/5==24000 and 120000-24000==96000
assert 1200*80==96000 and 96000-72000==24000 and 96000-60000-24000==12000
assert 84000/1200==70 and round(84000/900,2)==93.33 and 9/12==.75
segments=json.loads((out/'captions.estimated.json').read_text())['segments']
assert all(x['startMs']<x['endMs']<=y['startMs'] for x,y in zip(segments,segments[1:]))
for t in T:
    sub=[c for c in segments if c['turnId']==t['id']]
    assert all(c['speakerId']==t['cue']['speakerId'] for c in sub)
    assert ' '.join(c['text'].replace('\n',' ') for c in sub)==t['text']
    assert sub[0]['startMs']==t['speechMs'] and sub[-1]['endMs']==t['speechMs']+t['targetMs']
assert len(T)==66 and len(segments)>0
assert all(0<s['endMs']-s['startMs']<=8000 and len(s['text'].splitlines())<=2 for s in segments)
assert sum(s['speakerId']=='expert' for s in segments)>0
assert all(s['id']+'\n' in (out/'captions.estimated.vtt').read_text() for s in segments)
print('Caption segments',len(segments),'shortest ms',min(s['endMs']-s['startMs'] for s in segments))
check="""()=>{
 const issues=[],boxes=[]
 for(const e of document.querySelectorAll('text')){
   const b=e.getBoundingClientRect(),w=e.getComputedTextLength(),s=e.textContent
   if(!w||w>Number(e.dataset.max)+1||b.left<40||b.right>1880||b.top<20||b.bottom>1060)issues.push([s,Math.round(w),e.dataset.max])
   if(/[ء-ي]/.test(s)&&getComputedStyle(e).direction!=='rtl')issues.push(['rtl',s])
   if(/[0-9]/.test(s)&&getComputedStyle(e).direction!=='ltr')issues.push(['ltr',s])
   for(const [other,o] of boxes)if(Math.min(b.right,o.right)-Math.max(b.left,o.left)>2&&Math.min(b.bottom,o.bottom)-Math.max(b.top,o.top)>3)issues.push([s,other,'overlap'])
   boxes.push([s,b])
 }
 if(!boxes.length||document.documentElement.scrollWidth>1920||document.documentElement.scrollHeight>1080)issues.push(['viewport'])
 return issues
}"""
errors=set()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ['CHROMIUM'])
    page=browser.new_page(viewport={'width':1920,'height':1080},device_scale_factor=1)
    page.context.set_offline(True)
    for scene in scenes:
        for ext in ['html','svg']:
            page.goto((out/scene['assets'][ext]).as_uri())
            page.evaluate('document.fonts.ready')
            for issue in page.evaluate(check):errors.add((scene['boardId'],*issue))
            if ext=='html':html_pixels=page.screenshot()
            else:assert page.screenshot()==html_pixels,scene['id']
        png=out/(scene['id']+'.png')
        png.write_bytes(html_pixels)
        with Image.open(png) as im:assert im.size==(1920,1080)
    browser.close()
for e in sorted(errors):print(e)
sheet=Image.new('RGB',(3*656+16,7*376+16),'#132939')
for i in range(21):
    choice=[s for s in scenes if int(s['boardId'])==i+1]
    s=choice[0] if i>=19 else choice[-1]
    with Image.open(out/(s['id']+'.png')) as im:
        sheet.paste(im.resize((640,360),Image.Resampling.LANCZOS),(16+656*(i%3),16+376*(i//3)))
sheet.save(out/'EP01-contact.png')
assert not errors,len(errors)
manifest=json.loads((out/'scenes.estimated.json').read_text())
for s in manifest['scenes']:s['assets']['png']=s['id']+'.png'
(out/'scenes.estimated.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
with zipfile.ZipFile(out.parent/'BMK-Nexus-EP01-boards.zip','w',zipfile.ZIP_DEFLATED) as archive:
    for name in ['EP01-contact.png','scenes.estimated.json','captions.estimated.json','captions.estimated.vtt']+[n for s in manifest['scenes'] for n in s['assets'].values()]:
        archive.write(out/name,name)
    archive.write(ROOT/'BOARDS.md','BOARDS.md')
print('PASS 21 boards, 29 states, 58 browser layouts, 66 dialogue turns')
