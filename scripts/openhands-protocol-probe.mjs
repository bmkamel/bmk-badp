import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import assert from 'node:assert/strict';
// Qualification stage: capture only protocol shape, never prompt contents.
// Do not emulate successful tool calls or claim a live model was used.
const requests=[];
const server=createServer({requestTimeout:15000,maxHeaderSize:8192},async(req,res)=>{
 let n=0;const chunks=[];
 for await(const chunk of req){n+=chunk.length;if(n>262144){res.writeHead(413).end();return;}chunks.push(chunk);}
 if(req.method!=='POST'||!['/v1/chat/completions','/v1/responses'].includes(req.url)){res.writeHead(404).end();return;}
 let body;try{body=JSON.parse(Buffer.concat(chunks));}catch{res.writeHead(400).end();return;}
 requests.push({route:req.url,keys:Object.keys(body).sort(),tools:Array.isArray(body.tools)?body.tools.length:0,stream:body.stream===true});
 res.writeHead(400,{'content-type':'application/json'}).end(JSON.stringify({error:{message:'BADP probe: provider disabled',type:'invalid_request_error',code:'qualification_only'}}));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const cwd=mkdtempSync('/tmp/badp-oh-');
try{
 const child=spawn('openhands',['--headless','--override-with-envs','--exit-without-confirmation','--task','Public fixture protocol probe. Reply with a short acknowledgement; do not use tools.'],{cwd,env:{PATH:process.env.PATH,HOME:'/home/node',CI:'true',DO_NOT_TRACK:'1',OPENHANDS_SUPPRESS_BANNER:'1',LLM_MODEL:'openai/badp-proposal',LLM_API_KEY:'fixture-not-a-secret',LLM_BASE_URL:'http://127.0.0.1:'+server.address().port+'/v1'},stdio:['ignore','pipe','pipe']});
 for(const s of [child.stdout,child.stderr])s.on('data',()=>{});
 const timer=setTimeout(()=>child.kill('SIGKILL'),60000);
 const code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',resolve);});clearTimeout(timer);
 assert.ok(requests.length>0,'OpenHands did not reach the local protocol endpoint');
 console.log(JSON.stringify({stage:'protocol-probe',exitCode:code,requests,liveProvider:false,productionQualified:false}));
}finally{server.close();rmSync(cwd,{recursive:true,force:true});}
