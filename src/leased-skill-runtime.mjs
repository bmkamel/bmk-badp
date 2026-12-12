import {createSkillOrchestrator} from './skill-orchestrator.mjs';
// Host-only composition; no publication or credentials in guest execution.
export function createLeasedSkillRuntime({leases,projects,verification,runner,audit}={}){
 if(typeof leases?.acquire!=='function'||typeof leases?.release!=='function')throw Error('durable_lease_required');
 const orchestrator=createSkillOrchestrator({projects,verification,runner,audit});
 return Object.freeze({async run(input={}){
 const {projectId,taskId,job}=input;
 const project=await projects.get(projectId);
 if(project?.id!==projectId||project.repository!==job?.repository||project.agentExecutionEnabled!==true)throw Error('project_denied');
 const lease=await leases.acquire({projectId,taskId,repository:job.repository});
 if(!lease)throw Error('repository_busy');
 try{return await orchestrator.run(input);}
 finally{if(await leases.release(lease)!==true)throw Error('lease_release_failed');}
 }});
}
