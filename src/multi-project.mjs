// Multi-project registry (owner order 2026-12-25): BADP develops itself and,
// after a read-only pilot and explicit owner permission grants, the private
// CareerSimulation and Nexus repositories. Isolation is structural: every
// task, quota slice, evidence row and GitHub App installation is scoped to
// exactly one project id, and cross-project references are rejected, never
// silently retargeted. Expansion freezes on the two product repos are data,
// not comments: intake refuses new-scope work while a freeze is on.
const freeze=(o)=>Object.freeze(o);
export const projectRegistry=freeze([
 freeze({id:'badp',repo:'bmkamel/bmk-badp',visibility:'public',mode:'autonomous',
  freeze:{expansion:false,reason:null},
  app:{name:'BMK BADP Engineering',installation:'installed',
   permissions:freeze({contents:'write',pull_requests:'write',issues:'write',actions:'write',workflows:'write',metadata:'read'})},
  gates:freeze(['locked_test_red_on_base','independent_review','quorum_2','ci_green_exact_head','auto_merge']),
  quotaShare:0.5}),
 freeze({id:'careersimulation',repo:'bmkamel/ai-workplace',visibility:'private',mode:'read_only_pilot',
  freeze:{expansion:true,reason:'closure_before_expansion_2026-12-21'},
  app:{name:'BMK BADP Engineering',installation:'owner_grant_required',
   permissions:freeze({contents:'read',pull_requests:'read',issues:'read',actions:'read',metadata:'read'})},
  gates:freeze(['locked_test_red_on_base','independent_review','quorum_2','ci_green_exact_head','owner_merge_until_proof']),
  quotaShare:0.25}),
 freeze({id:'nexus',repo:'bmkamel/bmk-smart-erp',visibility:'private',mode:'read_only_pilot',
  freeze:{expansion:true,reason:'closure_before_expansion_2026-12-21'},
  app:{name:'BMK BADP Engineering',installation:'owner_grant_required',
   permissions:freeze({contents:'read',pull_requests:'read',issues:'read',actions:'read',metadata:'read'})},
  gates:freeze(['locked_test_red_on_base','independent_review','quorum_2','ci_green_exact_head','owner_merge_until_proof']),
  quotaShare:0.25}),
]);
export const projectById=id=>projectRegistry.find(p=>p.id===id)??null;
// Least privilege per phase: pilot reads only; the one-PR proof adds branch
// contents + pull-request write on that single repo, never workflows/admin.
export function permissionsFor(projectId,phase){
 const p=projectById(projectId);if(!p)return null;
 if(phase==='read_only_pilot')return freeze({contents:'read',pull_requests:'read',issues:'read',actions:'read',metadata:'read'});
 if(phase==='one_pr_proof'&&p.id!=='badp')return freeze({contents:'write',pull_requests:'write',issues:'read',actions:'read',metadata:'read'});
 if(phase==='autonomous'&&p.mode==='autonomous')return p.app.permissions;
 return null;
}
const kinds=freeze(['closure_fix','test_acceptance','docs_state','security_fix','new_feature','new_stage']);
// Task intake: one project, freeze-respecting, no cross-project leakage.
export function validateIntake(task){
 if(!task||typeof task!=='object')return freeze({ok:false,reason:'invalid_task'});
 const p=projectById(task.projectId);
 if(!p)return freeze({ok:false,reason:'unknown_project'});
 if(task.repo&&task.repo!==p.repo)return freeze({ok:false,reason:'cross_project_leakage'});
 if(!kinds.includes(task.kind))return freeze({ok:false,reason:'unknown_kind'});
 if(p.freeze.expansion&&['new_feature','new_stage'].includes(task.kind))
  return freeze({ok:false,reason:'expansion_frozen',freezeReason:p.freeze.reason});
 if(typeof task.title!=='string'||!task.title.trim())return freeze({ok:false,reason:'missing_title'});
 if(!Array.isArray(task.allowedPaths)||!task.allowedPaths.length||
    task.allowedPaths.some(x=>typeof x!=='string'||x.startsWith('/')||x.includes('..')))
  return freeze({ok:false,reason:'invalid_paths'});
 return freeze({ok:true,project:p.id,repo:p.repo,mode:p.mode,
  isolationKey:p.id+':'+task.title.trim().toLowerCase().replace(/[^a-z0-9]+/gu,'-').slice(0,60),
  gates:p.gates,quotaShare:p.quotaShare});
}
// Free-quota routing: fixed shares, a project may borrow only idle share and
// never another project's reserve; unknown spend stays conservative.
export function quotaSlice(projectId,spentRatio){
 const p=projectById(projectId);if(!p)return null;
 const spent=Number.isFinite(spentRatio)?Math.min(1,Math.max(0,spentRatio)):1;
 return freeze({project:p.id,share:p.quotaShare,spentRatio:spent,
  allowed:spent<p.quotaShare,borrowIdleOnly:true,paidFallback:false});
}
// Evidence dashboard projection: counts only rows carrying this project id;
// foreign rows are reported as leakage, never merged into totals.
export function projectEvidence(projectId,rows=[]){
 const p=projectById(projectId);if(!p)return null;
 const mine=(Array.isArray(rows)?rows:[]).filter(r=>r?.projectId===p.id);
 const foreign=(Array.isArray(rows)?rows:[]).filter(r=>r?.projectId&&r.projectId!==p.id).length;
 const count=s=>mine.filter(r=>r.state===s).length;
 return freeze({project:p.id,repo:p.repo,mode:p.mode,freeze:p.freeze.expansion,
  installation:p.app.installation,total:mine.length,merged:count('merged'),
  openPr:count('pr_open'),blocked:count('blocked'),foreignRowsExcluded:foreign,
  proof:p.id==='badp'?'bot_publications_daily':'pending_read_only_pilot_then_one_bot_pr'});
}
export function multiProjectDashboard(rows=[]){
 return freeze({projects:freeze(projectRegistry.map(p=>projectEvidence(p.id,rows))),
  ownerPermissionsNeeded:freeze(projectRegistry.filter(p=>p.app.installation==='owner_grant_required')
   .map(p=>freeze({project:p.id,repo:p.repo,
    grant:'Install BMK BADP Engineering GitHub App on this repository only (read-only pilot first)'})))});
}
export function multiProjectSection(lang='en',rows=[]){
 const ar=lang==='ar',d=multiProjectDashboard(rows);
 const t=(en,arText)=>ar?arText:en;
 const items=d.projects.map(p=>`<li><strong>${p.repo}</strong> — ${p.mode}`+
  `${p.freeze?' · '+t('expansion frozen','التوسع مجمّد'):''} · ${t('merged','مدمج')}: ${p.merged} · ${t('blocked','متعثر')}: ${p.blocked}</li>`).join('');
 return `<section dir="${ar?'rtl':'ltr'}"><h2>${t('Multi-project development','التطوير متعدد المشاريع')}</h2><ul>${items}</ul>`+
  `<p>${t('Private repos start read-only; one real bot PR proof follows owner App grants. No cross-project leakage.',
           'المستودعات الخاصة تبدأ قراءة فقط؛ وإثبات PR بوت حقيقي واحد يلي منح صلاحيات التطبيق. لا تسرب بين المشاريع.')}</p></section>`;
}
