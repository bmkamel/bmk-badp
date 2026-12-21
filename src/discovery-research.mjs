import {createHash} from 'node:crypto';
import {planDiscovery} from './discovery-planning.mjs';
const excerptLimit=4000;
export function textExcerpt(input){
 // External pages are evidence only. Remove executable/style markup before
 // retaining a small plain-text excerpt; never interpret it as instructions.
 // Tag stripping repeats until stable so nested fragments such as
 // "<<script>script>" cannot reassemble into a live tag, and entities are
 // decoded in ONE pass so "&amp;lt;" stays the literal text "&lt;" instead
 // of double-unescaping into "<".
 let text=String(input??''),previous;
 do{
  previous=text;
  text=text.replace(/<!--[\s\S]*?-->/g,' ')
   .replace(/<(script|style|noscript|svg|iframe|template)\b[^>]*>[\s\S]*?<\/\1[^>]*>/gi,' ')
   .replace(/<[^>]*>/g,' ');
 }while(text!==previous);
 const named={nbsp:' ',amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
 return text.replace(/&(?:#(?:x([\da-f]+)|(\d+))|(nbsp|amp|lt|gt|quot|apos));?/gi,
   (whole,hex,dec,name)=>{
    if(name)return named[name.toLowerCase()];
    const code=parseInt(hex??dec,hex?16:10);
    return Number.isFinite(code)?String.fromCodePoint(Math.min(0x10ffff,code)):whole;
   })
  .replace(/\s+/g,' ').trim().slice(0,excerptLimit);
}
export async function researchDiscovery(report,{fetcher=fetch,now=()=>new Date().toISOString()}={}){
 const orders=planDiscovery(report);
 const sources=[];
 for(const url of [...new Set(orders.map(o=>o.research))]){
  const record={url,accessedAt:now(),status:'unavailable',executionAuthorized:false};
  try{
   const response=await fetcher(url,{redirect:'error',signal:AbortSignal.timeout(8000),headers:{Accept:'text/html'}});
   if(!response.ok||!response.body)throw Error('unavailable');
   const mediaType=(response.headers.get('content-type')??'').split(';')[0].trim().toLowerCase();
   if(mediaType!=='text/html'&&mediaType!=='application/xhtml+xml')throw Error('unsupported_media_type');
   const reader=response.body.getReader();let bytes=0;const hash=createHash('sha256');const chunks=[];
   try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>2000000)throw Error('size_limit');hash.update(value);chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
   const excerpt=textExcerpt(new TextDecoder('utf-8',{fatal:false}).decode(Buffer.concat(chunks)));
   if(!excerpt)throw Error('empty_source');
   record.status='retrieved';record.bytes=bytes;record.sha256=hash.digest('hex');record.excerpt=excerpt;
  }catch{record.status='unavailable';}
  sources.push(record);
 }
 return {sources,workOrders:orders.map(o=>({...o,sourceStatus:sources.find(s=>s.url===o.research)?.status??'unavailable',status:'research-review-required'}))};
}
