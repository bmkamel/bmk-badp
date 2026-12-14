import {writeFileSync} from 'node:fs';
import {autonomyMetrics} from '../src/autonomy-metrics.mjs';
// Read-only: lists public pull requests and writes the metric report.
const repo=process.env.GITHUB_REPOSITORY??'bmkamel/bmk-badp';
const headers={Accept:'application/vnd.github+json',...(process.env.GH_TOKEN?{Authorization:'Bearer '+process.env.GH_TOKEN}:{})};
const pulls=[];
for(let page=1;page<=20;page++){
 const r=await fetch(`https://api.github.com/repos/${repo}/pulls?state=all&per_page=100&page=${page}`,{headers,signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('github_'+r.status);
 const batch=await r.json();pulls.push(...batch);
 if(batch.length<100)break;
}
const report={repository:repo,generatedAt:new Date().toISOString(),...autonomyMetrics(pulls)};
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(report,null,2)+'\n');
console.log('BADP_AUTONOMY '+JSON.stringify(report));
