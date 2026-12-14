import test from 'node:test';
import assert from 'node:assert/strict';
import {exactIndentationRepair} from '../src/upstream-edit-refinement.mjs';
import {refineImplementation,proposeCandidate} from '../src/free-agent-pipeline.mjs';
import {excerptContext} from '../src/free-agents.mjs';
import {validateTestFirstContract,applyCandidatePatches} from '../src/test-first-verifier.mjs';

const path='preview/example.mjs';
const raw={id:'example-total',title:'Fix total',objective:'Add instead of subtracting.',allowedPaths:[path],acceptance:['Adds two numbers'],risk:'low'};
const contract=validateTestFirstContract(raw);
const original='export function total(a,b){\n    const result=a-b;\n    return result;\n}\n';
const find='  const result=a-b;\n  return result;\n';
const replace='  const result=a+b;\n  return result;\n';
const patch={path,find,replace};
test('Aider-derived matching yields a unique exact patch with preserved indentation',()=>{
 const repaired=exactIndentationRepair(original,find,replace);
 assert.deepEqual(repaired,{find:'    const result=a-b;\n    return result;\n',replace:'    const result=a+b;\n    return result;\n'});
 const result=refineImplementation({patches:[patch],rationale:'Correct arithmetic'},contract,{[path]:original});
 assert.deepEqual(result.patches,[{path,...repaired}]);
 assert.equal(applyCandidatePatches(contract,{[path]:original},result.patches)[path],original.replace('a-b','a+b'));
});
test('reject ambiguous, partial, differently indented, or unrelated source',()=>{
 for(const source of [original+original,original.replace('    return','   return'),original.replace('a-b','a*b'),original.replace('    const','\tconst')]){
  assert.equal(exactIndentationRepair(source,find,replace),null);
  assert.throws(()=>refineImplementation({patches:[patch],rationale:'Correct arithmetic'},contract,{[path]:source}));
 }
 assert.throws(()=>refineImplementation({patches:[{...patch,path:'src/policy.mjs'}],rationale:'Out of scope'},contract,{[path]:original}));
 assert.throws(()=>refineImplementation({patches:[{path,find:'a-b',replace:'a+b'},{path,find:'a+b',replace:'a-b'}],rationale:'Cancel changes'},contract,{[path]:original}),/candidate_no_effect/);
});
test('source excerpts never silently truncate a line presented as a literal anchor',()=>{
 const line='const x="'+ 'a'.repeat(600)+'";';
 assert.ok(excerptContext({[path]:line+'\nreturn x;'},['const x'],{budget:1000}).includes(line));
 const short=excerptContext({[path]:line+'\nreturn x;'},['const x'],{budget:100});
 assert.ok(!short.includes('const x="'));
 assert.ok(Buffer.byteLength(short)<=100);
});
test('failed edit is corrected in the existing bounded model repair turn',async()=>{
 const plan={...raw,searchTerms:['const result']};
 const locked={path:'test/agent-example-total.test.mjs',content:"import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport {total} from '../preview/example.mjs';\ntest('adds',()=>assert.equal(total(1,2),3));"};
 let tries=0;
 const infer=async({agent,messages})=>{
  let value;
  if(agent.id==='test-author')value=locked;
  else if(agent.id==='implementer'){
   tries++;
   if(tries===2)assert.match(JSON.parse(messages[1].content).repairFeedback.validationError,/candidate_find_not_unique/);
   value={patches:[tries===1?{...patch,find:'absent code'}:patch],rationale:'Correct arithmetic'};
  }else throw Error('unexpected agent');
  return {content:JSON.stringify(value),provider:'fixture',model:'fixture'};
 };
 const proposal=await proposeCandidate({base:'a'.repeat(40),editableFiles:[path],readFile:()=>original,fixedPlan:plan,infer});
 assert.equal(tries,2);
 assert.equal(proposal.test.content,locked.content);
 assert.equal(proposal.patches[0].find,'    const result=a-b;\n    return result;\n');
 assert.equal(proposal.published,false);
});
