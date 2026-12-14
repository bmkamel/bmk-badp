import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { usageTableProviders, blockStaleDashboardTasks, enqueueDashboardTask, persistedGenerationReason, rateLimited, deferModelGeneration } from '../src/model-queue-schedule.mjs';

const kind = 'dashboard-mobile-send-affordance';
const a = 'a'.repeat(40), b = 'b'.repeat(40), c = 'c'.repeat(40);
function fixture(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  let now = 86400 + 100;
  db.function('unixepoch', () => now);
  for (const name of readdirSync(new URL('../db/', import.meta.url)).filter(n => /^00(1[0-8])_.+\.sql$/.test(n)).sort()) {
    db.exec(readFileSync(new URL('../db/' + name, import.meta.url), 'utf8'));
  }
  const row = id => db.prepare('SELECT * FROM engineering_model_tasks WHERE id=?').get(id);
  const insert = (id, owner, kind, base, reason = 'daily_quota', until = 172800) => db.prepare(
    'INSERT INTO engineering_model_tasks(id,owner,kind,base_sha,available_at,reason,research) VALUES (?,?,?,?,?,?,?)'
  ).run(id, owner, kind, base, until, reason, 'old authorization');
  const enqueue = (id, owner, kind, base) => db.prepare(enqueueDashboardTask).run(id, owner, kind, 'new authorization', base);
  const stale = base => db.prepare(blockStaleDashboardTasks).run(base);
  const eligible = id => Boolean(db.prepare("SELECT id FROM engineering_model_tasks WHERE id=? AND status='queued' AND available_at<=unixepoch()").get(id));
  return { db, row, insert, enqueue, stale, eligible, advance: seconds => { now += seconds; } };
}
test('a new revision carries a quota hold for at most ten minutes', t => {
  const f = fixture(t);
  f.insert('old','bas',kind,a);
  f.stale(b);
  assert.equal(f.row('old').reason, 'stale_source_base_daily_quota');
  f.enqueue('first','bas',kind,b);
  assert.equal(f.row('first').research, 'new authorization');
  assert.equal(f.row('first').proposal, null);
  assert.equal(f.eligible('first'), false);
  f.stale(c);
  f.enqueue('second','bas',kind,c);
  assert.equal(f.row('second').available_at, 86400 + 100 + 600, 'hold capped at ten minutes, not carried to midnight');
  assert.equal(f.row('second').attempts, 0);
  assert.equal(f.eligible('second'), false);
  f.advance(600);
  assert.equal(f.eligible('second'), true);
});
test('an expired quota, unrelated owner/kind, or generic diagnostic never create a hold', t => {
  const f = fixture(t);
  f.insert('other-owner','other',kind,a);
  f.insert('other-kind','bas','dashboard-data-freshness',a);
  f.insert('expired','bas',kind,a,'daily_quota',86400);
  f.insert('generic','bas','dashboard-retry-visibility',a,'invalid_dashboard_proposal');
  f.stale(b);
  f.enqueue('fresh','bas',kind,b);
  f.enqueue('not-quota','bas','dashboard-retry-visibility',b);
  assert.equal(f.eligible('fresh'), true);
  assert.equal(f.eligible('not-quota'), true);
  assert.equal(f.row('expired').reason, 'stale_source_base');
  f.db.exec('UPDATE engineering_control SET paused=1 WHERE id=1');
  f.enqueue('paused','bas','dashboard-composer-hint-contrast',b);
  assert.equal(f.row('paused'), undefined);
  assert.equal(persistedGenerationReason({ reason:'daily_quota', diagnostic:'invalid_dashboard_proposal' }), 'daily_quota');
  assert.equal(persistedGenerationReason({ reason:'provider_or_validation_failure', diagnostic:'invalid_dashboard_proposal' }), 'invalid_dashboard_proposal');
});

test('a provider rate limit retries after ten minutes and a daily quota after an hour', t => {
 const f=fixture(t);
 for(const [id, reason, limited] of [['upstream','groq_rate_limit',1],['daily','daily_quota',0]]){
  f.insert(id,id,kind,a);
  f.db.prepare("UPDATE engineering_model_tasks SET status='running',run_id='r',attempts=3 WHERE id=?").run(id);
  assert.equal(Number(rateLimited({reason})),limited);
  f.db.prepare(deferModelGeneration).run(1,1,reason,limited,id,'r');
  assert.equal(f.row(id).status,'queued');
  assert.equal(f.row(id).attempts,2);
 }
 f.advance(600);
 assert.equal(f.eligible('upstream'),true);
 assert.equal(f.eligible('daily'),false);
 f.advance(3000);
 assert.equal(f.eligible('daily'),true,'a newly configured or unspent provider can take the task the same day');
});

test('the usage-table provider list matches the live schema, so Cerebras is never inserted there', t => {
 const f=fixture(t);
 f.db.exec('PRAGMA foreign_keys=OFF');
 const insert=p=>f.db.prepare("INSERT INTO engineering_usage(task_id,run_id,provider,outcome) VALUES ('t','r',?,'accepted')").run(p);
 for(const p of usageTableProviders)insert(p);
 assert.throws(()=>insert('cerebras'),/CHECK/);
 assert.ok(!usageTableProviders.includes('cerebras'));
 assert.match(readFileSync(new URL('../scripts/engineering-queue.mjs',import.meta.url),'utf8'),/usageTableProviders\.includes\(provider\)/);
});
