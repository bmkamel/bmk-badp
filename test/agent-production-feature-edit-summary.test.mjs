import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat.mjs';

test('feature-edit-summary: editSummary behaviour',()=>{
 assert.equal(typeof mod.editSummary,'function','export editSummary must exist');
 assert.equal(mod.editSummary('change the title "Hello"','en').kind,'heading');
 assert.equal(mod.editSummary('hello','en').kind,'none');assert.match(mod.editSummary('hello','ar').label,/[؀-ۿ]/u);
});
