// Daily funnel report from BADP_FUNNEL JSON lines. Production is counted
// only as bot publications merged; cycles are not production.
export function funnelReport(lines=[],publications=0){
 const stages={};let stopped={};
 for(const line of lines){let e;try{e=typeof line==='string'?JSON.parse(line.replace(/^BADP_FUNNEL\s+/,'')):line}catch{continue}
  if(!e?.stage)continue;stages[e.stage]=(stages[e.stage]??0)+1;
  if(e.status==='stopped'||e.reason)stopped[e.reason??e.status]=(stopped[e.reason??e.status]??0)+1;}
 return Object.freeze({stages,stopped,publications,
  production:publications>0?'producing':'zero',
  verdict:publications>0?`${publications} bot publication(s) merged`:'0% production: no bot publication merged'});
}
export const renderFunnelReport=r=>['# BADP daily funnel','',`Production: **${r.verdict}**`,'',
 '| Stage | Count |','|---|--:|',...Object.entries(r.stages).map(([k,v])=>`| ${k} | ${v} |`),'',
 '## Stops',...Object.entries(r.stopped).map(([k,v])=>`- ${k}: ${v}`)].join('\n');
