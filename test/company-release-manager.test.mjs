import assert from 'node:assert/strict';
import test from 'node:test';
import {mobileSendAnchor} from '../src/dashboard-task-engineering.mjs';
import {nativeLocalKind,nativeLocalPath} from '../src/native-open-weight.mjs';
import {reviewCompanyCandidate,requiresCompanyDirector,releaseDirectorDigest,validateCompanyApproval} from '../src/company-release-manager.mjs';
const base='a'.repeat(40),run='123',attempt='1';
const source=mobileSendAnchor+'\n';
const proposal=JSON.stringify({patches:[{path:nativeLocalPath,find:mobileSendAnchor,replace:source+'@media (max-width: 560px) { #send { width: 100%; min-height: 52px; } }'}]});
const candidate={id:'fixture',kind:nativeLocalKind,base,paths:[nativeLocalPath],proposal};
const context={body:JSON.stringify(candidate),base,run,attempt};

test('director approves exact tested bytes and approval cannot be reused',async()=>{
 const proof=await reviewCompanyCandidate({...context,source,infer:async input=>{
  const payload=JSON.parse(input.messages[1].content);
  assert.equal(payload.rules.length,1);
  assert.equal(payload.kind,nativeLocalKind);
  assert.ok(!Object.hasOwn(payload,'proposal'));
  return '{"verdict":"approve"}';
 }});
 assert.equal(proof.modelDigest,releaseDirectorDigest);
 assert.deepEqual(validateCompanyApproval(proof,context),proof);
 for(const changes of [{body:context.body+' '},{run:'132'},{attempt:'2'},{base:'b'.repeat(40)}])
  assert.throws(()=>validateCompanyApproval(proof,{...context,...changes}));
 for(const changes of [{modelDigest:'c'.repeat(64)},{decision:'reject'},{taskId:'different'}])
  assert.throws(()=>validateCompanyApproval({...proof,...changes},context));
 assert.throws(()=>validateCompanyApproval(null,context));
});

test('rejected, malformed or unregistered decisions stop without confidence fallback',async()=>{
 await assert.rejects(reviewCompanyCandidate({...context,source,infer:async()=>'{"verdict":"reject"}'}),/company_director_rejected/);
 for(const answer of ['ok','{"verdict":"approve","extra":true}','{"verdict":"unknown"}']){
  await assert.rejects(reviewCompanyCandidate({...context,source,infer:async()=>answer}),/invalid_verdict/);
 }
 await assert.rejects(reviewCompanyCandidate({...context,body:JSON.stringify({...candidate,paths:['.github/workflows/engineering-queue.yml']}),source,
  infer:async()=>assert.fail('out-of-scope input reached manager')}),/invalid_director_candidate/);
 assert.equal(requiresCompanyDirector('dashboard-mobile-task-links'),true);
 assert.equal(requiresCompanyDirector('locale-theme'),false);
});
