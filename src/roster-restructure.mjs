import {companyRoster} from './company-roster.mjs';

// Roster restructure (owner direction 2026-12-15): keep only essential roles
// active for the autonomous loop. The 44-role registry stays intact for
// history/DB compatibility; non-essential roles are retired-merged into an
// essential owner and must not be newly assigned. Skills are pinned at max
// level (5) with qualification evidence required before assignment.
const E=(id,mission,tasks,inputs,outputs,skills,authority)=>Object.freeze({id,status:'active',mission,
 tasks:Object.freeze(tasks),inputs:Object.freeze(inputs),outputs:Object.freeze(outputs),
 skills:Object.freeze(Object.fromEntries(skills.map(s=>[s,5]))),authority,
 qualification:'max-level fixture suite + independent evidence review before first assignment'});
export const essentialRoles=Object.freeze([
 E('company-director','Own the autonomous loop end to end; approve or hold, never implement.',
  ['rank proposals','approve/hold candidates','trigger next cycle'],['ranked gaps','verification evidence'],['approval decision','cycle dispatch'],
  ['release-approval','product-governance','acceptance','risk-judgement'],'approve+publish (quorum member)'),
 E('staffing-scout','HR manager: keep the smallest sufficient team; hire only on demonstrated need.',
  ['monitor queue/blocked/throughput','hire on threshold evidence','retire idle instances'],['queue metrics','blocked durations'],['staffing decision log'],
  ['staffing','team-design','qualification','capacity'],'hire/retire within headcount cap; no approval authority'),
 E('public-researcher','Discover improvements from primary public sources with citations.',
  ['scan open-source/competitors','rank gaps'],['public sources'],['cited proposals'],['public-research','evidence','deduplication'],'propose only'),
 E('product-owner','Turn gaps into bounded, testable contracts.',
  ['write contracts','acceptance criteria'],['ranked gaps'],['bounded contract'],['product-discovery','requirements','prioritization'],'propose contract'),
 E('solution-architect','Guard system boundaries and trusted data flows.',
  ['architecture review','interface contracts'],['contract'],['architecture verdict'],['architecture','frontend','backend','data','security'],'approve (quorum member)'),
 E('unit-test-specialist','Author locked tests that fail on base, pass on candidate.',
  ['write locked test'],['contract'],['locked test'],['qa','test-design','unit-testing'],'write locked test only'),
 E('frontend-engineer','Implement low-risk UI patches inside allowed paths.',
  ['propose patch'],['contract','locked test'],['patch'],['implementation','frontend','accessibility','localization'],'propose patch; never approve own work'),
 E('backend-engineer','Implement service patches preserving access controls.',
  ['propose patch'],['contract','locked test'],['patch'],['implementation','backend','integration','data'],'propose patch; never approve own work'),
 E('maintenance-engineer','Focused repairs with regression checks.',
  ['propose repair'],['contract','locked test'],['patch'],['implementation','maintenance','reliability'],'propose patch; never approve own work'),
 E('quality-lead','Independent verification of acceptance.',
  ['verify candidate','approve/hold'],['candidate','locked test results'],['verification verdict'],['qa','test-design','acceptance'],'verify+approve+publish (quorum member)'),
 E('scope-reviewer','Verify allowed paths and exact policy boundary.',
  ['scope check','approve/hold'],['candidate diff'],['scope verdict'],['qa','scope-verification','acceptance'],'verify+approve (quorum member)'),
 E('application-security','Verify private-data handling and role boundaries.',
  ['security review','approve/hold'],['candidate diff'],['security verdict'],['privacy','access-control','secure-design','qa'],'verify+approve (quorum member)'),
 E('implementation-lead','Allocate implementation; review patch quality.',
  ['allocate lanes','approve/hold'],['contract','patch'],['allocation','review verdict'],['implementation','frontend','backend','review'],'approve (quorum member); never approve own patch'),
 E('skills-assessor','Verify qualification evidence before eligibility.',
  ['qualify roles','re-qualify after restructure'],['fixture evidence'],['qualification verdict'],['qualification','tool-evaluation'],'qualify only; no approval authority'),
 E('release-verifier','Check provenance and exact deployed revision; publish approved work.',
  ['publish approved candidate','verify deployment'],['quorum approval','CI evidence'],['merge/deploy receipt'],['release-verification','acceptance','provenance'],'publish (pool member)'),
 E('release-observer','Compare live health with release evidence; publish as pool backup.',
  ['observe live health','publish approved candidate'],['quorum approval','live signals'],['health verdict','merge/deploy receipt'],
  ['release-verification','observability'],'publish (pool member)'),
]);
export const essentialRoleIds=Object.freeze(essentialRoles.map(r=>r.id));
// Retired roles merge into an essential owner; history/IDs preserved, no new assignments.
export const retiredRoleMap=Object.freeze({
 'database-administrator':'backend-engineer','cybersecurity-analyst':'application-security',
 'capacity-planner':'staffing-scout','tool-evaluator':'public-researcher','competitive-analyst':'public-researcher',
 'knowledge-curator':'public-researcher','discovery-specialist':'product-owner','technical-writer':'product-owner',
 'localization-specialist':'frontend-engineer','interaction-designer':'frontend-engineer',
 'design-systems-specialist':'frontend-engineer','accessibility-designer':'frontend-engineer',
 'integration-architect':'solution-architect','data-architect':'solution-architect','reliability-architect':'solution-architect',
 'data-engineer':'backend-engineer','integration-engineer':'backend-engineer','platform-engineer':'maintenance-engineer',
 'observability-engineer':'release-observer','build-engineer':'maintenance-engineer','efficiency-analyst':'staffing-scout',
 'integration-test-specialist':'unit-test-specialist','browser-qa':'quality-lead','accessibility-auditor':'quality-lead',
 'performance-qa':'quality-lead','release-readiness-specialist':'release-verifier','rollback-verifier':'release-verifier',
 'improvement-analyst':'quality-lead',
});
export const roleStatus=id=>essentialRoleIds.includes(id)?'active':(id in retiredRoleMap?'retired-merged':'unknown');
export const resolveRole=id=>essentialRoleIds.includes(id)?id:(retiredRoleMap[id]??null);

