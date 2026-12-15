import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {indexProject} from '../scripts/build-project-index.mjs';
import {projectContext} from '../preview/project-reader.mjs';
import {linkRequests,reviewRequests,matchRequest} from '../scripts/team-requests.mjs';
import {engineeringRoute} from '../preview/engineering.mjs';
import {compare,decisions} from '../src/research-cycle.mjs';
import {controls} from '../src/research-controls.mjs';

const read=p=>readFileSync(p,'utf8'),base='e'.repeat(40);
test('revision-scoped file access returns numbered excerpts locally and bounded redacted code context to role chat',()=>{
 const index=indexProject(base,path=>read(path)+'\nsecret: example-value');
 assert.equal(index.files.length,15);
 const view=(message,sha=base)=>projectContext(sha,message,'browser-qa','ar',index);
 assert.match(view('ملفات المشروع').reply,/preview\/office-state/);
 assert.match(view('اقرأ preview/office-state.mjs 1').reply,/1 import/);
 assert.ok(!view('/read ../.env').reply.includes('import'));
 assert.ok(!view('/read preview/office-state.mjs','a'.repeat(40)).reply.includes('import'));
 assert.ok(!JSON.stringify(index).includes('example-value'));
 const context=JSON.parse(view('explain preview/office-state.mjs').context);
 assert.equal(context.path,'preview/office-state.mjs');
 assert.match(context.excerpt,/import /);
 assert.ok(context.excerpt.length<=3600);
 assert.ok(!JSON.stringify(context).includes('example-value'));
 assert.ok(!view('explain preview/office-state.mjs','a'.repeat(40)).context);
});
test('authenticated intake handler persists role tasks, prevents duplicate submissions, defers unqualified work and associates only eligible requests',async()=>{
 const sql=new DatabaseSync(':memory:');
 for(const f of ['0011_engineering_controls','0013_engineering_model_tasks','0025_team_requests']){
  if(f.startsWith('0025'))sql.exec('CREATE TABLE director_assignments(id TEXT PRIMARY KEY)');
  sql.exec(read('db/'+f+'.sql'));
 }
 const query=(q,...p)=>sql.prepare(q).all(...p);
 const env={GITHUB_ALLOWED_ID:'293351277',ENGINE_DB:{prepare:q=>({bind:(...args)=>({
  run:async()=>({meta:sql.prepare(q).run(...args)}),first:async()=>sql.prepare(q).get(...args)
 })})}};
 const submit=(text,id)=>engineeringRoute(new Request('https://example.com/api/engineering',{method:'POST',
  headers:{Origin:'https://example.com','Content-Type':'application/json'},
  body:JSON.stringify({action:'inspect',teamRole:'browser-qa',id,command:text+'\n(@browser-qa)'})}),env,{});
 const id=crypto.randomUUID();
 for(let i=0;i<2;i++)assert.equal((await submit('Make the task filter 44px',id)).status,202);
 assert.equal((await submit('add another app',id)).status,409);
 assert.equal((await submit('api_key: hidden',crypto.randomUUID())).status,400);
 await submit('أضف نظام تصميم',crypto.randomUUID());
 await submit('Add something new',crypto.randomUUID());
 await submit('Delete credentials',crypto.randomUUID());
 assert.equal(matchRequest('Change task filter color').requirement,null);
 const filter=controls.find(c=>c.id==='engineering-filter');
 const {opportunities}=compare({sources:[{name:'targets',enhanced:true},{name:'lovable',features:['design system']}],
  read:p=>read(p).replace(filter.rule+'\n',''),base,inventory:[]});
 const proposals=decisions({opportunities,base,charter:read('docs/operating-charter.md'),openKinds:[]});
 const review=()=>reviewRequests(query,{base,run:'101',proposals});
 sql.exec('UPDATE engineering_control SET paused=1');
 assert.deepEqual(await review(),[]);
 sql.exec('UPDATE engineering_control SET paused=0');
 const ready=await review();
 assert.equal(ready.length,1);
 assert.equal(ready[0].intake_id,id);
 assert.equal(query("select * from team_requests where state='qualification_required'").length,2);
 assert.equal(query("select * from team_requests where state='owner_review'").length,1);
 sql.exec("INSERT INTO director_assignments VALUES ('a')");
 await linkRequests(query,{id:'a',base,opportunity:{requirement:filter.requirement}});
 assert.deepEqual(await review(),[]);
 assert.equal(query("SELECT * FROM team_requests WHERE assignment_id='a'").length,1);
});
