import {resolveSkill} from './skill-registry.mjs';
import {selectEngineeringAgent} from './engineering-team.mjs';
export function createSkillOrchestrator({projects,verification,runner,audit}={}){
 if(typeof projects?.get!=='function'||typeof verification?.get!=='function'||typeof runner?.run!=='function'||typeof audit?.append!=='function')throw Error('invalid_orchestrator_dependencies');
 const active=new Set();
 return Object.freeze({async run({projectId,taskId,task,job,skillByEngine}={}){
  if(![projectId,taskId].every(v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(v)))throw Error('invalid_task_identity');
  if(active.has(projectId))throw Error('project_busy');
  active.add(projectId);
  try{
   const project=await projects.get(projectId);
   if(project?.id!==projectId||project.repository!==job?.repository)throw Error('project_denied');
   const evidence=await verification.get({projectId,task,taskId,repository:job.repository,baseSha:job.baseSha});
   const eligible={};
   for(const [engine,e] of Object.entries(evidence??{})){
    try{
     if(e.taskId!==taskId)continue;
     resolveSkill({id:skillByEngine?.[engine],engine,project,verifiedSkillIds:e.verifiedSkillIds??[]});
     eligible[engine]=e;
    }catch{}
   }
   const engine=selectEngineeringAgent({task,job,project,evidenceByEngine:eligible});
   if(!engine)throw Error('no_qualified_skill_engine');
   const skill=resolveSkill({id:skillByEngine[engine],engine,project,verifiedSkillIds:eligible[engine].verifiedSkillIds});
   const scope={projectId,taskId,repository:job.repository,baseSha:job.baseSha,engine,skillId:skill.id,skillVersion:skill.version};
   await audit.append({...scope,state:'admitted'});
   const result=await runner.run({projectId,job:{...job,engine},skill,taskId});
   if(result?.stage!=='review'||result.published!==false||result.projectId!==projectId||result.repository!==job.repository||result.baseSha!==job.baseSha)throw Error('invalid_review_result');
   await audit.append({...scope,state:'review',artifactId:result.artifactId});
   return Object.freeze({...result,skillId:skill.id,engine});
  }catch(error){await audit.append({projectId,taskId,state:'blocked'});throw error;}
  finally{active.delete(projectId);}
 }});
}
