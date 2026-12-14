import {officeRoster} from '../preview/office-roster.mjs';
import {routineRequest} from '../preview/office-disposition.mjs';

const owner='293351277';
// A request can prioritize a qualified opportunity. It cannot supply its
// implementation, evidence, file names, authority, or verification result.
export function matchRequest(text){
 if(/(?:billing|payment|credentials?|secret|governance|delete|external project|شراء|دفع|حذف|صلاحيات|مشروع خارجي|كلمة مرور)/iu.test(text))return {state:'owner_review',requirement:null};
 const feature=[
  [/browser test|اختبار(?:ات)? (?:ال)?متصفح/iu,'benchmark-browser testing'],
  [/design system|نظام (?:ال)?تصميم/iu,'benchmark-design system'],
  [/version history|سجل (?:ال)?إصدارات/iu,'benchmark-version history'],
  [/service health|حالة الخدمات/iu,'service-health'],
  [/quota|حصص|حصة المزود/iu,'quota-transparency'],
  [/^(?:increase|enlarge|make|add|كبّر|كبر|زود|أضف|اضف).*?(?:theme selector|قائمة المظهر).*?(?:44px|44 بكسل)$/iu,'theme-touch'],
  [/^(?:increase|enlarge|make|add|كبّر|كبر|زود|أضف|اضف).*?(?:request type|نوع الطلب).*?(?:44px|44 بكسل)$/iu,'engineering-mode-touch'],
  [/^(?:increase|enlarge|make|add|كبّر|كبر|زود|أضف|اضف).*?(?:task filter|فلتر المهام|تصفية المهام).*?(?:44px|44 بكسل)$/iu,'engineering-filter-touch']
 ].find(([pattern])=>pattern.test(text))?.[1];
 return {requirement:feature??null,state:'qualification_required'};
}

export async function reviewRequests(query,{base,run,proposals}){
 const rows=await query(`SELECT i.id,i.command,t.state FROM engineering_intake i LEFT JOIN team_requests t ON i.id=t.intake_id
  WHERE i.owner=? AND i.status IN ('queued','needs_scope') AND i.command LIKE '%(@%)'
  AND (t.intake_id IS NULL OR (t.reviewed_sha<>? AND t.assignment_id IS NULL AND t.state<>'owner_review'))
  ORDER BY i.requested_at LIMIT 20`,owner,base);
 for(const row of rows){
  const tag=/\n\(@([a-z-]+)\)$/u.exec(row.command);
  if(!tag||!officeRoster.some(r=>r.id===tag[1])||routineRequest(row.command))continue;
  const {requirement,state}=matchRequest(row.command.slice(0,tag.index));
  const proposal=proposals.find(p=>p.gap===requirement);
  const decision=proposal?.decision==='approved'?'eligible':state;
  await query(`INSERT INTO team_requests(intake_id,role_id,requirement,state,reviewed_sha,review_run)
   SELECT id,?,?,?,?,? FROM engineering_intake WHERE id=? AND owner=? AND status IN ('queued','needs_scope')
    AND EXISTS(SELECT 1 FROM engineering_control WHERE id=1 AND paused=0)
   ON CONFLICT(intake_id) DO UPDATE SET state=excluded.state,reviewed_sha=excluded.reviewed_sha,
    review_run=excluded.review_run,updated_at=unixepoch() WHERE team_requests.assignment_id IS NULL`,
    tag[1],requirement,decision,base,run,row.id,owner);
 }
 return query(`SELECT t.intake_id,t.requirement FROM team_requests t JOIN engineering_intake i ON i.id=t.intake_id
 WHERE i.owner=? AND i.status IN ('queued','needs_scope') AND t.state='eligible' AND t.reviewed_sha=?
 AND t.assignment_id IS NULL ORDER BY i.requested_at`,owner,base);
}
export async function linkRequests(query,plan){
 await query(`UPDATE team_requests SET assignment_id=?,state='assigned',updated_at=unixepoch()
 WHERE requirement=? AND reviewed_sha=? AND state='eligible' AND assignment_id IS NULL
 AND intake_id IN (SELECT id FROM engineering_intake WHERE owner=? AND status IN ('queued','needs_scope'))`,
 plan.id,plan.opportunity.requirement,plan.base,owner);
}
