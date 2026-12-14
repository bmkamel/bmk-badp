// Blueprint section 17: measure verified autonomous output, not raw PR count.
// A PR counts as autonomous only when BADP's own publisher opened it from a
// badp/ branch. Assistant sessions acting through the owner's account do not.
const publishers=new Set(['bmk-badp-engineering[bot]','github-actions[bot]']);
export function autonomyMetrics(pulls,{now=new Date()}={}){
 if(!Array.isArray(pulls))throw Error('invalid_pull_list');
 const merged=pulls.filter(p=>p?.merged_at);
 const auto=merged.filter(p=>publishers.has(p.user?.login)&&typeof p.head?.ref==='string'&&p.head.ref.startsWith('badp/'));
 const weekAgo=now.getTime()-7*86400000;
 const recent=list=>list.filter(p=>Date.parse(p.merged_at)>=weekAgo).length;
 const share=(a,b)=>b?Math.round(a/b*1000)/10:0;
 return Object.freeze({total:pulls.length,merged:merged.length,autonomousMerged:auto.length,autonomousSharePercent:share(auto.length,merged.length),
  lastSevenDays:{merged:recent(merged),autonomousMerged:recent(auto)},humanAssistedMerged:merged.length-auto.length});
}
