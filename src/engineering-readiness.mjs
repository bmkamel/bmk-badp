import {engineeringTeam} from './engineering-team.mjs';
import {skills,functionalRoles} from './skill-registry.mjs';
import {qualificationStatus} from './qualification-evidence.mjs';
// Host-supplied evidence only. This report never authorizes execution.
export function engineeringReadiness({baseSha,evidenceByEngine={}}={}){
 const agents=engineeringTeam.map(a=>({id:a.id,version:a.version,state:qualificationStatus(a.id,evidenceByEngine[a.id],baseSha)}));
 return Object.freeze({agents,inventory:{engines:agents.length,definedSkills:skills.length,definedRoles:functionalRoles.length},verifiedFixtureEdits:agents.filter(a=>a.state==='fixture-edit-verified').length,productionReady:false});
}
