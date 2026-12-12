import {engineeringTeam} from './engineering-team.mjs';
const sha=v=>typeof v==='string'&&/^[a-f0-9]{40}$/.test(v);
export function qualificationStatus(engine,evidence,baseSha){
 const spec=engineeringTeam.find(a=>a.id===engine);
 if(!spec||!sha(baseSha)||evidence?.engine!==engine||evidence.version!==spec.version||evidence.baseSha!==baseSha||evidence.trusted!==true)return 'unverified';
 if(evidence.isolationPassed!==true)return 'unverified';
 if(evidence.protocolPassed!==true)return 'startup-only';
 if(evidence.liveModelPassed!==true)return 'protocol-only';
 if(evidence.independentEditPassed!==true)return 'live-proposal-only';
 return 'fixture-edit-verified';
}
