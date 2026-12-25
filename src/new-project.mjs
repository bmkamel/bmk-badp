// New-project factory front door (owner correction 2026-12-25): BADP's
// primary redesign target is creating/developing a NEW project that does not
// exist yet — idea intake -> research -> blueprint -> repo creation (gated)
// -> scaffold -> autonomous build -> gates -> dashboard. Free-first, isolated
// per project, no public repo and no spending without explicit owner approval.
const freeze=o=>Object.freeze(o);
// Seed examples only (agent-authored, NOT team research and NOT an owner
// choice list): owner order 2026-12-25 assigns the embedded BADP team itself
// to research and propose NEW project ideas (ideaResearchIntake below). The
// seeds stay as format examples until the team's ranked report lands.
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
// Owner assignment 2026-12-25: the embedded BADP team itself researches and
// proposes NEW project ideas — the agent does not choose. Pickup is the
// normal autonomous cycle only (scheduled/bot-dispatched research lanes
// claiming the feature13 catalog tasks); a manual workflow dispatch never
// counts as autonomy and must not be used to start this work.
export const ideaResearchIntake=freeze({
 id:'owner-idea-research-2026-12-25',assignedTo:'embedded-badp-team',
 pickup:'normal_autonomous_cycle_only_no_manual_dispatch',
 scopes:freeze(['gulf','arab','global']),
 fields:'any field; out-of-box tools and games explicitly allowed',
 ranking:'fast build and fast sell first: demand evidence strength, gap, MVP days, first-customer reachability, free-first feasibility',
 sourceRule:'every demand claim needs a real public source (https URL, publisher, accessed date, exact claim); invented market numbers, prices-as-facts or sources are rejected — price is a labelled hypothesis only',
 requiredPerIdea:freeze(['rank','name','field','market','demand','gap','mvp','price','customers','risks','freeFirst','licence','buildDays','score','sources']),
 minIdeasPerScope:3,minSourcesPerIdea:2,maxBuildDays:30,
 deliverable:'one ranked report per scope published by the team through the normal lane gates (locked test, independent review, CI green on exact head), then owner choice',
 guardrails:freeze(['pause gate preserved','least privilege','protected paths unchanged','free-only routes, zero spend','no public repo or spending without owner approval'])});
// Deterministic report validator: structure and sourcing only — it cannot
// prove a claim true, so independent review still checks sources resolve and
// say what the idea claims they say.
export function validateIdeaResearchReport(ideas){
 const bad=reason=>freeze({ok:false,reason});
 if(!Array.isArray(ideas)||ideas.length<ideaResearchIntake.minIdeasPerScope||ideas.length>10)return bad('idea_count');
 const text=v=>typeof v==='string'&&v.trim().length>=3;
 for(const [i,idea] of ideas.entries()){
  if(!idea||typeof idea!=='object')return bad('idea_shape');
  if(idea.rank!==i+1)return bad('rank_sequence');
  if(i&&!(idea.score<=ideas[i-1].score))return bad('score_not_descending');
  for(const f of ['name','field','demand','gap','mvp','price','customers','freeFirst','licence'])
   if(!text(idea[f]))return bad('missing_'+f);
  if(!ideaResearchIntake.scopes.includes(idea.market))return bad('market_scope');
  if(!/hypothesis/iu.test(idea.price))return bad('price_must_be_hypothesis');
  if(!Array.isArray(idea.risks)||!idea.risks.length||!idea.risks.every(text))return bad('risks');
  if(!Number.isFinite(idea.buildDays)||idea.buildDays<1||idea.buildDays>ideaResearchIntake.maxBuildDays)return bad('build_days');
  if(!Number.isFinite(idea.score))return bad('score');
  if(!Array.isArray(idea.sources)||idea.sources.length<ideaResearchIntake.minSourcesPerIdea)return bad('sources_count');
  for(const s of idea.sources){
   if(!s||!/^https:\/\/[^\s]+$/u.test(s.url??'')||!text(s.publisher)||!text(s.claim)||!/^\d{4}-\d{2}-\d{2}$/u.test(s.accessed??''))return bad('source_shape');
  }
 }
 return freeze({ok:true,count:ideas.length,markets:freeze([...new Set(ideas.map(x=>x.market))])});
}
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
  seedExamples:candidateIdeas,seedExamplesOnly:true,
  researchIntake:ideaResearchIntake,
  choice:choice??'awaiting_team_idea_research_then_owner_choice',
  repoCreation:repoCreationGate(),freeFirst:true,publicRepo:false,spendingUsd:0});
}
export function newProjectSection(lang='en'){
 const ar=lang==='ar',t=(en,a)=>ar?a:en;
 const items=candidateIdeas.map(c=>`<li><strong>${c.rank}. ${c.name}</strong> — ${t('value','القيمة')} ${c.value}/10 · ${t('feasibility','الجدوى')} ${c.feasibility}/10</li>`).join('');
 return `<section dir="${ar?'rtl':'ltr'}"><h2>${t('New project factory','مصنع المشروع الجديد')}</h2>`+
  `<p>${t('The embedded BADP team is assigned to research and propose new project ideas (any field, tools/games allowed; Gulf/Arab/global; sourced demand, ranked fast-build/fast-sell). Seed examples only, not the team report:',
          'الفريق المدمج مكلَّف بالبحث واقتراح أفكار مشاريع جديدة (أي مجال، الأدوات والألعاب مسموحة؛ خليجي/عربي/عالمي؛ طلب موثّق بالمصادر وترتيب بالأسرع بناءً وبيعاً). أمثلة أولية فقط وليست تقرير الفريق:')}</p><ol>${items}</ol></section>`;
}
