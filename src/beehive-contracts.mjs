import {createHash} from 'node:crypto';
import {isImplementationPath,validateTestFirstContract} from './test-first-verifier.mjs';

// Beehive task supply: turn ranked research gaps into bounded, low-risk,
// test-first contracts so many lanes have independent work at once.
//
// Safety properties, unchanged from the registered-plan lane:
// - Only low-risk implementation paths (preview/, public/, docs/ minus the
//   protected set) can ever be assigned; isImplementationPath decides.
// - Each lane owns a disjoint set of files, so parallel lanes cannot edit
//   the same file and merge conflicts are structurally avoided. Publication
//   still serializes through the existing publish gate.
// - Gap text is untrusted research data. It is reduced to a kebab-case slug
//   and a fixed objective template; it is never copied into a contract as an
//   instruction, and the locked-test + independent-review gates still apply.
// - Generation is deterministic: the same gap always maps to the same lane
//   and contract id, so dedup and handoff reconstruction work across jobs.
export const beehiveLanes=Object.freeze({
 ui:Object.freeze(['preview/chat-page.mjs']),
 office:Object.freeze(['preview/office-state.mjs']),
 release:Object.freeze(['preview/task-workspace.mjs']),
 chat:Object.freeze(['preview/chat.mjs']),
 'office-page':Object.freeze(['preview/office-page.mjs']),
 'office-chat':Object.freeze(['preview/office-chat.mjs']),
 engineering:Object.freeze(['preview/engineering.mjs']),
 roster:Object.freeze(['preview/office-roster.mjs']),
 skills:Object.freeze(['preview/team-skills.mjs']),
 roles:Object.freeze(['preview/office-roles.mjs']),
 'chat-result':Object.freeze(['preview/chat-result.mjs']),
 development:Object.freeze(['preview/development.mjs']),
});
export const beehiveLaneNames=Object.freeze(Object.keys(beehiveLanes));

const slug=value=>String(value??'').toLowerCase().replace(/[^a-z0-9]+/gu,'-').replace(/^-+|-+$/gu,'').slice(0,48);
const laneIndex=gap=>createHash('sha256').update(gap).digest()[0]%beehiveLaneNames.length;

export function beehiveLaneForGap(gap){
 if(typeof gap!=='string'||!gap.trim())return null;
 return beehiveLaneNames[laneIndex(gap)];
}

// One generated contract for one gap, or null when the gap cannot be bounded
// safely (empty slug, or the lane's file is not available/editable).
export function generatedContractForGap(gap,{availablePaths}={}){
 const lane=beehiveLaneForGap(gap);
 const name=slug(gap);
 if(!lane||name.length<3)return null;
 const allowedPaths=beehiveLanes[lane].filter(path=>isImplementationPath(path)&&
  (availablePaths===undefined||availablePaths.includes(path)));
 if(!allowedPaths.length)return null;
 const contract=validateTestFirstContract({
  id:'research-'+name,
  title:'Research gap: '+name.replaceAll('-',' '),
  objective:'Make one small, read-only, observable improvement in '+allowedPaths[0]+
   ' that addresses the ranked research gap "'+name.replaceAll('-',' ')+
   '", with an explicit unverified/empty state when evidence is missing. No new authority, mutation, network call or permission is added.',
  allowedPaths,
  acceptance:[
   'The rendered output in '+allowedPaths[0]+' carries the exact marker data-badp-gap="'+name+'", which is absent before this change, so a locked test can fail on the base by asserting that marker.',
   'The improvement is observable in '+allowedPaths[0]+' without changing existing behaviour for current data.',
   'Missing or unknown evidence is shown explicitly as unverified, never as passed or complete.',
   'Arabic and English labels are present for any new user-visible text.',
  ],
  risk:'low',
 });
 // searchTerms only select excerpts for the agents; generic anchors keep the
 // excerpt bounded without trusting research text.
 const {testPath,...planFields}=contract;
 return Object.freeze({gap,lane,plan:Object.freeze({...planFields,searchTerms:Object.freeze(['export','function','const'])})});
}

