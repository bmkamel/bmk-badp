// Additive D1 migrations must never block a Worker deploy when the only
// problem is the free-tier daily rows-read quota: the guard SELECTs and
// CREATE ... IF NOT EXISTS statements are reads/writes against a database
// Cloudflare temporarily refuses, while the Worker itself deploys fine and
// additive indexes/tables can safely land on the next deploy after reset.
// Real SQL errors still fail the deploy, with the API error body logged.
export const MIGRATIONS=[
 {file:'db/0015_engineering_discovery_reports.sql'},
 {file:'db/0016_engineering_discovery_history.sql'},
 {file:'db/0017_reusable_model_task_kinds.sql',guardIndex:'engineering_model_tasks_one_active_kind'},
 {file:'db/0018_dynamic_model_task_kinds.sql',guardIndex:'engineering_model_tasks_dynamic_kind'},
 {file:'db/0019_engineering_usage_attempts.sql',guardIndex:'engineering_usage_attempts_recorded'},
 {file:'db/0020_engineering_services.sql'},
 {file:'db/0021_free_model_budget.sql'},
 {file:'db/0022_agent_activity.sql'},
 {file:'db/0023_provider_usage_and_direct_assignments.sql',guardIndex:'engineering_usage_providers_v2',verifyUsageRows:true},
 {file:'db/0024_research.sql'},
 {file:'db/0025_team_requests.sql'},
 // 0026 was merged in #316 but never added to the deploy list, so the
 // read-economy indexes have not been applied yet. All statements are
 // CREATE INDEX IF NOT EXISTS, safe to re-run every deploy.
 {file:'db/0026_d1_read_indexes.sql'},
 {file:'db/0027_reliability.sql'},
 {file:'db/0028_d1_final_economy.sql'},
 {file:'db/0029_agent_activity_read_indexes.sql'},
 {file:'db/0030_d1_write_economy.sql'},
];
const bodyText=body=>typeof body==='string'?body:JSON.stringify(body??{});
export const sanitizeD1Body=body=>bodyText(body)
 .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/giu,'Bearer [redacted]')
 .replace(/("(?:api[_-]?token|authorization|secret)"\s*:\s*")[^"]*(")/giu,'$1[redacted]$2')
 .slice(0,2000);
export function isD1QuotaResponse(status,body){
 if(status===429)return true;
 return /rows read|daily[^"]*limit|exceeded[^"]*(?:free tier|daily)|quota/iu.test(bodyText(body));
}
export class D1MigrationError extends Error{
 constructor(file,status,body){
  super(`D1 migration ${file} failed: HTTP ${status} ${sanitizeD1Body(body)}`);
  this.file=file;this.status=status;
 }
}
// query(sql) -> {status, body}; readFile(file) -> sql text.
// Returns {applied, skipped, deferred:[{file,reason}]}; throws
// D1MigrationError on any non-quota failure.
export async function runD1Migrations({query,readFile,log=()=>{},migrations=MIGRATIONS}){
 const applied=[],skipped=[],deferred=[];
 const deferFrom=(index,detail)=>{
  for(const m of migrations.slice(index)){
   deferred.push({file:m.file,reason:'d1_quota_deferred',detail});
   log(`::warning::D1 migration deferred (quota): ${m.file} — ${detail}; retrying next deploy`);
  }
 };
 for(let i=0;i<migrations.length;i++){
  const m=migrations[i];
  if(m.guardIndex){
   const guard=await query(`SELECT name FROM sqlite_master WHERE type='index' AND name='${m.guardIndex}'`);
   if(isD1QuotaResponse(guard.status,guard.body)){deferFrom(i,`guard HTTP ${guard.status}`);break;}
   if(guard.status>=400||guard.body?.success!==true)throw new D1MigrationError(m.file,guard.status,guard.body);
   if((guard.body.result?.[0]?.results?.length??0)>0){skipped.push(m.file);continue;}
  }
  let before=null;
  if(m.verifyUsageRows){
   const pre=await query('SELECT COUNT(*) AS n, COALESCE(MIN(id),0) AS lo, COALESCE(MAX(id),0) AS hi FROM engineering_usage');
   if(isD1QuotaResponse(pre.status,pre.body)){deferFrom(i,`pre-check HTTP ${pre.status}`);break;}
   if(pre.status>=400||pre.body?.success!==true)throw new D1MigrationError(m.file,pre.status,pre.body);
   before=pre.body.result[0].results[0];
   log(`engineering_usage before migration: ${JSON.stringify(before)}`);
  }
  const sql=await readFile(m.file);
  const res=await query(sql);
  if(isD1QuotaResponse(res.status,res.body)){deferFrom(i,`apply HTTP ${res.status}: ${sanitizeD1Body(res.body)}`);break;}
  if(res.status>=400||res.body?.success!==true||res.body?.result?.[0]?.success===false)
   throw new D1MigrationError(m.file,res.status,res.body);
  if(before){
   const post=await query(`SELECT COUNT(*) AS n, COALESCE(MIN(id),0) AS lo, COALESCE(MAX(id),0) AS hi FROM engineering_usage WHERE id<=${Number(before.hi)}`);
   if(isD1QuotaResponse(post.status,post.body)){
    // Migration applied; only verification deferred. Next deploy's guard
    // index skips re-applying, so this is safe to proceed past.
    log(`::warning::D1 migration applied, row verification deferred (quota): ${m.file}`);
   }else{
    if(post.status>=400||post.body?.success!==true)throw new D1MigrationError(m.file,post.status,post.body);
    const after=post.body.result[0].results[0];
    log(`engineering_usage after migration: ${JSON.stringify(after)}`);
    if(JSON.stringify(after)!==JSON.stringify(before))
     throw new D1MigrationError(m.file,200,`engineering_usage rows changed: before=${JSON.stringify(before)} after=${JSON.stringify(after)}`);
   }
  }
  applied.push(m.file);log(`D1 migration applied: ${m.file}`);
 }
 return {applied,skipped,deferred};
}
