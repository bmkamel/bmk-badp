import test from 'node:test';
import assert from 'node:assert/strict';
import {collectModuleGraph, manifestDrift, braceListLine, parseRelativeImports} from '../src/upload-manifest.mjs';
import {planCiRepair, MAX_REPAIR_ATTEMPTS} from '../src/ci-repair.mjs';

const files = {
  'preview/worker.mjs': "import './office.mjs'; import x from '../src/roster-restructure.mjs';",
  'preview/office.mjs': "import '../src/company-roster.mjs';",
  'src/roster-restructure.mjs': "import './company-roster.mjs';",
  'src/company-roster.mjs': 'export const x=1;',
};
test('manifest generated from import graph includes transitive src modules', () => {
  const mods = collectModuleGraph('preview/worker.mjs', p => files[p] ?? null);
  assert.deepEqual(mods, ['preview/office.mjs','preview/worker.mjs','src/company-roster.mjs','src/roster-restructure.mjs']);
  assert.match(braceListLine(mods), /src\/\{company-roster,roster-restructure\}\.mjs/);
});
test('drift reports exact missing modules', () => {
  const d = manifestDrift(['src/a.mjs','src/b.mjs'], ['src/a.mjs']);
  assert.equal(d.ok, false); assert.deepEqual(d.missing, ['src/b.mjs']);
});
test('missing module in graph throws with path', () => {
  assert.throws(() => collectModuleGraph('preview/worker.mjs', () => null), /missing module/);
});
test('repair lane: team CI failure proposes smallest fix, never merges red', () => {
  const p = planCiRepair({conclusion:'failure', isTeamPr:true});
  assert.equal(p.action, 'repair_pr'); assert.equal(p.role, 'maintenance-engineer');
  assert.equal(p.mergeRed, false); assert.equal(p.requiresQuorum, true);
});
test('repair lane: workflow fix without BADP App permission records exact patch', () => {
  const p = planCiRepair({conclusion:'failure', isTeamPr:true, fixTouchesWorkflow:true, badpAppHasWorkflows:false});
  assert.equal(p.action, 'record_patch'); assert.match(p.ownerAction, /Workflows/);
  const ok = planCiRepair({conclusion:'failure', isTeamPr:true, fixTouchesWorkflow:true, badpAppHasWorkflows:true});
  assert.equal(ok.action, 'repair_pr');
});
test('repair lane: pause, protected paths, attempt cap, non-team all stop repair', () => {
  assert.equal(planCiRepair({conclusion:'failure', isTeamPr:true, paused:true}).action, 'hold');
  assert.equal(planCiRepair({conclusion:'failure', isTeamPr:true, touchedPaths:['preview/worker.mjs']}).action, 'escalate_owner');
  assert.equal(planCiRepair({conclusion:'failure', isTeamPr:true, attempts:MAX_REPAIR_ATTEMPTS}).action, 'escalate_owner');
  assert.equal(planCiRepair({conclusion:'failure', isTeamPr:false}).action, 'ignore');
  assert.equal(planCiRepair({conclusion:'success', isTeamPr:true}).action, 'ignore');
});

test('import-shaped text inside embedded data strings is not a module', () => {
  const embedded = 'export const idx={files:[{content:"import {x} from \'./director-evidence-contract.mjs\';"}]};';
  assert.deepEqual(parseRelativeImports(embedded), []);
  assert.deepEqual(parseRelativeImports("import './office.mjs'; const s=\"from './nope.mjs'\";"), ['./office.mjs']);
});
