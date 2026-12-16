import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {roleActivation} from '../src/role-activation.mjs';
import {freeModelCaps} from '../src/free-model-budget.mjs';
import {officeState,controlStatuses} from '../preview/office-state.mjs';
import {roleProfiles} from '../preview/office-roles.mjs';
import {officeRoute} from '../preview/office.mjs';
import {officePage,officeScript} from '../preview/office-page.mjs';
import worker from '../preview/worker.mjs';

// Acceptance tests for the virtual office control room (track B).
const now=2_000_000_000, caps=freeModelCaps();
const all=roleActivation.map(r=>({role_id:r.id,qualified:1}));
const by=(s,id)=>s.colleagues.find(c=>c.id===id);

test('every role has one profile: specialty, authority, inputs, outputs and a real handoff',()=>{
 const ids=new Set(roleActivation.map(r=>r.id));
 assert.equal(roleProfiles.length,44);
 for(const p of roleProfiles){
  assert.ok(ids.has(p.id),p.id);
  for(const k of ['authority','inputs','outputs'])assert.ok(p[k]?.en&&p[k]?.ar,p.id+' '+k);
  assert.ok(p.handoff==='owner'||ids.has(p.handoff),p.id+' hands off to '+p.handoff);
  assert.notEqual(p.handoff,p.id);
 }
});

test('missing qualification data is shown as not verified, never as qualified',()=>{
 const s=officeState({caps,now});
 assert.ok(s.colleagues.every(c=>c.qualification==='not_verified'&&c.status==='not_verified'));
 assert.equal(s.stats.qualificationVerified,false);
 assert.equal(s.stats.running,0);
});

test('unqualified roles get a specific qualification task, qualified idle roles stay available',()=>{
 const s=officeState({qualifiedRows:[...all.filter(r=>r.role_id!=='backend-engineer'),{role_id:'backend-engineer',qualified:0}],caps,now});
 const d=by(s,'backend-engineer');
 assert.equal(d.status,'needs_qualification');
 assert.match(d.qualificationTask.en,/qualify-wave 4/u);
 assert.equal(by(s,'public-researcher').status,'available');
 assert.ok(controlStatuses.includes('available'));
});

test('running only from a fresh activity row, linked to its task and run; stale runs read as blocked',()=>{
 const s=officeState({qualifiedRows:all,caps,now,activity:[
  {id:2,role_id:'unit-test-specialist',run_id:'111',phase:'test',state:'running',task:'Focus ring',started_at:now-60},
  {id:1,role_id:'public-researcher',run_id:'99',phase:'research',state:'running',started_at:now-3*3600},
 ]});
 const t=by(s,'unit-test-specialist');
 assert.equal(t.status,'running');
 assert.equal(t.current.task,'Focus ring');
 assert.equal(t.current.url,'https://github.com/bmkamel/bmk-badp/actions/runs/111');
 assert.equal(by(s,'public-researcher').status,'blocked');
 assert.equal(s.stats.running,1);
});

test('completed roles link to their evidence; waiting roles name what they wait for',()=>{
 const s=officeState({qualifiedRows:all.map(r=>r.role_id==='frontend-engineer'?{...r,qualified:0}:r),caps,now,activity:[
  {id:3,role_id:'company-director',run_id:'222',phase:'review',state:'done',summary:'Approved in shadow',started_at:now-300,ended_at:now-290},
  {id:2,role_id:'frontend-engineer',run_id:'8',phase:'qualify',state:'needs_owner',summary:'Passed qualification',started_at:now-400,ended_at:now-400},
 ]});
 const d=by(s,'company-director');
 assert.equal(d.status,'completed');
 assert.equal(d.evidence.url,'https://github.com/bmkamel/bmk-badp/actions/runs/222');
 assert.equal(by(s,'frontend-engineer').status,'waiting');
});

test('fresh completed work outranks a standing assignment in the office',()=>{
 const s=officeState({qualifiedRows:all,caps,now,
  tasks:[{id:'b',kind:'theme-actions',status:'queued',requested_at:now-40}],
  activity:[{id:3,role_id:'implementation-lead',run_id:'222',phase:'plan',state:'done',summary:'no_eligible_research_gap:conflict',started_at:now-300,ended_at:now-290}]});
 const lead=by(s,'implementation-lead');
 assert.equal(lead.status,'completed');
 assert.equal(lead.evidence.summary,'no_eligible_research_gap:conflict');
 assert.equal(s.stats.assigned,0);
});

