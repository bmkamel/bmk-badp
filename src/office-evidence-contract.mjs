// A reviewed, narrowly scoped research-derived transformation. No model can
// widen the file, change the release status, or add a network destination.
export const officeEvidenceKind='dashboard-office-release-evidence';
export const officeEvidencePath='preview/office-state.mjs';
export const officeEvidenceAnchor="  const evidence = unique([prLink(t.pr), commitLink(t.merge_sha), runLink(t.run_id), urlLink(t.evidence),runLink(t.proofRun),runLink(ticket?.review_run),runLink(ticket?.run_id),prLink(ticket?.pr),commitLink(ticket?.merge_sha)]);";
export const officeEvidenceReplacement=[
 "  let recorded=null;",
 "  try{recorded=JSON.parse(text(t.evidence,16000)??'null');}catch{}",
 officeEvidenceAnchor.replace('commitLink(ticket?.merge_sha)]','commitLink(ticket?.merge_sha),urlLink(text(recorded?.qaRun,200)),urlLink(text(recorded?.run,200)),urlLink(text(recorded?.runUrl,200)),urlLink(text(recorded?.review?.run,200))]')
].join('\n');
export const officeEvidencePresent=source=>typeof source==='string'&&source.split(officeEvidenceReplacement).length===2;
export const officeEvidenceMissing=source=>typeof source==='string'&&source.split(officeEvidenceAnchor).length===2&&!officeEvidencePresent(source);
export const officeEvidenceContract=Object.freeze({requirement:'office-release-evidence',priority:0,files:Object.freeze([officeEvidencePath]),
 goal:'Expose existing QA and review run links recorded as JSON in the office assignment evidence. Keep the repository URL validator, deduplication, status and permissions unchanged. Replace the exact evidence anchor with the registered reviewed transformation.',
 checks:Object.freeze([[officeEvidencePath,officeEvidencePresent]])});
export function officeEvidenceProposal(source){
 if(!officeEvidenceMissing(source))return null;
 return JSON.stringify({patches:[{path:officeEvidencePath,find:officeEvidenceAnchor,replace:officeEvidenceReplacement}]});
}
