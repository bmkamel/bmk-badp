import test from 'node:test';
import assert from 'node:assert/strict';
import { renderCheckpoint, summarizeTeam } from '../scripts/team-checkpoint.mjs';

const revision = 'a'.repeat(40);
const prior = 'b'.repeat(40);
const row = (requirement, priority, verifierAvailable = true) => (
  { requirement, priority, verifierAvailable, base: revision, status: 'review-required', executionAuthorized: false }
);
const release = sourceSha => ({ sourceSha, healthObserved: true, correlatedDeployment: true, deploymentRun: 123 });

test('checkpoint joins same-revision inventory, independent QA and read-only release evidence', () => {
  const data = summarizeTeam({
    revision, quality: 'success', release: release(revision),
    research: { base: revision, dashboardOpportunities: [row('later', 4), row('first', 1), row('needs-verifier', 2, false)],
      sources: [{ status: 'retrieved', sha256: 'c'.repeat(64) }, { status: 'unavailable' }] },
  });
  assert.deepEqual(data.reviewCandidates, ['first', 'later']);
  assert.deepEqual(data.missingVerifier, ['needs-verifier']);
  assert.equal(data.sourcesRetrieved, 1);
  assert.equal(data.quality, 'success');
  assert.equal(data.releaseState, 'same-revision');
  assert.equal(data.executionAuthorized, false);
  assert.equal(data.agentProvenance, 'not-verified-by-checkpoint');
  assert.match(renderCheckpoint(data), /\/actions\/runs\/123/);
});

test('old deploy is never shown as current; missing or stale inputs do not manufacture a green checkpoint', () => {
  const stale = summarizeTeam({ revision, release: release(prior), quality: 'failure',
    research: { base: prior, dashboardOpportunities: [row('stale', 1)] } });
  assert.equal(stale.releaseState, 'different-revision');
  assert.equal(stale.inventoryVerified, false);
  assert.deepEqual(stale.reviewCandidates, []);
  assert.equal(stale.sourcesRetrieved, null);
  assert.equal(stale.quality, 'failure');
  const missing = summarizeTeam({ revision, release: { ...release(revision), correlatedDeployment: false } });
  assert.equal(missing.deploymentRun, null);
  assert.equal(missing.releaseState, 'unverified');
  assert.equal(missing.quality, 'unavailable');
});

test('untrusted content and authorization claims cannot become candidates or summary markup', () => {
  const data = summarizeTeam({ revision, research: { base: revision, dashboardOpportunities: [
    row('duplicate', 0), row('duplicate', 1, false),
    { ...row('another', 2), executionAuthorized: true },
    { ...row('different-base', 2), base: prior },
    { ...row('bad<script>', 0), title: '<script>inject</script>' },
  ] } });
  assert.deepEqual(data.reviewCandidates, []);
  assert.deepEqual(data.missingVerifier, ['duplicate']);
  assert.doesNotMatch(renderCheckpoint(data), /<\/?script\b[^>]*>|another|different-base/i);
  assert.throws(() => summarizeTeam({ revision: 'invalid' }), /invalid_checkpoint_revision/);
});
