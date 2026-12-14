// Trusted local scope for research-originated shadow candidates. A baseline
// pass opens a preparation lane only, not authority to publish or deploy.
const plans=new Map([
 ['benchmark-version history',{id:'research-version-history',title:'Version history comparison',objective:'Add a read-only comparison of two existing preview versions without changing or deleting either original.',allowedPaths:['preview/chat-page.mjs'],acceptance:['Existing version lineage remains visible.','A comparison is explicit and preserves the original versions.','Missing versions have a clear unavailable state.'],risk:'low',searchTerms:['task.versionOf','version-of','togglePreview']}],
 ['benchmark-observability',{id:'research-observability',title:'Assignment evidence correlation',objective:'Improve read-only correlation of assignment and release evidence in the office state.',allowedPaths:['preview/office-state.mjs'],acceptance:['An assignment exposes its existing run and release evidence consistently.','Missing evidence is explicitly distinguishable from verified delivery.','No access or state mutation is added.'],risk:'low',searchTerms:['buildAssignments','const evidence =','shipped:']}],
 ['benchmark-visual edits',{id:'research-visual-edit-feedback',title:'Bounded edit feedback',objective:'Improve the feedback for bounded preview editing without widening the editor or sandbox permissions.',allowedPaths:['preview/chat-page.mjs'],acceptance:['The edit state is explicit on success and rejection.','The original preview remains unchanged.','Arabic and English labels are present.'],risk:'low',searchTerms:['workspace-edit-form','workspace-edit-status','workspace-edit-send']}]
]);
export function researchShadowPlans({base,findings,availablePaths=[]}={}){
 if(!/^[a-f0-9]{40}$/.test(base??'')||!findings||!Array.isArray(findings.proposals))return [];
 const outcomes=findings.goals?.qualificationWork?.outcomes;
 if(!Array.isArray(outcomes))return [];
 const eligible=[];
 for(const p of findings.proposals){
  if(p.decision!=='qualification_required'||p.contract)continue;
  const plan=plans.get(p.gap);
  if(!plan||!plan.allowedPaths.every(path=>availablePaths.includes(path)))continue;
  if(!outcomes.some(o=>o.gap===p.gap&&o.base===base&&o.state==='baseline_passed'&&o.executionAuthorized===false&&o.reviewStatus==='required'))continue;
  eligible.push({gap:p.gap,priority:Number.isFinite(p.priority)?p.priority:99,plan:structuredClone(plan)});
 }
 return eligible.sort((a,b)=>a.priority-b.priority||a.gap.localeCompare(b.gap));
}
export async function claimResearchShadow(statement,{base,run,availablePaths,qualified}){
 if(!/^[a-f0-9]{40}$/.test(base)||!/^\d+$/.test(run??''))throw Error('invalid_shadow_identity');
 const roles=['company-director','product-owner','frontend-engineer','unit-test-specialist','quality-lead','scope-reviewer'];
 if(!roles.every(id=>qualified.includes(id)))return null;
 const active=await statement("SELECT role_id FROM agent_roles WHERE qualified=1");
 const liveQualified=qualified.filter(id=>active.results.some(r=>r.role_id===id));
 if(!roles.every(id=>liveQualified.includes(id)))return null;
 // Consider only current-revision completed research, never a stale proposal.
 const rows=await statement("SELECT findings FROM research_cycles WHERE base_sha=? AND outcome IN ('research-only','assigned','implemented','deployed') ORDER BY started DESC LIMIT 20",base);
 const candidates=new Map();
 for(const row of rows.results){
  let findings;try{findings=JSON.parse(row.findings);}catch{continue;}
  for(const p of researchShadowPlans({base,findings,availablePaths}))if(!candidates.has(p.gap))candidates.set(p.gap,p);
 }
 for(const item of [...candidates.values()].sort((a,b)=>a.priority-b.priority||a.gap.localeCompare(b.gap))){
  const result=await statement(`INSERT INTO agent_activity(role_id,run_id,task,phase,state,route,summary)
   SELECT 'company-director',?,?,'plan','done',?,'Dispatched bounded research candidate for offline verification'
   WHERE EXISTS(SELECT 1 FROM engineering_control WHERE id=1 AND paused=0)
   AND EXISTS(SELECT 1 FROM research_proposals WHERE gap=? AND base_sha=? AND decision='qualification_required')
   AND NOT EXISTS(SELECT 1 FROM agent_activity WHERE role_id='company-director' AND route=? AND task=?)
   RETURNING id`,run,item.gap,'shadow-'+base,item.gap,base,'shadow-'+base,item.gap);
  if(result.results.length===1)return {...item,qualified:liveQualified};
 }
 return null;
}
