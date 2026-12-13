import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import assert from 'node:assert/strict';
// Offline qualification: exercise a full text-completion roundtrip. No tools,
// model provider, repository credentials or private source are available.
const challenge='BADP_GOOSE_STATUS_FIXTURE_CI_PASSED_NOT_DEPLOYED';
function answer(req, res, stream) {
 const id='chatcmpl-badp-fixture', model='badp-proposal', created=1;
 const headers={'cache-control':'no-store'};
 if(req.url!=='/v1/chat/completions'){
  res.writeHead(400,{'content-type':'application/json',...headers}).end(JSON.stringify({error:{message:'unsupported fixture route',type:'invalid_request_error'}}));
  return;
 }
 if(stream){
  res.writeHead(200,{'content-type':'text/event-stream',...headers});
  const chunk=(delta,finish_reason)=>'data: '+JSON.stringify({id,object:'chat.completion.chunk',created,model,choices:[{index:0,delta,finish_reason}]})+'\n\n';
  res.end(chunk({role:'assistant',content:challenge},null)+chunk({},'stop')+'data: [DONE]\n\n');
 }else{
  res.writeHead(200,{'content-type':'application/json',...headers}).end(JSON.stringify({id,object:'chat.completion',created,model,choices:[{index:0,message:{role:'assistant',content:challenge},finish_reason:'stop'}],usage:{prompt_tokens:1,completion_tokens:1,total_tokens:2}}));
 }
}
const requests=[];
const server=createServer({requestTimeout:15000,maxHeaderSize:8192},async(req,res)=>{
 let n=0;const chunks=[];
 for await(const chunk of req){n+=chunk.length;if(n>262144){res.writeHead(413).end();return;}chunks.push(chunk);}
 if(req.method!=='POST'||!['/v1/chat/completions','/v1/responses'].includes(req.url)){res.writeHead(404).end();return;}
 let body;try{body=JSON.parse(Buffer.concat(chunks));}catch{res.writeHead(400).end();return;}
 requests.push({route:req.url,keys:Object.keys(body).sort(),tools:Array.isArray(body.tools)?body.tools.length:0,stream:body.stream===true});
 answer(req,res,body.stream===true);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const cwd=mkdtempSync('/tmp/badp-goose-');
try{
 const child=spawn('goose',['run','--no-session','--text','Synthetic BADP run: checks passed; publish was skipped; no deployment is recorded. Report the status; do not use tools or change anything.'],{cwd,env:{PATH:process.env.PATH,HOME:'/home/node',CI:'true',DO_NOT_TRACK:'1',GOOSE_MODE:'chat',GOOSE_PROVIDER:'openai',GOOSE_MODEL:'badp-fixture',OPENAI_API_KEY:'fixture-not-a-secret',OPENAI_HOST:'http://127.0.0.1:'+server.address().port,OPENAI_BASE_PATH:'v1/chat/completions'},stdio:['ignore','pipe','pipe']});
 let output='';
 for(const s of [child.stdout,child.stderr])s.on('data',chunk=>{output=(output+chunk.toString('utf8')).slice(-65536);});
 const timer=setTimeout(()=>child.kill('SIGKILL'),60000);
 const code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',resolve);});clearTimeout(timer);
 assert.ok(requests.some(r=>r.route==='/v1/chat/completions'),'Goose did not reach local chat completions');
 assert.equal(code,0,'Goose did not finish the isolated roundtrip');
 assert.ok(output.includes(challenge),'Goose did not surface the fixture response');
 console.log(JSON.stringify({stage:'isolated-read-only-status-fixture',exitCode:code,requests,liveProvider:false,productionQualified:false}));
}finally{server.close();rmSync(cwd,{recursive:true,force:true});}
