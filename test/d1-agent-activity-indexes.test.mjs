import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {MIGRATIONS} from '../src/d1-migration-runner.mjs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const plan=(db,sql,...p)=>db.prepare('EXPLAIN QUERY PLAN '+sql).all(...p).map(r=>r.detail).join('\n');

test('0029 indexes turn agent_activity claim scans into seeks',()=>{
 assert.ok(MIGRATIONS.some(m=>m.file==='db/0029_agent_activity_read_indexes.sql'));
 const db=new DatabaseSync(':memory:');
 db.exec(read('db/0022_agent_activity.sql'));
 // ~9k historical director rows: the shape behind the 1.69M rows-read query.
 const ins=db.prepare("INSERT INTO agent_activity(role_id,run_id,task,phase,state,route) VALUES ('company-director',?,?, 'plan','done',?)");
 db.exec('BEGIN');
 for(let i=0;i<9000;i++)ins.run(String(i),'gap-'+(i%300),'shadow-'+'a'.repeat(40));
 db.exec('COMMIT');
 const countSql="SELECT count(*) FROM agent_activity WHERE role_id='company-director' AND route=? AND task=?";
 const route='shadow-'+'a'.repeat(40);
 const before=plan(db,countSql,route,'gap-1');
 db.exec(read('db/0029_agent_activity_read_indexes.sql'));
 db.exec('ANALYZE');
 const after=plan(db,countSql,route,'gap-1');
 assert.match(after,/SEARCH agent_activity USING (COVERING )?INDEX agent_activity_role_route_task/);
 assert.doesNotMatch(after,/SCAN agent_activity(?! USING)/);
 // Attempts-by-task shape (role+phase+task IN ...).
 const attempts=plan(db,"SELECT task,count(*) FROM agent_activity WHERE role_id='company-director' AND phase='plan' AND task IN ('gap-1','gap-2') GROUP BY task");
 assert.match(attempts,/SEARCH agent_activity USING (COVERING )?INDEX agent_activity_role_(phase_task|route_task)/);
 // Team-batch idle check shape (role+state+recency).
 const idle=plan(db,"SELECT 1 FROM agent_activity WHERE role_id='company-director' AND state='running' AND started_at>unixepoch()-2700");
 assert.match(idle,/SEARCH agent_activity USING (COVERING )?INDEX agent_activity_role_state_started/);
 // Director close-by-run shape.
 const close=plan(db,"SELECT id FROM agent_activity WHERE run_id='42' AND role_id='company-director' AND phase='plan' AND state='running'");
 assert.match(close,/SEARCH agent_activity USING (COVERING )?INDEX agent_activity_run_role_phase/);
 // Correctness unchanged: count still exact.
 assert.equal(db.prepare(countSql).get(route,'gap-1')['count(*)'],30);
 console.log('count plan before:',before.replaceAll('\n',' | '));
 console.log('count plan after :',after.replaceAll('\n',' | '));
});
