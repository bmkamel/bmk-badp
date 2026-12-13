import test from 'node:test';
import assert from 'node:assert/strict';
import {nextIndependentTask} from '../src/task-coordination.mjs';

const busy={id:'active',repository:'BMKamel/BMK-BADP',paths:['src/task-coordination.mjs']};
const queued=(id,repository,paths,priority=0)=>({id,repository,paths,priority,status:'queued'});

test('repository name casing cannot hide overlap in the same repository',()=>{
  const blocked=queued('blocked','bmkamel/bmk-badp',busy.paths);
  const next=queued('next','Bmkamel/bmk-badp',['src/projects.mjs'],10);
  assert.equal(nextIndependentTask({tasks:[blocked],active:[busy]}),null);
  assert.equal(nextIndependentTask({tasks:[blocked,next],active:[busy]}),next);
});
test('an identical path in another repository can still be scheduled',()=>{
  const other=queued('other','another/bmk-badp',busy.paths);
  assert.equal(nextIndependentTask({tasks:[other],active:[busy]}),other);
});
