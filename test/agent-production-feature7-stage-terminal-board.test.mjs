import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/development.mjs';

test('feature7-stage-terminal-board: stageTerminalBoard behaviour',()=>{
 assert.equal(typeof mod.stageTerminalBoard,'function','export stageTerminalBoard must exist');
 const b=mod.stageTerminalBoard('en');assert.deepEqual(b.map(x=>x.stage),['pending','inspect','test','preview','done','failed']);assert.equal(b[4].terminal,true);assert.equal(b[0].terminal,false);
 assert.match(mod.stageTerminalBoard('ar')[0].label,/[\u0600-\u06FF]/u);
});
