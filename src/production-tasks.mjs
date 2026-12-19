// Production task catalog (restructure 2026-12-19).
//
// Root cause of publish=0 since bot PR #325: vague maintenance/research
// contracts asked weak free models to invent a feature, write its locked
// test, and implement it across separate jobs. Tests died as
// invalid_red_test (import/syntax errors, not assertions) and candidates
// died at review as marker-only no-ops. The pipeline stages were sound;
// task generation was not.
//
// New single production pipeline: concrete, substantive tasks derived from
// real gaps in each lane file (missing bilingual labels, missing summaries,
// unverified-state handling). Each task carries an exact signature, exact
// semantics, and a DETERMINISTIC locked behaviour test generated here —
// never model-written — that fails on the base by assertion (namespace
// import + typeof check, so a missing export is an assertion failure, not
// an import error). The AI implementer only implements; an independent AI
// reviewer still approves; publish/merge/deploy gates are unchanged.
// A task is done when its export exists in the lane file, so the catalog
// self-advances after every merged bot PR and never redoes finished work.
import {beehiveLanes} from './beehive-contracts.mjs';
import {validateTestFirstContract,checkLockedTestSource,sha256} from './test-first-verifier.mjs';

const T=(lane,id,fn,title,objective,acceptance,assertions,searchTerms)=>Object.freeze({lane,id,fn,title,objective,acceptance:Object.freeze(acceptance),assertions:Object.freeze(assertions),searchTerms:Object.freeze(searchTerms),path:beehiveLanes[lane][0]});

