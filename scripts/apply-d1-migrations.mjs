import {readFile,appendFile} from 'node:fs/promises';
import {runD1Migrations} from '../src/d1-migration-runner.mjs';
// Same account/database the preview-deploy workflow has always targeted.
const ACCOUNT='bae249433042911808956a8d6f145ba2';
const DATABASE='c52bcd53-f510-4340-9a96-30eef4127345';
const token=process.env.CF_TOKEN;
if(!token){console.error('CF_TOKEN is required');process.exit(1);}
const query=async sql=>{
 const res=await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/d1/database/${DATABASE}/query`,{
  method:'POST',
  headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
  body:JSON.stringify({sql}),
  signal:AbortSignal.timeout(30000),
 });
 const text=await res.text();
 let body;try{body=JSON.parse(text);}catch{body=text;}
 return {status:res.status,body};
};
try{
 const {applied,skipped,deferred}=await runD1Migrations({
  query,
  readFile:file=>readFile(file,'utf8'),
  log:line=>console.log(line),
 });
 console.log(`D1 migrations: applied=${applied.length} skipped=${skipped.length} deferred=${deferred.length}`);
 if(deferred.length&&process.env.GITHUB_STEP_SUMMARY){
  await appendFile(process.env.GITHUB_STEP_SUMMARY,
   `### D1 migrations deferred (daily quota)\n${deferred.map(d=>`- ${d.file}: ${d.reason}`).join('\n')}\nWorker deploy proceeded; migrations retry next deploy.\n`);
 }
 // Deferred is success: additive migrations land after quota reset and
 // must not block shipping the Worker (e.g. custom-domain auth).
}catch(error){
 console.error(error.message);
 process.exit(1);
}
