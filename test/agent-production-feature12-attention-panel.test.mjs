import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-page.mjs';

test('feature12-attention-panel: attentionPanel behaviour',()=>{
 assert.equal(typeof mod.attentionPanel,'function','export attentionPanel must exist');
 assert.match(mod.attentionPanel({colleagues:[{id:'quality-lead',status:'blocked'}]},'en'),/quality-lead/u);
 assert.match(mod.attentionPanel({colleagues:[]},'en'),/clear|none|no /iu);
 assert.match(mod.officePage('en'),/<section/u);
});