// Expanded authority: 6 approvers, any 2 distinct form quorum; 4 publishers,
// any 1 may publish after quorum. Independence: implementer and test author
// can never approve/publish their own candidate.
export const approverPool=Object.freeze(['company-director','solution-architect','quality-lead','scope-reviewer','application-security','implementation-lead']);
export const publisherPool=Object.freeze(['company-director','quality-lead','release-verifier','release-observer']);
export const approvalQuorum=2;
export function evaluateApproval({approvals=[],implementer,testAuthor}={}){
 const valid=[...new Set(approvals)].filter(id=>approverPool.includes(id)&&id!==implementer&&id!==testAuthor);
 return Object.freeze({approved:valid.length>=approvalQuorum,validApprovals:Object.freeze(valid),
  needed:Math.max(0,approvalQuorum-valid.length)});
}
export function canPublish({publisher,approvals=[],implementer,testAuthor}={}){
 return publisherPool.includes(publisher)&&publisher!==implementer&&publisher!==testAuthor
  &&evaluateApproval({approvals,implementer,testAuthor}).approved;
}
// HR manager: hire only on demonstrated necessary need, bounded headcount,
// every decision carries its evidence. Retire instances idle beyond threshold.
export const hrPolicy=Object.freeze({maxHeadcount:20,queueDepthThreshold:8,blockedMinutesThreshold:120,
 throughputPerHourFloor:1,idleRetireHours:72});
export function hrStaffingDecision({activeHeadcount,queueDepth=0,longestBlockedMinutes=0,throughputPerHour=Infinity,idleInstances=[]}={}){
 const evidence={activeHeadcount,queueDepth,longestBlockedMinutes,throughputPerHour};
 const need=queueDepth>=hrPolicy.queueDepthThreshold||longestBlockedMinutes>=hrPolicy.blockedMinutesThreshold
  ||throughputPerHour<hrPolicy.throughputPerHourFloor;
 const retire=idleInstances.filter(i=>i.idleHours>=hrPolicy.idleRetireHours).map(i=>i.id);
 if(need&&activeHeadcount<hrPolicy.maxHeadcount)
  return Object.freeze({action:'hire',count:1,retire:Object.freeze(retire),evidence:Object.freeze(evidence),
   reason:'demonstrated need: queue/blocked/throughput threshold crossed'});
 return Object.freeze({action:retire.length?'retire-idle':'hold',count:0,retire:Object.freeze(retire),
  evidence:Object.freeze(evidence),reason:need?'headcount cap reached':'no demonstrated need'});
}
// Integrity: every registry role is essential or retired-merged into one.
export function assertRosterIntegrity(){
 const ids=new Set(companyRoster.map(r=>r.id));
 for(const id of essentialRoleIds)if(!ids.has(id))throw Error('essential_role_missing:'+id);
 for(const [id,owner] of Object.entries(retiredRoleMap)){
  if(!ids.has(id))throw Error('retired_role_missing:'+id);
  if(!essentialRoleIds.includes(owner))throw Error('retired_owner_not_essential:'+id);
 }
 if(essentialRoleIds.length+Object.keys(retiredRoleMap).length!==companyRoster.length)
  throw Error('roster_partition_incomplete');
 return true;
}
assertRosterIntegrity();
