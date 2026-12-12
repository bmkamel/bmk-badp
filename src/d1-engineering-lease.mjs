import {randomUUID} from 'node:crypto';
// Conservative repository-wide lease, not a distributed filesystem lock.
// Expired leases are NOT automatically stolen; explicit recovery is required.
export const engineeringLeaseSchema="CREATE TABLE IF NOT EXISTS engineering_repository_leases (repository TEXT PRIMARY KEY, project_id TEXT NOT NULL, task_id TEXT NOT NULL, token TEXT NOT NULL, acquired_at INTEGER NOT NULL DEFAULT (unixepoch()))";
const id=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(v);
const repo=v=>typeof v==='string'&&/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(v);
export function d1EngineeringLease(db){
 if(typeof db?.prepare!=='function')throw Error('lease_db_required');
 return Object.freeze({
 async acquire({repository,projectId,taskId}={}){
 if(!repo(repository)||!id(projectId)||!id(taskId))throw Error('invalid_lease_scope');
 repository=repository.toLowerCase();const token=randomUUID();
 const r=await db.prepare("INSERT INTO engineering_repository_leases(repository,project_id,task_id,token) VALUES (?,?,?,?) ON CONFLICT(repository) DO NOTHING").bind(repository,projectId,taskId,token).run();
 if(r?.meta?.changes!==1)return null;
 return Object.freeze({repository,projectId,taskId,token});
 },
 async release(lease){if(!repo(lease?.repository)||!id(lease?.projectId)||!id(lease?.taskId)||!id(lease?.token))throw Error('invalid_lease_scope');
 const r=await db.prepare("DELETE FROM engineering_repository_leases WHERE repository=? AND project_id=? AND task_id=? AND token=?").bind(lease.repository.toLowerCase(),lease.projectId,lease.taskId,lease.token).run();return r?.meta?.changes===1;}
 });
}
