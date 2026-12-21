import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {d1ModelBudget,freeModelCaps,freeTierFraction,verifiedFreeLimits,freeModelBudgetSchema} from '../src/free-model-budget.mjs';

const memory=()=>{
 const sql=new DatabaseSync(':memory:');
 sql.exec(readFileSync(new URL('../db/0021_free_model_budget.sql',import.meta.url),'utf8'));
 const db={prepare:q=>({bind:(...args)=>({run:()=>({meta:{changes:Number(sql.prepare(q).run(...args).changes)}})})})};
 return {sql,db};
};

test('caps are a governed fraction of verified free limits and never exceed them',()=>{
 const caps=freeModelCaps(0.25);
 assert.deepEqual(caps.find(c=>c.model==='openai/gpt-oss-120b'),{provider:'groq',model:'openai/gpt-oss-120b',requests:250,tokens:50000,perRequestTokens:8000});
 assert.equal(caps.find(c=>c.provider==='openrouter-free').requests,12);
 for(const fraction of [0.1,0.5,0.8])for(const cap of freeModelCaps(fraction)){
  const limit=verifiedFreeLimits.find(l=>l.model===cap.model);
  assert.ok(cap.requests<=limit.requestsPerDay);
  if(limit.tokensPerDay!==null)assert.ok(cap.tokens<=limit.tokensPerDay);
 }
 assert.throws(()=>freeModelCaps(0.9),/invalid_free_tier_fraction/);
 assert.throws(()=>freeModelCaps(0),/invalid_free_tier_fraction/);
 assert.equal(freeTierFraction(undefined),0.25);
 assert.equal(freeTierFraction('0.5'),0.5);
 for(const bad of ['1','0.95','abc','-0.2','0.5; DROP'])assert.throws(()=>freeTierFraction(bad),/invalid_free_tier_fraction/);
 assert.match(freeModelBudgetSchema,/ai_model_daily_budget/);
});

test('admission is durable per model, counts tokens and denies unknown routes',async()=>{
 const {sql,db}=memory();
 try{
  const budget=d1ModelBudget(db,{fraction:0.02});
  const req={providerId:'groq',model:'openai/gpt-oss-20b',inputBytes:300,maxCompletionTokens:1000,priority:'review'};
  const results=await Promise.all(Array.from({length:5},()=>budget.reserve(req)));
  assert.deepEqual(results.map(r=>r.allowed),[true,true,true,true,false],'4,000-token daily cap at 843 realistic tokens each (75 input + 768 typical completion)');
  assert.equal((await budget.reserve({...req,model:'openai/gpt-oss-120b'})).allowed,true,'other model keeps its own cap');
  assert.equal((await budget.reserve({...req,model:'paid/model'})).allowed,false);
  assert.equal((await budget.reserve({providerId:'openrouter-free',inputBytes:100,maxCompletionTokens:2048})).allowed,true);
  assert.equal((await budget.reserve({...req,model:'openai/gpt-oss-120b',inputBytes:30000})).allowed,false,'per-request token limit');
  assert.equal((await budget.reserve({...req,maxCompletionTokens:4096})).allowed,false);
  assert.equal(sql.prepare('SELECT tokens FROM ai_model_daily_budget WHERE model=?').get('openai/gpt-oss-20b').tokens,3372);
  assert.equal((await d1ModelBudget({prepare(){throw Error('offline');}}).reserve(req)).allowed,false);
 }finally{sql.close();}
});


test('first paced reservation respects its token ceiling and preserves critical capacity',async()=>{
 const {sql,db}=memory();
 try{
  const budget=d1ModelBudget(db,{fraction:0.02,now:()=>Date.UTC(2026,0,1)});
  const req={providerId:'groq',model:'openai/gpt-oss-20b',inputBytes:400,maxCompletionTokens:768};
  assert.equal((await budget.reserve({...req,priority:'propose'})).allowed,false);
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM ai_model_daily_budget').get().n,0);
  assert.equal((await budget.reserve({...req,priority:'critical'})).allowed,true);
 }finally{sql.close();}
});
