import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/task-workspace.mjs';

test('feature3-release-readiness: releaseReadiness behaviour',()=>{
 assert.equal(typeof mod.releaseReadiness,'function','export releaseReadiness must exist');
 assert.equal(mod.releaseReadiness([{deployment:{state:'verified'}}],'en').verdict,'ready');
 assert.equal(mod.releaseReadiness([{deployment:{state:'failed'}}],'en').verdict,'blocked');
 assert.equal(mod.releaseReadiness([],'ar').verdict,'unverified');assert.match(mod.releaseReadiness([],'ar').label,/[\u0600-\u06FF]/u);
});
