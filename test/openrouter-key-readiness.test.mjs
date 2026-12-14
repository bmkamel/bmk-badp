import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openRouterKeyReadiness} from '../scripts/openrouter-key-readiness.mjs';
test('readiness calls only the authenticated key metadata endpoint and returns no identifying data',async()=>{
 const r=await openRouterKeyReadiness('fixture',{fetcher:async(url,options)=>{
  assert.equal(url,'https://openrouter.ai/api/v1/key');assert.equal(options.method,'GET');assert.equal(options.redirect,'error');assert.equal(options.headers.authorization,'Bearer fixture');assert.equal(options.body,undefined);
  return Response.json({data:{is_free_tier:true,label:'sensitive-label',limit_remaining:0}});
 }});
 assert.equal(r,'authenticated');
});
test('credential check reports bounded status without inference or exposing errors',async()=>{
 assert.equal(await openRouterKeyReadiness('',{fetcher:()=>assert.fail('network')}),'key_missing');
 for(const [status,expected] of [[401,'auth_rejected'],[403,'policy_rejected'],[429,'rate_limited'],[500,'metadata_unavailable']])assert.equal(await openRouterKeyReadiness('fixture',{fetcher:async()=>new Response('private detail',{status})}),expected);
 assert.equal(await openRouterKeyReadiness('fixture',{fetcher:async()=>Response.json({data:{is_free_tier:false,is_management_key:true}})}),'management_key_rejected');
 assert.equal(await openRouterKeyReadiness('fixture',{fetcher:async()=>{throw Error('private detail');}}),'metadata_unavailable');
 assert.equal(await openRouterKeyReadiness('fixture',{fetcher:async()=>Response.json({data:{}})}),'metadata_unverified');
});
