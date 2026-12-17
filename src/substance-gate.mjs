// Substance gate (2026-12-17). Evidence: team runs reach review but every
// publishable candidate is a maintenance-fallback no-op — only a comment or
// the decorative data-badp-maintenance marker is added — which the independent
// reviewer rightly rejects ("no functional benefit", "comments stripped on
// render"), so publish stays 0. The marker is the DETERMINISTIC base-absent
// anchor that lets a locked red->green test be written, and the maintenance
// contracts are the no-idle work supply; both stay. This gate only ensures a
// candidate that reaches a handoff also carries a REAL functional change beyond
// that marker. It weakens no gate: an insubstantial candidate becomes an
// ordinary review reject and is retried with feedback (never counted done).
const MARKER=/data-badp-(?:maintenance|gap)\s*=\s*"[^"]*"/g;
// A patch's change is "noise" if, after removing the base-absent marker, all
// comments and all whitespace, the replacement is identical to what it edited.
// That collapses marker-only, comment-only and whitespace-only diffs to a
// no-op; any real code or markup change survives and differs.
function stripNoise(s){
 // Remove the marker, then comment delimiter TOKENS as plain substrings (no
 // HTML/tag-matching regex, which is both fragile and a CodeQL bad-tag-filter
 // risk), then all whitespace. The identical transform is applied to both
 // sides of the diff, so systematic token removal never changes the equality.
 let out=String(s??'').replace(MARKER,'');
 for(const tok of ['<!--','-->','/*','*/','//'])out=out.split(tok).join('');
 return out.replace(/\s+/gu,'');
}
export function substantiveAdditions(patches){
 return (Array.isArray(patches)?patches:[]).filter(p=>stripNoise(p?.replace)!==stripNoise(p?.find));
}
export function isSubstantiveCandidate(patches){
 return substantiveAdditions(patches).length>0;
}
export const INSUBSTANTIAL_REASON='Insubstantial change: the candidate adds only a comment or the data-badp-maintenance marker, with no real functional code or markup. Implement the improvement itself (for example an actual aria-live region, an empty-state element, or bilingual labels) so the change is observable in the rendered output.';
