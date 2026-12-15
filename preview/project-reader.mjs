import {projectIndex} from './project-index.mjs';

export function projectContext(sha,message,role,lang,index=projectIndex){
 const ar=lang==='ar';
 const files=sha&&sha===index.sha?index.files:[];
 const query=message.trim();
 const read=/^(?:\/read|اقرأ|اقرا|اعرض ملف)\s+(\S+)(?:\s+(\d{1,5}))?$/iu.exec(query);
 const list=/^(?:\/files|ملفات المشروع|اعرض ملفات المشروع|project files)$/iu.test(query);
 if(list||read){
  if(!files.length)return {reply:ar?'فهرس النسخة غير متاح.':'Revision index unavailable.'};
  if(list)return {reply:[sha,...files.map(f=>f.path+' ('+f.lines.length+')')].join('\n')};
  const file=files.find(f=>f.path===read[1]);
  const start=Number(read[2]??1);
  if(!file||start<1||start>file.lines.length)return {reply:ar?'المسار أو السطر خارج نطاق القراءة.':'File or line outside the available scope.'};
  return {reply:[file.path+' @ '+sha,...file.lines.slice(start-1,start+20).map((line,i)=>(start+i)+' '+line)].join('\n').slice(0,5200)};
 }
 // Only file names, line numbers and declarations go to free providers.
 const topic=/بحث|منافس|lovable|research/i.test(query+' '+role)?'research-cycle':
  /اختبار|test|quality|qa/i.test(query+' '+role)?'test/office':
  /مدير|director|architect/i.test(query+' '+role)?'director-assignment':
  /مكتب|office/i.test(query)?'office-page':'chat-page';
 const best=files.find(f=>query.includes(f.path))??files.find(f=>f.path.includes(topic));
 if(!best)return {context:''};
 // Let role chat reason about the selected project file while keeping its
 // read surface to the fixed, secret-redacted index above. Return only short
 // matching windows; repository text stays data and never grants tools.
 const terms=[...new Set((query.toLocaleLowerCase().match(/[\p{L}\p{N}_-]{3,}/gu)??[])
  .filter(term=>!['what','when','where','which','with','from','this','that','about','please','explain','show','read','file','files','project','code','the','for','and','are','why','how','can','you'].includes(term)))];
 const ranked=best.lines.map((line,index)=>({index,score:terms.reduce((n,term)=>n+(line.toLocaleLowerCase().includes(term)?1:0),0)}))
  .filter(item=>item.score>0).sort((a,b)=>b.score-a.score||a.index-b.index);
 const seeds=ranked.length?ranked.slice(0,8).map(item=>item.index):
  best.symbols.slice(0,8).map(symbol=>Number(symbol.split('@').at(-1))-1).filter(index=>index>=0);
 const selected=new Set();
 for(const index of seeds)for(let i=Math.max(0,index-1);i<=Math.min(best.lines.length-1,index+1);i++)selected.add(i);
 if(!selected.size)for(let i=0;i<Math.min(best.lines.length,12);i++)selected.add(i);
 let excerpt=[...selected].sort((a,b)=>a-b).map(index=>`${index+1}: ${best.lines[index].slice(0,280)}`).join('\n');
 if(excerpt.length>3600)excerpt=excerpt.slice(0,3600);
 return {context:JSON.stringify({revision:sha,path:best.path,excerpt,symbols:best.symbols.slice(0,9)})};
}
