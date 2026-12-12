import {projectAccess} from './projects.mjs';
const id=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(v);
const types=new Set(['decision','architecture','acceptance','lesson']);
export function createProjectKnowledge({store}={}){
 if(typeof store?.list!=='function'||typeof store?.insert!=='function')throw Error('knowledge_store_required');
 return Object.freeze({async record({actor,projectId,entry}={}){
 if(!id(projectId)||!projectAccess(actor,projectId,'manage'))throw Error('knowledge_denied');
 if(!id(entry?.id)||!types.has(entry.type)||typeof entry.text!=='string'||entry.text.length<1||entry.text.length>4000||/-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:gsk_|ghp_|github_pat_|sk-proj-|sk-or-v1-)[A-Za-z0-9_-]{12,}/.test(entry.text)||!/^[a-f0-9]{40}$/.test(entry.baseSha??''))throw Error('invalid_knowledge_entry');
 return store.insert({projectId,id:entry.id,type:entry.type,text:entry.text,baseSha:entry.baseSha});
 },async list({actor,projectId}={}){
 if(!id(projectId)||!projectAccess(actor,projectId,'read'))throw Error('knowledge_denied');
 const rows=await store.list(projectId);
 if(!Array.isArray(rows)||rows.length>100||rows.some(r=>r.projectId!==projectId))throw Error('knowledge_scope_mismatch');
 return rows;
 }});
}
