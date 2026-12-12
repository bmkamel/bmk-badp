import {skills} from './skill-registry.mjs';
export function verifySkillEvidence({skillId,projectId,baseSha,evidence}={}){
 const skill=skills.find(s=>s.id===skillId);
 return !!(skill&&typeof projectId==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(projectId)&&/^[a-f0-9]{40}$/.test(baseSha??'')&&evidence?.trustedVerifier===true&&evidence.skillId===skillId&&evidence.version===skill.version&&evidence.engine===skill.engine&&evidence.projectId===projectId&&evidence.baseSha===baseSha&&typeof evidence.artifactDigest==='string'&&/^[a-f0-9]{64}$/.test(evidence.artifactDigest)&&skill.acceptance.every(x=>evidence.checks?.[x]===true));
}
