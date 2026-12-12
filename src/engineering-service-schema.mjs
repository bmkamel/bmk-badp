import {knowledgeSchema} from './d1-project-knowledge.mjs';
import {engineeringLeaseSchema} from './d1-engineering-lease.mjs';
export const engineeringServiceSchema=Object.freeze([knowledgeSchema,engineeringLeaseSchema,"CREATE TABLE IF NOT EXISTS engineering_skill_audit (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, task_id TEXT NOT NULL, state TEXT NOT NULL, scope_json TEXT NOT NULL, created_at INTEGER NOT NULL DEFAULT (unixepoch()))"]);
 // Explicit operator-controlled initialization, never invoked by public requests.
export async function initializeEngineeringServices(db){
 if(typeof db?.batch!=='function'||typeof db?.prepare!=='function')throw Error('schema_database_required');
 const result=await db.batch(engineeringServiceSchema.map(sql=>db.prepare(sql)));
 if(!Array.isArray(result)||result.length!==engineeringServiceSchema.length||result.some(r=>r.success!==true))throw Error('schema_initialization_failed');
 return {initialized:true};
}
