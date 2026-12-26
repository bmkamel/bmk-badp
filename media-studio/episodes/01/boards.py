"""Offline EP01 screen assets. Standard library only. No presenter or voice."""
import json, hashlib, re, sys
from pathlib import Path
from html import escape

ROOT=Path(__file__).resolve().parent
PINS={'EP01.md':'7995f8058f06f95b388068bd16377a696c43a3a284254caf1fd5154735a4016d',
      'README.md':'709020771530e8305da33828c009fdc1ef68a712e8bab91bf6f221f71591333a',
      'cues.json':'0c003fdf5b73717481313a7e911fac97bafc82374312a83c112df191abac3b11'}
for name,digest in PINS.items():
    if hashlib.sha256((ROOT/name).read_bytes()).hexdigest()!=digest:
        raise ValueError('Unreviewed source change: '+name)
PACK=json.loads((ROOT/'cues.json').read_text())
T=PACK['turns']
INK='#0c2434'; GREEN='#006f68'; MINT='#80e4c4'; PAPER='#f7f5ec'; GOLD='#ffcb73'; FAINT='#d6e2df'
def rect(x,y,w,h,color,r=0):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{color}"/>'
def text(x,y,s,size,width,color=INK,weight=700):
    s=str(s)
    if not s:return ''
    rtl=bool(re.search('[ء-ي]',s))
    return f'<text data-max="{width}" x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" direction="{"rtl" if rtl else "ltr"}" text-anchor="middle" fill="{color}" xml:lang="{"ar" if rtl else "en"}">{escape(s)}</text>'
