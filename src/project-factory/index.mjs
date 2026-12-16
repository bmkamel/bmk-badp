// BADP new-project factory: owner goal -> spec -> scaffold -> lane contracts
// -> preview + acceptance, under existing BADP governance. Dry-run by
// default; creating a repo or provisioning cloud resources is gated on
// owner approval + app permissions (governance.mjs) and never done here.
import { generateSpec } from './spec.mjs';
import { renderScaffold } from './scaffold.mjs';
import { laneContracts, initialLoopState, previewDeployPlan } from './loop.mjs';
import { checkScaffold } from './acceptance.mjs';
import { evaluateRepoCreation } from './governance.mjs';

export * from './spec.mjs';
export * from './scaffold.mjs';
export * from './governance.mjs';
export * from './loop.mjs';
export * from './acceptance.mjs';

// One-call dry-run plan: everything the director/owner needs to review
// before any externally-visible step exists.
export function planProject({ name, goal, owner, repoGate = {} } = {}) {
  const spec = generateSpec({ name, goal, owner });
  const files = renderScaffold(spec);
  return {
    spec,
    files: Object.keys(files).sort(),
    scaffold: files,
    contracts: laneContracts(spec),
    loop: initialLoopState(spec),
    preview: previewDeployPlan(spec),
    acceptance: checkScaffold(files, spec),
    repoCreation: evaluateRepoCreation(repoGate), // dry-run unless explicitly gated open
  };
}
