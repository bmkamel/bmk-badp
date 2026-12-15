import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planResearchPublication,researchBranchName} from '../src/research-publication.mjs';
import {sha256} from '../src/test-first-verifier.mjs';

const base='a'.repeat(40);
const contract={id:'research-fixture',title:'Fixture',objective:'Show the fixture state',
 allowedPaths:['preview/chat-page.mjs'],acceptance:['Fixture state is visible'],risk:'low'};
const testContent="import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport {readFileSync} from 'node:fs';\ntest('fixture',()=>assert.match(readFileSync('preview/chat-page.mjs','utf8'),/fixture-state/));\n";
function fixture(overrides={}){
 const proposal={mode:'shadow',base,published:false,contract,
  stages:[{agent:'implementer',route:'groq-20b',provider:'groq',model:'openai/gpt-oss-20b'}],
  test:{path:'test/agent-research-fixture.test.mjs',content:testContent,digest:sha256(testContent)},
  patches:[{path:'preview/chat-page.mjs',find:'old-state',replace:'fixture-state'}]};
 const candidate='const label="fixture-state";\n';
 const evidence={base,contract:contract.id,proposalDigest:sha256(JSON.stringify(proposal)),
  testDigest:proposal.test.digest,candidateDigests:{'preview/chat-page.mjs':sha256(candidate)},
  accepted:true,baseFailed:true,candidatePassed:true,suitePassed:true,testUnchanged:true};
 const review={verdict:'approve',modelReviewed:true,eligibleForPublication:true,published:false,
  provider:'workers-ai',model:'@cf/google/gemma-4-26b-a4b-it',route:'workers-ai-gemma',independent:true};
 const handoff={status:'handoff_ready',gap:'benchmark-visual edits',contract:contract.id,base,run:'20',
  proposalDigest:evidence.proposalDigest,testDigest:evidence.testDigest,candidateDigests:evidence.candidateDigests,
  reviewer:{provider:review.provider,model:review.model,route:review.route},
  publicationAuthorized:false,published:false,requiredNext:'native_publication_gate'};
 return {base,currentMain:base,paused:false,proposal,evidence,review,handoff,
  sources:{'preview/chat-page.mjs':'const label="old-state";\n'},openPullRequests:[],existingBranches:[],...overrides};
}

test('approved test-first research candidate materializes for the native gate',()=>{
 const plan=planResearchPublication(fixture());
 assert.match(plan.branch,/^badp\/engineering-[a-f0-9-]{36}$/);
 assert.equal(plan.branch,researchBranchName(plan.proposalDigest));
 assert.equal(plan.files['preview/chat-page.mjs'],'const label="fixture-state";\n');
 assert.equal(plan.files['test/agent-research-fixture.test.mjs'],testContent);
 assert.equal(plan.gap,'benchmark-visual edits');
});

test('protected paths and non-low-risk contracts are refused',()=>{
 const input=fixture();
 const proposal={...input.proposal,contract:{...contract,allowedPaths:['preview/auth.mjs']},
  patches:[{path:'preview/auth.mjs',find:'a',replace:'b'}]};
 assert.throws(()=>planResearchPublication({...input,proposal,sources:{'preview/auth.mjs':'a'}}),/contract_path_not_permitted/);
 const risky={...input.proposal,contract:{...contract,risk:'medium'}};
 assert.throws(()=>planResearchPublication({...input,proposal:risky}),/contract_not_low_risk/);
});

test('a locked test that already passes on base, or a failing candidate, is refused',()=>{
 const input=fixture();
 assert.throws(()=>planResearchPublication({...input,evidence:{...input.evidence,baseFailed:false}}),/test_already_passes_on_base/);
 assert.throws(()=>planResearchPublication({...input,evidence:{...input.evidence,candidatePassed:false,accepted:false}}),/verification_not_accepted/);
 assert.throws(()=>planResearchPublication({...input,evidence:{...input.evidence,suitePassed:false,accepted:false}}),/verification_not_accepted/);
});

test('stale base, pause and duplicates are graceful holds',()=>{
 const input=fixture();
 assert.throws(()=>planResearchPublication({...input,currentMain:'b'.repeat(40)}),/stale_base/);
 assert.throws(()=>planResearchPublication({...input,paused:true}),/engineering_paused/);
 const branch=researchBranchName(input.evidence.proposalDigest);
 assert.throws(()=>planResearchPublication({...input,existingBranches:[branch]}),/duplicate_candidate_branch/);
 assert.throws(()=>planResearchPublication({...input,openPullRequests:[{title:'BADP research: research-fixture',head:{ref:'other'}}]}),/duplicate_candidate_pull_request/);
 assert.throws(()=>planResearchPublication({...input,openPullRequests:[{title:'other',head:{ref:branch}}]}),/duplicate_candidate_pull_request/);
});

test('provider or reviewer failure never publishes',()=>{
 const input=fixture();
 assert.throws(()=>planResearchPublication({...input,review:{...input.review,verdict:'hold',eligibleForPublication:false}}),/independent_review_not_approved/);
 assert.throws(()=>planResearchPublication({...input,review:{...input.review,independent:false}}),/independent_review_not_approved/);
 assert.throws(()=>planResearchPublication({...input,review:{...input.review,modelReviewed:false}}),/independent_review_not_approved/);
 assert.throws(()=>planResearchPublication({...input,review:{...input.review,route:'groq-20b'}}),/handoff_mismatch/);
});

test('tampered digests or patches are refused',()=>{
 const input=fixture();
 assert.throws(()=>planResearchPublication({...input,evidence:{...input.evidence,candidateDigests:{'preview/chat-page.mjs':'0'.repeat(64)}}}),/candidate_digest_mismatch/);
 assert.throws(()=>planResearchPublication({...input,sources:{'preview/chat-page.mjs':'const label="changed";\n'}}),/candidate_find_not_unique/);
 const proposal={...input.proposal,test:{...input.proposal.test,content:testContent+'// tampered'}};
 assert.throws(()=>planResearchPublication({...input,proposal}),/locked_test_digest_mismatch|evidence_provenance_mismatch/);
});

test('publish job is isolated from model keys and gated on an approved handoff',()=>{
 const lane=readFileSync('.github/workflows/free-agent-research-lane.yml','utf8');
 const publish=lane.slice(lane.indexOf('\n  publish:'));
 assert.match(publish,/needs: \[implement, verify, review\]/);
 assert.match(publish,/needs\.review\.outputs\.handoff_ready == 'true'/);
 assert.match(publish,/vars\.BADP_ENGINEERING_PAUSED != 'true'/);
 assert.match(publish,/contents: write/);
 assert.match(publish,/pull-requests: write/);
 assert.match(publish,/actions: write/);
 assert.match(publish,/scripts\/research-publish\.mjs/);
 assert.doesNotMatch(publish,/GROQ_API_KEY|CEREBRAS_API_KEY|OPENROUTER_API_KEY|CLOUDFLARE_WORKERS_AI_TOKEN/);
 const script=readFileSync('scripts/research-publish.mjs','utf8');
 assert.match(script,/createResearchHandoff/);
 assert.match(script,/waitForPullRequestWorkflow/);
 assert.match(script,/preview-deploy\.yml\/dispatches/);
 assert.doesNotMatch(script,/GROQ_API_KEY|CEREBRAS_API_KEY|OPENROUTER_API_KEY/);
});
