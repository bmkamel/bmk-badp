// Rank only transports already admitted by the calling stage. Unknown cost
// remains unknown. A positive charge suspends a route pending review.
export const outageCooldownSeconds=120;
export function rankRoutes(routes,{history=[],budgets=[],caps={},kind,now=Math.floor(Date.now()/1000)}={}){
 const today=Math.floor(now/86400);
 const scored=[];
 for(const route of routes){
  const [provider]=route;
  const rows=history.filter(r=>r.provider===provider);
  const used=budgets.find(b=>b.provider===provider)?.requests??0;
  const cap=caps[provider]??8;
  if(used>=cap||rows.some(r=>r.cost>0||
    (r.outcome==='daily_quota'&&Math.floor(r.recorded/86400)===today)||
    (r.outcome==='auth_rejected'&&Math.floor(r.recorded/86400)===today)||
    (r.outcome==='rate_limited'&&r.recorded>now-900)||
    (r.outcome==='outage'&&r.recorded>now-outageCooldownSeconds)))continue;
  let wins=1,total=2,ms=0,known=0;
  for(const row of rows){
   const weight=row.kind===kind?3:1;
   total+=weight;
   if(row.outcome==='validated')wins+=weight;
   else if(row.outcome==='accepted')wins+=row.kind?.startsWith('team:')?weight*.5:weight;
   ms+=Number.isFinite(row.elapsed_ms)?Math.max(0,row.elapsed_ms):0;
   if(row.cost===0)known++;
  }
  const samples=Math.max(rows.length,1);
  scored.push({route,score:wins/total+known/samples*.08-Math.min(ms/samples/60000,.2)-used/(4*cap)});
 }
 return scored.sort((a,b)=>b.score-a.score).map(x=>x.route);
}
