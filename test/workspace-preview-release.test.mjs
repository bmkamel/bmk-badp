import assert from 'node:assert/strict';
import test from 'node:test';
import {preparePreviewReview,previewFeaturePaths,reviewWorkspacePreview} from '../src/workspace-preview-release.mjs';
const base='a'.repeat(40),head='b'.repeat(40);
const context={base,head,qaHead:head,run:'176000',attempt:'1',changedPaths:[...previewFeaturePaths],
 patch:'feature diff',snippets:['sandbox frame','authorized preview route','worker authentication']};
test('workspace approval is exact-revision, keyless release evidence and never expands scope',async()=>{
 const result=await reviewWorkspacePreview({...context,infer:async()=> '{"verdict":"approve"}'});
 assert.equal(result.head,head);
 assert.equal(result.qaHead,head);
 assert.equal(result.decision,'approve');
 assert.equal(result.reviewOnly,true);
 assert.equal(result.pullRequest,176);
 assert.equal(result.scope,'private-workspace-preview');
 assert.notEqual(preparePreviewReview({...context,patch:'new patch'}).proof.featurePatchDigest,result.featurePatchDigest);
 for(const changed of [{qaHead:base},{changedPaths:[...previewFeaturePaths,'preview/auth-state.mjs']},{changedPaths:['preview/chat.mjs']}])
  await assert.rejects(reviewWorkspacePreview({...context,...changed,infer:async()=>assert.fail('bad scope got to model')}),/review_scope/);
});
test('a rejection or ambiguous verdict is never a release approval',async()=>{
 await assert.rejects(reviewWorkspacePreview({...context,infer:async()=> '{"verdict":"reject"}'}),/director_rejected/);
 await assert.rejects(reviewWorkspacePreview({...context,infer:async()=> '{"verdict":"approve","note":"unbound"}'}),/director_verdict/);
});
