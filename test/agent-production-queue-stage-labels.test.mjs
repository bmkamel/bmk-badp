import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/engineering.mjs';

test('queue-stage-labels: queueStageLabel behaviour',()=>{
 assert.equal(typeof mod.queueStageLabel,'function','export queueStageLabel must exist');
 for(const s of ['queued','running','paused','blocked','verified','needs_scope']){assert.ok(mod.queueStageLabel(s,'en').length>2);assert.match(mod.queueStageLabel(s,'ar'),/[\u0600-\u06FF]/u);}
 assert.equal(mod.queueStageLabel('nope','en'),mod.queueStageLabel('queued','en'));
});
