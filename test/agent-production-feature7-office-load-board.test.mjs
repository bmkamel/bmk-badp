import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-state.mjs';

test('feature7-office-load-board: officeLoadBoard behaviour',()=>{
 assert.equal(typeof mod.officeLoadBoard,'function','export officeLoadBoard must exist');
 const b=mod.officeLoadBoard({paused:false,assignments:[{status:'running'}]},'en');assert.equal(b.total,1);assert.equal(b.load,'busy');
 assert.equal(mod.officeLoadBoard(null,'ar').load,'idle');assert.match(mod.officeLoadBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