test('assignment board: each real task has one accountable owner, a next action and evidence',()=>{
 const tasks=[
  {id:'a',kind:'language-names',status:'blocked',reason:'attempts_exhausted',evidence:'https://github.com/bmkamel/bmk-badp/actions/runs/5',requested_at:now-50},
  {id:'b',kind:'theme-actions',status:'queued',requested_at:now-40},
  {id:'c',kind:'dashboard-theme',status:'verified',pr:182,merge_sha:'877b685aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',requested_at:now-30},
  {id:'d',kind:'composer-keyboard',status:'running',run_id:'777',requested_at:now-20},
 ];
 const intake=[{id:'e',command:'طور واجهة',status:'needs_scope',requested_at:now-10}];
 const s=officeState({qualifiedRows:all,caps,now,tasks,intake});
 assert.equal(s.assignments.length,5);
 for(const a of s.assignments){assert.ok(a.owner==='you'||roleActivation.some(r=>r.id===a.owner),a.id);assert.ok(a.next.en&&a.next.ar);}
 const blocked=s.assignments.find(a=>a.id==='a');
 assert.equal(blocked.owner,'maintenance-engineer');
 assert.equal(blocked.evidence[0].url,'https://github.com/bmkamel/bmk-badp/actions/runs/5');
 assert.equal(by(s,'maintenance-engineer').status,'blocked');
 assert.equal(by(s,'implementation-lead').status,'assigned');
 assert.equal(s.assignments.find(a=>a.id==='e').owner,'you');
 assert.ok(s.assignments.every(a=>a.ownerQualified));
 assert.equal(officeState({caps,now,tasks}).assignments.find(a=>a.id==='b').ownerQualified,false);
 assert.equal(s.stats.waitingOnYou,1);
 const shipped=s.assignments.find(a=>a.id==='c');
 assert.deepEqual(shipped.evidence.map(e=>e.url),['https://github.com/bmkamel/bmk-badp/pull/182','https://github.com/bmkamel/bmk-badp/commit/877b685aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa']);
 assert.equal(s.shipped.length,1);
 assert.equal(s.stats.shipped,1);
});

test('untrusted evidence never becomes a link',()=>{
 const s=officeState({qualifiedRows:all,caps,now,tasks:[{id:'x',kind:'k',status:'blocked',evidence:'javascript:alert(1)',run_id:'1;drop',requested_at:now}]});
 assert.deepEqual(s.assignments[0].evidence,[]);
});

test('office API serves tasks and intake from D1, read-only',async()=>{
 const sql=new DatabaseSync(':memory:');
 for(const f of ['0010_engineering_queue.sql','0011_engineering_controls.sql','0013_engineering_model_tasks.sql','0021_free_model_budget.sql','0022_agent_activity.sql'])sql.exec(readFileSync(new URL('../db/'+f,import.meta.url),'utf8'));
 sql.exec("INSERT INTO engineering_queue(id,owner,kind,status,pr,merge_sha) VALUES ('q1','1','dashboard-theme','verified',182,'877b685')");
 sql.exec("INSERT INTO engineering_intake(id,owner,command,status) VALUES ('i1','1','طور الواجهة','needs_scope'),('i2','2','other owner','needs_scope')");
 const db={prepare(q){return {bind(...a){return {all:async()=>({results:sql.prepare(q).all(...a)}),first:async()=>sql.prepare(q).get(...a)??null};}};}};
 const r=await officeRoute(new Request('https://x/api/office'),{ENGINE_DB:db,GITHUB_ALLOWED_ID:'1'},{});
 const body=await r.json();
 assert.deepEqual(body.assignments.map(a=>a.id).sort(),['i1','q1']);
 assert.equal(body.stats.qualificationVerified,false);
});

