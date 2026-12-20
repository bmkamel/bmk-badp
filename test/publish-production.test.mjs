import test from 'node:test';
import assert from 'node:assert/strict';
import {capacityCeiling,d1ModelBudget} from '../src/free-model-budget.mjs';

test('standard work is paced across the day, critical keeps full cap',()=>{
 const morning=Date.UTC(2026,0,1,0),evening=Date.UTC(2026,0,1,20);
 assert.ok(capacityCeiling('standard',morning)<0.3);
 assert.ok(capacityCeiling('standard',evening)>capacityCeiling('standard',morning));
 assert.ok(capacityCeiling('standard',evening)<=0.6);
 assert.equal(capacityCeiling('critical',morning),1);
 assert.equal(capacityCeiling(undefined,morning),capacityCeiling('propose',morning)); // least privilege: missing priority never gets full cap
});

test('reserve binds paced ceilings for standard, full for critical',async()=>{
 const binds=[];
 const db={prepare:()=>({bind:(...a)=>{binds.push(a);return{run:async()=>({meta:{changes:1}})};}})};
 const budget=d1ModelBudget(db,{fraction:0.8,now:()=>Date.UTC(2026,0,1,0)});
 await budget.reserve({providerId:'groq',model:'openai/gpt-oss-120b',inputBytes:3000,maxCompletionTokens:2048,priority:'standard'});
 await budget.reserve({providerId:'groq',model:'openai/gpt-oss-120b',inputBytes:3000,maxCompletionTokens:2048,priority:'critical'});
 assert.ok(binds[0][4]<binds[1][4],'standard token ceiling below critical');
 assert.equal(binds[1][4],160000);
});
