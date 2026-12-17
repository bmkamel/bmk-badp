import test from 'node:test';import assert from 'node:assert/strict';
import {assessCandidateValue,unusedDeclarations,isSourceStringTest,BANNED_TRIVIAL_THEMES} from '../src/value-gate.mjs';
import {maintenanceThemes} from '../src/beehive-contracts.mjs';
const behaviour="import {render} from '../preview/x.mjs';import assert from 'node:assert/strict';assert.match(render([]),/No records/);";
test('trivial maintenance themes are banned from the catalog',()=>{
 for(const t of BANNED_TRIVIAL_THEMES)assert.equal(Object.hasOwn(maintenanceThemes,t),false,t);
 assert.deepEqual(Object.keys(maintenanceThemes).sort(),['bilingual-labels','empty-state','error-state','loading-state','status-evidence']);
});
test('comment-only and unused-constant no-ops are rejected at verify',()=>{
 assert.equal(assessCandidateValue({patches:[{path:'p',find:'a',replace:'a\n<!-- aria-live -->'}],testContent:behaviour,contract:{id:'research-x'}}).ok,false);
 const v=assessCandidateValue({patches:[{path:'p',find:'return 1;',replace:'const VERSION_HISTORY=[];\nreturn 1;'}],testContent:behaviour,contract:{id:'research-version-history'}});
 assert.equal(v.ok,false);assert.match(v.reasons.join(' '),/unused declarations/);
 assert.deepEqual(unusedDeclarations([{replace:'export const A=1;'}]),[]);
});
test('source-string locked tests are rejected; behaviour tests pass',()=>{
 assert.equal(isSourceStringTest("import {readFileSync} from 'node:fs';assert.ok(readFileSync('preview/x.mjs','utf8').includes('data-badp-maintenance'))"),true);
 assert.equal(isSourceStringTest(behaviour),false);
 const v=assessCandidateValue({patches:[{path:'preview/x.mjs',find:'return render(data);',replace:'if(!data.length)return emptyState();\nreturn render(data);'}],testContent:behaviour,contract:{id:'research-maintenance-ui-empty-state'}});
 assert.equal(v.ok,true,JSON.stringify(v));
});