export const productionTasks=Object.freeze([
 T('chat-result','metrics-unverified-notice','metricsNotice','Unverified metrics notice',
  'In preview/chat-result.mjs export metricsNotice(metrics,lang): return an empty string only when metrics is an object whose queued,running,paused,review,blocked values are all finite numbers; otherwise return a bilingual unverified notice paragraph (Arabic when lang is ar, English otherwise) stating counts are unverified, never zero. Also include metricsNotice(metrics, ar?\'ar\':\'en\') in the report section of renderResult. Add the export at top level; change nothing else.',
  ['metricsNotice(null,"en") contains "unverified" and metricsNotice(null,"ar") contains Arabic text','metricsNotice with all five finite counts returns an empty string','renderResult report with metrics null shows the unverified notice instead of only zeros','Existing renderResult behaviour for complete metrics is unchanged'],
  ["assert.match(mod.metricsNotice(null,'en'),/unverified/iu);","assert.match(mod.metricsNotice(null,'ar'),/[\\u0600-\\u06FF]/u);","assert.equal(mod.metricsNotice({queued:1,running:2,paused:0,review:3,blocked:0},'en'),'');","assert.match(mod.renderResult({task:{prompt:'report please'},kind:'report',advice:null,metrics:null}),/unverified/iu);"],
  ['renderResult','metrics']),
 T('chat-result','task-kind-labels','taskKindLabel','Bilingual task kind labels',
  'In preview/chat-result.mjs export taskKindLabel(kind,lang): map report/code/design/general to a frozen {en,ar} label object with non-empty English and Arabic text; unknown kinds map to the general label. Add the export at top level; change nothing else.',
  ['Each of report, code, design, general returns distinct non-empty en and ar labels','Unknown kind returns the general label','Returned object is frozen'],
  ["for(const k of ['report','code','design','general']){const l=mod.taskKindLabel(k);assert.ok(l.en.length>2&&/[\\u0600-\\u06FF]/u.test(l.ar));}","assert.deepEqual(mod.taskKindLabel('nope'),mod.taskKindLabel('general'));","assert.ok(Object.isFrozen(mod.taskKindLabel('code')));"],
  ['taskKind','labels']),
 T('skills','skill-coverage','skillCoverage','Skill coverage summary',
  'In preview/team-skills.mjs export skillCoverage(ids): given an array of role ids return frozen {total,known,missing} where known counts ids with a skillFor entry, missing is a frozen array of the unknown ids in input order, total is ids length; non-array input returns total 0, known 0, missing empty. Add the export at top level.',
  ['skillCoverage counts known and missing ids correctly','Non-array input returns zeros and empty missing','Result and missing array are frozen'],
  ["const r=mod.skillCoverage(['company-director','no-such-role','quality-lead']);assert.equal(r.total,3);assert.equal(r.known,2);assert.deepEqual([...r.missing],['no-such-role']);","assert.deepEqual({...mod.skillCoverage(null),missing:[...mod.skillCoverage(null).missing]},{total:0,known:0,missing:[]});","assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.missing));"],
  ['skillFor','practice']),
 T('skills','practice-checklist','practiceChecklist','Bilingual practice checklist',
  'In preview/team-skills.mjs export practiceChecklist(id,lang): return a frozen array with the single practice instruction for the role in Arabic when lang is ar, otherwise English; unknown id returns a frozen empty array. Reuse skillFor. Add the export at top level.',
  ['Known role returns one non-empty instruction in the requested language','Arabic request returns Arabic text','Unknown role returns empty frozen array'],
  ["assert.equal(mod.practiceChecklist('quality-lead','en').length,1);","assert.match(mod.practiceChecklist('quality-lead','ar')[0],/[\\u0600-\\u06FF]/u);","assert.deepEqual([...mod.practiceChecklist('nope','en')],[]);"],
  ['skillFor']),
 T('roles','handoff-chain','handoffChain','Role handoff chain',
  'In preview/office-roles.mjs export handoffChain(id): follow roleProfiles handoff links starting after id, return a frozen array of visited role ids, stop before repeating an id or when handoff is owner/unknown; unknown start id returns empty frozen array. Add the export at top level.',
  ['handoffChain for a known role returns at least one real role id','Chain contains no duplicates and never contains owner','Unknown id returns empty array'],
  ["const c=mod.handoffChain('product-owner');assert.ok(c.length>=1);assert.equal(new Set(c).size,c.length);assert.ok(!c.includes('owner'));","assert.deepEqual([...mod.handoffChain('nope')],[]);"],
  ['roleProfiles','handoff']),
 T('roles','authority-counts','authorityCounts','Authority kind counts',
  'In preview/office-roles.mjs export authorityCounts(): return a frozen object counting roleProfiles by authorityKind; counts sum to roleProfiles length and every count is a positive integer. Add the export at top level.',
  ['Counts sum to 44','Every authority kind present has a positive integer count','Result is frozen'],
  ["const c=mod.authorityCounts();assert.equal(Object.values(c).reduce((a,b)=>a+b,0),mod.roleProfiles.length);","assert.ok(Object.values(c).every(n=>Number.isInteger(n)&&n>0));","assert.ok(Object.isFrozen(c));"],
  ['roleProfiles','authorityKind']),
 T('roster','team-of-role','teamOf','Team of a role',
  'In preview/office-roster.mjs export teamOf(roleId): return the frozen officeTeams entry whose id equals the roster role team, or null for unknown role. Add the export at top level.',
  ['teamOf for a known role returns a team with id, en and ar','Unknown role returns null'],
  ["const t=mod.teamOf('company-director');assert.ok(t&&t.id&&t.en&&/[\\u0600-\\u06FF]/u.test(t.ar));","assert.equal(mod.teamOf('nope'),null);"],
  ['officeRoster','officeTeams']),
 T('roster','roster-by-team','rosterByTeam','Roles by team',
  'In preview/office-roster.mjs export rosterByTeam(teamId): return a frozen array of officeRoster role ids in that team, in roster order; unknown team returns empty frozen array. Add the export at top level.',
  ['Known team returns at least one real role id','Unknown team returns empty array','All returned ids exist in officeRoster'],
  ["const ids=mod.rosterByTeam(mod.officeRoster[0].team);assert.ok(ids.length>=1);assert.ok(ids.every(id=>mod.officeRoster.some(r=>r.id===id)));","assert.deepEqual([...mod.rosterByTeam('nope')],[]);"],
  ['officeRoster','team']),
 T('office','status-labels','statusLabel','Bilingual control status labels',
  'In preview/office-state.mjs export statusLabel(status,lang): map each controlStatuses value to a non-empty label, Arabic when lang is ar otherwise English; unknown status returns the not_verified label. Add the export at top level.',
  ['Every control status has distinct non-empty English and Arabic labels','Unknown status falls back to not_verified label'],
  ["for(const s of mod.controlStatuses){assert.ok(mod.statusLabel(s,'en').length>2);assert.match(mod.statusLabel(s,'ar'),/[\\u0600-\\u06FF]/u);}","assert.equal(mod.statusLabel('nope','en'),mod.statusLabel('not_verified','en'));"],
  ['controlStatuses']),
 T('office','assignment-summary','assignmentSummary','Assignment summary counts',
  'In preview/office-state.mjs export assignmentSummary(assignments): return frozen {total,active,blocked,completed} counting rows by status field (active = running or assigned, blocked = blocked, completed = completed); non-array returns all zeros. Add the export at top level.',
  ['Counts match a mixed sample','Non-array returns zeros','Result is frozen'],
  ["assert.deepEqual({...mod.assignmentSummary([{status:'running'},{status:'assigned'},{status:'blocked'},{status:'completed'},{status:'waiting'}])},{total:5,active:2,blocked:1,completed:1});","assert.deepEqual({...mod.assignmentSummary(null)},{total:0,active:0,blocked:0,completed:0});"],
  ['buildAssignments','status']),
 T('release','workspace-summary','workspaceSummary','Task workspace summary',
  'In preview/task-workspace.mjs export workspaceSummary(cards): return frozen {total,active,deployed,unverified} where active counts card.active true, deployed counts deployment.state verified, unverified counts deployment.state not verified; non-array returns zeros. Add the export at top level.',
  ['Counts match a mixed sample','Non-array returns zeros'],
  ["assert.deepEqual({...mod.workspaceSummary([{active:true,deployment:{state:'verified'}},{active:false,deployment:{state:'unverified'}},{active:true,deployment:{state:'unverified'}}])},{total:3,active:2,deployed:1,unverified:2});","assert.deepEqual({...mod.workspaceSummary(null)},{total:0,active:0,deployed:0,unverified:0});"],
  ['taskWorkspace','deployment']),
 T('release','stage-labels','stageLabel','Bilingual stage labels',
  'In preview/task-workspace.mjs export stageLabel(key,lang): return the stageNames label for key in Arabic when lang is ar otherwise English; unknown key returns the queued label. Add the export at top level.',
  ['Every taskStages key has non-empty English and Arabic labels','Unknown key falls back to queued'],
  ["for(const k of mod.taskStages){assert.ok(mod.stageLabel(k,'en').length>2);assert.match(mod.stageLabel(k,'ar'),/[\\u0600-\\u06FF]/u);}","assert.equal(mod.stageLabel('nope','en'),mod.stageLabel('queued','en'));"],
  ['taskStages','stageNames']),
 T('chat','edit-kind','editKind','Edit kind classifier',
  'In preview/chat.mjs export editKind(prompt): return heading when parseEdit finds a heading, paragraph when it finds a paragraph, otherwise null; non-string prompt returns null. Reuse parseEdit. Add the export at top level.',
  ['Heading edit prompt returns heading','Plain prompt returns null','Non-string returns null'],
  ["assert.equal(mod.editKind('change the title \"Hello\"'),'heading');","assert.equal(mod.editKind('hello there'),null);","assert.equal(mod.editKind(null),null);"],
  ['parseEdit']),
 T('chat','version-of','versionOf','Version parent id',
  'In preview/chat.mjs export versionOf(task): return the versionOf uuid from versionLink(task), or null when there is no valid version link. Reuse versionLink. Add the export at top level.',
  ['Valid version link returns its uuid','Ordinary task returns null'],
  ["const id='123e4567-e89b-12d3-a456-426614174000';assert.equal(mod.versionOf({attachment_name:null,attachment_text:JSON.stringify({versionOf:id,heading:'x'})}),id);","assert.equal(mod.versionOf({attachment_name:'a.txt',attachment_text:'x'}),null);"],
  ['versionLink']),
 T('engineering','queue-stage-labels','queueStageLabel','Bilingual queue stage labels',
  'In preview/engineering.mjs export queueStageLabel(status,lang): map queued/running/paused/blocked/verified/needs_scope to non-empty labels, Arabic when lang is ar otherwise English; unknown status returns the queued label. Add the export at top level.',
  ['Each known status has English and Arabic labels','Unknown status falls back to queued'],
  ["for(const s of ['queued','running','paused','blocked','verified','needs_scope']){assert.ok(mod.queueStageLabel(s,'en').length>2);assert.match(mod.queueStageLabel(s,'ar'),/[\\u0600-\\u06FF]/u);}","assert.equal(mod.queueStageLabel('nope','en'),mod.queueStageLabel('queued','en'));"],
  ['engineeringRoute','status']),
 T('engineering','engineering-summary','engineeringSummary','Engineering queue summary',
  'In preview/engineering.mjs export engineeringSummary(tasks): return frozen {total,queued,running,blocked,verified} counting rows by status; non-array returns zeros. Add the export at top level.',
  ['Counts match a mixed sample','Non-array returns zeros'],
  ["assert.deepEqual({...mod.engineeringSummary([{status:'queued'},{status:'running'},{status:'blocked'},{status:'verified'},{status:'queued'}])},{total:5,queued:2,running:1,blocked:1,verified:1});","assert.deepEqual({...mod.engineeringSummary(null)},{total:0,queued:0,running:0,blocked:0,verified:0});"],
  ['engineeringRoute']),
 T('development','development-stage-labels','developmentStageLabel','Bilingual development stage labels',
  'In preview/development.mjs export developmentStageLabel(stage,lang): map pending/inspect/test/preview/done/failed to non-empty labels, Arabic when lang is ar otherwise English; unknown stage returns the pending label. Add the export at top level.',
  ['Each known stage has English and Arabic labels','Unknown stage falls back to pending'],
  ["for(const s of ['pending','inspect','test','preview','done','failed']){assert.ok(mod.developmentStageLabel(s,'en').length>2);assert.match(mod.developmentStageLabel(s,'ar'),/[\\u0600-\\u06FF]/u);}","assert.equal(mod.developmentStageLabel('nope','en'),mod.developmentStageLabel('pending','en'));"],
  ['developmentRoute','stage']),
 T('development','development-progress','developmentProgress','Development progress fraction',
  'In preview/development.mjs export developmentProgress(stage): return frozen {step,of,fraction} for inspect=1,test=2,preview=3,done=3 of 3 with fraction step/of; pending or unknown returns step 0 fraction 0. Add the export at top level.',
  ['Known stages return correct step and fraction','Unknown returns zero progress'],
  ["assert.deepEqual({...mod.developmentProgress('test')},{step:2,of:3,fraction:2/3});","assert.deepEqual({...mod.developmentProgress('nope')},{step:0,of:3,fraction:0});"],
  ['developmentRoute','steps']),
 T('ui','chat-empty-state','chatEmptyState','Bilingual chat empty state',
  'In preview/chat-page.mjs export chatEmptyState(lang): return an HTML section string with a heading and guidance paragraph, Arabic with dir rtl when lang is ar, otherwise English with dir ltr; never claim a task exists. Add the export at top level.',
  ['English state contains dir ltr and a heading','Arabic state contains dir rtl and Arabic text'],
  ["assert.match(mod.chatEmptyState('en'),/dir=\"ltr\"/u);assert.match(mod.chatEmptyState('en'),/<h2>/u);","assert.match(mod.chatEmptyState('ar'),/dir=\"rtl\"/u);assert.match(mod.chatEmptyState('ar'),/[\\u0600-\\u06FF]/u);"],
  ['chatPage']),
 T('ui','chat-theme-label','chatThemeLabel','Bilingual theme labels',
  'In preview/chat-page.mjs export chatThemeLabel(theme,lang): map light/dark/system to non-empty labels, Arabic when lang is ar otherwise English; unknown theme returns the system label. Add the export at top level.',
  ['Each theme has English and Arabic labels','Unknown theme falls back to system'],
  ["for(const t of ['light','dark','system']){assert.ok(mod.chatThemeLabel(t,'en').length>2);assert.match(mod.chatThemeLabel(t,'ar'),/[\\u0600-\\u06FF]/u);}","assert.equal(mod.chatThemeLabel('nope','en'),mod.chatThemeLabel('system','en'));"],
  ['chatPage','theme']),
 T('office-page','office-empty-state','officeEmptyState','Bilingual office empty state',
  'In preview/office-page.mjs export officeEmptyState(lang): return an HTML section string stating no recorded activity yet, Arabic with dir rtl when lang is ar otherwise English with dir ltr; never claim work is running. Add the export at top level.',
  ['English state has dir ltr and heading','Arabic state has dir rtl and Arabic text'],
  ["assert.match(mod.officeEmptyState('en'),/dir=\"ltr\"/u);","assert.match(mod.officeEmptyState('ar'),/dir=\"rtl\"/u);assert.match(mod.officeEmptyState('ar'),/[\\u0600-\\u06FF]/u);"],
  ['officePage']),
 T('office-page','floor-summary','floorSummary','Office floor summary',
  'In preview/office-page.mjs export floorSummary(n): return frozen {requested,slots} where slots is floorSlots(n).length and requested is n when n is a non-negative integer else 0 with slots from floorSlots(0). Add the export at top level.',
  ['floorSummary matches floorSlots length','Invalid input is normalised to zero requested'],
  ["assert.equal(mod.floorSummary(5).slots,mod.floorSlots(5).length);assert.equal(mod.floorSummary(5).requested,5);","assert.equal(mod.floorSummary(-1).requested,0);"],
  ['floorSlots']),
 T('office-chat','chat-limits','officeChatLimits','Office chat limits',
  'In preview/office-chat.mjs export officeChatLimits(): return frozen {message:1200,reply:6000,history:4,combinedBytes:3500} matching the validation limits already enforced in officeChatRoute. Add the export at top level.',
  ['Limits match enforced validation values','Result is frozen'],
  ["assert.deepEqual({...mod.officeChatLimits()},{message:1200,reply:6000,history:4,combinedBytes:3500});","assert.ok(Object.isFrozen(mod.officeChatLimits()));"],
  ['validText','validReply']),
 T('office-chat','chat-error-labels','officeChatErrorLabel','Bilingual office chat errors',
  'In preview/office-chat.mjs export officeChatErrorLabel(code,lang): map invalid_input/input_too_large/role_not_found to non-empty user messages, Arabic when lang is ar otherwise English; unknown code returns the invalid_input message. Add the export at top level.',
  ['Each error code has English and Arabic messages','Unknown code falls back to invalid_input'],
  ["for(const c of ['invalid_input','input_too_large','role_not_found']){assert.ok(mod.officeChatErrorLabel(c,'en').length>3);assert.match(mod.officeChatErrorLabel(c,'ar'),/[\\u0600-\\u06FF]/u);}","assert.equal(mod.officeChatErrorLabel('nope','en'),mod.officeChatErrorLabel('invalid_input','en'));"],
  ['officeChatRoute','error']),
 // Wave 2 (2026-12-19): replenish before wave 1 exhausts; same rules.
 T('chat-result','advice-empty-state','adviceEmptyState','Bilingual advice empty state',
  'In preview/chat-result.mjs export adviceEmptyState(lang): return HTML section stating no advice yet, Arabic dir rtl when lang ar else English dir ltr. Add the export at top level; change nothing else in the file.',
  ['English dir ltr heading','Arabic dir rtl Arabic text'],
  ["assert.match(mod.adviceEmptyState('en'),/dir=\\\"ltr\\\"/u);","assert.match(mod.adviceEmptyState('ar'),/dir=\\\"rtl\\\"/u);assert.match(mod.adviceEmptyState('ar'),/[\\u0600-\\u06FF]/u);"],
  ['renderResult','advice']),
 T('skills','skill-names','skillNames','Bilingual skill names',
  'In preview/team-skills.mjs export skillNames(id): return frozen {en,ar} from skillFor(id) name fields or null unknown. Add the export at top level; change nothing else in the file.',
  ['Known role bilingual names','Unknown null','Frozen'],
  ["const n=mod.skillNames('quality-lead');assert.ok(n.en.length>2&&/[\\u0600-\\u06FF]/u.test(n.ar));","assert.equal(mod.skillNames('nope'),null);","assert.ok(Object.isFrozen(mod.skillNames('quality-lead')));"],
  ['skillFor']),
 T('roles','essential-count','essentialRoleCount','Essential role count',
  'In preview/office-roles.mjs export essentialRoleCount(): return count roleProfiles where essential true; positive and <= length. Add the export at top level; change nothing else in the file.',
  ['Positive bounded count','Count never exceeds roleProfiles length'],
  ["const n=mod.essentialRoleCount();assert.ok(Number.isInteger(n)&&n>0&&n<=mod.roleProfiles.length);"],
  ['roleProfiles','essential']),
 T('roster','active-count','activeRosterCount','Active roster count',
  'In preview/office-roster.mjs export activeRosterCount(): return activeOfficeRoster length. Add the export at top level; change nothing else in the file.',
  ['Matches activeOfficeRoster','Count is positive'],
  ["assert.equal(mod.activeRosterCount(),mod.activeOfficeRoster.length);assert.ok(mod.activeRosterCount()>0);"],
  ['activeOfficeRoster']),
 T('office','paused-label','pausedLabel','Bilingual paused label',
  'In preview/office-state.mjs export pausedLabel(paused,lang): return non-empty paused/running label Arabic when ar else English, distinct by state. Add the export at top level; change nothing else in the file.',
  ['Distinct states','Arabic labels'],
  ["assert.notEqual(mod.pausedLabel(true,'en'),mod.pausedLabel(false,'en'));","assert.match(mod.pausedLabel(true,'ar'),/[\\u0600-\\u06FF]/u);"],
  ['paused']),
 T('release','deployed-count','deployedCount','Deployed card count',
  'In preview/task-workspace.mjs export deployedCount(cards): count deployment.state verified; non-array 0. Add the export at top level; change nothing else in the file.',
  ['Counts verified','Non-array zero'],
  ["assert.equal(mod.deployedCount([{deployment:{state:'verified'}},{deployment:{state:'unverified'}}]),1);","assert.equal(mod.deployedCount(null),0);"],
  ['deployment']),
 T('chat','prompt-kind-label','promptKindLabel','Bilingual prompt kind label',
  'In preview/chat.mjs export promptKindLabel(kind,lang): map report/code/design/general labels Arabic ar else English; unknown general. Add the export at top level; change nothing else in the file.',
  ['Known labels','Unknown fallback'],
  ["assert.ok(mod.promptKindLabel('code','en').length>2);assert.match(mod.promptKindLabel('code','ar'),/[\\u0600-\\u06FF]/u);","assert.equal(mod.promptKindLabel('nope','en'),mod.promptKindLabel('general','en'));"],
  ['taskKind']),
 T('engineering','blocked-count','blockedTaskCount','Blocked task count',
  'In preview/engineering.mjs export blockedTaskCount(tasks): count status blocked; non-array 0. Add the export at top level; change nothing else in the file.',
  ['Counts blocked','Non-array zero'],
  ["assert.equal(mod.blockedTaskCount([{status:'blocked'},{status:'queued'},{status:'blocked'}]),2);","assert.equal(mod.blockedTaskCount(null),0);"],
  ['status']),
 T('development','failed-label','developmentFailedLabel','Bilingual failed label',
  'In preview/development.mjs export developmentFailedLabel(lang): return failed stage label via developmentStageLabel. Add the export at top level; change nothing else in the file.',
  ['Matches failed label','Arabic'],
  ["assert.equal(mod.developmentFailedLabel('en'),mod.developmentStageLabel('failed','en'));","assert.match(mod.developmentFailedLabel('ar'),/[\\u0600-\\u06FF]/u);"],
  ['developmentStageLabel']),
 T('ui','loading-state','chatLoadingState','Bilingual loading state',
  'In preview/chat-page.mjs export chatLoadingState(lang): HTML section aria-busy true, Arabic dir rtl ar else English dir ltr. Add the export at top level; change nothing else in the file.',
  ['aria-busy','Arabic rtl'],
  ["assert.match(mod.chatLoadingState('en'),/aria-busy=\\\"true\\\"/u);","assert.match(mod.chatLoadingState('ar'),/dir=\\\"rtl\\\"/u);"],
  ['chatPage']),
 T('office-page','activity-empty-label','activityEmptyLabel','Bilingual activity empty label',
  'In preview/office-page.mjs export activityEmptyLabel(lang): non-empty no-activity label Arabic ar else English distinct. Add the export at top level; change nothing else in the file.',
  ['Distinct languages','Arabic text'],
  ["assert.notEqual(mod.activityEmptyLabel('en'),mod.activityEmptyLabel('ar'));","assert.match(mod.activityEmptyLabel('ar'),/[\\u0600-\\u06FF]/u);"],
  ['officePage']),
 T('office-chat','role-required-label','roleRequiredLabel','Bilingual role required label',
  'In preview/office-chat.mjs export roleRequiredLabel(lang): non-empty choose-role message Arabic ar else English. Add the export at top level; change nothing else in the file.',
  ['Non-empty','Arabic'],
  ["assert.ok(mod.roleRequiredLabel('en').length>3);","assert.match(mod.roleRequiredLabel('ar'),/[\\u0600-\\u06FF]/u);"],
  ['officeChatRoute']),
]);

