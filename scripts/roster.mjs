import {roleActivation} from '../src/role-activation.mjs';
import {readFileSync} from 'node:fs';

export function admissions({roles}=JSON.parse(readFileSync(new URL('../config/qualified-roles.json',import.meta.url),'utf8'))){
 if(!roles||typeof roles!=='object'||Array.isArray(roles))throw Error('invalid ledger');
 for(const [id,e] of Object.entries(roles)){
  const role=roleActivation.find(r=>r.id===id);
  if(!role||role.wave!==e?.wave||role.execution!==e.execution||!/^\d+$/.test(e.run)||
    !/^\d{4}-\d\d-\d\d$/.test(e.qualifiedAt)||new Date(e.qualifiedAt).toISOString().slice(0,10)!==e.qualifiedAt)
   throw Error('invalid qualification evidence: '+id);
 }
 return Object.keys(roles).sort();
}

export async function reconcile(query,ids=admissions()){
 const desired=roleActivation.map(({id})=>({id,q:Number(ids.includes(id))}));
 // Include obsolete rows to withdraw them without deleting history.
 const changed=await query(`WITH wanted AS (
 SELECT value->>'$.id' id,value->>'$.q' q FROM json_each(?)
 )
 INSERT INTO agent_roles(role_id,qualified)
 SELECT id,q FROM wanted
 UNION ALL SELECT role_id,0 FROM agent_roles WHERE role_id NOT IN (SELECT id FROM wanted)
 ON CONFLICT(role_id) DO UPDATE SET qualified=excluded.qualified,updated_at=unixepoch()
 WHERE qualified<>excluded.qualified RETURNING role_id,qualified`,JSON.stringify(desired));
 const rows=await query('SELECT role_id,qualified FROM agent_roles');
 if(desired.some(({id,q})=>!rows.some(r=>r.role_id===id&&r.qualified===q))||
    rows.some(r=>r.qualified&&!ids.includes(r.role_id)))throw Error('roster drift');
 return {qualified:ids.length,total:desired.length,changed};
}
