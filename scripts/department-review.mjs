import {requireLeadershipDecision,reportsTo,departmentDecision,leadership} from '../src/company-leadership.mjs';
import {companyRoster} from '../src/company-roster.mjs';
import {validateD1,checkSourcePrivacy,checkRoleBoundary} from '../src/specialist-checks.mjs';
import {projectContext} from '../preview/project-reader.mjs';
import {indexProject} from './build-project-index.mjs';
import {admissions} from './roster.mjs';

// Each appointment lasts for the reviewed workload. Ending one preserves the
// qualification and activity trail. No decision here writes the admission ledger.
export function staffReview({ledger,qualified,previous=[],requests=[]}){
 const valid=new Set(admissions(ledger).filter(id=>qualified.includes(id)));
 const hr='staffing-scout';
 for(const id of [hr,'skills-assessor'])if(!valid.has(id))throw Error('staffing_reviewer_missing');
 requireLeadershipDecision('staffing-scout','staff-qualified-sandbox-role');
 // The reviewed ledger plus independent assessor is the qualification evidence.
 // HR allocates already-qualified staff; no GM approval or self-qualification.
 const known=new Map(companyRoster.map(r=>[r.id,r]));
 const appointed=[],held=[],released=[];
 const seen=new Set();
 for(const request of requests){
  const role=known.get(request.id);
  const manager=role&&reportsTo(role);
  if(!role||!valid.has(request.id)||!valid.has(manager)||request.id===manager){
   held.push({id:request.id,reason:'missing_qualification_or_manager'});continue;
  }
  requireLeadershipDecision(manager,'coordinate-specialists');
  if(seen.has(request.work)){held.push({id:request.id,reason:'duplicate_assignment'});continue;}
  departmentDecision({actor:manager,roles:[role]});
  requireLeadershipDecision(hr,'appoint-qualified-specialist');
  seen.add(request.work);
  appointed.push({id:role.id,manager,work:request.work,evidence:ledger.roles[role.id].run});
 }
 for(const prior of previous){
  if(appointed.some(a=>a.work===prior.work&&a.id===prior.id))continue;
  requireLeadershipDecision(hr,'release-surplus-assignment');
  released.push({id:prior.id,work:prior.work,reason:valid.has(prior.id)?'work_ended':'qualification_withdrawn'});
 }
 return {approvedBy:hr,assessor:'skills-assessor',appointed,held,released};
}

export async function departmentReview({query,base,read,activity,proposals}){
 const ledger=JSON.parse(read('config/qualified-roles.json'));
 const qualified=(await query('SELECT role_id FROM agent_roles WHERE qualified=1')).map(row=>row.role_id);
 const last=await query("SELECT json_extract(findings,'$.goals.staffing.appointed') prior FROM research_cycles WHERE json_type(findings,'$.goals.staffing.appointed')='array' ORDER BY started DESC LIMIT 1");
 const requests=[
  {id:'database-administrator',work:'D1 migration integrity'},
  {id:'application-security',work:'Project source privacy'},
  {id:'cybersecurity-analyst',work:'Role permission audit'}
 ];
 const staffing=staffReview({ledger,qualified,previous:JSON.parse(last[0]?.prior??'[]'),requests});
 const index=indexProject(base,read);
 const checks={
  'database-administrator':async()=>validateD1()&&(await query("SELECT name FROM sqlite_master WHERE type='index' AND name='team_request_state'")).length===1,
  'application-security':async()=>checkSourcePrivacy()&&!index.files.some(f=>/auth|credential|secret/i.test(f.path))&&
   !projectContext(base,'/read preview/auth.mjs','application-security','en',index).reply.includes(base),
  'cybersecurity-analyst':async()=>checkRoleBoundary()&&qualified.every(id=>Object.hasOwn(ledger.roles,id))
 };
 await activity('staffing-scout','plan','Staffing review',staffing.appointed.length+' assigned, '+staffing.held.length+' held, '+staffing.released.length+' released');
 await activity('skills-assessor','verify','Role evidence','Compared reviewed qualification records with D1 for '+requests.length+' specialist positions');
 // At most three independent, read-only checks. No provider or write credentials are delegated.
 const outcomes=await Promise.all(staffing.appointed.map(async a=>{
  const passed=await checks[a.id]();
  await activity(a.id,'verify',a.work,(passed?'Passed':'Failed')+' at '+base+' → '+a.manager,passed?'done':'failed');
  return {id:a.id,passed};
 }));
 staffing.outcomes=outcomes;
 // Durable per-cycle departmental progress reports, not approval requests.
 staffing.reports=[...new Set(staffing.appointed.map(a=>a.manager))].map(manager=>{
  requireLeadershipDecision(manager,'report-department-progress');
  const assigned=staffing.appointed.filter(a=>a.manager===manager);
  const passed=outcomes.filter(o=>o.passed&&assigned.some(a=>a.id===o.id)).length;
  return {manager,reportTo:leadership[manager].reportsTo,assigned:assigned.length,passed,failed:assigned.length-passed,base};
 });
 for(const report of staffing.reports)await activity(report.manager,'plan','Department progress',report.passed+'/'+report.assigned+' independent checks passed; report to '+report.reportTo);
 if(qualified.includes('competitive-analyst')&&ledger.roles['competitive-analyst']){
  requireLeadershipDecision('competitive-analyst','rank-gaps');
  proposals.sort((a,b)=>a.priority-b.priority);
  await activity('competitive-analyst','research','Benchmark review','Ranked '+proposals.length+' proposals for product and technical review');
 }
 return staffing;
}
