import {routineRequest} from '../preview/office-disposition.mjs';
import {dashboardTaskContract,verifyDashboardCandidate} from '../src/dashboard-task-engineering.mjs';

// Check only registered contracts on the trusted checkout, never paths supplied by intake.
export async function verifyOpenKinds(query,read){
 const rows=await query(`SELECT kind FROM engineering_model_tasks WHERE owner=? AND
  (status='blocked' OR (status='paused' AND reason LIKE 'handed_to_director:%'))
  UNION SELECT kind FROM director_assignments WHERE status='blocked'`,'293351277');
 const verified=[];
 const cache=new Map();
 for(const {kind} of rows){
  if(!/^dashboard-[a-z-]+$/.test(kind))continue;
  const contract=dashboardTaskContract(kind);
  if(!contract)continue;
  for(const path of contract.files)if(!cache.has(path))cache.set(path,read(path));
  if(verifyDashboardCandidate(kind,Object.fromEntries(cache)))verified.push(kind);
 }
 return verified;
}

export async function inspectRoutine(query,run,verifiedKinds,proposalCount){
 const owner='293351277';
 const rows=await query("SELECT id,command FROM engineering_intake WHERE owner=? AND status='needs_scope' ORDER BY requested_at LIMIT 200",owner);
 const results={
  development:'Research reviewed '+proposalCount+' proposals. Execution requires an eligible contract.',
  diagnosis:'Current source passed '+verifiedKinds.length+' previously blocked dashboard contracts. Failed attempts remain in history.',
  coordination:'Coordination reviewed by the General Manager. System pause unchanged. Use the pause control for an emergency stop.'
 };
 let count=0;
 for(const {id,command} of rows){
  const type=routineRequest(command);
  if(!type)continue;
  const changed=await query(`UPDATE engineering_intake SET status='inspected',run_id=?,summary=?
   WHERE id=? AND owner=? AND status='needs_scope' AND command=? AND EXISTS
   (SELECT 1 FROM engineering_control WHERE id=1 AND paused=0) RETURNING id`,
   run,JSON.stringify(['company-director',results[type]]),id,owner,command);
  count+=changed.length;
 }
 return count;
}
