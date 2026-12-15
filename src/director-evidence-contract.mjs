import {exactIndentationRepair} from './upstream-edit-refinement.mjs';
export const directorEvidenceKind='dashboard-director-evidence-query';
export const directorEvidencePath='preview/office.mjs';
export const directorEvidenceAnchor='  all(`SELECT id,kind,run_id,pr,merge_sha,reason,stage_owner,created_at AS requested_at,updated_at,';
const variants=Object.freeze(['merge_sha,','reason,','updated_at,'].map(column=>directorEvidenceAnchor.replace(column,column+'evidence,')));
const exactly=(source,anchor)=>typeof source==='string'&&source.split(anchor+'\n').length===2;
export const directorEvidencePresent=source=>variants.filter(anchor=>exactly(source,anchor)).length===1&&!exactly(source,directorEvidenceAnchor);
export const directorEvidenceMissing=source=>exactly(source,directorEvidenceAnchor)&&!directorEvidencePresent(source);
export const directorEvidenceContract=Object.freeze({
 requirement:'director-evidence-query',priority:0,files:Object.freeze([directorEvidencePath]),
 goal:'The office read-only director_assignments SELECT omits its evidence column, although the office already validates and displays links from that column. Generate exactly one patch in preview/office.mjs. Use the complete SELECT line beginning all(`SELECT id,kind,run_id,pr,merge_sha,reason,stage_owner,created_at AS requested_at,updated_at, as the find anchor, including its leading spaces. Add evidence, immediately after merge_sha, or reason, or updated_at, in the replacement. Preserve every other character. Do not change the WHERE, status, permissions, response or other queries.',
 checks:Object.freeze([[directorEvidencePath,directorEvidencePresent]])
});
export function applyDirectorEvidencePatch(source,patch){
 if(!directorEvidenceMissing(source)||!patch||Object.keys(patch).length!==3||patch.path!==directorEvidencePath||
  typeof patch.find!=='string'||typeof patch.replace!=='string')throw Error('invalid_dashboard_evidence_patch');
 // Upstream Aider-derived refinement is used here in the native delivery path.
 // An exact canonical line or a uniformly misindented line is allowed; no fuzzy edits.
 let canonical={find:patch.find,replace:patch.replace};
 if(canonical.find!==directorEvidenceAnchor){
  // Include the newline so matching requires a complete line. A bare substring
  // is normalized only when its text and replacement have the same indentation.
  const lead=patch.find.match(/^ */)[0];
  if(lead===patch.replace.match(/^ */)[0]&&patch.find.trimStart()===directorEvidenceAnchor.trimStart()){
   const repair=exactIndentationRepair(source,patch.find+'\n',patch.replace+'\n');
   canonical=repair?{find:repair.find.slice(0,-1),replace:repair.replace.slice(0,-1)}:
    {find:directorEvidenceAnchor,replace:'  '+patch.replace.trimStart()};
  }
 }
 if(canonical.find!==directorEvidenceAnchor||!variants.includes(canonical.replace))throw Error('invalid_dashboard_evidence_patch');
 const result=source.replace(directorEvidenceAnchor+'\n',()=>canonical.replace+'\n');
 if(!directorEvidencePresent(result))throw Error('dashboard_acceptance_failed');
 return result;
}
// Trusted fixed proposal for the exact one-column change. The production
// router still applies the full registered verifier before accepting it.
export const directorEvidenceProposal=source=>directorEvidenceMissing(source)?
 JSON.stringify({patches:[{path:directorEvidencePath,find:directorEvidenceAnchor,replace:variants[0]}]}):null;
// Known positive sample for isolated local inference tests.
export const directorEvidenceFixture=()=>directorEvidenceProposal(directorEvidenceAnchor+'\n');
