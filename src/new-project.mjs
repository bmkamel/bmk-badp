// New-project factory front door (owner correction 2026-12-25): BADP's
// primary redesign target is creating/developing a NEW project that does not
// exist yet — idea intake -> research -> blueprint -> repo creation (gated)
// -> scaffold -> autonomous build -> gates -> dashboard. Free-first, isolated
// per project, no public repo and no spending without explicit owner approval.
const freeze=o=>Object.freeze(o);
// Three candidate ideas ranked by value x feasibility for owner choice.
// Scores are declared estimates with reasons, not measured market data.
export const candidateIdeas=freeze([
 freeze({rank:1,id:'invoice-chaser-ar',name:'Invoice Chaser AR/EN',
  idea:'Bilingual overdue-invoice follow-up for small Gulf/Egypt firms: import invoices, polite Arabic/English reminder sequences, payment-status board, audit trail. No payment processing in v1.',
  value:8,feasibility:9,score:72,
  why:'Clear payer pain, tiny scope, free stack (Worker+D1), no licence/payment gate for reminders-only v1, reuses BMK accounting credibility.',
  risks:freeze(['WhatsApp/email sending needs owner-approved provider + consent rules','Collections wording needs legal review per country'])}),
 freeze({rank:2,id:'tender-watch',name:'Tender Watch Gulf',
  idea:'Daily digest of public tenders/RFPs matched to a company profile (UAE/Saudi/Egypt), deadline board, document checklist, Arabic/English summaries from public sources only.',
  value:8,feasibility:7,score:56,
  why:'High willingness to pay among contractors/suppliers; public-source research fits BADP lanes; dashboard-first MVP.',
  risks:freeze(['Source terms/robots must be respected per portal','Coverage completeness must never be overclaimed'])}),
 freeze({rank:3,id:'owner-manual-assistant',name:'Owner Manual Assistant',
  idea:'Upload a product manual (PDF), get a bilingual searchable Q&A with page citations, maintenance schedule board and reminder export. Starts with car manuals.',
  value:6,feasibility:8,score:48,
  why:'Proven owner-community demand pattern, bounded RAG scope, free-tier friendly, demoable in days.',
  risks:freeze(['Copyright: user-supplied manuals only, citations not reproduction','Answer accuracy needs page-grounded evaluation gate'])}),
]);
export const factoryStages=freeze(['idea_intake','research','blueprint','owner_choice',
 'repo_creation','scaffold','autonomous_build','gates','dashboard','acceptance']);
// Intake validation: a new project, private by default, zero spend.
export function validateIdeaIntake(input){
 if(!input||typeof input!=='object')return freeze({ok:false,reason:'invalid_input'});
 if(typeof input.idea!=='string'||input.idea.trim().length<12)return freeze({ok:false,reason:'idea_too_vague'});
 if(input.visibility&&input.visibility!=='private')return freeze({ok:false,reason:'public_repo_needs_owner_approval'});
 if(input.budgetUsd&&Number(input.budgetUsd)>0)return freeze({ok:false,reason:'spending_needs_owner_approval'});
 return freeze({ok:true,stage:'research',visibility:'private',budgetUsd:0,
  isolationKey:'new:'+input.idea.trim().toLowerCase().replace(/[^a-z0-9]+/gu,'-').slice(0,60),
  next:'research_public_sources_then_blueprint'});
}
// Repo creation gate: exact missing owner permissions, never assumed.
export function repoCreationGate({ownerApproved=false,appAdministration=false,appContents=false,paused=false}={}){
 const missing=[];
 if(!ownerApproved)missing.push('owner_approval_recorded');
 if(!appAdministration)missing.push('github_app_administration_write');
 if(!appContents)missing.push('github_app_contents_write_and_installation_on_new_repo');
 if(paused)missing.push('engineering_paused');
 return freeze({ok:missing.length===0,mode:missing.length?'dry_run_only':'create_private_repo',
  visibility:'private',missing:freeze(missing)});
}
export function newProjectDashboard(choice=null){
 return freeze({primary:'create_new_project',stages:factoryStages,
  candidates:candidateIdeas,choice:choice??'awaiting_owner_choice',
  repoCreation:repoCreationGate(),freeFirst:true,publicRepo:false,spendingUsd:0});
}
export function newProjectSection(lang='en'){
 const ar=lang==='ar',t=(en,a)=>ar?a:en;
 const items=candidateIdeas.map(c=>`<li><strong>${c.rank}. ${c.name}</strong> — ${t('value','القيمة')} ${c.value}/10 · ${t('feasibility','الجدوى')} ${c.feasibility}/10</li>`).join('');
 return `<section dir="${ar?'rtl':'ltr'}"><h2>${t('New project factory','مصنع المشروع الجديد')}</h2>`+
  `<p>${t('Idea → research → blueprint → private repo (gated) → scaffold → autonomous build. Awaiting owner choice:',
          'فكرة ← بحث ← مخطط ← مستودع خاص (ببوابة) ← هيكل ← بناء ذاتي. بانتظار اختيار المالك:')}</p><ol>${items}</ol></section>`;
}
