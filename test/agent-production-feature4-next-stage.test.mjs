import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/development.mjs';

test('feature4-next-stage: nextDevelopmentStage behaviour',()=>{
 assert.equal(typeof mod.nextDevelopmentStage,'function','export nextDevelopmentStage must exist');
 assert.equal(mod.nextDevelopmentStage('inspect','en').stage,'test');assert.equal(mod.nextDevelopmentStage('pending','en').stage,'inspect');
 assert.equal(mod.nextDevelopmentStage('done','en').stage,null);assert.equal(mod.nextDevelopmentStage('failed','en').stage,null);assert.match(mod.nextDevelopmentStage('done','ar').label,/[؀-ۿ]/u);
});
