import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat.mjs';

test('version-of: versionOf behaviour',()=>{
 assert.equal(typeof mod.versionOf,'function','export versionOf must exist');
 const id='123e4567-e89b-12d3-a456-426614174000';assert.equal(mod.versionOf({attachment_name:null,attachment_text:JSON.stringify({versionOf:id,heading:'x'})}),id);
 assert.equal(mod.versionOf({attachment_name:'a.txt',attachment_text:'x'}),null);
});
