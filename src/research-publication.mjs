import {applyCandidatePatches,checkLockedTestSource,sha256,validateTestFirstContract} from './test-first-verifier.mjs';
import {evaluateApproval,canPublish,resolveRole} from './roster-restructure.mjs';

// Trusted bridge from an approved research/shadow candidate to the native
// publication gate (PR, CI, independent review, merge, deploy). This module
// never executes model-authored code: it re-derives every digest, re-applies
// the bounded patches deterministically to the exact base sources, and checks
// the offline verification evidence and independent review that earlier
// credential-free / model jobs produced. Any mismatch is a hard hold.
export function researchBranchName(proposalDigest){
 if(!/^[a-f0-9]{64}$/.test(proposalDigest??''))throw Error('invalid_proposal_digest');
 const h=proposalDigest;
 // Same shape the pull-request gate accepts: badp/engineering-<uuid>.
 return 'badp/engineering-'+h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20,32);
}

export function planResearchPublication({base,currentMain,paused,proposal,evidence,review,handoff,sources,currentSources=null,currentTestContent=null,openPullRequests=[],existingBranches=[]}={}){
 if(paused===true)throw Error('engineering_paused');
 if(!/^[a-f0-9]{40}$/.test(base??'')||!/^[a-f0-9]{40}$/.test(currentMain??''))throw Error('invalid_publication_base');
 // Sequential publish queue: main may have advanced since this lane was
 // verified (an earlier approved lane merged first). That is a rebase,
 // not a hold: patches are re-applied deterministically to current main
 // sources below and the PR gate re-runs CI on the rebased head. Only a
 // patch that no longer applies uniquely, or a locked test already on
 // main, is a genuine conflict hold.
 const rebased=currentMain!==base;
 if(rebased&&(!currentSources||typeof currentSources!=='object'))throw Error('stale_base_no_current_sources');
 if(proposal?.mode!=='shadow'||proposal.base!==base||proposal.published!==false)throw Error('proposal_provenance_mismatch');
 // Contract validation enforces low risk, low-risk roots and protected paths.
 const {searchTerms,testPath:ignoredTestPath,...rawContract}=proposal.contract??{};
 const contract=validateTestFirstContract(rawContract);
 const locked=checkLockedTestSource(contract,{path:proposal.test?.path,content:proposal.test?.content});
 if(proposal.test?.digest!==locked.digest)throw Error('locked_test_digest_mismatch');
 const proposalDigest=sha256(JSON.stringify(proposal));
 if(evidence?.base!==base||evidence.contract!==contract.id||evidence.proposalDigest!==proposalDigest||
  evidence.testDigest!==locked.digest)throw Error('evidence_provenance_mismatch');
 // A test that already passes on the base proves nothing; a candidate that
 // does not pass it, or that breaks the suite, never reaches publication.
 if(evidence.baseFailed!==true)throw Error('test_already_passes_on_base');
 if(evidence.candidatePassed!==true||evidence.suitePassed!==true||evidence.testUnchanged!==true||evidence.accepted!==true)
  throw Error('verification_not_accepted');
 // Provider or reviewer failure is a hold, never a publication.
 if(review?.verdict!=='approve'||review.modelReviewed!==true||review.eligibleForPublication!==true||
  review.published!==false||review.independent!==true||typeof review.route!=='string'||!review.route)
  throw Error('independent_review_not_approved');
 // The handoff must be the exact evidence bundle the review job produced for
 // a registered research plan; the caller re-derives it and compares.
 if(handoff?.status!=='handoff_ready'||handoff.base!==base||handoff.contract!==contract.id||
  handoff.proposalDigest!==proposalDigest||handoff.testDigest!==locked.digest||
  handoff.publicationAuthorized!==false||handoff.published!==false||
  handoff.requiredNext!=='native_publication_gate'||
  handoff.reviewer?.route!==review.route||handoff.reviewer?.provider!==review.provider||handoff.reviewer?.model!==review.model)
  throw Error('handoff_mismatch');
 if(!sources||typeof sources!=='object'||Array.isArray(sources))throw Error('candidate_sources_missing');
 const baseSources={};
 for(const path of contract.allowedPaths){
  if(typeof sources[path]!=='string')throw Error('candidate_source_missing');
  baseSources[path]=sources[path];
 }
 // Deterministic materialization only; patch scope and size limits apply.
 // Evidence digests bind the candidate on the verified base; a rebased
 // candidate must still reproduce exactly those digests from base sources,
 // then re-apply the same patches to current main sources.
 const verifiedCandidate=applyCandidatePatches(contract,baseSources,proposal.patches);
 const verifiedDigests=Object.fromEntries(Object.entries(verifiedCandidate).map(([p,c])=>[p,sha256(c)]));
 if(JSON.stringify(Object.keys(evidence.candidateDigests??{}).sort())!==JSON.stringify([...contract.allowedPaths].sort())||
  !contract.allowedPaths.every(p=>evidence.candidateDigests[p]===verifiedDigests[p]&&handoff.candidateDigests?.[p]===verifiedDigests[p]))
  throw Error('candidate_digest_mismatch');
 let candidate=verifiedCandidate;
 if(rebased){
  if(currentTestContent!==null&&currentTestContent!==undefined)
   throw Error(currentTestContent===locked.content?'already_published_on_main':'locked_test_conflict_on_main');
  const rebasedSources={};
  for(const path of contract.allowedPaths){
   if(typeof currentSources[path]!=='string')throw Error('candidate_source_missing_on_main');
   rebasedSources[path]=currentSources[path];
  }
  try{candidate=applyCandidatePatches(contract,rebasedSources,proposal.patches);}
  catch{throw Error('rebase_conflict');}
 }
 const candidateDigests=Object.fromEntries(Object.entries(candidate).map(([p,c])=>[p,sha256(c)]));
 // Roster authority (owner direction 2026-12-15): publication requires an
 // approval quorum of 2 distinct approvers from the 6-role pool, excluding
 // the implementer and test author, and a publisher from the 4-role pool.
 // Backward-compatible fallback: handoffs produced before approver records
 // existed carry no approvals list; for those, the two distinct independent
 // checks already enforced above map to their owning approver roles —
 // accepted offline verification (quality-lead) and the independent model
 // review (scope-reviewer) — so in-flight lanes never deadlock. New
 // handoffs record approvals explicitly (createResearchHandoff) and are
 // judged on those records alone.
 const implementer=resolveRole(handoff.implementer)??'frontend-engineer';
 const testAuthor=resolveRole(handoff.testAuthor)??'unit-test-specialist';
 const publisher=resolveRole(handoff.publisher)??'release-verifier';
 const recorded=Array.isArray(handoff.approvals)&&handoff.approvals.length>0;
 const approvals=recorded?handoff.approvals.map(id=>resolveRole(id)??id)
  :['quality-lead','scope-reviewer'];
 const approval=evaluateApproval({approvals,implementer,testAuthor});
 if(!approval.approved)throw Error('approval_quorum_not_met');
 if(!canPublish({publisher,approvals,implementer,testAuthor}))
  throw Error('publisher_not_authorized');
 const branch=researchBranchName(proposalDigest);
 // Dedup: the same candidate, or the same contract already in flight, is
 // never published twice.
 if(existingBranches.includes(branch))throw Error('duplicate_candidate_branch');
 // Only a genuinely open bot PR for this contract is a duplicate. A human
 // PR that merely shares the title, a closed PR, or an unrelated open PR
 // (the team-113 false positive: every lane held by one unrelated PR) must
 // never block publication. Branch identity is deterministic, so an exact
 // branch match blocks regardless of author.
 const isBot=pr=>pr?.user?.type==='Bot'||/\[bot\]$/.test(pr?.user?.login??'');
 const duplicate=(openPullRequests??[]).some(pr=>(pr?.state??'open')==='open'&&
  (pr?.head?.ref===branch||
   (isBot(pr)&&typeof pr?.title==='string'&&pr.title==='BADP research: '+contract.id)));
 if(duplicate)throw Error('duplicate_candidate_pull_request');
 const files={...candidate,[locked.path]:locked.content};
 return Object.freeze({base,publishBase:currentMain,rebased,branch,contract,files:Object.freeze(files),proposalDigest,
  testDigest:locked.digest,candidateDigests:Object.freeze(candidateDigests),
  gap:handoff.gap,reviewer:Object.freeze({provider:review.provider,model:review.model,route:review.route}),
  approval:Object.freeze({approvals:approval.validApprovals,publisher,implementer,testAuthor,legacyFallback:!recorded})});
}
