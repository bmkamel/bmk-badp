import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/development.mjs';

test('development-progress: developmentProgress behaviour',()=>{
 assert.equal(typeof mod.developmentProgress,'function','export developmentProgress must exist');
 assert.deepEqual({...mod.developmentProgress('test')},{step:2,of:3,fraction:2/3});
 assert.deepEqual({...mod.developmentProgress('nope')},{step:0,of:3,fraction:0});
});
