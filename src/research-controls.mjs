// Only these exact, locally reviewed transformations have qualified verifiers.
// External findings can identify a gap but cannot supply selectors or code.
export const controls=[
 ['engineering-mode','.request-type{display:flex;flex-wrap:wrap;align-items:center;gap:6px}'],
 ['dashboard-theme','.subtitle{max-width:58ch}'],
 ['engineering-filter','.project-filters{display:grid;gap:10px}.project-filters label:first-child{display:grid;gap:4px}'],
 ['workspace-link','.brand{display:flex;align-items:center;gap:10px;color:var(--ink);text-decoration:none;white-space:nowrap}',
  '.topbar .brand','<a class="brand" href="#workspace">'],
 ['evidence-summary','#engineering-discovery{font-size:.875rem}',
  '#engineering-discovery summary',"details.append(node('summary',t('Evidence excerpt','مقتطف الدليل')))"],
 ['evidence-links','#engineering-error{color:var(--failure)}',
  '#engineering-inspection a, #engineering-discovery a, #history article a',"t('Open result', 'فتح النتيجة')"]
].map(([id,anchor,selector='#'+id,marker='<select id="'+id+'"'],i)=>{
 const rule=selector+(id==='evidence-links'?' { display: inline-flex; align-items: center; min-height: 44px; }':' { min-height: 44px; }');
 const requirement=id.replace(/^dashboard-/,'')+'-touch';
 const present=s=>s.includes(marker)&&
  (id!=='evidence-links'||(s.includes("t('View logs','عرض السجل')")&&s.includes("t('Open discovery run','فتح تشغيل الاكتشاف')")))&&(id!=='evidence-summary'||s.includes('<div id="engineering-discovery">'));
 return Object.freeze({id,selector,anchor,rule,requirement,kind:'dashboard-'+requirement,priority:10+i,
  missing:s=>present(s)&&s.split(anchor+'\n').length===2&&!s.includes(selector+' {')&&!s.includes(selector+'{'),
  check:s=>present(s)&&s.split(anchor+'\n'+rule+'\n').length===2});
});
export const controlContracts=Object.fromEntries(controls.map(c=>[c.kind,Object.freeze({
 requirement:c.requirement,priority:c.priority,files:Object.freeze(['preview/chat-page.mjs']),
 goal:'Append exactly this CSS line after the anchor: '+c.rule,
 checks:Object.freeze([['preview/chat-page.mjs',c.check]])
})]));
