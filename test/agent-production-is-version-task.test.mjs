import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat.mjs';

test('is-version-task: isVersionTask behaviour',()=>{
 assert.equal(typeof mod.isVersionTask,'function','export isVersionTask must exist');
 const id='123e4567-e89b-12d3-a456-426614174000';assert.equal(mod.isVersionTask({attachment_name:null,attachment_text:JSON.stringify({versionOf:id,heading:'x'})}),true);
 assert.equal(mod.isVersionTask({attachment_name:'a.txt',attachment_text:'x'}),false);
});
