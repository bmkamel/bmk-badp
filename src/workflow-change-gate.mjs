// Deterministic, keyless gate for pull requests that change GitHub Actions
// workflows. It approves exactly one kind of change: replacing the ref of an
// existing `uses:` line with an allowlisted, immutable commit SHA of the same
// action. Every other byte of every workflow file must be unchanged, so a PR
// that passes cannot add permissions, secrets, triggers, steps or scripts.
// Anything else is held for the owner. The gate's code and allowlist are read
// from trusted main by the workflow; this module only judges supplied data.

export const gateWorkflowPath='.github/workflows/workflow-change-review.yml';
const workflowPath=/^\.github\/workflows\/[A-Za-z0-9._-]+\.ya?ml$/u;
const sha40=/^[a-f0-9]{40}$/u;
const version=/^v\d+(?:\.\d+){0,2}$/u;
const actionName=/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._/-]+)?$/u;
// `uses: owner/repo[/path]@ref` with optional quotes and an optional comment.
const usesLine=/^(\s*(?:-\s+)?uses:\s*)(['"]?)([^@'"\s#]+)@([^'"\s#]+)\2(\s*#.*)?$/u;

export function parseUses(line){
 const m=usesLine.exec(line);
 if(!m)return null;
 return {prefix:m[1],action:m[3],ref:m[4],comment:(m[5]??'').trim()};
}
const normalize=line=>{const u=parseUses(line);return u?u.prefix+'uses: '+u.action:line;};
const repoOf=action=>action.split('/').slice(0,2).join('/');

export function validatePins(pins){
 const actions=pins?.actions;
 if(!actions||typeof actions!=='object'||Array.isArray(actions))throw Error('workflow_gate_pins_invalid');
 for(const [repo,entries] of Object.entries(actions)){
  if(!/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/u.test(repo)||!entries||typeof entries!=='object')throw Error('workflow_gate_pins_invalid');
  for(const [sha,tag] of Object.entries(entries))if(!sha40.test(sha)||!version.test(tag))throw Error('workflow_gate_pins_invalid');
 }
 return actions;
}

const hold=(code,detail)=>({decision:'hold',code,detail});

// Classify a non-pin edit so the hold reason is specific. Order: worst first.
function classify(lines){
 const text=lines.join('\n');
 if(/secrets\.|secrets\[|toJSON\(\s*secrets|\bsecrets\b\s*:|GITHUB_TOKEN|ACTIONS_RUNTIME_TOKEN|::add-mask::|set -x|printenv|^\s*env\s*:/mu.test(text))return 'secret_exposure';
 if(/permissions|write-all|:\s*write\b|id-token|persist-credentials/u.test(text))return 'permission_change';
 if(/^\s*(?:on|pull_request_target|pull_request|push|workflow_run|workflow_dispatch|workflow_call|schedule|issue_comment|branches|paths|types)\s*:/mu.test(text))return 'trigger_change';
 return 'non_pin_change';
}
function changedLines(before,after){
 const count=new Map();
 for(const l of before.map(normalize))count.set(l,(count.get(l)??0)+1);
 const out=[];
 for(const l of after){const n=normalize(l);const c=count.get(n)??0;if(c)count.set(n,c-1);else out.push(l);}
 const added=new Map();for(const l of after.map(normalize))added.set(l,(added.get(l)??0)+1);
 for(const l of before){const n=normalize(l);const c=added.get(n)??0;if(c)added.set(n,c-1);else out.push(l);}
 return out;
}

// files: [{path,status,before,after}] where status is git's name-status letter
// and before/after are the exact blob texts at the merge base and the PR head.
// Returns the approval with the exact pin changes, or a hold with a reason.
export function reviewWorkflowChange({files,pins,head}={}){
 let allow;
 try{allow=validatePins(pins);}catch{return hold('pins_invalid');}
 if(typeof head!=='string'||!sha40.test(head))return hold('head_not_exact_sha');
 if(!Array.isArray(files)||!files.length)return hold('no_changes');
 // Scope first: one path outside existing workflows holds the whole PR.
 for(const f of files){
  if(!f||typeof f.path!=='string')return hold('out_of_scope_path');
  if(!workflowPath.test(f.path))return hold('out_of_scope_path',f.path);
  if(f.path===gateWorkflowPath)return hold('gate_self_change',f.path);
 }
 const changes=[];
 for(const f of files){
  if(f.status!=='M')return hold('workflow_added_removed_or_renamed',f.path);
  if(typeof f.before!=='string'||typeof f.after!=='string')return hold('content_missing',f.path);
  const before=f.before.split('\n'),after=f.after.split('\n');
  const same=before.length===after.length&&before.every((l,i)=>normalize(l)===normalize(after[i]));
  if(!same)return hold(classify(changedLines(before,after)),f.path);
  for(let i=0;i<after.length;i++){
   if(before[i]===after[i])continue;
   const u=parseUses(after[i]),was=parseUses(before[i]);
   if(!u||!was||u.action!==was.action)return hold('non_pin_change',f.path);
   if(u.action.startsWith('./')||u.action.startsWith('docker:')||!actionName.test(u.action))return hold('action_not_allowlisted',f.path+':'+(i+1));
   const entries=allow[repoOf(u.action)];
   if(!entries)return hold('action_not_allowlisted',f.path+':'+(i+1));
   if(!sha40.test(u.ref))return hold('mutable_ref',f.path+':'+(i+1));
   const tag=Object.hasOwn(entries,u.ref)?entries[u.ref]:undefined;
   if(!tag)return hold('sha_not_allowlisted',f.path+':'+(i+1));
   if(u.comment&&u.comment!=='# '+tag)return hold('version_comment_mismatch',f.path+':'+(i+1));
   changes.push({path:f.path,line:i+1,action:u.action,from:was.ref,to:u.ref,tag});
  }
 }
 if(!changes.length)return hold('no_pin_changes');
 return {decision:'approve',head,changes};
}

// Second, independent check of every approved pin against the action's own
// public repository: the release tag must still resolve to that exact commit.
// resolveTag(repo,tag) returns the commit SHAs the tag points to (direct and
// peeled). Any error, mismatch or missing tag holds the PR.
export async function verifyUpstreamTags(result,resolveTag){
 if(result?.decision!=='approve')return result;
 const seen=new Map();
 for(const c of result.changes){
  const key=repoOf(c.action)+'@'+c.tag;
  if(!seen.has(key)){
   let shas=[];
   try{shas=await resolveTag(repoOf(c.action),c.tag);}catch{shas=null;}
   seen.set(key,shas);
  }
  const shas=seen.get(key);
  if(!Array.isArray(shas))return hold('upstream_tag_unverifiable',key);
  if(!shas.includes(c.to))return hold('upstream_tag_mismatch',key);
 }
 return {...result,upstreamVerified:[...seen.keys()]};
}