// Ranked proposals -> at most `limit` contracts, one per gap, preferring
// distinct lanes first so a single wave spreads across disjoint files.
export function generateBeehiveContracts({proposals,availablePaths,limit=12}={}){
 if(!Array.isArray(proposals)||!Number.isInteger(limit)||limit<1||limit>24)return Object.freeze([]);
 const seen=new Set(),generated=[];
 const ranked=[...proposals].sort((a,b)=>(Number.isFinite(a?.priority)?a.priority:99)-
  (Number.isFinite(b?.priority)?b.priority:99)||String(a?.gap).localeCompare(String(b?.gap)));
 for(const proposal of ranked){
  if(typeof proposal?.gap!=='string'||seen.has(proposal.gap))continue;
  seen.add(proposal.gap);
  const item=generatedContractForGap(proposal.gap,{availablePaths});
  if(item)generated.push({...item,priority:Number.isFinite(proposal.priority)?proposal.priority:99});
 }
 const distinct=[],rest=[],usedLanes=new Set();
 for(const item of generated){
  if(usedLanes.has(item.lane))rest.push(item);
  else{usedLanes.add(item.lane);distinct.push(item);}
 }
 return Object.freeze([...distinct,...rest].slice(0,limit));
}

// No-idle maintenance supply: when no research gap is eligible, a lane still
// has bounded, meaningful work on its own file. Themes are a fixed trusted
// catalog (never research/model text); each lane+theme is claimable once per
// round, so dedup is structural and the backlog is 12 lanes x 12 themes
// before a new round opens. Same low-risk, test-first, read-only bounds as
// generated research contracts.
export const maintenanceThemes=Object.freeze({
 'empty-state':'an explicit empty/unverified state when its data is missing',
 'error-state':'an explicit, recoverable error state instead of a silent blank',
 'loading-state':'an explicit loading state that never claims completion early',
 'keyboard-focus':'visible keyboard focus and a logical tab order for its controls',
 'reduced-motion':'respect for prefers-reduced-motion in any animation it renders',
 'bilingual-labels':'complete Arabic and English labels for its user-visible text',
 'status-evidence':'a clear distinction between recorded evidence and unverified claims',
 'responsive-layout':'a usable narrow-screen layout without horizontal overflow',
 'aria-live':'aria-live announcements for status changes it renders',
 'touch-target':'touch targets of at least 44px for its interactive controls',
 'contrast':'text contrast that stays readable in light and dark themes',
 'print-layout':'a print layout that keeps its evidence readable on paper',
});
export function maintenanceContractForLane(lane,theme,round=1){
 if(!Object.hasOwn(beehiveLanes,lane)||!Object.hasOwn(maintenanceThemes,theme)||
  !Number.isInteger(round)||round<1||round>99)return null;
 const gap='maintenance-'+lane+'-'+theme+(round>1?'-r'+round:'');
 const allowedPaths=beehiveLanes[lane].filter(isImplementationPath);
 if(!allowedPaths.length)return null;
 const contract=validateTestFirstContract({
  id:'research-'+gap,
  title:'Maintenance: '+theme.replaceAll('-',' ')+' in '+lane,
  objective:'Make one small, read-only but genuinely functional improvement in '+allowedPaths[0]+
   ' providing '+maintenanceThemes[theme]+
   '. Implement the behaviour itself in real code or markup, not a comment or a bare marker. No new authority, mutation, network call or permission is added.',
  allowedPaths,
  acceptance:[
   'The rendered output in '+allowedPaths[0]+' carries the exact marker data-badp-maintenance="'+theme+'", which is absent before this change, so a locked test can fail on the base by asserting that marker.',
   'The improvement is implemented as real functional code or markup in '+allowedPaths[0]+', observable in the rendered output — not a comment or the data-badp-maintenance marker alone, which is rejected as insubstantial.',
   'The improvement does not change existing behaviour for current valid data.',
   'Missing or unknown evidence is shown explicitly as unverified, never as passed or complete.',
   'Arabic and English labels are present for any new user-visible text.',
  ],
  risk:'low',
 });
 const {testPath,...planFields}=contract;
 return Object.freeze({gap,lane,theme,round,plan:Object.freeze({...planFields,searchTerms:Object.freeze(['export','function','const'])})});
}
// Deterministic reconstruction from the gap alone, so finish/handoff/publish
// stages rebuild the exact contract a lane claimed.
export function maintenanceContractForGap(gap){
 if(typeof gap!=='string')return null;
 for(const lane of beehiveLaneNames)for(const theme of Object.keys(maintenanceThemes)){
  const prefix='maintenance-'+lane+'-'+theme;
  if(gap===prefix)return maintenanceContractForLane(lane,theme,1);
  const match=gap.startsWith(prefix+'-r')?gap.slice(prefix.length+2):null;
  if(match&&/^\d+$/.test(match))return maintenanceContractForLane(lane,theme,Number(match));
 }
 return null;
}

