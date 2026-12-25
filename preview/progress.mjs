import {reliabilityMetrics,lessonPromptBlock} from '../src/reliability.mjs';
import {knownBotPublications} from '../src/progress-data.mjs';
import {growthReport,eventsFromEvidence} from '../src/growth-report.mjs';
import {multiProjectDashboard,multiProjectSection} from '../src/multi-project.mjs';
import {newProjectDashboard,newProjectSection} from '../src/new-project.mjs';

// Visible progress: merged bot work, funnel, cycle time, stalls, lessons.
// Read-only GET, authenticated by the worker route. D1 economy: three
// bounded queries behind the same 60s per-revision cache as the office;
// a missing 0027 table reads as empty and the proven seed still shows.
let cache=null;const dbIds=new WeakMap();let dbSeq=0;
export async function progressData(env={}){
 const db=env.ENGINE_DB;
 if(db&&!dbIds.has(db))dbIds.set(db,++dbSeq);
 const key=env.SOURCE_SHA?env.SOURCE_SHA+'|'+(db?dbIds.get(db):'none'):null;
 if(key&&cache&&cache.key===key&&Date.now()-cache.at<60000)return {...cache.data,cached:true};
 const all=async(sql,...p)=>{try{return (await db.prepare(sql).bind(...p).all()).results??[];}catch{return[];}};
 const [attempts,publications,lessons]=db?await Promise.all([
  all(`SELECT task,state,summary,run_id,started_at,ended_at FROM agent_activity
       WHERE role_id='company-director' AND phase='plan' ORDER BY started_at DESC,id DESC LIMIT 300`),
  all(`SELECT pr,merge_sha,gap,contract,title,merged_at,deployed_at FROM bot_publications
       ORDER BY COALESCE(deployed_at,merged_at) DESC,pr DESC LIMIT 50`),
  all(`SELECT category,task_type,occurrences FROM reliability_lessons
       ORDER BY occurrences DESC,category LIMIT 10`),
 ]):[[],[],[]];
 const metrics=reliabilityMetrics({attempts,publications:[...publications,...knownBotPublications]});
 // Growth evidence (child-growth vision): learning loop + curriculum +
 // daily value composed from merged bot publications and recorded attempts.
 // Seed rows carry gap so feature work is valued; DB rows replace by PR in
 // the changelog, and dedupe here by PR so seed+DB never double-count.
 const seen=new Set();const pubs=[];
 for(const p of [...publications,...knownBotPublications]){
  if(p?.pr!=null){if(seen.has(p.pr))continue;seen.add(p.pr);}pubs.push(p);}
 const growth=growthReport(eventsFromEvidence({publications:pubs,attempts}));
 const data={...metrics,growth,multiProject:multiProjectDashboard(),newProject:newProjectDashboard(),lessons:lessons.map(l=>({category:l.category,type:l.task_type,occurrences:Number(l.occurrences)||1})),
  lessonPrompt:lessonPromptBlock(lessons),sourceSha:env.SOURCE_SHA??null};
 if(key)cache={key,at:Date.now(),data};
 return data;
}
export async function progressRoute(request,env,headers){
 if(request.method!=='GET')return Response.json({error:'method_not_allowed'},{headers,status:405});
 return Response.json(await progressData(env),{headers});
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export async function progressPage(env={},lang='en'){
 const d=await progressData(env),ar=lang==='ar';
 const t=(en,arText)=>ar?arText:en;
 const when=ts=>ts?new Date(ts*1000).toISOString().slice(0,16).replace('T',' ')+' UTC':t('date not recorded','التاريخ غير مسجل');
 const rows=d.changelog.map(e=>`<li><a href="${esc(e.url)}">${esc(e.title)}</a> <small>${when(e.deployedAt??e.mergedAt)} · ${e.verified?t('deployed/verified','منشور/متحقق'):t('merged','مدمج')}</small></li>`).join('');
 const stalls=d.stalls.length?d.stalls.map(s=>`<li><strong>${esc(s.kind)}</strong> — ${esc(s.detail)}</li>`).join(''):`<li>${t('No stall detected in the sampled window.','لا توقف مكتشف في النافذة المقاسة.')}</li>`;
 const types=Object.values(d.benchmark.byType).filter(x=>x.attempts||x.status!=='no_evidence')
  .map(x=>`<tr><td>${esc(x.type)}</td><td>${x.succeeded}/${x.attempts}</td><td>${x.successPercent}%</td><td>${esc(x.status)}</td></tr>`).join('');
 return `<!doctype html><html lang="${ar?'ar':'en'}" dir="${ar?'rtl':'ltr'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>BADP — ${t('Progress & reliability','التقدم والاعتمادية')}</title>
<style>body{margin:0;font:16px system-ui;background:#0b1220;color:#e6edf7}main{max-width:900px;margin:auto;padding:24px}a{color:#7dd3fc}section{border:1px solid #334155;border-radius:16px;padding:18px;margin:16px 0}table{border-collapse:collapse}td,th{padding:6px 12px;border-bottom:1px solid #334155;text-align:start}small{color:#94a3b8}</style>
<main><h1>${t('Real progress, every open','تقدم حقيقي عند كل فتح')}</h1>
<p>${t('Merged bot publications only — not dashboard counters.','منشورات البوت المدمجة فقط — ليست عدّادات لوحة.')} <a href="/dashboard/office${ar?'?lang=ar':''}">${t('Office','المكتب')}</a> · <a href="/api/progress">/api/progress</a></p>
<section><h2>${t('Progress changelog','سجل التقدم')}</h2><ul>${rows||`<li>${t('Nothing merged yet.','لا شيء مدمج بعد.')}</li>`}</ul></section>
<section><h2>${t('Daily growth evidence','أدلة النمو اليومي')}</h2>
<p>${t('Verdict','الحكم')}: ${esc(d.growth?.verdict??'no_evidence')} · ${t('Merged bot publications','منشورات البوت المدمجة')}: ${d.growth?.value?.publications??0} · ${t('Daily value','القيمة اليومية')}: ${d.growth?.value?.value??0}/${d.growth?.value?.target??'—'} · ${t('Curriculum','المنهج')}: L${d.growth?.curriculum?.level??1} · ${t('Sustained days','أيام مستدامة')}: ${d.growth?.growth?.sustainedDays??0} · ${t('Next focus','التركيز التالي')}: ${esc(d.growth?.nextFocus??'collect_first_evidence')}</p>
<ul>${(d.growth?.lines??[]).map(l=>`<li>${esc(l)}</li>`).join('')}</ul></section>
${newProjectSection(ar?'ar':'en')}
${multiProjectSection(ar?'ar':'en')}
<section><h2>${t('Reliability funnel','قمع الاعتمادية')}</h2>
<p>${t('Claimed','المُطالب بها')}: ${d.funnel.claimed} · ${t('Terminal','المنتهية')}: ${d.funnel.terminal} · handoff_ready: ${d.funnel.handoffReady} (${d.funnel.terminalSuccessPercent}%) · ${t('Merged/deployed','مدمج/منشور')}: ${d.funnel.mergedOrDeployed}</p>
<p>${t('Cycle time median / p90 (seconds)','زمن الدورة الوسيط / p90 (ثانية)')}: ${d.cycleTimeSeconds.median??'—'} / ${d.cycleTimeSeconds.p90??'—'} (${d.cycleTimeSeconds.samples} ${t('samples','عينة')})</p>
<p>${t('Last activity','آخر نشاط')}: ${when(d.lastActivityAt)} · ${t('Last shipment','آخر شحن')}: ${when(d.lastShippedAt)}${d.topRejection?` · ${t('Top rejection','أعلى سبب رفض')}: ${esc(d.topRejection.category)} ×${d.topRejection.count}`:''}</p>
<h3>${t('Stall detection','كشف التوقف')}</h3><ul>${stalls}</ul></section>
<section><h2>${t('Benchmark by task type','المقياس حسب نوع المهمة')}</h2><table><tr><th>${t('Type','النوع')}</th><th>${t('Success','النجاح')}</th><th>%</th><th>${t('Status','الحالة')}</th></tr>${types}</table></section>
</main></html>`;
}
