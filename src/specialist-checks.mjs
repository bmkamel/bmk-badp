import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {companyRoster} from './company-roster.mjs';
import {indexProject} from '../scripts/build-project-index.mjs';
import {projectContext} from '../preview/project-reader.mjs';
export function validateD1(){
 const db=new DatabaseSync(':memory:');
 try{
  db.exec('PRAGMA foreign_keys=ON; CREATE TABLE engineering_intake(id TEXT PRIMARY KEY); CREATE TABLE director_assignments(id TEXT PRIMARY KEY);');
  const migration=readFileSync(new URL('../db/0025_team_requests.sql',import.meta.url),'utf8');
  db.exec(migration);
  db.exec("INSERT INTO engineering_intake VALUES ('fixture'); INSERT INTO team_requests(intake_id,role_id,state,reviewed_sha,review_run) VALUES ('fixture','browser-qa','eligible','test','1')");
  db.exec(migration);
  const plan=db.prepare("EXPLAIN QUERY PLAN SELECT * FROM team_requests WHERE state='eligible' ORDER BY updated_at").all();
  return db.prepare('PRAGMA foreign_key_check').all().length===0&&db.prepare('SELECT count(*) n FROM team_requests').get().n===1&&plan.some(row=>row.detail.includes('team_request_state'));
 }finally{db.close();}
}
export function checkSourcePrivacy(){
 const sha='a'.repeat(40);
 const fixture=indexProject(sha,()=> 'export function display() {}\npassword=synthetic\nsecret: synthetic');
 const read=message=>projectContext(sha,message,'application-security','en',fixture);
 return !JSON.stringify(fixture).includes('synthetic')&&!read('/read preview/auth.mjs').reply.includes('display')&&
  read('/read preview/office-state.mjs').reply.includes('display')&&!read('Explain office').context.includes('password');
}
export function checkRoleBoundary(roster=companyRoster){
 const allowed=['verify','plan','propose','observe','release-check'];
 return roster.length>0&&new Set(roster.map(r=>r.id)).size===roster.length&&roster.every(r=>allowed.includes(r.access))&&
  ['database-administrator','application-security','cybersecurity-analyst'].every(id=>roster.some(r=>r.id===id&&r.access==='verify'));
}