def shell(i,ar,en,body,note,state):
    stage={'question':'فكّر أولًا','answer':'مراجعة الحل','hold':'وقت الكتابة','start':'','detail':'','close':''}[state]
    marks=''.join(rect(100+j*27,981,21,8,GREEN if j<i else '#c7d6d3') for j in range(21))
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080" role="img" aria-label="{escape(ar)}">
<style>text{{font-family:"Noto Sans Arabic","DejaVu Sans",sans-serif;font-variant-numeric:tabular-nums}}text[direction=ltr]{{font-family:"DejaVu Sans",sans-serif}}</style>
{rect(0,0,1920,1080,PAPER)}{rect(0,0,1920,14,GREEN)}
<g id="brand-primary">{text(220,109,'BMK Nexus',36,260)}</g>
{rect(370,76,3,38,GREEN)}
<g id="brand-training">{text(570,108,'Career Simulation',33,365,GREEN)}</g>
{text(1585,108,'الحلقة الأولى',34,300,GREEN)}
{rect(1730,57,94,76,INK,12)}{text(1777,108,f'{i:02}',38,86,MINT)}
{rect(96,161,1728,2,'#b9cdc7')}
{text(960,253,ar,66,1720)}
{text(960,333,en.upper(),34,1680,GREEN,600)}
{body}
{rect(96,846,1728,3,GREEN)}
{text(960,925,note,43,1710)}
{marks}{text(990,1000,stage,32,410,GREEN)}
{text(1540,1000,'مثال تدريبي افتراضي' if 10<=i<=19 else 'التقرير المالي',32,540,GREEN,600)}
</svg>'''
def panel(x,w,tag,title,sub,accent=False):
    bg,fg,hi=(INK,PAPER,MINT) if accent else ('#dcece6',INK,GREEN)
    return (rect(x,395,w,383,bg,22)+text(x+w/2,480,tag,34,w-50,hi)+
            text(x+w/2,608,title,58,w-46,fg)+rect(x+w/2-46,649,92,5,hi)+
            text(x+w/2,718,sub,37,w-42,fg,600))
def cards(*rows):
    w=(1728-24*(len(rows)-1))/len(rows)
    return ''.join(panel(1824-w-j*(w+24),w,*row,j==0) for j,row in enumerate(rows))
def lines(rows):
    out=''
    for j,(tag,ar) in enumerate(rows):
        h=420/len(rows); y=375+j*h
        out+=rect(96,y,1728,h-10,'#e0ece6' if j%2==0 else '#ebeee7',13)
        out+=rect(1304,y,520,h-10,INK if j==0 else GREEN,13)
        out+=text(1564,y+h/2+10,tag,40,480,PAPER)+text(698,y+h/2+10,ar,41,1150)
    return out
def ledger(entry):
    sums=[sum(r[k] for r in entry) for k in (1,2)]
    if sums[0]!=sums[1] or not sums[0]:raise ValueError('unbalanced')
    rows=[['الحساب','مدين','دائن']]+entry+[['المجموع',*sums]]
    out=''
    for j,row in enumerate(rows):
        y=370+j*87
        bg,fg=(INK,PAPER) if not j else (GREEN,PAPER) if j==len(rows)-1 else ('#deebe6' if j%2 else '#ebeee7',INK)
        out+=rect(96,y,1728,84,bg,8)
        for x,w,v in zip([1478,882,363],[658,475,470],row):
            out+=text(x,y+57,(f'{v:,}' if v else '—') if isinstance(v,int) else v,41,w,fg)
    return out
def clinic(x,caption,kind):
    out=rect(x,385,848,405,INK,20)
    out+=f'''<g transform="translate({x+231} 424)">
    <path d="M0 128H386" stroke="{MINT}" stroke-width="4"/>
    <path d="M23 115V0H250V115Z M260 115V24H323L365 82V115Z" fill="{PAPER}"/>
    <path d="M271 36H315L343 74H271Z" fill="{GREEN}"/>
    <path d="M54 59H98L113 37L130 84L145 57H213" fill="none" stroke="{GREEN}" stroke-width="9"/>
    <g fill="{INK}" stroke="{MINT}" stroke-width="7"><circle cx="82" cy="112" r="25"/><circle cx="305" cy="112" r="25"/></g></g>'''
    return out+text(x+424,649,caption,48,805,PAPER)+text(x+424,750,kind,38,790,MINT)
def coverage():
    out=rect(96,380,1728,420,INK,20)
    for j in range(12):
        x=1680-178*(j%4);y=463+126*(j//4)
        out+=f'<circle cx="{x}" cy="{y}" r="39" fill="{MINT if j<9 else INK}" stroke="{MINT if j<9 else GOLD}" stroke-width="5"/>'
        out+=text(x,y+12,str(j+1),30,70,INK if j<9 else GOLD)
    return out+text(540,557,'75%',125,680,MINT)+text(540,697,'9 ÷ 12',58,720,PAPER)
def board(b,state):
    i=int(b['id']); q=state=='question'
    def show(ar,en,body,note):
        return shell(i,ar,en,body,note,state)
    if i==1:return show('لمن نكتب التقرير المالي؟','IFRS   /   IPSAS',cards(('BMK Nexus','من السؤال إلى التقرير','سلسلة في المحاسبة والمالية'),('Career Simulation','تدريب عملي','حالات وقيود ومراجعة قرارات')),'للطالب والخريج والمحاسب الممارس')
    if i==2:return show('عيادتان متنقلتان بنفس التكلفة','Two clinics • 120,000 each',clinic(976,'شركة فحوصات','خدمة بمقابل')+clinic(96,'مركز صحة عامة','زيارات مجانية'),'ما الذي حدث؟ ومن يحتاج للمعلومة؟')
    if i==3:return show('قبل المقارنة، حدّد حدود التقرير','Reporting context',lines([('01   /   Entity','من يدخل في حسابات الجهة؟'),('02   /   Basis','ما أساس إعداد القوائم المعتمد؟'),('03   /   Period','ما الفترة التي تغطيها الأرقام؟'),('04   /   Source','ما المستند الذي يؤيد التطبيق؟')]),'الملكية وحدها لا تحسم اختيار المعايير')
    if i==4:return show('كيف نصل للمعالجة المحاسبية؟','Framework • Standard • Evidence',cards(('Framework','الإطار','يفسّر المفاهيم'),('Standard','المعيار','يعالج موضوعًا محددًا'),('Evidence','الوقائع','العقد ودليل الجاهزية')),'اربط الوقائع بنطاق المعيار المنطبق ومتطلباته')
    if i==5:return show('الشركة ومن يوفّر لها الموارد','IFRS • Primary users',cards(('Investor','مستثمر','شراء حصة'),('Lender','مُقرِض','منح تمويل'),('Other creditor','دائن آخر','تمديد مهلة السداد')),'متى تتحصّل المبالغ؟ ومتى يحين السداد؟')
    if i==6:return show('من يقرأ تقرير المركز العام؟','IPSAS • Accountability and decisions',cards(('Service recipients','متلقّو الخدمات','هل وصلت العيادة إلى القرية؟'),('Resource providers','مقدّمو الموارد','كيف استُخدمت الموارد؟')),'تشمل الفئتان ممثليهما أيضًا')
    if i==7:return show('سؤالان للجهتين','Shared questions',cards(('Resources','ما الذي نسيطر عليه؟','موارد متاحة للاستخدام'),('Obligations','ما الذي علينا؟','التزامات ومواعيد سداد')),'ما الذي يخبرنا به مؤشر واحد عن الأداء؟')
    if i==8:return show('كيف نفهم الأصل؟','Asset • Control • Past events',cards(('IFRS','مورد اقتصادي حالي','حقّ يمكن أن يحقق منافع اقتصادية'),('IPSAS','حقّ في قدرة خدمية','أو في توليد منافع اقتصادية أو كليهما')),'السيطرة نتيجة أحداث سابقة، ثم فحص شروط الاعتراف والقياس')
    if i==9:return show('أي مستند تفتح أولًا؟' if q else 'ما الدليل على جاهزية العيادة؟','Document review',lines([('أكتوبر','عرض السعر'),('نوفمبر','أمر الشراء'),('ديسمبر','محضر الاستلام'),('يناير','اختبار الأجهزة')]) if q else lines([('العقد','راجع شروط التسليم وحقوق الرفض'),('الاستلام','طابق المحضر مع تقرير الفحص'),('الجاهزية','تحقّق من توافر الأصل للاستخدام المقصود')]),'هل نختار التاريخ الأقرب للدفع؟' if q else 'افصل سؤال الاعتراف عن سؤال بداية الإهلاك')
    if i==10 and state=='start':return show('تكلفة عيادة واحدة لكل جهة','1 January 2026 • Fictional units',cards(('Cost','120,000','تكلفة العيادة'),('Terms','؟','كيف يتم السداد؟')),'الاستلام والسيطرة والجاهزية في يوم واحد')
    if i==10:return show('تكلفة عيادة واحدة لكل جهة','1 January 2026 • Fictional units',cards(('Cost','120,000','تكلفة العيادة'),('Bank','40,000','سُدّدت فورًا'),('Payable','80,000','بعد ثلاثين يومًا')),'الاستلام والسيطرة والجاهزية في يوم واحد')
    if i==11 and q:return show('كيف تسجّل شراء العيادة؟','Journal exercise',cards(('Cost','120,000','تكلفة العيادة'),('Paid','40,000','خارج من البنك'),('Balance','؟','ما حقّ المورّد؟')),'حدّد الحسابات المدينة والدائنة قبل كشف القيد')
    if i in (11,12,13):
        ar,en,note={11:('قيد الشراء لكل جهة','Purchase • Debit and credit','أثر الشراء على صافي الأصول في لحظة الاستلام يساوي صفرًا'),12:('تسوية الفاتورة بعد ثلاثين يومًا','Settlement • Debit and credit','رصيد الفاتورة صفر بعد السداد'),13:('إهلاك سنة كاملة لكل جهة','120,000 ÷ 5 = 24,000','القيمة الدفترية في نهاية السنة ٩٦٬٠٠٠ وحدة نقدية')}[i]
        return show(ar,en,ledger(b['entry']),note)
    if i==14:return show('اختبر العبارات الثلاث' if q else 'مراجعة أثر العمليات','Review exercise',lines([('١','هل يصبح رصيد الأصل صفرًا بعد السداد؟'),('٢','هل الإهلاك تحويل إلى حساب بنكي؟'),('٣','هل تساوي التكلفة يعني تساوي الأداء؟')]) if q else cards(('Cash paid','120,000','إجمالي النقد الخارج'),('Depreciation','24,000','مصروف السنة'),('Invoice balance','0','المستحق للمورّد')),'فكّر في كل عبارة على حدة' if q else 'الإهلاك لا يحرّك البنك، وتقييم الأداء يحتاج بيانات التشغيل')
    if i==15:return show('الشركة بين الإيراد والتحصيل','1,200 × 80 = 96,000',lines([('الإيراد المفترض','96,000'),('المتحصّل','72,000'),('قبل تقييم خسائر الائتمان','96,000 − 72,000 = 24,000'),('نتيجة النشاط','96,000 − 60,000 − 24,000 = 12,000')]),'نتيجة مبسّطة قبل البنود الأخرى')
    if i==16:return show('متوسط تكلفة الفحص في المركز','Cost per examination',cards(('Expenses','84,000','تشغيل وإهلاك'),('Examinations','900','فحص منفّذ'),('Average','≈ 93.33','وحدة لكل فحص')),'يشمل المتوسط مصروفات المثال المحددة فقط')
    if i==17:return show('هل الفحصان متكافئان؟','Comparable services?',cards(('Company','84,000 ÷ 1,200','الشركة • ٧٠ لكل فحص'),('Public centre','84,000 ÷ 900','المركز • نحو ٩٣٫٣٣ لكل فحص')),'راجع نوع الخدمة ومسافة الرحلة ووقت المتابعة')
    if i==18:return show('تغطية القرى المستهدفة','Villages visited at least once',coverage(),'تسع قرى من اثنتي عشرة، وليس نسبة السكان المستفيدين')
    if i==19:
        sample=state=='answer'
        return show('مذكّرة من ثلاثة أسطر','Decision memo',lines([('حقيقة','٩٠٠ فحص • زيارات لتسع من ١٢ قرية' if sample else 'ما الذي تثبته الأرقام؟'),('حدّ التفسير','لا نعرف عدد الأفراد أو سبب غياب الزيارات' if sample else 'ما الذي لا نستطيع استنتاجه؟'),('خطوة تالية','طابق خطة الرحلات بالتنفيذ وأسباب الإلغاء' if sample else 'ما الدليل المطلوب؟')]),{'question':'ما الذي ستقوله للمدير؟','hold':'عشر ثوانٍ لكتابة المذكرة','answer':'مثال لمذكرة المركز الصحي'}[state])
    if i==20:return show('اقرأ الحروف قبل الرقم','IAS  /  IFRS',lines([('IAS 1','عرض القوائم المالية'),('IAS 2','المخزون'),('IFRS 1','التطبيق لأول مرة'),('IFRS 2','الدفع على أساس الأسهم')]),'راجع تاريخ بداية الفترة واختيار التطبيق المبكر') if state=='start' else show('الانتقال في عرض القوائم','IAS 1  →  IFRS 18',cards(('Annual periods','١ يناير ٢٠٢٧','بداية الفترات السنوية أو بعدها'),('Early application','التطبيق المبكر','مسموح به')),'تحقّق من بداية الفترة ومتطلبات التطبيق لدى الجهة')
    if i==21:return show('الحلقة التالية • قراءة القوائم','Public sector reporting',lines([('IPSAS 1','عرض القوائم المالية'),('IPSAS 2','قوائم التدفقات النقدية')]),'أين نجد العيادة والالتزام وأثر التشغيل؟') if state=='start' else show('تابعونا على','BMK Nexus',cards(('BMK Nexus','من السؤال إلى التقرير','من يستخدم المعلومة؟'),('Career Simulation','تطبيق عملي','ما الدليل المتاح؟')),'الحلقة التالية • قراءة القوائم المالية')
    raise ValueError(i)

def stamp(ms):
    return f'{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02}.{ms%1000:03}'
def captions(t):
    # Group on word boundaries, keep every source token, never span two speakers.
    chunks=[]; line=''
    phrase=t['text']
    for term in ['آي إف آر إس','آي إيه إس','BMK Nexus','بي إم كيه نِكسَس','كارير سيميوليشن']:
        phrase=phrase.replace(term,term.replace(' ','~'))
    for token in phrase.split(' '):
        token=token.replace('~',' ')
        if len(line)+len(token)>35 or len(line.split())+len(token.split())>6:
            chunks.append(line);line=''
        line=(line+' '+token).strip()
    chunks.append(line)
    if len(chunks)%2 and len(chunks[-1].split())==1 and len(chunks[-2].split())>=3:
        a=chunks[-2].split()
        chunks[-1]=' '.join(a[-2:])+' '+chunks[-1];chunks[-2]=' '.join(a[:-2])
    phrases=['\n'.join(chunks[i:i+2]) for i in range(0,len(chunks),2)]
    count=0;start=t['speechMs']
    for j,phrase in enumerate(phrases):
        count+=len(phrase.split())
        end=t['speechMs']+round(t['targetMs']*count/t['words'])
        yield {'id':t['id']+f'-{j+1:02}','turnId':t['id'],'speakerId':t['cue']['speakerId'],
               'startMs':start,'endMs':end,'text':phrase}
        start=end
def schedule(b,turns):
    i=int(b['id']); first=turns[0]
    yield ('question' if i in [9,11,14,19] else 'start',first,'atMs',0)
    if i in [9,14]:yield ('answer',turns[1],'speechMs',0)
    if i==10:yield ('detail',first,'speechMs',round(first['targetMs']*.62))
    if i==11:yield ('answer',first,'speechMs',0)
    if i==19:
        yield ('hold',turns[1],'endSpeech',0)
        yield ('answer',turns[1],'endSpeech',turns[1]['cue']['pauseMs'])
    if i==20:yield ('detail',turns[2],'speechMs',0)
    if i==21:yield ('close',turns[-1],'speechMs',0)
def save(out,name,data):
    (out/name).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def export(out):
    out.mkdir(parents=True,exist_ok=True)
    meta={'episode':PACK['id'],'version':PACK['version'],'timing':'ESTIMATED — no approved voice durations',
          'publicationAllowed':False,'sourceSHA256':PINS,'durationMs':PACK['targetMs']}
    segments=[c for t in T for c in captions(t)]
    save(out,'captions.estimated.json',{**meta,'segments':segments})
    vtt='WEBVTT\n\nNOTE ESTIMATED • NO APPROVED AUDIO\n\n'
    for c in segments:
        vtt+=f"{c['id']}\n{stamp(c['startMs'])} --> {stamp(c['endMs'])}\n<v {c['speakerId']}>{escape(c['text'])}</v>\n\n"
    (out/'captions.estimated.vtt').write_text(vtt,encoding='utf8')
    scenes=[]
    for b in PACK['boards']:
        turns=[t for t in T if t['cue']['boardId']==b['id']]
        for state,t,anchor,offset in schedule(b,turns):
            start=(t['speechMs']+t['targetMs'] if anchor=='endSpeech' else t[anchor])+offset
            name=f"EP01-B{b['id']}-{state}"
            svg=board(b,state)
            (out/(name+'.svg')).write_text(svg,encoding='utf8')
            (out/(name+'.html')).write_text('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>'+name+'</title><style>body{margin:0;background:#0c2434}svg{display:block;width:100vw;height:100vh}</style>'+svg+'</html>',encoding='utf8')
            scenes.append({'id':name,'boardId':b['id'],'state':state,'startMs':start,'turnId':t['id'],
                'anchor':anchor,'offsetMs':offset,'sources':b['sources'],'fields':b['entry'] if state!='question' else None,
                'assets':{ext:name+'.'+ext for ext in ('html','svg')}})
    for i,scene in enumerate(scenes):
        scene['endMs']=scenes[i+1]['startMs'] if i+1<len(scenes) else PACK['targetMs']
    save(out,'scenes.estimated.json',{**meta,'width':1920,'height':1080,'slots':['brand-primary','brand-training'],
        'fonts':['Noto Sans Arabic','DejaVu Sans'],'refs':PACK['refs'],'scenes':scenes})
    return scenes
if __name__=='__main__':
    export(Path(sys.argv[1]))
