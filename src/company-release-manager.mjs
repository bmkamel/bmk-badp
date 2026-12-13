import {createHash} from 'node:crypto';
import {dashboardTaskContract,materializeDashboardCandidate} from './dashboard-task-engineering.mjs';
import {isNativeLocalKind,nativeLocalPath,nativeLocalTaskAnchors} from './native-open-weight.mjs';

export const releaseDirector='company-director';
export const releaseDirectorDigest='27cd6c432c7672cb812a92f611cf3ba7bbc35928262bb1e1253ff4ee6ae35901';
const sha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/u.test(s);
const serial=s=>typeof s==='string'&&/^[1-9][0-9]{0,19}$/u.test(s);
const digest=s=>createHash('sha256').update(s).digest('hex');
export const requiresCompanyDirector=kind=>typeof kind==='string'&&isNativeLocalKind(kind);

function approvalShape({body,base,run,attempt}={}){
 if(typeof body!=='string'||Buffer.byteLength(body)>100000||!sha(base)||!serial(run)||!serial(attempt))
  throw Error('invalid_director_review_scope');
 let task;
 try{task=JSON.parse(body);}catch{throw Error('invalid_director_candidate');}
 if(!requiresCompanyDirector(task?.kind)||task.base!==base||!Array.isArray(task.paths)||task.paths.length!==1||
    task.paths[0]!==nativeLocalPath||typeof task.proposal!=='string')throw Error('invalid_director_candidate');
 return {task,approval:{decision:'approve',role:releaseDirector,model:'gpt-oss:20b',modelDigest:releaseDirectorDigest,
  base,run,attempt,taskId:task.id,kind:task.kind,candidateDigest:digest(body)}};
}

export function validateCompanyApproval(proof,context){
 const {approval}=approvalShape(context);
 if(!proof||typeof proof!=='object'||Array.isArray(proof)||Object.keys(proof).length!==Object.keys(approval).length||
   Object.keys(approval).some(k=>proof[k]!==approval[k]))throw Error('company_director_approval_missing_or_stale');
 return approval;
}

export async function reviewCompanyCandidate({source,infer,...context}={}){
 const {task,approval}=approvalShape(context);
 if(typeof source!=='string'||typeof infer!=='function')throw Error('invalid_director_review_scope');
 const changed=materializeDashboardCandidate(task.kind,{[nativeLocalPath]:source},task.proposal);
 const anchor=nativeLocalTaskAnchors[task.kind];
 const rule=changed[nativeLocalPath].split(anchor+'\n')[1]?.split('\n')[0];
 if(!rule||Buffer.byteLength(rule)>512)throw Error('invalid_director_review_scope');
 const schema={type:'object',additionalProperties:false,required:['verdict'],properties:{verdict:{type:'string',enum:['approve','reject']}}};
 const messages=[{role:'system',content:'You are the independent BADP company release reviewer. Do a short check of the CSS rule against the given goal, considering scope and mobile usability. Approve a rule that meets the goal with the existing code preserved; reject if any requirement is wrong. Return only compact JSON with verdict approve or reject. You have no tools or publishing permissions.'},
  {role:'user',content:JSON.stringify({kind:task.kind,goal:dashboardTaskContract(task.kind).goal,rules:[rule],exactAnchorPreserved:true})}];
 const value=await infer({messages,schema});
 let decision;
 try{if(typeof value==='string'&&Buffer.byteLength(value)<=256)decision=JSON.parse(value);}catch{}
 if(!decision||Object.keys(decision).length!==1||!['approve','reject'].includes(decision.verdict))throw Error('company_director_invalid_verdict');
 if(decision.verdict==='reject')throw Error('company_director_rejected');
 return Object.freeze(approval);
}
