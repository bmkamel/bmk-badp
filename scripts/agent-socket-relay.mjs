import {createServer,request} from 'node:http';
const socketPath='/channel/model.sock';
const server=createServer({requestTimeout:15000,headersTimeout:5000,maxHeaderSize:4096},(req,res)=>{
 if(req.method!=='POST'||req.url!=='/v1/chat/completions'){res.writeHead(404).end();return;}
 const upstream=request({socketPath,path:req.url,method:'POST',headers:{authorization:req.headers.authorization??'','content-type':req.headers['content-type']??'application/json'},timeout:120000},reply=>{
  res.writeHead(reply.statusCode,{'content-type':reply.headers['content-type']??'application/json'});reply.pipe(res);
 });
 let bytes=0;
 req.on('data',chunk=>{bytes+=chunk.length;if(bytes>12000){upstream.destroy();req.destroy();}else if(!upstream.destroyed)upstream.write(chunk);});
 req.on('end',()=>upstream.end());req.on('error',()=>upstream.destroy());res.on('close',()=>upstream.destroy());
 upstream.on('timeout',()=>upstream.destroy());upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end();});
});
server.maxConnections=4;
server.listen(8765,'127.0.0.1');
