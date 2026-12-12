// Host-only persistence adapter; authorization remains in createProjectKnowledge.
export const knowledgeSchema="CREATE TABLE IF NOT EXISTS engineering_knowledge (project_id TEXT NOT NULL, id TEXT NOT NULL, type TEXT NOT NULL, text TEXT NOT NULL, base_sha TEXT NOT NULL, created_at INTEGER NOT NULL DEFAULT (unixepoch()), PRIMARY KEY(project_id,id))";
export function d1ProjectKnowledge(db){
 if(typeof db?.prepare!=='function')throw Error('knowledge_db_required');
 return Object.freeze({
 async insert(e){const r=await db.prepare("INSERT INTO engineering_knowledge(project_id,id,type,text,base_sha) VALUES (?,?,?,?,?)").bind(e.projectId,e.id,e.type,e.text,e.baseSha).run();if(r?.meta?.changes!==1)throw Error('knowledge_insert_failed');return {...e};},
 async list(projectId){const r=await db.prepare("SELECT project_id AS projectId,id,type,text,base_sha AS baseSha,created_at AS createdAt FROM engineering_knowledge WHERE project_id=? ORDER BY created_at DESC,id LIMIT 100").bind(projectId).all();if(!Array.isArray(r?.results))throw Error('knowledge_read_failed');return r.results;}
 });
}
