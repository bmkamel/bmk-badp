import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import {readdirSync,readFileSync} from 'node:fs';
import { mobileSendAnchor, taskLinksAnchor } from '../src/dashboard-task-engineering.mjs';
import {claimNativeLocalTask,nativeLocalDigest,nativeLocalEnvelope,nativeLocalKind,nativeLocalPath,nativeLocalProvider,readNativeLocalCandidate,selectNativeLocalKind} from '../src/native-open-weight.mjs';

const source=mobileSendAnchor+'\n';
const context={base:'a'.repeat(40),run:'123',attempt:'1',source};
const proposal=JSON.stringify({patches:[{path:nativeLocalPath,find:mobileSendAnchor,
 replace:mobileSendAnchor+'\n@media (max-width: 560px) { #send { width: 100%; min-height: 52px; } }'}]});
test('native read-only model artifact is bound to exact source, run, attempt, approved model, and verifier',()=>{
 const value=nativeLocalEnvelope({...context,proposal});
 assert.equal(value.provider,nativeLocalProvider);
 assert.equal(value.modelDigest,nativeLocalDigest);
 assert.deepEqual(readNativeLocalCandidate(value,context),value);
 for(const changes of [{run:'124'},{attempt:'2'},{base:'b'.repeat(40)},{source:source+'// changed' }]){
  assert.throws(()=>readNativeLocalCandidate(value,{...context,...changes}),/native_local_provenance_mismatch/);
 }
 for(const changes of [{modelDigest:'3'.repeat(64)},{kind:'dashboard-theme'},{provider:'openrouter-free'},{unexpected:'data'}]){
  assert.throws(()=>readNativeLocalCandidate({...value,...changes},context));
 }
 assert.throws(()=>nativeLocalEnvelope({...context,proposal:'{"patches":[]}'}),/invalid_dashboard_patches/);
});

test('claim ignores only hosted quota holds and never bypasses pause, scope, lease, or pending PR',t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.function('unixepoch',()=>100);
 for(const name of readdirSync(new URL('../db/',import.meta.url)).filter(n=>/^00(1[0-8])_.+\.sql$/.test(n)).sort())
  db.exec(readFileSync(new URL('../db/'+name,import.meta.url),'utf8'));
 const add=(id,patch={})=>{
  const v={owner:id,kind:nativeLocalKind,base:context.base,status:'queued',reason:'daily_quota',until:1000,lease:0,attempts:0,pr:null,proposal:null,...patch};
  db.prepare('INSERT INTO engineering_model_tasks(id,owner,kind,base_sha,status,reason,available_at,lease_until,attempts,pr,proposal,research) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
   .run(id,v.owner,v.kind,v.base,v.status,v.reason,v.until,v.lease,v.attempts,v.pr,v.proposal,'fixture');
 };
 const claim=(owner,base=context.base)=>db.prepare(claimNativeLocalTask).get(context.run,nativeLocalKind,base,owner);
 add('normal'); add('wrong-kind',{kind:'dashboard-task-cards'}); add('wrong-base',{base:'b'.repeat(40)});
 add('lease',{status:'running',lease:101}); add('paused',{status:'paused'});
 add('pending-pr',{pr:44}); add('proposal',{proposal:'already'}); add('attempts',{attempts:3}); add('diagnostic',{reason:'workflow_failure'});
 for(const id of ['wrong-kind','wrong-base','lease','paused','pending-pr','proposal','attempts','diagnostic','different-owner'])assert.equal(claim(id),undefined);
 db.exec('UPDATE engineering_control SET paused=1');
 assert.equal(claim('normal'),undefined);
 db.exec('UPDATE engineering_control SET paused=0');
 const result=claim('normal');
 assert.equal(result.id,'normal');assert.equal(result.run_id,'123');assert.equal(result.attempts,1);
 assert.equal(claim('normal'),undefined);
});

test('when Send is already fixed the next independently registered task scopes links only',()=>{
 const rule='@media (max-width: 560px) { #send { width: 100%; min-height: 52px; } }';
 const page=mobileSendAnchor+'\n'+rule+'\n'+taskLinksAnchor+'\n';
 const selected=selectNativeLocalKind(page);
 assert.equal(selected,'dashboard-mobile-task-links');
 const replace=taskLinksAnchor+'\n@media (max-width: 560px) { #engineering-history a { display: inline-flex; align-items: center; min-height: 48px; } }';
 const nextProposal=JSON.stringify({patches:[{path:nativeLocalPath,find:taskLinksAnchor,replace}]});
 const record=nativeLocalEnvelope({...context,source:page,kind:selected,proposal:nextProposal});
 assert.deepEqual(readNativeLocalCandidate(record,{...context,source:page}),record);
 assert.equal(selectNativeLocalKind(page.replace(taskLinksAnchor,replace)),null);
 assert.throws(()=>nativeLocalEnvelope({...context,source:page,kind:selected,proposal}),/invalid_dashboard_patch/);
});
