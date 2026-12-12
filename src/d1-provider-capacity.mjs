import {planFreeCapacity} from './provider-capacity.mjs';
export async function readFreeCapacity({db,configured,requiredCalls=1,requiredUnits=18048}={}){
 if(typeof db?.prepare!=='function')throw Error('capacity_db_required');
 // A single database statement uses its own UTC clock, including on empty days.
 const r=await db.prepare("SELECT p.provider, CAST(unixepoch()/86400 AS INTEGER) AS day, COALESCE(b.requests,0) AS requests, COALESCE(b.units,0) AS units FROM (SELECT 'groq' AS provider UNION ALL SELECT 'openrouter-free') p LEFT JOIN ai_daily_budget b ON b.provider=p.provider AND b.day=CAST(unixepoch()/86400 AS INTEGER)").all();
 const rows=r?.results;
 if(!Array.isArray(rows)||rows.length!==2||rows[0].day!==rows[1].day||new Set(rows.map(x=>x.provider)).size!==2||!rows.every(x=>['groq','openrouter-free'].includes(x.provider)))throw Error('capacity_read_failed');
 return planFreeCapacity({rows,configured,day:rows[0].day,requiredCalls,requiredUnits});
}
