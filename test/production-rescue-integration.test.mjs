import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createRotatingInfer} from '../src/free-route-rotation.mjs';
import {reviewProposal} from '../src/free-agent-pipeline.mjs';
import {sha256} from '../src/test-first-verifier.mjs';

for (const local of [false,true]) test(`independent review uses ${local?'local after keyless outages':'keyless'} rescue`,async()=>{
 const sql=new DatabaseSync(':memory:');
 sql.exec(readFileSync(new URL('../db/0021_free_model_budget.sql',import.meta.url),'utf8'));
 const db={prepare:q=>({bind:(...args)=>({run:()=>({meta:{changes:Number(sql.prepare(q).run(...args).changes)}})})})};
 const calls=[];
 const fetcher=async url=>{
  calls.push(url);
  if(local&&!url.startsWith('http://127.0.0.1:'))return new Response('',{status:429});
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({verdict:'approve',reasons:['checked']})}}]});
 };
 try{
  const infer=createRotatingInfer({db,localPort:18739,fraction:0.8,fetcher}).infer;
  const base='a'.repeat(40), content='locked';
  const proposal={base,contract:{id:'fixture'},test:{content,digest:sha256(content)},patches:[],stages:[{route:'workers-ai-gemma',provider:'workers-ai',model:'@cf/google/gemma-4-26b-a4b-it'}]};
  const evidence={base,proposalDigest:sha256(JSON.stringify(proposal)),testDigest:proposal.test.digest,accepted:true,baseFailed:true,candidatePassed:true,suitePassed:true};
  const result=await reviewProposal({proposal,evidence,infer,requireIndependent:true});
  assert.equal(result.verdict,'approve');
  assert.equal(result.route,local?'local-qwen-7b':'ovh-gpt-oss-120b');
  assert.equal(result.independent,true);
  assert.equal(result.published,false);
  if(local)assert.ok(calls.some(url=>url.startsWith('https://')));
 }finally{sql.close();}
});
