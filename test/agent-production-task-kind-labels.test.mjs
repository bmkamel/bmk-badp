import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-result.mjs';

test('task-kind-labels: taskKindLabel behaviour',()=>{
 assert.equal(typeof mod.taskKindLabel,'function','export taskKindLabel must exist');
 for(const k of ['report','code','design','general']){const l=mod.taskKindLabel(k);assert.ok(l.en.length>2&&/[\u0600-\u06FF]/u.test(l.ar));}
 assert.deepEqual(mod.taskKindLabel('nope'),mod.taskKindLabel('general'));
 assert.ok(Object.isFrozen(mod.taskKindLabel('code')));
});
