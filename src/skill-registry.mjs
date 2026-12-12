import {engineeringTeam} from './engineering-team.mjs';
const groups={
 opencode:['repository-inspection','module-development','backend-api','refactoring','dependency-management','unit-testing','system-integration','self-improvement'],
 aider:['focused-patch','multi-file-patch','code-quality','compiler-diagnostics','test-repair','local-performance','deduplication','specified-edit'],
 openhands:['complex-analysis','multi-step-engineering','integrated-module','isolated-tools','runtime-diagnostics','complex-integration','cross-component-repair','proof-of-concept'],
 goose:['process-automation','workflow-development','mcp-integration','service-monitoring','maintenance','engineering-reporting','incident-detection','tool-coordination'],
 cline:['frontend','react-typescript','dashboard','design-system','user-experience','rtl-localization','full-stack-integration','responsive-app'],
 sweagent:['issue-analysis','reproduction','root-cause','regression-analysis','defect-repair','regression-tests','recurrence-prevention','technical-debt']
};
const prefixes={opencode:'OPC',aider:'ADR',openhands:'OPH',goose:'GOS',cline:'CLN',sweagent:'SWE'};
const freeze=o=>Object.freeze(o);
export const skills=freeze(engineeringTeam.flatMap(engine=>groups[engine.id].map((name,i)=>freeze({
 id:prefixes[engine.id]+'-'+String(i+1).padStart(3,'0'),version:'1.0.0',name,engine:engine.id,
 state:'defined',scope:'project',instruction:'Inspect the authorized base and task. Perform only '+name+' within the approved paths. Return evidence and a bounded proposal; never publish.',
 allowedTools:freeze(['repository-snapshot','proposal']),permissions:freeze(['read-approved-snapshot','propose']),
 inputSchema:freeze({required:freeze(['projectId','taskId','baseSha','allowedPaths','objective'])}),
 outputSchema:freeze({required:freeze(['proposal','evidence'])}),
 acceptance:freeze(['scope-validated','independent-tests','review-required']),
 dependencies:freeze([]),risk:'review-required',maxModelCalls:2
}))));
export function resolveSkill({id,engine,project,verifiedSkillIds=[]}={}){
 const skill=skills.find(s=>s.id===id);
 if(!skill||skill.engine!==engine||project?.agentExecutionEnabled!==true||!project.allowedEngines?.includes(engine)||!project.allowedSkills?.includes(id)||!verifiedSkillIds.includes(id))throw Error('skill_not_admitted');
 return skill;
}
export const functionalRoles=freeze([
 ['cto','architecture'],['project-manager','planning'],['solution-architect','design'],['business-analyst','requirements'],['researcher','research'],['database-architect','database'],['erp-specialist','erp'],['accounting-specialist','accounting'],['security-engineer','security'],['qa-engineer','quality'],['code-reviewer','review'],['devops-engineer','deployment'],['performance-engineer','performance'],['documentation-agent','documentation'],['knowledge-manager','knowledge'],['cost-controller','cost']
].map(([id,domain])=>freeze({id,domain,state:'defined',authority:'advisory-only'})));
