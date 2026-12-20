import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-state.mjs';

test('paused-label: pausedLabel behaviour',()=>{
 assert.equal(typeof mod.pausedLabel,'function','export pausedLabel must exist');
 assert.notEqual(mod.pausedLabel(true,'en'),mod.pausedLabel(false,'en'));
 assert.match(mod.pausedLabel(true,'ar'),/[\u0600-\u06FF]/u);
});
