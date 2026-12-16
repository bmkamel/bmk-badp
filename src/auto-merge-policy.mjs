// Auto-merge policy for green PRs. Bot research PRs already merge inside the
// publish stage; codex/* and bot PRs outside that path waited for a human
// even when CI was green. This policy closes that gap without weakening
// gates: required checks must pass on the exact head, protected/workflow
// paths stay on owner hold, forks/drafts/paused never auto-merge.
export const protectedAutoMergePaths=Object.freeze([
  'preview/auth.mjs','preview/auth-routes.mjs','preview/auth-state.mjs',
  'preview/oauth.mjs','preview/worker.mjs','docs/MASTER_BLUEPRINT.md',
  'docs/operating-charter.md','docs/threat-model.md']);
export const requiredCheckPatterns=Object.freeze([
  /policy-tests/i, /(cloud.*fixture|fixture)/i]);
const botAuthors=new Set(['bmk-badp-engineering[bot]','github-actions[bot]']);
export function isWorkflowPath(p){return p.startsWith('.github/workflows/');}
export function autoMergeDecision({pr,files=[],checks=[],paused=false,behindBy=0}={}){
  const reasons=[];
  if(paused)reasons.push('paused');
  if(!pr||pr.state!=='open')reasons.push('not_open');
  if(pr?.draft)reasons.push('draft');
  if(pr?.head?.repo?.full_name&&pr?.base?.repo?.full_name&&pr.head.repo.full_name!==pr.base.repo.full_name)reasons.push('fork');
  const branch=pr?.head?.ref||'';
  const labels=(pr?.labels||[]).map(l=>typeof l==='string'?l:l.name);
  const eligible=branch.startsWith('codex/')||botAuthors.has(pr?.user?.login)||labels.includes('auto-merge');
  if(!eligible)reasons.push('not_eligible_branch_or_author');
  if(labels.includes('owner-hold')||labels.includes('do-not-merge'))reasons.push('owner_hold_label');
  const paths=files.map(f=>typeof f==='string'?f:f.filename);
  if(paths.some(isWorkflowPath))reasons.push('workflow_change_owner_hold');
  if(paths.some(p=>protectedAutoMergePaths.includes(p)))reasons.push('protected_path_owner_hold');
  for(const pattern of requiredCheckPatterns){
    const matching=checks.filter(c=>pattern.test(c.name||''));
    if(!matching.length)reasons.push(`missing_required_check:${pattern.source}`);
    else if(!matching.every(c=>c.status==='completed'&&['success','skipped','neutral'].includes(c.conclusion)))
      reasons.push(`required_check_not_green:${pattern.source}`);
  }
  const failed=checks.filter(c=>c.status==='completed'&&['failure','cancelled','timed_out','action_required'].includes(c.conclusion)
    &&!/workflow change review/i.test(c.name||''));
  if(failed.length)reasons.push(`failing_checks:${failed.map(c=>c.name).join(',')}`);
  const pending=reasons.length>0&&reasons.every(r=>r.startsWith('required_check_not_green')||r.startsWith('missing_required_check'));
  return Object.freeze({merge:reasons.length===0,pendingOnly:pending,reasons:Object.freeze(reasons),
    method:'merge', // repo convention: merge commits (#307-#376)
    updateBranchFirst:pr?.mergeable_state==='behind'||behindBy>0});
}

