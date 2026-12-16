#!/usr/bin/env node
// Enables GitHub auto-merge (merge commit, repo convention) or merges
// directly when already green, for eligible PRs per auto-merge-policy.
// Run by .github/workflows/auto-merge.yml (see docs/auto-merge-workflow.patch)
// on pull_request / check_suite completion. Least privilege: contents+
// pull-requests write in that workflow only; no provider keys.
import {autoMergeDecision} from '../src/auto-merge-policy.mjs';
const token=process.env.GH_TOKEN, repo=process.env.GITHUB_REPOSITORY||'bmkamel/bmk-badp';
const prNumber=Number(process.env.PR_NUMBER);
if(!token||!prNumber){console.error('GH_TOKEN and PR_NUMBER required');process.exit(2);}
const api=async(path,init={})=>{const r=await fetch(`https://api.github.com/repos/${repo}${path}`,
  {...init,headers:{authorization:`Bearer ${token}`,accept:'application/vnd.github+json','x-github-api-version':'2022-11-28',...(init.headers||{})}});
  if(!r.ok)throw new Error(`${path} ${r.status}`);return r.status===204?null:r.json();};
const pr=await api(`/pulls/${prNumber}`);
const files=await api(`/pulls/${prNumber}/files?per_page=100`);
const checks=(await api(`/commits/${pr.head.sha}/check-runs?per_page=100`)).check_runs||[];
const decision=autoMergeDecision({pr,files,checks,paused:process.env.BADP_ENGINEERING_PAUSED==='true'});
console.log(JSON.stringify({pr:prNumber,...decision}));
if(!decision.merge)process.exit(0);
if(decision.updateBranchFirst){await api(`/pulls/${prNumber}/update-branch`,{method:'PUT',body:JSON.stringify({expected_head_sha:pr.head.sha})});
  console.log('branch update requested; auto-merge re-evaluates on new head');process.exit(0);}
// GraphQL enablePullRequestAutoMerge so GitHub merges the moment required
// checks pass on the exact head; falls back to direct merge if already clean.
const gql=await fetch('https://api.github.com/graphql',{method:'POST',
  headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},
  body:JSON.stringify({query:`mutation($id:ID!){enablePullRequestAutoMerge(input:{pullRequestId:$id,mergeMethod:MERGE}){pullRequest{autoMergeRequest{enabledAt}}}}`,variables:{id:pr.node_id}})});
const body=await gql.json();
if(body.errors){console.log('auto-merge enable failed, merging directly',JSON.stringify(body.errors));
  await api(`/pulls/${prNumber}/merge`,{method:'PUT',body:JSON.stringify({merge_method:'merge',sha:pr.head.sha})});}
else console.log('auto-merge enabled');
