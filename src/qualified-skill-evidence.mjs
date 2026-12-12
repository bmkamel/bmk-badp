import {verifySkillEvidence} from './skill-qualification.mjs';
import {qualificationStatus} from './qualification-evidence.mjs';
// Only a host-controlled loader may supply evidence. Never expose this adapter
// as an endpoint accepting agent-authored evidence or trusted flags.
export function createQualifiedSkillEvidence({load}={}){
 if(typeof load!=='function')throw Error('trusted_evidence_loader_required');
 return Object.freeze({async get(scope){
 const source=await load(scope);const result=Object.create(null);
 for(const [engine,e] of Object.entries(source??{})){
 if(e?.projectId!==scope.projectId||e.taskId!==scope.taskId||e.repository!==scope.repository||e.baseSha!==scope.baseSha||e.task!==scope.task||qualificationStatus(engine,e.qualification,scope.baseSha)!=='fixture-edit-verified'||!Array.isArray(e.skillEvidence))continue;
 const verifiedSkillIds=[...new Set(e.skillEvidence.filter(s=>s?.engine===engine&&verifySkillEvidence({skillId:s.skillId,projectId:scope.projectId,baseSha:scope.baseSha,evidence:s})).map(s=>s.skillId))];
 if(verifiedSkillIds.length)result[engine]=Object.freeze({...e,verifiedSkillIds:Object.freeze(verifiedSkillIds)});
 }
 return Object.freeze(result);
 }});
}
