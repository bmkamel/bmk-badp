import {createHash} from 'node:crypto';
import {materializeDashboardCandidate,verifyDashboardCandidate,mobileSendAnchor,taskLinksAnchor,previewHeightAnchor} from './dashboard-task-engineering.mjs';
export const nativeLocalKind='dashboard-mobile-send-affordance';
export const nativeLocalTaskAnchors=Object.freeze({[nativeLocalKind]:mobileSendAnchor,'dashboard-mobile-task-links':taskLinksAnchor,'dashboard-preview-adaptive-height':previewHeightAnchor});
export const isNativeLocalKind=kind=>Object.hasOwn(nativeLocalTaskAnchors,kind);
export function selectNativeLocalKind(source){
 if(typeof source!=='string'||Buffer.byteLength(source)>300000)return null;
 return Object.entries(nativeLocalTaskAnchors).find(([kind,anchor])=>
  source.split(anchor+'\n').length===2&&!verifyDashboardCandidate(kind,{[nativeLocalPath]:source})
 )?.[0]??null;
}
export const nativeLocalProvider='qwen-coder-7b-local';
export const nativeLocalDigest='509287f78cb4d4cf6b3843734733b914b2c158e43e22a7f4bf5e963800894d3c';
export const nativeLocalPath='preview/chat-page.mjs';
const sha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/u.test(s);
const runNumber=s=>typeof s==='string'&&/^[1-9][0-9]{0,19}$/u.test(s);
const checksum=s=>createHash('sha256').update(s).digest('hex');

export function nativeLocalEnvelope({base,run,attempt,source,proposal,kind=nativeLocalKind}={}){
 if(!isNativeLocalKind(kind)||!sha(base)||!runNumber(run)||!runNumber(attempt)||typeof source!=='string'||Buffer.byteLength(source)>300000||
  typeof proposal!=='string'||Buffer.byteLength(proposal)>12000)throw Error('invalid_native_local_artifact');
 const files={[nativeLocalPath]:source};
 if(verifyDashboardCandidate(kind,files))throw Error('native_local_already_satisfied');
 materializeDashboardCandidate(kind,files,proposal);
 return {base,run,attempt,kind,provider:nativeLocalProvider,modelDigest:nativeLocalDigest,
  sourceDigest:checksum(source),proposal};
}
export function readNativeLocalCandidate(value,context={}){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==8)throw Error('invalid_native_local_artifact');
 const selected=selectNativeLocalKind(context.source);
 if(!selected||value.kind!==selected)throw Error('native_local_provenance_mismatch');
 const checked=nativeLocalEnvelope({...context,kind:selected,proposal:value.proposal});
 if(Object.keys(checked).some(k=>checked[k]!==value[k]))throw Error('native_local_provenance_mismatch');
 return checked;
}

// Ignore a future hosted-provider quota retry time only for this independent
// CPU provider, which performs no hosted request. The caller binds a registry-selected task. Never bypass a pause, an
// active lease, attempts cap, existing candidate/PR, or exact source boundary.
export const claimNativeLocalTask=`UPDATE engineering_model_tasks
 SET status='running',attempts=attempts+1,run_id=?,lease_until=unixepoch()+600
 WHERE id=(SELECT id FROM engineering_model_tasks
   WHERE kind=? AND base_sha=? AND owner=? AND attempts<3
    AND proposal IS NULL AND pr IS NULL
    AND (available_at<=unixepoch() OR reason='daily_quota')
    AND (status='queued' OR (status='running' AND lease_until<unixepoch()))
   ORDER BY requested_at,id LIMIT 1)
 AND EXISTS(SELECT 1 FROM engineering_control WHERE id=1 AND paused=0) RETURNING *`;
