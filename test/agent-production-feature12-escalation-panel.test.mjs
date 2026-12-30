import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roles.mjs';

test('feature12-escalation-panel: escalationPanel behaviour',()=>{
 assert.equal(typeof mod.escalationPanel,'function','export escalationPanel must exist');
 assert.match(mod.escalationPanel('product-owner','en'),/<section/u);assert.match(mod.escalationPanel('product-owner','en'),/product-owner/u);
 assert.match(mod.escalationPanel('nope','en'),/unverified|unknown/iu);
 assert.match(mod.escalationPanel('product-owner','ar'),/[\u0600-\u06FF]/u);
});
