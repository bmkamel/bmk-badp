import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/development.mjs';

test('feature8-stage-done-board: stageDoneBoard behaviour',()=>{
 assert.equal(typeof mod.stageDoneBoard,'function','export stageDoneBoard must exist');
 assert.equal(mod.stageDoneBoard('done','en').done,true);assert.equal(mod.stageDoneBoard('preview','en').done,false);
 assert.equal(mod.stageDoneBoard(null,'en').stage,null);assert.match(mod.stageDoneBoard('test','ar').label,/[\u0600-\u06FF]/u);
});
