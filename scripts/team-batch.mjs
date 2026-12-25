// Each role owns one independently reproducible check, never a release approval.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {admissions} from './roster.mjs';

export const suites=Object.freeze({
 'database-administrator':'d1-sqlite','application-security':'auth-routes','cybersecurity-analyst':'preview-boundary',
 'company-director':'director-assignment','staffing-scout':'hr-staffing','capacity-planner':'quota-admission',
 'skills-assessor':'skill-registry','public-researcher':'discovery-research','tool-evaluator':'model-adapter',
 'competitive-analyst':'competitive-learning','knowledge-curator':'repository-context','product-owner':'discovery-planning',
 'discovery-specialist':'dashboard-opportunity-discovery','technical-writer':'blueprint-inspect','localization-specialist':'locale-engineering',
 'interaction-designer':'chat-versions','design-systems-specialist':'dashboard-task-cards','accessibility-designer':'mobile-send-engineering',
 'solution-architect':'company-orchestration','integration-architect':'agent-protocol','data-architect':'schema',
 'reliability-architect':'provider-failover-d1','implementation-lead':'candidate-pipeline','frontend-engineer':'dashboard-task-engineering',
 'backend-engineer':'api','data-engineer':'d1-run-store','integration-engineer':'engineering-operational-integration',
 'maintenance-engineer':'office-disposition','platform-engineer':'worker','observability-engineer':'virtual-office',
 'build-engineer':'pipeline','efficiency-analyst':'free-model-budget','quality-lead':'test-first-verifier',
 'unit-test-specialist':'policy','integration-test-specialist':'five-integration-groups','browser-qa':'office-control-room',
 'accessibility-auditor':'dashboard-consent-target','performance-qa':'model-queue-schedule','scope-reviewer':'engineering-authorization',
 'release-verifier':'publication-gate','release-readiness-specialist':'pull-request-gate','rollback-verifier':'worker-deployment-recovery',
 'release-observer':'team-release-observation','improvement-analyst':'research-cycle'
});

async function check(role){
 const file='test/'+suites[role]+'.test.mjs';
 // Fixed paths and a clean child environment. No model keys, D1 token or GitHub output channels.
 const {stdout}=await promisify(execFile)(process.execPath,['--test','--test-reporter=tap',file],
  {timeout:45000,env:{PATH:process.env.PATH,LANG:'C.UTF-8',HOME:process.env.RUNNER_TEMP}});
 const n=Number(stdout.match(/^# pass (\d+)$/m)?.[1]);
 if(!n||!/^# fail 0$/m.test(stdout))throw Error('no successful checks');
 return n;
}

export async function runBatch(query,{base,run,execute=check,admitted=admissions()}){
 const route='checks-'+base;
 const queue=admitted.filter(id=>Object.hasOwn(suites,id));
 const results=[];
 // The director workflow serializes batches. Claim only idle, admitted roles and
 // avoid repeating successful work on an unchanged checkout.
 while(queue.length){
  const ids=queue.splice(0,6);
  const claimed=await query(`INSERT INTO agent_activity(role_id,run_id,task,phase,state,route)
   SELECT role_id,?,json_extract(?, '$."' || role_id || '"'),'test','running',?
   FROM agent_roles r WHERE qualified=1 AND role_id IN (SELECT value FROM json_each(?))
   AND EXISTS(SELECT 1 FROM engineering_control WHERE id=1 AND paused=0)
   AND NOT EXISTS(SELECT 1 FROM agent_activity a WHERE a.role_id=r.role_id
    AND a.state='running' AND a.started_at>unixepoch()-2700)
   AND NOT EXISTS(SELECT 1 FROM agent_activity a WHERE a.role_id=r.role_id
    AND a.route=? AND a.state='done')
   RETURNING id,role_id`,run,JSON.stringify(suites),route,JSON.stringify(ids),route);
  const outcomes=await Promise.all(claimed.map(async ({id,role_id})=>{
   try{
    const passed=await execute(role_id);
    if(!Number.isSafeInteger(passed)||passed<1)throw Error('empty');
    return {id,role_id,state:'done',summary:passed+' tests passed · '+base.slice(0,8)};
   }catch{
    console.error('Check failed:',suites[role_id],base);
    return {id,role_id,state:'failed',summary:'Check failed · '+base.slice(0,8)};
   }
  }));
  if(!outcomes.length)continue;
  await query(`UPDATE agent_activity SET state=json_extract(j.value,'$.state'),
    summary=json_extract(j.value,'$.summary'),ended_at=unixepoch()
   FROM json_each(?) j WHERE agent_activity.id=json_extract(j.value,'$.id')
   AND run_id=? AND route=? AND state='running'`,JSON.stringify(outcomes),run,route);
  results.push(...outcomes);
 }
 return results;
}
