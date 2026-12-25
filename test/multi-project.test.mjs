import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {projectRegistry,permissionsFor,validateIntake,quotaSlice,projectEvidence,multiProjectDashboard,multiProjectSection} from '../src/multi-project.mjs';
import {productionTasks,nextProductionTasks} from '../src/production-tasks.mjs';
import {progressPage} from '../preview/progress.mjs';

test('registry: BADP autonomous, private repos read-only pilot + frozen',()=>{
 assert.equal(projectRegistry.length,3);
 const cs=projectRegistry.find(p=>p.id==='careersimulation');
 const nx=projectRegistry.find(p=>p.id==='nexus');
 assert.equal(cs.repo,'bmkamel/ai-workplace');assert.equal(nx.repo,'bmkamel/bmk-smart-erp');
 for(const p of [cs,nx]){assert.equal(p.visibility,'private');assert.equal(p.mode,'read_only_pilot');
  assert.equal(p.freeze.expansion,true);assert.equal(p.app.installation,'owner_grant_required');}
});
test('least privilege per phase, never workflows/admin for pilot proof',()=>{
 assert.deepEqual({...permissionsFor('nexus','read_only_pilot')},
  {contents:'read',pull_requests:'read',issues:'read',actions:'read',metadata:'read'});
 const proof=permissionsFor('careersimulation','one_pr_proof');
 assert.equal(proof.contents,'write');assert.equal(proof.pull_requests,'write');
 assert.equal(proof.workflows,undefined);assert.equal(proof.administration,undefined);
 assert.equal(permissionsFor('nexus','autonomous'),null);
});
test('intake isolation + freeze respected',()=>{
 assert.equal(validateIntake({projectId:'nexus',repo:'bmkamel/ai-workplace',kind:'closure_fix',title:'x',allowedPaths:['src/a.mjs']}).reason,'cross_project_leakage');
 assert.equal(validateIntake({projectId:'nexus',kind:'new_feature',title:'x',allowedPaths:['src/a.mjs']}).reason,'expansion_frozen');
 assert.equal(validateIntake({projectId:'careersimulation',kind:'closure_fix',title:'fix gate',allowedPaths:['src/a.mjs']}).ok,true);
 assert.equal(validateIntake({projectId:'badp',kind:'new_feature',title:'x',allowedPaths:['../etc']}).ok,false);
});
test('quota shares sum to 1, no paid fallback',()=>{
 assert.equal(projectRegistry.reduce((n,p)=>n+p.quotaShare,0),1);
 assert.equal(quotaSlice('nexus',0.1).allowed,true);
 assert.equal(quotaSlice('nexus',0.9).allowed,false);
 assert.equal(quotaSlice('nexus',null).paidFallback,false);
});
test('evidence excludes foreign rows, dashboard names owner grants',()=>{
 const e=projectEvidence('nexus',[{projectId:'nexus',state:'merged'},{projectId:'badp',state:'merged'}]);
 assert.equal(e.merged,1);assert.equal(e.foreignRowsExcluded,1);
 const d=multiProjectDashboard();
 assert.equal(d.ownerPermissionsNeeded.length,2);
 assert.match(multiProjectSection('ar'),/[\u0600-\u06FF]/u);
 assert.match(multiProjectSection('en'),/ai-workplace/u);
});
test('progress page renders multi-project section (UI caller)',async()=>{
 const html=await progressPage({},'en');
 assert.match(html,/Multi-project development/u);
 assert.match(html,/bmk-smart-erp/u);
});
test('feature12 wave: 12 visible panels, one per lane (feature13 now offered first)',()=>{
 const w=productionTasks.filter(t=>t.id.startsWith('feature12-'));
 assert.equal(w.length,24);assert.equal(new Set(w.map(t=>t.lane)).size,12);
 for(const t of w)assert.match(t.objective,/HTML section|panel/iu);
 const offered=nextProductionTasks('office',()=> 'export function x(){}');
 assert.match(offered[0].id,/^feature13-idea-research-office-/u);
});
test('D1 count indexes + phase in claim count query',()=>{
 const sql=readFileSync(new URL('../db/0029_agent_activity_read_indexes.sql',import.meta.url),'utf8');
 for(const n of ['agent_activity_role_route_task','agent_activity_role_phase_task','agent_activity_role_state_started'])assert.match(sql,new RegExp(n,'u'));
 const intake=readFileSync(new URL('../scripts/research-shadow-intake.mjs',import.meta.url),'utf8');
 assert.match(intake,/count\(\*\) FROM agent_activity WHERE role_id='company-director' AND phase='plan' AND route=\?/u);
 const runner=readFileSync(new URL('../src/d1-migration-runner.mjs',import.meta.url),'utf8');
 assert.match(runner,/0029_agent_activity_read_indexes/u);
});
test('office activity window prioritises running/needs_owner rows',()=>{
 const office=readFileSync(new URL('../preview/office.mjs',import.meta.url),'utf8');
 assert.match(office,/state IN \('running','needs_owner'\)/u);
});

