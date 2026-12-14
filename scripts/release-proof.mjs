import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {verifiedDashboardKinds} from '../src/dashboard-task-engineering.mjs';

export function buildProof(sha,run_id,read){
 assert.match(sha,/^[a-f0-9]{40}$/);
 assert.match(run_id,/^\d+$/);
 return {sha,run_id,started:Math.floor(Date.now()/1000),kinds:verifiedDashboardKinds(read)};
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 assert.equal(sha,process.env.GITHUB_SHA);
 const proof=buildProof(sha,process.env.GITHUB_RUN_ID,path=>readFileSync(path,'utf8'));
 writeFileSync('preview/release-proof.mjs','export const releaseProof='+JSON.stringify(proof)+';\n');
 console.log('Verified dashboard contracts for',sha,proof.kinds);
}
