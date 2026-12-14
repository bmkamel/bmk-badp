// Only these exact, locally reviewed transformations have qualified verifiers.
// External findings can identify a gap but cannot supply selectors or code.
export const controls=[
 ['engineering-mode','.request-type{display:flex;flex-wrap:wrap;align-items:center;gap:6px}'],
 ['dashboard-theme','.subtitle{max-width:58ch}'],
 ['engineering-filter','.project-filters{display:grid;gap:10px}.project-filters label:first-child{display:grid;gap:4px}']
].map(([id,anchor],i)=>{
 const rule='#'+id+' { min-height: 44px; }';
 const requirement=id.replace(/^dashboard-/,'')+'-touch';
 return Object.freeze({id,anchor,rule,requirement,kind:'dashboard-'+requirement,priority:10+i,
  missing:s=>s.includes('<select id="'+id+'"')&&s.split(anchor+'\n').length===2&&!s.includes('#'+id+' {')&&!s.includes('#'+id+'{'),
  check:s=>s.includes('<select id="'+id+'"')&&s.split(anchor+'\n'+rule+'\n').length===2});
});
export const controlContracts=Object.fromEntries(controls.map(c=>[c.kind,Object.freeze({
 requirement:c.requirement,priority:c.priority,files:Object.freeze(['preview/chat-page.mjs']),
 goal:'Append exactly this CSS line after the anchor: '+c.rule,
 checks:Object.freeze([['preview/chat-page.mjs',c.check]])
})]));
