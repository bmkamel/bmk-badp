// Real-task-value gate (2026-12-17). Evidence: team #179 candidates were
// trivial aria-live maintenance, a comment-only block, and a nominal feature
// reduced to unused constants; locked tests asserted source strings, so all
// reached review and were rejected, publish 0. This gate runs at VERIFY,
// before review capacity is spent: a candidate must carry substantive,
// user-visible/feature/bugfix behaviour proven by a behaviour test.
// Governance unchanged: it only refuses no-ops earlier; locked red/green,
// independent review, quorum, protected paths and pause all stay.
import {isSubstantiveCandidate} from './substance-gate.mjs';
export const BANNED_TRIVIAL_THEMES=Object.freeze(['aria-live','touch-target','contrast','print-layout','reduced-motion','keyboard-focus','responsive-layout']);
function addedText(patches){return (Array.isArray(patches)?patches:[]).map(p=>String(p?.replace??'')).join('\n');}
// Unused constants: a non-exported declaration whose name never appears again
// in the added text is dead code, not a feature (the version-history no-op).
export function unusedDeclarations(patches){
 const text=addedText(patches),out=[];
 for(const m of text.matchAll(/(^|\n)\s*(export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/g)){
  if(m[2])continue;
  const name=m[3],uses=(text.match(new RegExp('\\b'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','g'))??[]).length;
  if(uses<2)out.push(name);
 }
 return out;
}
// Source-string tests read a file and assert on its text/marker; they pass
// for comments and dead code. A behaviour test imports the module under
// change and calls/renders it, asserting on returned/observable output.
export function isSourceStringTest(testContent){
 const t=String(testContent??'');
 const readsSource=/readFileSync|readFile\s*\(/.test(t);
 const assertsText=/\.includes\s*\(|\.match\s*\(|data-badp-(?:maintenance|gap)/.test(t);
 const importsCode=/from\s+['"][^'"]*(?:src|preview|public)\//.test(t)||/import\s*\(/.test(t);
 return (readsSource&&assertsText&&!importsCode)||(!importsCode&&/data-badp-(?:maintenance|gap)/.test(t));
}
// Remove comments/markers until stable: one pass over "<!--<!-- --> -->"
// would leave a reassembled "<!--" that hides comment-only content.
export function stripCommentsForValueGate(t){
 let text=String(t??''),previous;
 do{
  previous=text;
  text=text.replace(/<!--[\s\S]*?-->/g,'');
 }while(text!==previous);
 do{
  previous=text;
  text=text.replace(/\/\*[\s\S]*?\*\//g,'');
 }while(text!==previous);
 return text.replace(/(^|\n)\s*\/\/[^\n]*/g,'$1')
  .replace(/data-badp-(?:maintenance|gap)\s*=\s*"[^"]*"/g,'').replace(/\s+/g,'');
}
export function assessCandidateValue({patches,testContent,contract}={}){
 const reasons=[];
 const id=String(contract?.id??contract?.title??'');
 for(const theme of BANNED_TRIVIAL_THEMES)if(id.includes(theme))reasons.push('trivial maintenance theme banned: '+theme+'; pick a substantive user-visible feature, bugfix, or empty/error/loading/bilingual/status behaviour');
 const stripComments=stripCommentsForValueGate;
 const commentOnly=(Array.isArray(patches)?patches:[]).every(p=>stripComments(p?.replace)===stripComments(p?.find));
 if(commentOnly||!isSubstantiveCandidate(patches))reasons.push('no-op patch: comment/marker/whitespace only, no functional code or markup');
 const unused=unusedDeclarations(patches);
 if(unused.length)reasons.push('unused declarations are not a feature: '+unused.join(', ')+'; wire the code into rendered/returned output');
 if(isSourceStringTest(testContent))reasons.push('locked test asserts source strings/marker instead of behaviour; import the module, call/render it, and assert on observable output');
 return Object.freeze({ok:reasons.length===0,reasons:Object.freeze(reasons)});
}
export const VALUE_GATE_FEEDBACK='Real-task-value gate: implement substantive user-visible behaviour (feature, bugfix, empty/error/loading state, bilingual labels, evidence status), proven by a behaviour test that imports and calls/renders the code. Comment-only, marker-only, unused-constant and source-string-test candidates are rejected at verify.';
