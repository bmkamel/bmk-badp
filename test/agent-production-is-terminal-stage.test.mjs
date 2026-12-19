import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/development.mjs';

test('is-terminal-stage: isTerminalStage behaviour',()=>{
 assert.equal(typeof mod.isTerminalStage,'function','export isTerminalStage must exist');
 assert.equal(mod.isTerminalStage('done'),true);assert.equal(mod.isTerminalStage('failed'),true);
 assert.equal(mod.isTerminalStage('test'),false);assert.equal(mod.isTerminalStage('nope'),false);
});
