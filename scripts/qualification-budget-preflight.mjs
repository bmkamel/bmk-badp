import {appendFileSync} from 'node:fs';
import assert from 'node:assert/strict';
assert.equal(process.env.GITHUB_REPOSITORY,'bmkamel/bmk-badp');
assert.equal(process.env.GITHUB_REF,'refs/heads/main');
assert.ok(process.env.CF_TOKEN&&process.env.GITHUB_OUTPUT);
const response=await fetch('https://api.cloudflare.com/client/v4/accounts/bae249433042911808956a8d6f145ba2/d1/database/c52bcd53-f510-4340-9a96-30eef4127345/query',{method:'POST',headers:{authorization:'Bearer '+process.env.CF_TOKEN,'content-type':'application/json'},body:JSON.stringify({sql:"SELECT COALESCE((SELECT requests FROM ai_daily_budget WHERE provider='groq' AND day=CAST(unixepoch()/86400 AS INTEGER)),0) AS requests, COALESCE((SELECT units FROM ai_daily_budget WHERE provider='groq' AND day=CAST(unixepoch()/86400 AS INTEGER)),0) AS units"}),signal:AbortSignal.timeout(15000)});
const data=await response.json();
if(!response.ok||data.success!==true||data.result?.[0]?.success!==true)throw Error('budget_preflight_unavailable');
const row=data.result[0].results?.[0];
assert.ok(Number.isSafeInteger(row?.requests)&&row.requests>=0&&Number.isSafeInteger(row.units)&&row.units>=0);
const ready=row.requests<=6&&row.units<=264000;
console.log(JSON.stringify({stage:'quota-preflight',ready,requests:row.requests,units:row.units,qualificationPerformed:false}));
appendFileSync(process.env.GITHUB_OUTPUT,'ready='+ready+'\n');
if(!ready){
 if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,'Qualification deferred: insufficient shared daily quota. No agent or model call was made. This is not a qualification pass.\n');
 process.exitCode=1;
}
