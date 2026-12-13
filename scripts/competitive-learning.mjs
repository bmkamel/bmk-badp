import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {benchmarkProduct} from '../src/competitive-learning.mjs';
const git=args=>execFileSync('git',args,{encoding:'utf8',timeout:5000,maxBuffer:350000});
const base=git(['rev-parse','HEAD']).trim();
const source=git(['show',base+':preview/chat-page.mjs']);
const report=await benchmarkProduct({base,run:process.env.GITHUB_RUN_ID??'1',attempt:process.env.GITHUB_RUN_ATTEMPT??'1',source});
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log('BADP_COMPETITIVE_BENCHMARK '+JSON.stringify({base,evidence:report.evidence.map(x=>[x.id,x.status]),proposedKind:report.proposedKind,executionAuthorized:false}));
