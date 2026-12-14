import {releaseProof} from './release-proof.mjs';
// Routine coordination never creates an execution permit or changes pause state.
// Match the whole message so extra instructions and ambiguous scope stay visible.
export function routineRequest(command) {
 const s=String(command??'').trim().replace(/\s*\(@[a-z-]+\)$/u,'').trim()
  .replace(/[.!?؟]+$/u,'').toLowerCase().replace(/\s+/gu,' ');
 if(/^(?:please )?(?:start (?:development|working)|begin development|talk to the manager and start working|(?:قم ببدء|ابدأ|ابدا) (?:التطوير|العمل))$/u.test(s))return 'development';
 if(/^(?:why (?:are you|you are|(?:is the maintenance engineer|the maintenance engineer is)) blocked|(?:ليه|لماذا) (?:أنت |انت |مهندس الصيانة )?(?:محظور|متوقف|متعثر))$/u.test(s))return 'diagnosis';
 if(/^(?:stop and meet together|اجتمعوا مع المدير)$/u.test(s))return 'coordination';
 return null;
}

// The same revision must have passed the contract after the attempt.
// No record is deleted and no failed attempt becomes a successful release.
export async function officeProof(db,sha,release=releaseProof){
 if(!/^[a-f0-9]{40}$/u.test(sha??''))return null;
 // The deploy verifier checks the actual files uploaded with the Worker.
 // Never reuse evidence from another SHA or from before a later failure.
 const fallback=release?.sha===sha&&Array.isArray(release.kinds)&&/^\d+$/.test(release.run_id)&&
  Number.isSafeInteger(release.started)&&release.started<=Date.now()/1000 ? release : null;
 try {
  const proof=await db.prepare(`SELECT run_id,started,json_extract(findings,'$.goals.verifiedKinds') AS kinds
   FROM research_cycles WHERE base_sha=? AND outcome IN ('research-only','idle','assigned','implemented','deployed')
   ORDER BY started DESC LIMIT 1`).bind(sha).first();
  const kinds=JSON.parse(proof.kinds);
  if(Array.isArray(kinds)&&/^\d+$/u.test(proof.run_id))return fallback&&fallback.started>proof.started?fallback:{...proof,kinds};
 }catch { /* Missing evidence leaves the original assignment active. */ }
 return fallback;
}

export function reconcileAttempts(rows,proof){
 return rows.map(row=>{
  const transfer=row.status==='paused'&&/^handed_to_director:[a-f0-9-]{36}$/u.test(row.reason??'');
  if(!transfer&&row.status!=='blocked')return row;
  const at=row.updated_at??row.requested_at;
  if(proof&&at>0&&at<proof.started&&proof.kinds.includes(row.kind))
   return {...row,status:'historical',originalStatus:row.status,proofRun:proof.run_id};
  if(transfer)return {...row,status:'transferred',originalStatus:row.status};
  return row;
 });
}
