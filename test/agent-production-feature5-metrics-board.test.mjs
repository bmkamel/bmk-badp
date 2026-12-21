import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-result.mjs';

test('feature5-metrics-board: metricsBoard behaviour',()=>{
 assert.equal(typeof mod.metricsBoard,'function','export metricsBoard must exist');
 const b=mod.metricsBoard({queued:1,running:2,paused:0,review:3,blocked:1},'en');assert.deepEqual(b.map(x=>x.key),['queued','running','paused','review','blocked']);assert.equal(b[1].count,2);
 assert.ok(mod.metricsBoard(null,'en').every(x=>x.count===null));assert.match(mod.metricsBoard(null,'ar')[0].label,/[؀-ۿ]/u);
});
