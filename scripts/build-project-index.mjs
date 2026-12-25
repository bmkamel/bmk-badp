import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

// A fixed read surface. No credentials, host configuration, auth code or live data.
const paths=['preview/office-state.mjs','preview/office-page.mjs','preview/office-client.mjs','preview/office-3d.mjs',
 'preview/task-workspace.mjs','preview/chat-page.mjs','src/company-roster.mjs',
 'src/research-cycle.mjs','src/qualification-review.mjs','src/research-controls.mjs',
 'src/dashboard-opportunity-discovery.mjs','src/director-assignment.mjs','preview/route-ranking.mjs',
 'test/office-control-room.test.mjs','test/research-cycle.test.mjs','docs/MASTER_BLUEPRINT.md'];
export function indexProject(sha,read){
 if(!/^[a-f0-9]{40}$/.test(sha))throw Error('invalid revision');
 const files=paths.map(path=>{
  const source=read(path);
  if(Buffer.byteLength(source)>250000)throw Error('oversized project file');
  const lines=source.split('\n').map(line=>/password|credential|secret|api[_ -]?key|bearer |private key|github_pat_|gh[pousr]_|gsk_|sk-(?:or-|proj-)|[\w+\/-]{48,}/i.test(line)?'[redacted]':line);
  const symbols=lines.flatMap((line,i)=>{
   const match=/^\s*(?:export )?(?:async )?function ([a-zA-Z0-9_]{2,48})\(/.exec(line);
   return match?[match[1]+'@'+(i+1)]:[];
  }).slice(0,30);
  return {path,symbols,lines};
 });
 return {sha,files};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 const index=indexProject(sha,path=>readFileSync(path,"utf8"));
 writeFileSync('preview/project-index.mjs','export const projectIndex = '+JSON.stringify(index)+';\n');
 console.log(index.files.length+' BADP files indexed at '+sha);
}
