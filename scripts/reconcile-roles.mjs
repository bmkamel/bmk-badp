import {reconcile} from './roster.mjs';
const repo='bmkamel/bmk-badp';
const {GITHUB_REPOSITORY,GITHUB_REF,GITHUB_SHA,GH_TOKEN,CF_TOKEN}=process.env;
if(GITHUB_REPOSITORY!==repo||GITHUB_REF!=='refs/heads/main'||!CF_TOKEN||!GH_TOKEN)throw Error('main only');
async function api(url,key,body){
 const res=await fetch(url,{method:body?'POST':'GET',signal:AbortSignal.timeout(15000),redirect:'error',
  headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body)});
 if(!res.ok)throw Error('HTTP '+res.status);
 return res.json();
}
const main=await api('https://api.github.com/repos/'+repo+'/commits/main',GH_TOKEN);
if(main.sha!==GITHUB_SHA)throw Error('superseded roster');
const report=await reconcile(async(sql,...params)=>{
 const data=await api('https://api.cloudflare.com/client/v4/accounts/bae249433042911808956a8d6f145ba2/d1/database/c52bcd53-f510-4340-9a96-30eef4127345/query',CF_TOKEN,{sql,params});
 if(!data.success||!data.result[0]?.success)throw Error('D1 failed');
 return data.result[0].results;
});
console.log(JSON.stringify({revision:GITHUB_SHA,...report}));
