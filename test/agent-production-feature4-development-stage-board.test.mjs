import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/development.mjs';

test('feature4-development-stage-board: developmentStageBoard behaviour',()=>{
 assert.equal(typeof mod.developmentStageBoard,'function','export developmentStageBoard must exist');
 const b=mod.developmentStageBoard('test','en');assert.deepEqual(b.map(x=>x.state),['done','current','upcoming','upcoming']);
 assert.ok(mod.developmentStageBoard('failed','en').every(x=>x.state==='failed'));assert.ok(mod.developmentStageBoard('nope','en').every(x=>x.state==='upcoming'));assert.match(mod.developmentStageBoard('test','ar')[0].label,/[؀-ۿ]/u);
});
