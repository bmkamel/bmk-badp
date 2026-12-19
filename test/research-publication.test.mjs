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

test('moved base rebases sequentially; pause and duplicates are graceful holds',()=>{
 const input=fixture();
 // Main advanced (earlier approved lane merged): rebase onto current
 // sources instead of holding as stale_base.
 const rebased=planResearchPublication({...input,currentMain:'b'.repeat(40),
  currentSources:{'preview/chat-page.mjs':'const extra=1;\nconst label="old-state";\n'},currentTestContent:null});
 assert.equal(rebased.rebased,true);
 assert.equal(rebased.publishBase,'b'.repeat(40));
 assert.equal(rebased.files['preview/chat-page.mjs'],'const extra=1;\nconst label="fixture-state";\n');
 // Genuine conflicts still hold: anchor gone, test already on main, or
 // no current sources supplied to rebase onto.
 assert.throws(()=>planResearchPublication({...input,currentMain:'b'.repeat(40),
  currentSources:{'preview/chat-page.mjs':'const label="other";\n'},currentTestContent:null}),/rebase_conflict/);
 assert.throws(()=>planResearchPublication({...input,currentMain:'b'.repeat(40),
  currentSources:{'preview/chat-page.mjs':'const label="old-state";\n'},currentTestContent:testContent}),/already_published_on_main/);
 assert.throws(()=>planResearchPublication({...input,currentMain:'b'.repeat(40)}),/stale_base_no_current_sources/);
 assert.throws(()=>planResearchPublication({...input,paused:true}),/engineering_paused/);
 const branch=researchBranchName(input.evidence.proposalDigest);
 assert.throws(()=>planResearchPublication({...input,existingBranches:[branch]}),/duplicate_candidate_branch/);
 assert.throws(()=>planResearchPublication({...input,openPullRequests:[{state:'open',user:{login:'bmk-badp-engineering[bot]',type:'Bot'},title:'BADP research: research-fixture',head:{ref:'other'}}]}),/duplicate_candidate_pull_request/);
 assert.throws(()=>planResearchPublication({...input,openPullRequests:[{title:'other',head:{ref:branch}}]}),/duplicate_candidate_pull_request/);
 // False positives must not hold publication: unrelated open human PR,
 // human PR sharing the title, and a closed bot PR for the same contract.
 assert.ok(planResearchPublication({...input,openPullRequests:[{state:'open',user:{login:'bmkamel',type:'User'},title:'Actions free operation guardrails',head:{ref:'codex/actions-free'}}]}));
 assert.ok(planResearchPublication({...input,openPullRequests:[{state:'open',user:{login:'bmkamel',type:'User'},title:'BADP research: research-fixture',head:{ref:'codex/manual'}}]}));
 assert.ok(planResearchPublication({...input,openPullRequests:[{state:'closed',user:{login:'bmk-badp-engineering[bot]',type:'Bot'},title:'BADP research: research-fixture',head:{ref:'other'}}]}));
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

test('approval quorum and publisher pool gate publication, legacy handoffs fall back',()=>{
 // Legacy handoff without approver records: verification + independent
 // review map to quality-lead + scope-reviewer, publisher defaults to pool.
 const legacy=planResearchPublication(fixture());
 assert.deepEqual(legacy.approval.approvals,['quality-lead','scope-reviewer']);
 assert.equal(legacy.approval.publisher,'release-verifier');
 assert.equal(legacy.approval.legacyFallback,true);
 // Recorded approvals: any 2 distinct pool approvers excluding implementer/test author.
 const ok=fixture();ok.handoff={...ok.handoff,implementer:'frontend-engineer',
  testAuthor:'unit-test-specialist',approvals:['company-director','application-security'],
  publisher:'release-observer'};
 const plan=planResearchPublication(ok);
 assert.equal(plan.approval.legacyFallback,false);
 assert.equal(plan.approval.publisher,'release-observer');
 // One approver, duplicates, or implementer/test-author approvals never form quorum.
 for(const approvals of [['quality-lead'],['quality-lead','quality-lead'],
   ['implementation-lead','quality-lead'],['unit-test-specialist','scope-reviewer'],
   ['frontend-engineer','public-researcher']]){
  const input=fixture();input.handoff={...input.handoff,implementer:'implementation-lead',
   testAuthor:'unit-test-specialist',approvals,publisher:'release-verifier'};
  assert.throws(()=>planResearchPublication(input),/approval_quorum_not_met/,approvals.join(','));
 }
 // Publisher must be in the 4-pool and not the implementer/test author.
 for(const publisher of ['frontend-engineer','scope-reviewer','unit-test-specialist']){
  const input=fixture();input.handoff={...input.handoff,approvals:['quality-lead','company-director'],publisher};
  assert.throws(()=>planResearchPublication(input),/publisher_not_authorized/,publisher);
 }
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
 // Approved lanes queue FIFO instead of cancelling the pending publish.
 assert.match(publish,/group: badp-research-publish\s+queue: max/);
 assert.doesNotMatch(publish,/cancel-in-progress: true/);
 assert.doesNotMatch(publish,/GROQ_API_KEY|CEREBRAS_API_KEY|OPENROUTER_API_KEY|CLOUDFLARE_WORKERS_AI_TOKEN/);
 const script=readFileSync('scripts/research-publish.mjs','utf8');
 assert.match(script,/createResearchHandoff/);
 assert.match(script,/waitForPullRequestWorkflow/);
 assert.match(script,/preview-deploy\.yml\/dispatches/);
 assert.match(script,/update-branch/);
 assert.doesNotMatch(script,/assert\.equal\(\(await github\('\/git\/ref\/heads\/main'\)\)\.object\.sha,base,'stale_base'\)/);
 assert.doesNotMatch(script,/GROQ_API_KEY|CEREBRAS_API_KEY|OPENROUTER_API_KEY/);
});
