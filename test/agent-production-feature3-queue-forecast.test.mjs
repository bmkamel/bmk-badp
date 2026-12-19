import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/engineering.mjs';

test('feature3-queue-forecast: queueForecast behaviour',()=>{
 assert.equal(typeof mod.queueForecast,'function','export queueForecast must exist');
 const f=mod.queueForecast([{status:'queued'},{status:'queued'},{status:'queued'}],2);assert.equal(f.queued,3);assert.equal(f.hours,1.5);assert.equal(f.verdict,'forecast');
 assert.equal(mod.queueForecast([],0).verdict,'unverified');assert.equal(mod.queueForecast([],0).hours,null);
});
