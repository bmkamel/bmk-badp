import test from 'node:test';
import assert from 'node:assert/strict';
import {appendAnchor,appendAnchors,refineImplementation,implementPrepared,selfCheckCandidate} from '../src/free-agent-pipeline.mjs';
import {validateTestFirstContract,applyCandidatePatches,verifyTestFirstCandidate} from '../src/test-first-verifier.mjs';
import {sha256} from '../src/test-first-verifier.mjs';
import {mkdtempSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

const path='preview/example.mjs';
const contract=validateTestFirstContract({id:'example-label',title:'Add label',objective:'Export label',allowedPaths:[path],acceptance:['label works'],risk:'low'});

test('append anchor is the exact unique file suffix',()=>{
 const source='export const a=1;\nreturn x;\nreturn x;\n';
 const anchor=appendAnchor(source);
 assert.ok(anchor&&source.split(anchor).length===2&&source.endsWith(anchor));
 assert.equal(appendAnchors({[path]:source})[path],anchor);
});

test('repeated append anchor is repaired to EOF instead of candidate_find_not_unique',()=>{
 const source="export function f(){return 'x';}\nconst y=1;\nconst y2=2;\n";
 // find occurs twice via a repeated line
 const src='const a=1;\nconst a=1;\nexport const z=3;\n';
 const patch={path,find:'const a=1;\n',replace:'const a=1;\nexport const label=()=>\'hi\';\n'};
 const result=refineImplementation({patches:[patch],rationale:'Add label export'},contract,{[path]:src});
 const applied=applyCandidatePatches(contract,{[path]:src},result.patches)[path];
 assert.ok(applied.includes("export const label=()=>'hi';"));
 assert.ok(applied.indexOf('export const label')>applied.indexOf('export const z'));
 assert.equal(source.includes('label'),false);
});

test('append-export patch with absent or repeated anchor without prefix is repaired to EOF',()=>{
 const appendContract=validateTestFirstContract({id:'example-board',title:'Add board',objective:'In preview/example.mjs export board(x,lang): frozen {total,label}. Add export at top level.',allowedPaths:[path],acceptance:['board works'],risk:'low'});
 const src='const a=1;\nconst a=1;\nexport const z=3;\n';
 for(const patch of [
  {path,find:'invented anchor line\n',replace:'export function board(x,lang){return Object.freeze({total:0,label:lang});}\n'},
  {path,find:'const a=1;\n',replace:'export function board(x,lang){return Object.freeze({total:0,label:lang});}\n'},
  {path,find:'const a=1;\n',replace:'const a=1;\nexport function board(x,lang){return Object.freeze({total:0,label:lang});}\n'}]){
  const result=refineImplementation({patches:[patch],rationale:'Add board export'},appendContract,{[path]:src});
  const applied=applyCandidatePatches(appendContract,{[path]:src},result.patches)[path];
  assert.ok(applied.includes('export function board'));
  assert.ok(applied.indexOf('export function board')>applied.indexOf('export const z'));
 }
});

test('implementer repairs from isolated self-check feedback within one cycle',async()=>{
 const base='a'.repeat(40);
 const plan={id:'fixture-change',title:'Fixture change',objective:'Change greeting',allowedPaths:['preview/greeting.mjs'],acceptance:['Greeting changes'],risk:'low',searchTerms:['Hello']};
 const pick={planner:'product-owner',testAuthor:'unit-test-specialist',implementer:'frontend-engineer',reviewer:'company-director',verifiers:['quality-lead','scope-reviewer'],advisors:[]};
 const locked={path:'test/agent-fixture-change.test.mjs',content:"import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport {greet} from '../preview/greeting.mjs';\ntest('greet',()=>assert.equal(greet(),'Hi'));"};
 const prepared={mode:'shadow-prepared',base,research:null,contract:{...plan,testPath:locked.path},test:{...locked,digest:sha256(locked.content)},squad:pick,stages:[],advice:[],published:false};
 const preflight={ready:true,reason:'ready',base,testDigest:prepared.test.digest,preparedDigest:sha256(JSON.stringify(prepared))};
 let tries=0;const feedbacks=[];
 const infer=async({agent,messages})=>{
  tries++;
  const payload=JSON.parse(messages[1].content);
  feedbacks.push(payload.previousAttemptFeedback??null);
  assert.ok(payload.appendAnchors['preview/greeting.mjs']);
  const value={patches:[{path:'preview/greeting.mjs',find:"'Hello'",replace:tries===1?"'Hey'":"'Hi'"}],rationale:'Update greeting'};
  return {content:JSON.stringify(value),provider:'fixture',model:'fixture'};
 };
 const selfCheck=({patches})=>({ok:patches[0].replace==="'Hi'",checks:{candidatePassed:patches[0].replace==="'Hi'"},valueGate:{reasons:[]},output:'expected Hi'});
 const result=await implementPrepared({prepared,preflight,base,editableFiles:plan.allowedPaths,readFile:()=>"export const greet=()=> 'Hello';",infer,squad:()=>pick,selfCheck});
 assert.equal(tries,2);
 assert.match(feedbacks[1],/self-check/);
 assert.equal(result.patches[0].replace,"'Hi'");
 assert.equal(result.stages.at(-1).selfCheckAttempts,2);
});

test('self-check is targeted only; independent verification still runs suite',()=>{
 const dir=mkdtempSync(join(tmpdir(),'badp-selfcheck-'));
 try{
  writeFileSync(join(dir,'package.json'),'{"type":"module"}');
  mkdirSync(join(dir,'preview'));mkdirSync(join(dir,'test'));
  writeFileSync(join(dir,path),"export const greet=()=>'Hello';\n");
  const c=validateTestFirstContract({id:'example-greet',title:'Greet',objective:'Hi',allowedPaths:[path],acceptance:['hi'],risk:'low'});
  const locked={path:c.testPath,content:"import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport {greet} from '../preview/example.mjs';\ntest('greet',()=>assert.equal(greet(),'Hi'));\n"};
  const patches=[{path,find:"'Hello'",replace:"'Hi'"}];
  const check=selfCheckCandidate({contract:c,test:locked,patches,repoDir:dir});
  assert.equal(check.ok,true,check.output);
  const full=verifyTestFirstCandidate({repoDir:dir,contract:c,test:locked,patches});
  assert.equal(full.suitePassed,true);
  assert.equal(full.suiteSkipped,false);
  assert.equal(full.accepted,true);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
