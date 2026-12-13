import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const sha = /^[a-f0-9]{40}$/u;
const safeId = /^[a-z][a-z0-9-]{0,79}$/u;
const maxArtifactSize = 2 * 1024 * 1024;

export function summarizeTeam({ revision, research, release, quality } = {}) {
  if (!sha.test(revision ?? '')) throw Error('invalid_checkpoint_revision');
  const inventoryVerified = research?.base === revision && Array.isArray(research.dashboardOpportunities);
  const opportunities = inventoryVerified ? research.dashboardOpportunities : [];
  const candidates = opportunities.filter(entry =>
    entry?.base === revision && entry.executionAuthorized === false &&
    entry.status === 'review-required' && safeId.test(entry.requirement ?? '') &&
    Number.isSafeInteger(entry.priority) && entry.priority >= 0 &&
    typeof entry.verifierAvailable === 'boolean'
  ).sort((a, b) => a.priority - b.priority || a.requirement.localeCompare(b.requirement));
  const byId = new Map();
  for (const {requirement, verifierAvailable} of candidates) {
    // Conflicting signals must not be promoted to review-ready.
    byId.set(requirement, (byId.get(requirement) ?? true) && verifierAvailable);
  }
  const liveSha = release?.healthObserved === true && sha.test(release.sourceSha ?? '') ? release.sourceSha : null;
  const deploymentRun = liveSha && release.correlatedDeployment === true &&
    Number.isSafeInteger(release.deploymentRun) && release.deploymentRun > 0 ? release.deploymentRun : null;
  return {
    revision,
    inventoryVerified,
    sourcesRetrieved: inventoryVerified && Array.isArray(research.sources)
      ? research.sources.filter(source => source?.status === 'retrieved' && sha256(source.sha256)).length : null,
    reviewCandidates: [...byId].filter(([, ready]) => ready).map(([id]) => id),
    missingVerifier: [...byId].filter(([, ready]) => !ready).map(([id]) => id),
    quality: ['success', 'failure', 'cancelled', 'skipped'].includes(quality) ? quality : 'unavailable',
    liveSha,
    deploymentRun,
    releaseState: deploymentRun ? liveSha === revision ? 'same-revision' : 'different-revision' : 'unverified',
    agentProvenance: 'not-verified-by-checkpoint',
    executionAuthorized: false,
  };
}
const sha256 = value => typeof value === 'string' && /^[a-f0-9]{64}$/u.test(value);

function readArtifact(file) {
  if (!file) return null;
  try {
    const stat = statSync(file);
    if (!stat.isFile() || stat.size > maxArtifactSize) return null;
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch { return null; }
}
export function renderCheckpoint(summary) {
  const list = ids => ids.map(id => '\x60' + id + '\x60').join(', ') || 'None reported';
  return [
    '## BADP engineering team',
    'Revision: `' + summary.revision + '`',
    'Official research sources retrieved: ' + (summary.sourcesRetrieved ?? 'unavailable'),
    'Review candidates with an available verifier: ' + list(summary.reviewCandidates),
    'Research candidates needing a verifier: ' + list(summary.missingVerifier),
    'Independent tests: ' + summary.quality,
    'Deployment evidence: ' + summary.releaseState + (summary.deploymentRun
      ? ' ([verified deploy run](https://github.com/bmkamel/bmk-badp/actions/runs/' + summary.deploymentRun + '), revision `' + summary.liveSha + '`)' : ''),
    'This report does not prove which engine generated a patch, grant execution permission, merge, or deploy.',
    '',
  ].join('\n\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , researchPath, releasePath, outputPath] = process.argv;
  const summary = summarizeTeam({
    revision: process.env.GITHUB_SHA,
    research: readArtifact(researchPath),
    release: readArtifact(releasePath),
    quality: process.env.TEAM_QUALITY_RESULT,
  });
  writeFileSync(outputPath, JSON.stringify(summary, null, 2) + '\n', { flag: 'wx' });
  console.log(renderCheckpoint(summary));
}
