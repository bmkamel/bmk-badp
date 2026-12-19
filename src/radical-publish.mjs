// Radical publish plan (2026-12-17). Root cause of publish=0 since #325:
// 12 parallel lanes x (propose+implement+review) against one shared daily
// free budget; review, the last stage, starved (team #177: propose12
// verify4 review4 publish0, 3 free_capacity_exhausted at review).
// Radical fix: run only as many lanes as the budget carries END-TO-END,
// reserve review first, smallest publishable task first.
import {adaptiveLaneCount,productionGate,MAX_PUBLISH_LANES} from './free-model-budget.mjs';

// Smallest, most publishable lanes first: single-file preview surfaces with
// deterministic maintenance contracts. Rotate the window every 30-minute
// cycle slot (2026-12-19 fix: per-day rotation starved 9 of 12 lanes for a
// whole day and capped nightly production; per-slot rotation gives every
// lane a turn within 2 hours while never exceeding the 3-lane budget).
export const PUBLISH_LANES=Object.freeze(['chat-result','skills','roles','roster','release','engineering','development','office','chat','office-chat','ui','office-page']);
export function lanePlan(spentRatio=0,nowMs=Date.now()){
 const gate=productionGate(spentRatio);
 const count=Math.min(gate.lanes,MAX_PUBLISH_LANES);
 const slot=Math.floor(nowMs/1800000);
 const start=(slot*MAX_PUBLISH_LANES)%PUBLISH_LANES.length;
 const lanes=Array.from({length:count},(_,i)=>PUBLISH_LANES[(start+i)%PUBLISH_LANES.length]);
 return Object.freeze({lanes,maxParallel:count,propose:gate.propose,criticalOnly:gate.criticalOnly,reason:gate.reason});
}
// Lane admission for the budget-spending stages. The workflow still fans out
// the full fixed matrix (changing it needs owner/browser Workflows access),
// so the lane entry gates membership here at propose, the first spending stage:
// only today's planned lanes proceed; the rest stand down before any model call
// or D1 read. A missing lane (non-lane invocations) is always admitted.
export function laneAdmitted(lane,spentRatio=0,nowMs=Date.now()){
 if(!lane)return true;
 return lanePlan(spentRatio,nowMs).lanes.includes(lane);
}
export {adaptiveLaneCount,MAX_PUBLISH_LANES};
