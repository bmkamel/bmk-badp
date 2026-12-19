import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-state.mjs';

test('feature-office-health: officeHealth behaviour',()=>{
 assert.equal(typeof mod.officeHealth,'function','export officeHealth must exist');
 assert.equal(mod.officeHealth({paused:true,assignments:[]},'en').verdict,'paused');
 assert.equal(mod.officeHealth({paused:false,assignments:[{status:'blocked'}]},'en').verdict,'blocked');
 assert.equal(mod.officeHealth(null,'ar').verdict,'unverified');assert.match(mod.officeHealth(null,'ar').label,/[؀-ۿ]/u);
});