import {candidateIdeas,validateIdeaIntake,repoCreationGate,newProjectSection} from '../src/new-project.mjs';
test('new project factory: 3 ranked candidates, gated repo creation',()=>{
 assert.equal(candidateIdeas.length,3);
 assert.ok(candidateIdeas[0].score>candidateIdeas[1].score&&candidateIdeas[1].score>candidateIdeas[2].score);
 assert.equal(validateIdeaIntake({idea:'bilingual invoice reminders for small firms'}).ok,true);
 assert.equal(validateIdeaIntake({idea:'bilingual invoice reminders for small firms',visibility:'public'}).reason,'public_repo_needs_owner_approval');
 assert.equal(validateIdeaIntake({idea:'bilingual invoice reminders for small firms',budgetUsd:5}).reason,'spending_needs_owner_approval');
 const g=repoCreationGate();
 assert.equal(g.ok,false);assert.equal(g.mode,'dry_run_only');
 assert.ok(g.missing.includes('github_app_administration_write'));
 assert.match(newProjectSection('ar'),/[\u0600-\u06FF]/u);
});
test('feature12 wave has two tasks per lane',()=>{
 const w=productionTasks.filter(t=>t.id.startsWith('feature12-'));
 assert.equal(w.length,24);
});
import {ideaResearchIntake,validateIdeaResearchReport,newProjectDashboard} from '../src/new-project.mjs';
test('owner idea research: team assigned, seeds are not the choice, report validator enforces sources',()=>{
 assert.equal(ideaResearchIntake.assignedTo,'embedded-badp-team');
 assert.match(ideaResearchIntake.pickup,/no_manual_dispatch/u);
 assert.deepEqual([...ideaResearchIntake.scopes],['gulf','arab','global']);
 assert.match(ideaResearchIntake.fields,/tools and games/u);
 assert.equal(newProjectDashboard().seedExamplesOnly,true);
 assert.match(newProjectDashboard().choice,/awaiting_team_idea_research/u);
 const idea=(rank,score)=>({rank,name:'Idea '+rank,field:'tools',market:'gulf',demand:'sourced demand',gap:'gap',mvp:'mvp scope',price:'AED 49/mo hypothesis',customers:'first customers',risks:['risk one'],freeFirst:'free stack',licence:'MIT only',buildDays:14,score,
  sources:[{url:'https://example.com/a',publisher:'Example',accessed:'2026-12-25',claim:'demand claim'},{url:'https://example.org/b',publisher:'Example Org',accessed:'2026-12-25',claim:'second claim'}]});
 assert.equal(validateIdeaResearchReport([idea(1,90),idea(2,80),idea(3,70)]).ok,true);
 const unsourced=[idea(1,90),idea(2,80),idea(3,70)];unsourced[0].sources=unsourced[0].sources.slice(0,1);
 assert.equal(validateIdeaResearchReport(unsourced).reason,'sources_count');
 const factPrice=[idea(1,90),idea(2,80),idea(3,70)];factPrice[0].price='AED 49/mo';
 assert.equal(validateIdeaResearchReport(factPrice).reason,'price_must_be_hypothesis');
});
test('feature13 idea-research tasks head their lanes for autonomous pickup',()=>{
 const w=productionTasks.filter(t=>t.id.startsWith('feature13-idea-research-'));
 assert.equal(w.length,24);
 assert.equal(new Set(w.map(t=>t.lane)).size,12);
 for(const t of w){
  assert.ok(nextProductionTasks(t.lane,()=>'export function x(){}').slice(0,2).some(x=>x.id===t.id));
  assert.match(t.objective,/never invent market numbers/u);
  assert.match(t.objective,/tools\/games allowed/u);
 }
 const shadow=readFileSync(new URL('../scripts/free-agent-shadow.mjs',import.meta.url),'utf8');
 assert.match(shadow,/production-feature13-idea-research/u);
 assert.match(shadow,/hn\.algolia\.com/u);
});
