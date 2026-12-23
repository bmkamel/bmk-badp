import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/development.mjs';

test('feature5-development-board: developmentBoard behaviour',()=>{
 assert.equal(typeof mod.developmentBoard,'function','export developmentBoard must exist');
 const b=mod.developmentBoard('test','en');assert.equal(b.percent,50);assert.equal(b.next,'preview');assert.equal(b.terminal,false);
 assert.equal(mod.developmentBoard('done','en').next,null);assert.equal(mod.developmentBoard(null,'en').stage,null);assert.match(mod.developmentBoard('test','ar').label,/[؀-ۿ]/u);
});
