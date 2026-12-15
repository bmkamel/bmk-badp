import {freeCapacityProviders,planFreeCapacity} from './provider-capacity.mjs';
const providerValues=freeCapacityProviders.map(provider=>`SELECT '${provider}' AS provider`).join(' UNION ALL ');
export async function readFreeCapacity({db,configured,requiredCalls=1,requiredUnits=18048,fraction}={}){
 if(typeof db?.prepare!=='function')throw Error('capacity_db_required');
 // A single database statement uses its own UTC clock, including on empty days.
 const r=await db.prepare(`SELECT p.provider, CAST(unixepoch()/86400 AS INTEGER) AS day, COALESCE(b.requests,0) AS requests, COALESCE(b.units,0) AS units FROM (${providerValues}) p LEFT JOIN ai_daily_budget b ON b.provider=p.provider AND b.day=CAST(unixepoch()/86400 AS INTEGER)`).all();
 const rows=r?.results;
 if(!Array.isArray(rows)||rows.length!==freeCapacityProviders.length||!Number.isSafeInteger(rows[0]?.day)||!rows.every(x=>x.day===rows[0].day&&freeCapacityProviders.includes(x.provider))||new Set(rows.map(x=>x.provider)).size!==freeCapacityProviders.length)throw Error('capacity_read_failed');
 return planFreeCapacity({rows,configured,day:rows[0].day,requiredCalls,requiredUnits,...(fraction===undefined?{}:{fraction})});
}
