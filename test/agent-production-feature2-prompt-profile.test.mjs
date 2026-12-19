import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat.mjs';

test('feature2-prompt-profile: promptProfile behaviour',()=>{
 assert.equal(typeof mod.promptProfile,'function','export promptProfile must exist');
 const p=mod.promptProfile('مرحبا بالعالم','en');assert.equal(p.arabic,true);assert.equal(p.words,2);
 assert.equal(mod.promptProfile(null,'en').chars,0);assert.match(mod.promptProfile('hello world','ar').label,/[\u0600-\u06FF]/u);
});
