import {createServer,request} from 'node:http';
const path='/v1/chat/completions', marker='BADP_OPENHANDS_PUBLIC_FIXTURE_V1';
const userText=value=>typeof value==='string'?value:Array.isArray(value)?value.filter(x=>x?.type==='text'&&typeof x.text==='string').map(x=>x.text).join('\n'):'';
let used=false;
const server=createServer({requestTimeout:10000,headersTimeout:5000,maxHeaderSize:4096},async(req,res)=>{
 const deny=(status)=>{console.log('BADP_RELAY_DIAG local_reject_'+status);return res.writeHead(status,{'content-type':'application/json'}).end(JSON.stringify({error:{message:'fixture denied'}}));};
 if(req.method!=='POST'||req.url!==path||used)return deny(403);
 let bytes=0;const chunks=[];
 try{for await(const c of req){bytes+=c.length;if(bytes>65536)return deny(413);chunks.push(c);}}
 catch{return deny(400);}
 let raw;try{raw=JSON.parse(Buffer.concat(chunks));}catch{return deny(400);}
 if(!raw||used||!Array.isArray(raw.messages)||!raw.messages.some(x=>x?.role==='user'&&userText(x.content).includes(marker+':'))||raw.messages.some(x=>!x||x.role==='tool'||x.tool_calls)||!Array.isArray(raw.tools)||raw.tools.length>12)return deny(400);
 used=true;
 console.log('BADP_RELAY_DIAG bounded_fixture_forwarded');
 // Tool declarations are consumed only as a fixture compatibility signal.
 // Never forward the declarations, tool transcripts, or arbitrary guest text.
 const body=JSON.stringify({model:'badp-proposal',stream:raw.stream===true,messages:[{role:'user',content:marker}]});
 const upstream=request({socketPath:'/channel/model.sock',path,method:'POST',headers:{authorization:req.headers.authorization??'','content-type':'application/json'},timeout:45000},reply=>{
  console.log('BADP_RELAY_DIAG upstream_'+reply.statusCode);
  res.writeHead(reply.statusCode,{'content-type':reply.headers['content-type']??'application/json'});reply.pipe(res);
 });
 upstream.on('timeout',()=>upstream.destroy());upstream.on('error',()=>{if(!res.headersSent)deny(502);else res.destroy();});res.on('close',()=>upstream.destroy());
 upstream.end(body);
});
server.maxConnections=2;server.listen(8765,'127.0.0.1');
