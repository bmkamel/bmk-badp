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
 return {context:best?JSON.stringify({revision:sha,path:best.path,lines:best.lines.length,symbols:best.symbols.slice(0,9)}):''};
}
