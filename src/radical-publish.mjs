// Radical publish plan (2026-12-17). Root cause of publish=0 since #325:
// 12 parallel lanes x (propose+implement+review) against one shared daily
// free budget; review, the last stage, starved (team #177: propose12
// verify4 review4 publish0, 3 free_capacity_exhausted at review).
// Radical fix: run only as many lanes as the budget carries END-TO-END,
// reserve review first, smallest publishable task first.
import {adaptiveLaneCount,productionGate,MAX_PUBLISH_LANES} from './free-model-budget.mjs';

// Smallest, most publishable lanes first: single-file preview surfaces with
// deterministic maintenance contracts. Rotate the window by UTC day so all
// lanes get turns across days without running all of them every cycle.
export const PUBLISH_LANES=Object.freeze(['ui','roster','roles','chat-result','skills','office','release','chat','engineering','development','office-page','office-chat']);
export function lanePlan(spentRatio=0,nowMs=Date.now()){
 const gate=productionGate(spentRatio);
 const count=Math.min(gate.lanes,MAX_PUBLISH_LANES);
 const day=Math.floor(nowMs/86400000);
 const start=(day*MAX_PUBLISH_LANES)%PUBLISH_LANES.length;
 const lanes=Array.from({length:count},(_,i)=>PUBLISH_LANES[(start+i)%PUBLISH_LANES.length]);
 return Object.freeze({lanes,maxParallel:count,propose:gate.propose,criticalOnly:gate.criticalOnly,reason:gate.reason});
}
export {adaptiveLaneCount,MAX_PUBLISH_LANES};