test('control room page: team and assignment boards, bilingual, private, no external assets',async()=>{
 for(const p of ['/api/office','/dashboard/office','/dashboard/office.js'])assert.equal((await worker.fetch(new Request('https://example.com'+p))).status,401,p);
 const ar=officePage('ar'),en=officePage('en');
 assert.match(ar,/dir="rtl"/u);assert.match(en,/dir="ltr"/u);
 for(const id of ['tab-team','tab-assignments','tab-shipped','team-board','assignment-board','detail'])assert.match(ar,new RegExp('id="'+id+'"','u'),id);
 assert.match(ar,/لوحة التكليفات/u);assert.match(en,/Assignments/u);
 assert.doesNotMatch(ar+officeScript,/<(img|link|iframe)\b|src="https?:/u);
 assert.doesNotMatch(officeScript,/innerHTML/u);
});

test('review fixes: ownership beats missing qualification, old rows expire, pause moves the next action to you',()=>{
 const tasks=[{id:'a',kind:'language-names',status:'blocked',reason:'attempts_exhausted',requested_at:now},{id:'b',kind:'theme-actions',status:'queued',requested_at:now}];
 const unverified=officeState({caps,now,tasks});
 assert.equal(by(unverified,'maintenance-engineer').status,'blocked');
 assert.equal(unverified.stats.blocked,1);
 const old=officeState({qualifiedRows:all,caps,now,activity:[{id:1,role_id:'public-researcher',run_id:'9',phase:'research',state:'running',started_at:now-3*24*3600}]});
 assert.equal(by(old,'public-researcher').status,'available','a run stale for days is history, not a blocker');
 const admitted=officeState({qualifiedRows:all,caps,now,activity:[{id:1,role_id:'tool-evaluator',run_id:'8',phase:'qualify',state:'needs_owner',started_at:now-60,ended_at:now-60}]});
 assert.equal(by(admitted,'public-researcher').status,'available','an admitted role no longer waits on you');
 const paused=officeState({qualifiedRows:all,caps,now,tasks,paused:true});
 assert.equal(paused.assignments.find(a=>a.id==='b').owner,'you');
 const inspected=officeState({qualifiedRows:all,caps,now,intake:[{id:'i',command:'x',status:'inspected',requested_at:now}]});
 assert.equal(by(inspected,'product-owner').status,'available');
});

test('office API keeps every open item beyond the history caps',async()=>{
 const sql=new DatabaseSync(':memory:');
 for(const f of ['0010_engineering_queue.sql','0011_engineering_controls.sql','0013_engineering_model_tasks.sql'])sql.exec(readFileSync(new URL('../db/'+f,import.meta.url),'utf8'));
 const ins=sql.prepare("INSERT INTO engineering_intake(id,owner,command,status,requested_at) VALUES (?,?,?,?,?)");
 for(let i=0;i<4;i++)ins.run('old'+i,'1','x','needs_scope',100+i);
 for(let i=0;i<20;i++)ins.run('new'+i,'1','x','inspected',1000+i);
 const db={prepare(q){return {bind(...a){return {all:async()=>({results:sql.prepare(q).all(...a)}),first:async()=>sql.prepare(q).get(...a)??null};}};}};
 const body=await (await officeRoute(new Request('https://x/api/office'),{ENGINE_DB:db,GITHUB_ALLOWED_ID:'1'},{})).json();
 assert.equal(body.stats.waitingOnYou,4);
 assert.equal(body.assignments.filter(a=>a.status==='inspected').length,10);
});

test('working-now counts only active execution and blockers are shown separately in both languages',()=>{
 const live=officeScript.slice(officeScript.indexOf('function drawLive()'),officeScript.indexOf('function drawTeam()'));
 assert.match(live,/const running = state\.colleagues\.filter\(c => c\.status === 'running'\)/);
 assert.match(live,/live-work-count'\)\.textContent = fmt\(running\.length\)/);
 assert.match(live,/attention-count'\)\.textContent = fmt\(attention\.length\)/);
 assert.match(live,/c\.status === 'running' \? 'live-work-list' : 'attention-list'/);
 for(const lang of ['en','ar']){
  const html=officePage(lang);
  for(const id of ['attention-work','attention-count','attention-list'])assert.ok(html.includes('id="'+id+'"'));
 }
});

test('a transferred office request follows one recorded stage owner without counting it as another delivery',()=>{
 const id='frontend-engineer';
 const make=(request,qualifiedRows=[])=>officeState({qualifiedRows,intake:[{id:'request-1',status:'transferred',command:'Improve layout\n(@'+id+')',request}]}).assignments[0];
 const ticket={assignment_id:'assignment-1',stage_owner:id,state:'pr_open',run_id:'123',pr:271};
 const open=make(ticket,[{role_id:id,qualified:1}]);
 assert.equal(open.status,'linked');
 assert.equal(open.owner,id);
 assert.equal(open.next.en,'Review the linked pull request');
 assert.equal(open.progress.stage.en,'In review');
 assert.equal(open.progress.role,id);
 assert.equal(open.progress.qualified,true);
 assert.equal(open.shipped,false);
 assert.ok(open.evidence.some(e=>e.url.endsWith('/pull/271')));
 assert.equal(make({...ticket,state:'deployed',merge_sha:'a'.repeat(40),release_verified:0}).progress.verified,false);
 assert.equal(make({...ticket,state:'deployed',merge_sha:'a'.repeat(40),release_verified:1}).progress.verified,true);
 assert.equal(make({...ticket,state:'blocked'}).status,'blocked');
 assert.equal(make({...ticket,state:'blocked'}).next.ar,'افحص التشغيل المرتبط وعالج سبب التعثر');
 const unknown=make({...ticket,stage_owner:'unknown'});
 assert.equal(unknown.progress.role,null);
 assert.equal(unknown.owner,'company-director');
 assert.equal(make({...ticket,assignment_id:null}).status,'transferred');
 assert.equal(make({...ticket,assignment_id:null}).progress,undefined);
});

test('office API closes only owner-scoped requests with exact deployment receipts',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
  for(const f of readdirSync(new URL('../db/',import.meta.url)).filter(name=>/^00(1[0-9]|2[0-5])_.+\.sql$/.test(name)).sort()){
   sql.exec(readFileSync(new URL('../db/'+f,import.meta.url),'utf8'));
  }
  const role='release-verifier',sha='d'.repeat(40);
  sql.prepare('INSERT INTO agent_roles(role_id,qualified) VALUES (?,1)').run(role);
  const add=(id,owner,receipt)=>{
   sql.prepare("INSERT INTO engineering_intake(id,owner,command,status) VALUES (?,?,?,'queued')").run(id,owner,'Improve the office\n(@'+role+')');
   sql.prepare("INSERT INTO director_assignments(id,kind,base_sha,branch,roles,research,status,stage_owner,run_id,pr,merge_sha,evidence) VALUES (?,'test-kind',?,'test-branch','{}','{}','deployed',?,'123',271,?,?)").run('a-'+id,sha,role,sha,JSON.stringify({deployment:{sourceSha:receipt}}));
   sql.prepare("INSERT INTO team_requests(intake_id,role_id,reviewed_sha,review_run,state,assignment_id) VALUES (?,?,?,'100','assigned',?)").run(id,role,sha,'a-'+id);
  };
  add('verified','1',sha);
  add('mismatch','1','a'.repeat(40));
  add('foreign','2',sha);
  const db={prepare(q){return {bind(...a){return {all:async()=>({results:sql.prepare(q).all(...a)}),first:async()=>sql.prepare(q).get(...a)??null};}};}};
  const r=await officeRoute(new Request('https://x/api/office'),{ENGINE_DB:db,GITHUB_ALLOWED_ID:'1'},{});
  const body=await r.json(),byId=id=>body.assignments.find(a=>a.id===id);
  assert.equal(byId('verified').status,'transferred');
  assert.equal(byId('verified').progress.verified,true);
  assert.equal(byId('verified').owner,role);
  assert.equal(byId('verified').shipped,false);
  assert.equal(byId('mismatch').status,'linked');
  assert.equal(byId('mismatch').owner,role);
  assert.match(byId('mismatch').next.en,/receipt matches/);
  assert.equal(body.colleagues.find(c=>c.id===role).assignments.includes('mismatch'),true);
  assert.equal(body.colleagues.find(c=>c.id===role).assignments.includes('verified'),false);
  assert.equal(byId('mismatch').progress.verified,false);
  assert.equal(byId('a-mismatch'),undefined,'do not show a second active card for the same assignment');
  assert.equal(byId('a-verified').shipped,true,'keep the single verified delivery receipt');
  assert.equal(body.colleagues.find(c=>c.id===role).assignments.includes('a-mismatch'),false);
  assert.equal(byId('foreign'),undefined);
  assert.equal(sql.prepare("SELECT status FROM engineering_intake WHERE id='verified'").get().status,'queued');
 }finally{sql.close();}
});

test('a later receipt-backed delivery clears the matching old blocker from the live office board',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
  for(const f of readdirSync(new URL('../db/',import.meta.url)).filter(name=>/^00(1[0-9]|2[0-5])_.+\.sql$/u.test(name)).sort())
   sql.exec(readFileSync(new URL('../db/'+f,import.meta.url),'utf8'));
  const role='maintenance-engineer',kind='dashboard-director-evidence-query',sha='e'.repeat(40);
  sql.prepare('INSERT INTO agent_roles(role_id,qualified) VALUES (?,1)').run(role);
  const add=(id,status,updated,receipt,merge)=>sql.prepare(`INSERT INTO director_assignments
   (id,kind,base_sha,branch,roles,research,status,stage_owner,run_id,merge_sha,evidence,created_at,updated_at)
   VALUES (?,?,?,'test-branch','{}','{}',?,?,'123',?,?,?,?)`).run(id,kind,sha,status,role,merge,JSON.stringify({deployment:{sourceSha:receipt}}),updated,updated);
  add('old-block','blocked',100,null,null);
  add('later-delivery','deployed',200,sha,sha);
  const db={prepare(q){return {bind(...a){return {all:async()=>({results:sql.prepare(q).all(...a)}),first:async()=>sql.prepare(q).get(...a)??null};}};}};
  const body=await (await officeRoute(new Request('https://x/api/office'),{ENGINE_DB:db,GITHUB_ALLOWED_ID:'1',SOURCE_SHA:sha},{})).json();
  assert.equal(body.assignments.find(a=>a.id==='old-block').status,'historical');
  assert.equal(body.assignments.find(a=>a.id==='later-delivery').status,'verified');
  assert.equal(body.colleagues.find(c=>c.id===role).status,'available');
  assert.equal(body.stats.blocked,0);
  assert.equal(sql.prepare("SELECT status FROM director_assignments WHERE id='old-block'").get().status,'blocked','history is preserved in D1');
  add('mismatched','deployed',300,'b'.repeat(40),sha);
  add('awaiting-deploy','merged',400,null,sha);
  const pending=await (await officeRoute(new Request('https://x/api/office?fresh=1'),{ENGINE_DB:db,GITHUB_ALLOWED_ID:'1',SOURCE_SHA:sha},{})).json();
  for (const id of ['mismatched','awaiting-deploy']) {
   const item=pending.assignments.find(a=>a.id===id);
   assert.equal(item.status,'verify_release');
   assert.equal(item.owner,'release-verifier');
   assert.equal(item.shipped,false);
   assert.match(item.next.en,/receipt matches/);
  }
  assert.equal(pending.shipped.length,1);
 }finally{sql.close();}
});


test('office shows the 16 essential roles, research publications as shipped, and activity freshness',()=>{
 const s=officeState({qualifiedRows:all,caps,now,
  activity:[{id:9,role_id:'tool-evaluator',run_id:'77',phase:'research',state:'done',summary:'lane done',started_at:now-600,ended_at:now-540}],
  publications:[{gap:'research-maintenance-roles-keyboard-focus',run_id:'76',last_seen:now-3600,pr:325,merge_sha:'2a423326aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'}]});
 assert.equal(s.colleagues.length,16);
 assert.equal(s.stats.roles,16);
 assert.equal(s.stats.qualified,16);
 assert.equal(by(s,'public-researcher').status,'completed','retired lane activity attributes to its essential owner');
 assert.equal(s.shipped.length,1);
 assert.equal(s.stats.shipped,1);
 assert.equal(s.shipped[0].evidence[0].url,'https://github.com/bmkamel/bmk-badp/pull/325');
 assert.equal(s.activityStale,false);
 assert.equal(s.stats.recentActivity,1);
 const stale=officeState({caps,now});
 assert.equal(stale.activityStale,true);
 assert.equal(stale.lastActivityAt,null);
});
