import test from 'node:test';import assert from 'node:assert/strict';
import {cachedStatement,isD1QuotaError,d1DeferReason} from '../src/d1-read-economy.mjs';
test('SELECTs cached per process, writes never cached',async()=>{
 let n=0;const s=cachedStatement(async()=>({results:[++n]}));
 assert.equal((await s('SELECT 1')).results[0],1);
 assert.equal((await s('SELECT 1')).results[0],1);
 await s('INSERT INTO t VALUES(1)');await s('INSERT INTO t VALUES(1)');
 assert.equal(n,3);});
test('quota error serves stale cache and defers',async()=>{
 let fail=false;const s=cachedStatement(async()=>{if(fail)throw Error('d1_429 rows read limit');return {results:[7]};},{ttlMs:0});
 await s('SELECT x');fail=true;
 assert.equal((await s('SELECT x')).results[0],7);
 assert.ok(isD1QuotaError(Error('d1_429')));assert.equal(d1DeferReason(Error('d1_429')),'d1_quota_deferred');
 assert.equal(d1DeferReason(Error('boom')),null);});
