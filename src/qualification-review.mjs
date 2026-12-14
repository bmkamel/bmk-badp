import {createHash} from 'node:crypto';
import {controls} from './research-controls.mjs';
import {dashboardTaskContract,materializeDashboardCandidate} from './dashboard-task-engineering.mjs';

// The catalog is local and reviewed. A topic is never a file path or a command.
// A matching baseline may disprove a hypothesis. It never licenses a patch.
const baselines=new Map([
 ['browser testing',['scripts/browser-qa.mjs',/Office directory/,'.github/workflows/ci.yml',/node scripts\/browser-qa/]],
 ['version history',['preview/chat.mjs',/function versionLink\(/,'test/chat-versions.test.mjs',/original version is unchanged/]],
 ['multi-agent',['src/role-activation.mjs',/function selectSquad\(/,'test/role-activation.test.mjs',/squads come only from qualified roles/]],
 ['sandbox',['src/test-first-verifier.mjs',/verifyTestFirstCandidate/,'test/test-first-verifier.test.mjs',/verifyTestFirstCandidate/]],
 ['visual edits',['preview/chat-page.mjs',/edit-row/,'test/chat-versions.test.mjs',/edit control/]],
]);
export function inspectBaseline(feature,read){
 const spec=baselines.get(feature);
 if(!spec)return {state:'hypothesis',evidence:[]};
 const evidence=[];
 for(let i=0;i<spec.length;i+=2){
  const path=spec[i],source=read(path);
  evidence.push({path,sha256:createHash('sha256').update(source).digest('hex'),matched:spec[i+1].test(source)});
 }
 return {state:evidence.every(e=>e.matched)?'existing_baseline':'hypothesis',evidence};
}

export function qualify(o,ui){
 const c=controls.find(control=>control.requirement===o.requirement);
 const reviewer='quality-lead';
 if(!c){
  const contract=dashboardTaskContract(o.acceptanceTest);
  return {reviewer,status:contract?.requirement===o.requirement&&o.verifierAvailable?'registered':'missing_verifier',
   execution:false,paths:[],required:['positive fixture','negative fixture','protected path rejection','independent QA']};
 }
 const path='preview/chat-page.mjs';
 const attempt=(rule,file=path,source=ui)=>{
  try{return materializeDashboardCandidate(c.kind,{[path]:source},JSON.stringify({patches:[
   {path:file,find:c.anchor,replace:c.anchor+'\n'+rule}
  ]}))[path];}catch{return null;}
 };
 const expected=c.id==='evidence-links'?'#engineering-inspection a, #engineering-discovery a, #history article a { display: inline-flex; align-items: center; min-height: 44px; }':c.selector+' { min-height: 44px; }';
 const good=attempt(expected);
 const checks={
  positive:!!good&&good===ui.replace(c.anchor,c.anchor+'\n'+expected),
  belowThreshold:!attempt(expected.replace('44px','43px')),
  otherSelector:!attempt(expected.replace(c.selector,'#unexpected')),
  protectedPath:!attempt(expected,'preview/auth.mjs'),
  extraChange:!attempt(expected+' body { opacity: 0; }'),
  replay:!!good&&!attempt(expected,path,good)
 };
 return {reviewer,status:Object.values(checks).every(Boolean)?'qualified':'failed',execution:false,checks};
}
