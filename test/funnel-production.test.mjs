import test from 'node:test';
import assert from 'node:assert/strict';
import {shadowFailureOutcome} from '../scripts/research-shadow-intake.mjs';

test('transient funnel failures are retryable, safety failures stay held',()=>{
 for(const reason of ['free_capacity_exhausted','prompt_contract_rejected:56:weak-acceptance','agent_no_output','invalid_patches','candidate_no_effect','independent_reviewer_unavailable','no_eligible_model'])
  assert.equal(shadowFailureOutcome(reason),'retryable_capacity',reason);
 for(const reason of ['possible_secret','emergency_stop','role_withdrawn','proposal_provenance_mismatch','shadow_claim_missing'])
  assert.equal(shadowFailureOutcome(reason),'held',reason);
});
