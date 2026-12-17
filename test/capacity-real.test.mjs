import test from 'node:test';
import assert from 'node:assert/strict';
import {estimateTokens,actualTokens,adaptiveLaneCount,d1ModelBudget} from '../src/free-model-budget.mjs';
import {orderForCritical} from '../src/free-route-rotation.mjs';

test('estimate tracks real usage instead of charging maximums',()=>{
 // 12KB prompt: old math charged 4000+2048=6048; real is ~3000+~500.
 assert.equal(estimateTokens(12000,2048),3768);
 assert.ok(estimateTokens(12000,2048)<5000);
});
test('actualTokens reads provider usage shapes',()=>{
 assert.equal(actualTokens({total_tokens:3500}),3500);
 assert.equal(actualTokens({prompt_tokens:3000,completion_tokens:500}),3500);
 assert.equal(actualTokens(null),null);
 assert.equal(actualTokens({}),null);
});
test('reconcile refunds overestimate to the daily counter',async()=>{
 const binds=[];
 const db={prepare:sql=>({bind:(...a)=>{binds.push([sql,...a]);return{run:async()=>({meta:{changes:1}})};}})};
 const budget=d1ModelBudget(db,{fraction:0.8});
 const r=await budget.reconcile({providerId:'groq',model:'openai/gpt-oss-120b',reservedTokens:6000,usage:{total_tokens:3500}});
 assert.deepEqual(r,{settled:true,delta:-2500});
 assert.equal(binds[0][1],-2500);
 const noUsage=await budget.reconcile({providerId:'groq',model:'x',reservedTokens:6000,usage:null});
 assert.equal(noUsage.settled,false);
});
test('adaptive lanes shrink as capacity is spent',()=>{
 assert.equal(adaptiveLaneCount(0.2),3);
 assert.equal(adaptiveLaneCount(0.6),2);
 assert.equal(adaptiveLaneCount(0.8),1);
 assert.equal(adaptiveLaneCount(0.95),1);
 assert.equal(adaptiveLaneCount(0.2,12),3);
});
test('critical ordering rescues keyless and local routes',()=>{
 const routes=[{id:'a'},{id:'b'},{id:'c'},{id:'d'},{id:'ovh',keyless:true},{id:'e'},{id:'local',provider:'local'}];
 assert.deepEqual(orderForCritical(routes).map(r=>r.id),['a','b','c','ovh','local','d','e']);
});
