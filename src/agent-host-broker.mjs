import {createServer} from 'node:http';
import {timingSafeEqual} from 'node:crypto';
import {createAgentProtocol} from './agent-protocol.mjs';

// Host-only listener. Network isolation and task authorization are separate
// prerequisites; possession of a session capability is not project authority.
export function createAgentHostBroker({boundary,context,authorize,sessionToken,maxCalls=2,socketPath}={}){
 if(typeof sessionToken!=='string'||!/^[a-f0-9]{64}$/.test(sessionToken))throw Error('invalid_session_capability');
 if(socketPath!==undefined&&(typeof socketPath!=='string'||!/^\/[a-zA-Z0-9_/-]+\.sock$/.test(socketPath)||socketPath.length>100))throw Error('invalid_socket_path');
 const expected=Buffer.from('Bearer '+sessionToken);
 const protocol=createAgentProtocol({boundary,context,authorize,maxCalls});
 const sockets=new Set();
 let closed=false,started=false;
 const server=createServer({requestTimeout:15000,headersTimeout:5000,maxHeaderSize:4096},async(req,res)=>{
  const send=(status,error)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','connection':'close'});res.end(JSON.stringify({error}));};
  try{
   const actual=Buffer.from(typeof req.headers.authorization==='string'?req.headers.authorization:'');
   if(closed||actual.length!==expected.length||!timingSafeEqual(actual,expected)){send(403,'denied');return;}
   if(req.method!=='POST'||req.url!=='/v1/chat/completions'){send(404,'route_denied');return;}
   if(req.headers['content-encoding']||!/^application\/json(?:;|$)/i.test(req.headers['content-type']??'')){send(415,'unsupported_body');return;}
   const chunks=[];let bytes=0;
   for await(const chunk of req){
    bytes+=chunk.length;if(bytes>12000){send(413,'body_limit');return;}chunks.push(chunk);
   }
   if(closed){send(403,'denied');return;}
   const reply=await protocol.handle(new Request('http://localhost/v1/chat/completions',{method:'POST',body:Buffer.concat(chunks)}));
   if(closed){send(403,'denied');return;}
   const body=Buffer.from(await reply.arrayBuffer());
   res.writeHead(reply.status,{'content-type':reply.headers.get('content-type'),'cache-control':'no-store','connection':'close'});res.end(body);
  }catch{if(!res.headersSent)send(500,'broker_failed');else res.destroy();}
 });
 server.maxConnections=4;
 server.on('connection',socket=>{sockets.add(socket);socket.once('close',()=>sockets.delete(socket));});
 return Object.freeze({
  async start(){
   if(started||closed)throw Error('broker_not_startable');
   started=true;
   await new Promise((resolve,reject)=>{server.once('error',reject);const ready=()=>{server.removeListener('error',reject);resolve();};if(socketPath)server.listen(socketPath,ready);else server.listen(0,'127.0.0.1',ready);});
   return socketPath??('http://127.0.0.1:'+server.address().port+'/v1');
  },
  async close(){
   if(closed)return;closed=true;
   for(const socket of sockets)socket.destroy();
   if(server.listening)await new Promise(resolve=>server.close(resolve));
  }
 });
}
