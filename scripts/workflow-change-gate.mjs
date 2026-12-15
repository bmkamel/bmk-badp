// Runner for the workflow change gate. It runs from a checkout of trusted main
// and only reads the pull request's commits as data from a separate checkout
// (--candidate): no file from the PR is executed, imported or used as config.
// No secret is read. Output: one evidence line, a JSON file and exit code 0
// (approve) or 1 (hold).
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,appendFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {reviewWorkflowChange,verifyUpstreamTags} from '../src/workflow-change-gate.mjs';

const arg=name=>{const i=process.argv.indexOf('--'+name);return i>0?process.argv[i+1]:undefined;};
const candidate=arg('candidate'),trustedBase=arg('base'),head=arg('head'),out=arg('out');
const trustedRoot=join(dirname(fileURLToPath(import.meta.url)),'..');
const sha=/^[a-f0-9]{40}$/u;
const emit=(record,code)=>{
 const line=JSON.stringify(record);
 (code?console.error:console.log)('BADP_WORKFLOW_GATE '+line);
 if(out)writeFileSync(out,line+'\n');
 if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,'### Workflow change gate: '+record.decision+'\n\n```json\n'+JSON.stringify(record,null,1)+'\n```\n');
 process.exit(code);
};
if(!candidate||!sha.test(trustedBase??'')||!sha.test(head??''))emit({decision:'hold',code:'gate_input_invalid'},1);

// Git reads only objects; no textconv, external diff, hooks or filters from the PR apply.
const git=args=>execFileSync('git',['-C',candidate,'-c','core.hooksPath=/dev/null',...args],
 {encoding:'utf8',timeout:20000,maxBuffer:8_000_000,env:{PATH:process.env.PATH,GIT_TERMINAL_PROMPT:'0',HOME:process.env.RUNNER_TEMP??'/tmp'}});
const record={trustedBase,head,gateRevision:execFileSync('git',['-C',trustedRoot,'rev-parse','HEAD'],{encoding:'utf8'}).trim()};
try{
 if(git(['rev-parse','HEAD']).trim()!==head)emit({...record,decision:'hold',code:'candidate_not_exact_head'},1);
 if(record.gateRevision!==trustedBase)emit({...record,decision:'hold',code:'gate_not_on_trusted_base'},1);
 const from=git(['merge-base',trustedBase,head]).trim();
 const files=git(['diff','--no-ext-diff','--no-textconv','--no-renames','--name-status',from,head]).trim().split('\n').filter(Boolean).map(row=>{
  const [status,path]=row.split('\t');
  const blob=rev=>{try{return git(['cat-file','blob',rev+':'+path]);}catch{return undefined;}};
  return {path,status,before:status==='A'?undefined:blob(from),after:status==='D'?undefined:blob(head)};
 });
 const pins=JSON.parse(readFileSync(join(trustedRoot,'config/workflow-action-pins.json'),'utf8'));
 const resolveTag=(repo,tag)=>execFileSync('git',['ls-remote','https://github.com/'+repo,'refs/tags/'+tag,'refs/tags/'+tag+'^{}'],
  {encoding:'utf8',timeout:20000,env:{PATH:process.env.PATH,GIT_TERMINAL_PROMPT:'0',HOME:process.env.RUNNER_TEMP??'/tmp'}})
  .trim().split('\n').filter(Boolean).map(l=>l.split('\t')[0]);
 const result=await verifyUpstreamTags(reviewWorkflowChange({files,pins,head}),resolveTag);
 emit({...record,mergeBase:from,files:files.map(f=>f.path),...result},result.decision==='approve'?0:1);
}catch(error){
 emit({...record,decision:'hold',code:'gate_error',detail:String(error?.message??'').split('\n')[0].slice(0,120)},1);
}
