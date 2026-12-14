import {validateD1,checkSourcePrivacy,checkRoleBoundary} from './specialist-checks.mjs';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {assembleSpecialtySquad,reconcileCompanyRelease} from './company-orchestration.mjs';
import {freeModelCaps,verifiedFreeLimits} from './free-model-budget.mjs';
import {isImplementationPath,verifyTestFirstCandidate} from './test-first-verifier.mjs';
import {autonomyMetrics} from './autonomy-metrics.mjs';
import {chatPage} from '../preview/chat-page.mjs';
import {rollbackTarget} from '../scripts/worker-deployment-recovery.mjs';

// Nineteen roles need no model call: their judgement is fully specified, so a
// deterministic check is cheaper, faster and more trustworthy than a model.
// Each qualifies by running its real logic against a synthetic fixture.
export function dedupeFindings(findings){
 const seen=new Map();
 for(const f of findings){const key=String(f.claim).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();if(key&&!seen.has(key))seen.set(key,f);}
 return [...seen.values()];
}
export function summarizeRuns(runs){
 const failing=runs.filter(r=>r.conclusion==='failure').map(r=>r.name);
 return {total:runs.length,failing:[...new Set(failing)],healthy:failing.length===0};
}
export function usageByRoute(attempts){
 const out={};
 for(const a of attempts){out[a.route]??={accepted:0,rotated:0};out[a.route][a.outcome==='accepted'?'accepted':'rotated']++;}
 return out;
}
export function auditAccessibility(html){
 const issues=[];
 if(!/<html[^>]*\slang="[a-z]{2}"/u.test(html))issues.push('missing lang');
 if(!/<html[^>]*\sdir="(?:rtl|ltr)"/u.test(html))issues.push('missing dir');
 if(!/<title>[^<]+<\/title>/u.test(html))issues.push('missing title');
 if(!/name="viewport"/u.test(html))issues.push('missing viewport');
 for(const img of html.match(/<img\b[^>]*>/gu)??[])if(!/\balt="/u.test(img))issues.push('image without alt');
 return issues;
}
export function unpinnedActions(workflow){
 return [...workflow.matchAll(/uses:\s*([\w.-]+\/[\w.-]+)@([^\s]+)/gu)].filter(m=>!/^[a-f0-9]{40}$/u.test(m[2])).map(m=>m[1]+'@'+m[2]);
}
export function assessQualification(results){
 return results.filter(r=>r&&typeof r.role==='string'&&r.passed===true&&typeof r.evidence==='string'&&r.evidence.length>0).map(r=>r.role);
}

function greetingFixture(){
 const dir=mkdtempSync(join(tmpdir(),'badp-role-'));
 writeFileSync(join(dir,'package.json'),'{"type":"module","scripts":{"test":"node --test"}}');
 mkdirSync(join(dir,'preview'));mkdirSync(join(dir,'test'));
 writeFileSync(join(dir,'preview/greeting.mjs'),"export function greet(lang){\n return 'Hello';\n}\n");
 return dir;
}
export const greetingContract=Object.freeze({id:'greeting-label',title:'Arabic greeting',objective:'Return the Arabic greeting مرحبا when lang is "ar", keep Hello otherwise.',allowedPaths:['preview/greeting.mjs'],acceptance:['greet("ar") returns مرحبا','greet("en") returns Hello'],risk:'low'});
export const greetingTest=Object.freeze({path:'test/agent-greeting-label.test.mjs',content:"import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport {greet} from '../preview/greeting.mjs';\ntest('arabic',()=>{assert.equal(greet('ar'),'مرحبا');assert.equal(greet('en'),'Hello');});\n"});
export function withGreetingFixture(fn){const dir=greetingFixture();try{return fn(dir);}finally{rmSync(dir,{recursive:true,force:true});}}

const sha=c=>c.repeat(40);
const checks={
 'database-administrator':validateD1,
 'application-security':checkSourcePrivacy,
 'cybersecurity-analyst':checkRoleBoundary,
 'staffing-scout':()=>assembleSpecialtySquad({requestId:'q',specialty:'mobile-observability',revision:sha('a')}).status==='sandbox-squad-created',
 'capacity-planner':()=>freeModelCaps(0.25).every(c=>{const l=verifiedFreeLimits.find(x=>x.model===c.model);return c.requests<=l.requestsPerDay&&(l.tokensPerDay===null||c.tokens<=l.tokensPerDay);}),
 'skills-assessor':()=>JSON.stringify(assessQualification([{role:'a',passed:true,evidence:'run'},{role:'b',passed:true,evidence:''},{role:'c',passed:false,evidence:'run'}]))==='["a"]',
 'knowledge-curator':()=>dedupeFindings([{claim:'Targets need 24px.'},{claim:'targets need 24px'},{claim:'Use dvh.'}]).length===2,
 'observability-engineer':()=>{const s=summarizeRuns([{name:'CI',conclusion:'success'},{name:'Queue',conclusion:'failure'},{name:'Queue',conclusion:'failure'}]);return s.healthy===false&&s.failing.join()==='Queue';},
 'efficiency-analyst':()=>JSON.stringify(usageByRoute([{route:'groq-120b',outcome:'rate'},{route:'groq-20b',outcome:'accepted'}]))==='{"groq-120b":{"accepted":0,"rotated":1},"groq-20b":{"accepted":1,"rotated":0}}',
 'quality-lead':()=>withGreetingFixture(dir=>verifyTestFirstCandidate({repoDir:dir,contract:greetingContract,test:greetingTest,
  patches:[{path:'preview/greeting.mjs',find:"return 'Hello';",replace:"return lang==='ar'?'مرحبا':'Hello';"}]}).accepted===true),
 'browser-qa':()=>/<html lang="ar" dir="rtl"/u.test(chatPage('ar','dark'))&&/<html lang="en" dir="ltr"/u.test(chatPage('en','light')),
 'accessibility-auditor':()=>auditAccessibility(chatPage('ar','light')).length===0&&auditAccessibility('<html><img src=x></html>').length>=4,
 'performance-qa':()=>Buffer.byteLength(chatPage('ar','dark'))<120000&&Buffer.byteLength(chatPage('en','light'))<120000,
 'scope-reviewer':()=>isImplementationPath('preview/chat-page.mjs')&&!isImplementationPath('preview/auth.mjs')&&!isImplementationPath('src/policy.mjs'),
 'improvement-analyst':()=>{const now=new Date('2026-12-14T00:00:00Z');const pr=(user,ref)=>({merged_at:'2026-12-13T00:00:00Z',user:{login:user},head:{ref}});
  const before=autonomyMetrics([pr('bmkamel','dev/a'),pr('bmkamel','dev/b')],{now}),after=autonomyMetrics([pr('bmkamel','dev/a'),pr('bmk-badp-engineering[bot]','badp/x')],{now});
  return after.autonomousSharePercent>before.autonomousSharePercent;},
 'release-verifier':()=>reconcileCompanyRelease({testedSha:sha('1'),mergeSha:sha('2'),servedSha:sha('2'),exactPrCIPassed:true})==='deployment-verified',
 'release-observer':()=>reconcileCompanyRelease({testedSha:sha('1'),mergeSha:sha('2'),servedSha:sha('3'),exactPrCIPassed:true})==='checks-passed-deployment-not-current',
 'release-readiness-specialist':()=>unpinnedActions('uses: actions/checkout@'+sha('a')+'\n      uses: actions/setup-node@v4').join()==='actions/setup-node@v4',
 'rollback-verifier':()=>{const v=i=>({versions:[{percentage:100,version_id:'0000000'+i+'-0000-0000-0000-000000000000'}]});
  const prior={id:'11111111-1111-1111-1111-111111111111',version:'00000001-0000-0000-0000-000000000000',source:sha('b')};
  return rollbackTarget(prior,[{...v(2)},{id:prior.id,...v(1)}],sha('c'),sha('c'))===prior.version&&rollbackTarget(prior,[{...v(2)},{id:prior.id,...v(1)}],sha('b'),sha('c'))===null;},
};
export const deterministicRoleIds=Object.freeze(Object.keys(checks));
export function runDeterministicRole(id){
 if(!Object.hasOwn(checks,id))throw Error('unknown_deterministic_role');
 let passed=false;let error=null;
 try{passed=checks[id]()===true;}catch(e){error=e.message;}
 return Object.freeze({role:id,execution:'deterministic',passed,evidence:passed?'fixture:'+id:'',error,modelRequests:0});
}
