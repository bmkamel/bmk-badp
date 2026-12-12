import {randomUUID} from 'node:crypto';
const id=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(v);
export function d1SkillAudit(db){
 if(typeof db?.prepare!=='function')throw Error('audit_db_required');
 return Object.freeze({async append(e){
 if(!id(e?.projectId)||!id(e?.taskId)||!['admitted','review','blocked'].includes(e.state))throw Error('invalid_audit_event');
 const scope={};for(const k of ['repository','baseSha','engine','skillId','skillVersion','artifactId'])if(e[k]!==undefined){if(typeof e[k]!=='string'||e[k].length>256||!/^[a-zA-Z0-9_.\/-]+$/.test(e[k]))throw Error('invalid_audit_scope');scope[k]=e[k];}
 const r=await db.prepare('INSERT INTO engineering_skill_audit(id,project_id,task_id,state,scope_json) VALUES (?,?,?,?,?)').bind(randomUUID(),e.projectId,e.taskId,e.state,JSON.stringify(scope)).run();
 if(r?.meta?.changes!==1)throw Error('audit_write_failed');
 }});
}
