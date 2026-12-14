import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {admissions,reconcile} from '../scripts/roster.mjs';

test('repairs drift, withdraws even core roles, preserves activity, repeats without writes',async()=>{
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync('db/0022_agent_activity.sql','utf8'));
 const query=(sql,...params)=>db.prepare(sql).all(...params);
 query("INSERT INTO agent_roles(role_id,qualified) VALUES ('obsolete',1)");
 query("INSERT INTO agent_activity(role_id,phase,state) VALUES ('product-owner','plan','done')");
 await reconcile(query);
 assert.deepEqual((await reconcile(query)).changed,[]);
 assert.equal(query("SELECT qualified FROM agent_roles WHERE role_id='obsolete'")[0].qualified,0);
 await reconcile(query,admissions().filter(id=>id!=='product-owner'));
 assert.equal(query("SELECT qualified FROM agent_roles WHERE role_id='product-owner'")[0].qualified,0);
 assert.equal(query('SELECT * FROM agent_activity').length,1);
 assert.throws(()=>admissions({roles:{'product-owner':{}}}));
 assert.throws(()=>admissions({roles:{unknown:{}}}));
});
