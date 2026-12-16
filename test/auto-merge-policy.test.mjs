import test from 'node:test';import assert from 'node:assert/strict';
import {autoMergeDecision} from '../src/auto-merge-policy.mjs';
const green=[{name:'BADP CI / policy-tests',status:'completed',conclusion:'success'},
 {name:'BADP Cloud Development Fixture / fixture',status:'completed',conclusion:'success'}];
const pr=(over={})=>({state:'open',draft:false,user:{login:'bmkamel'},labels:[],
 head:{ref:'codex/example',repo:{full_name:'bmkamel/bmk-badp'}},
 base:{repo:{full_name:'bmkamel/bmk-badp'}},...over});
test('green codex PR merges with merge-commit method',()=>{
 const d=autoMergeDecision({pr:pr(),files:['src/x.mjs'],checks:green});
 assert.equal(d.merge,true);assert.equal(d.method,'merge');});
test('bot PR eligible, random branch not',()=>{
 assert.equal(autoMergeDecision({pr:pr({user:{login:'bmk-badp-engineering[bot]'},head:{ref:'badp/research',repo:{full_name:'bmkamel/bmk-badp'}}}),files:[],checks:green}).merge,true);
 assert.equal(autoMergeDecision({pr:pr({head:{ref:'feature/x',repo:{full_name:'bmkamel/bmk-badp'}}}),files:[],checks:green}).merge,false);});
test('workflow and protected paths stay owner hold',()=>{
 assert.match(autoMergeDecision({pr:pr(),files:['.github/workflows/ci.yml'],checks:green}).reasons.join(),/workflow/);
 assert.match(autoMergeDecision({pr:pr(),files:['preview/oauth.mjs'],checks:green}).reasons.join(),/protected/);});
test('red, missing, draft, fork, paused never merge',()=>{
 assert.equal(autoMergeDecision({pr:pr(),files:[],checks:[green[0]]}).merge,false);
 assert.equal(autoMergeDecision({pr:pr(),files:[],checks:[...green,{name:'CodeQL',status:'completed',conclusion:'failure'}]}).merge,false);
 assert.equal(autoMergeDecision({pr:pr({draft:true}),files:[],checks:green}).merge,false);
 assert.equal(autoMergeDecision({pr:pr(),files:[],checks:green,paused:true}).merge,false);});
test('behind branch updates first',()=>{
 const d=autoMergeDecision({pr:pr({mergeable_state:'behind'}),files:[],checks:green});
 assert.equal(d.updateBranchFirst,true);});

test('pending checks are pendingOnly, behindBy updates first',()=>{
 const d=autoMergeDecision({pr:pr(),files:[],checks:[{name:'policy-tests',status:'in_progress'}],behindBy:2});
 assert.equal(d.merge,false);assert.equal(d.pendingOnly,true);assert.equal(d.updateBranchFirst,true);});