export function productionTaskTest(task){
 const contract=validateTestFirstContract({id:'production-'+task.id,title:task.title,objective:task.objective,allowedPaths:[task.path],acceptance:[...task.acceptance],risk:'low'});
 const content=["import test from 'node:test';","import assert from 'node:assert/strict';",
  "import * as mod from '../"+task.path+"';","",
  "test('"+task.id+": "+task.fn+" behaviour',()=>{",
  " assert.equal(typeof mod."+task.fn+",'function','export "+task.fn+" must exist');",
  ...task.assertions.map(a=>' '+a),"});",""].join('\n');
 return checkLockedTestSource(contract,{path:contract.testPath,content});
}
export function productionPlan(task){
 const contract=validateTestFirstContract({id:'production-'+task.id,title:task.title,objective:task.objective,allowedPaths:[task.path],acceptance:[...task.acceptance],risk:'low'});
 const {testPath,...fields}=contract;
 return Object.freeze({...fields,searchTerms:task.searchTerms,lockedTest:productionTaskTest(task)});
}
export const productionGap=task=>'production-'+task.id;
export function productionTaskForGap(gap){
 if(typeof gap!=='string'||!gap.startsWith('production-'))return null;
 return productionTasks.find(t=>productionGap(t)===gap)??null;
}
// Next unfinished catalog task for a lane: its export is absent from source.
export function nextProductionTask(lane,readSource){
 if(typeof readSource!=='function')return null;
 for(const task of productionTasks.filter(t=>t.lane===lane)){
  let source;try{source=readSource(task.path);}catch{continue;}
  if(typeof source==='string'&&!new RegExp('export\\s+(?:async\\s+)?(?:function|const|let|var)\\s+'+task.fn+'\\b','u').test(source))return task;
 }
 return null;
}
export {sha256};
