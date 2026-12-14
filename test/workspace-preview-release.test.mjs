import assert from 'node:assert/strict';
import test from 'node:test';
import {preparePreviewReview,previewFeaturePaths,previewReleasePaths,reviewWorkspacePreview} from '../src/workspace-preview-release.mjs';
const base='a'.repeat(40),head='b'.repeat(40);
const context={pullRequest:189,base,head,qaHead:head,run:'176000',attempt:'1',changedPaths:[...previewFeaturePaths],
 patch:'feature diff',snippets:['sandbox frame','authorized preview route','worker authentication']};
test('workspace approval is exact-revision, keyless release evidence and never expands scope',async()=>{
 const result=await reviewWorkspacePreview({...context,infer:async()=> '{"verdict":"approve"}'});
 assert.equal(result.head,head);
 assert.equal(result.qaHead,head);
 assert.equal(result.decision,'approve');
 assert.equal(result.reviewOnly,true);
 assert.equal(result.pullRequest,189,'the proof names the PR it reviewed');
 assert.equal(result.scope,'private-workspace-preview');
 assert.notEqual(preparePreviewReview({...context,patch:'new patch'}).proof.featurePatchDigest,result.featurePatchDigest);
 for(const changed of [{qaHead:base},{changedPaths:[...previewFeaturePaths,'preview/auth-state.mjs']},{changedPaths:['preview/chat.mjs']},
  {changedPaths:[]},{pullRequest:0},{pullRequest:'189'}])
  await assert.rejects(reviewWorkspacePreview({...context,...changed,infer:async()=>assert.fail('bad scope got to model')}),/review_scope/);
});
test('any new same-repository PR inside the preview surface is reviewed, with a test required for runtime changes',async()=>{
 const approve=async()=> '{"verdict":"approve"}';
 for(const changedPaths of [['preview/chat.mjs','test/chat-versions.test.mjs'],['preview/chat-page.mjs','preview/chat.mjs','test/chat.test.mjs'],
  ['.github/workflows/workspace-preview-release.yml','src/workspace-preview-release.mjs','test/workspace-preview-release.test.mjs']])
  assert.equal((await reviewWorkspacePreview({...context,changedPaths,infer:approve})).decision,'approve',changedPaths.join());
 assert.ok(previewReleasePaths.includes('test/chat-versions.test.mjs'));
});
test('a rejection or ambiguous verdict is never a release approval',async()=>{
 await assert.rejects(reviewWorkspacePreview({...context,infer:async()=> '{"verdict":"reject"}'}),/director_rejected/);
 await assert.rejects(reviewWorkspacePreview({...context,infer:async()=> '{"verdict":"approve","note":"unbound"}'}),/director_verdict/);
});
test('a queue PR that only adds one CSS media rule is reviewed without a new test; anything more still needs one',async()=>{
 const approve=async()=> '{"verdict":"approve"}';
 const diff=line=>"diff --git a/preview/chat-page.mjs b/preview/chat-page.mjs\nindex 1..2 100644\n--- a/preview/chat-page.mjs\n+++ b/preview/chat-page.mjs\n@@ -516,0 +517 @@\n+"+line+"\n";
 const css='@media (max-width: 560px) { #workspace-edit-send { width: 100%; min-height: 48px; } }';
 const result=await reviewWorkspacePreview({...context,changedPaths:['preview/chat-page.mjs'],patch:diff(css),infer:approve});
 assert.equal(result.decision,'approve');
 for(const patch of [diff(css.replace('width: 100%','background: url(x)')),diff("@media (max-width: 560px) { #send { width: 100%; } } </style><script>"),
  diff(css)+"-removed line\n",diff(css)+"+"+css+"\n",diff(css).replaceAll('preview/chat-page.mjs','preview/chat.mjs')])
  await assert.rejects(reviewWorkspacePreview({...context,changedPaths:['preview/chat-page.mjs'],patch,infer:async()=>assert.fail('reached model')}),/review_scope/);
});
