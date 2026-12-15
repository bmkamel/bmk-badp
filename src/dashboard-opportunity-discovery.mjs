import {createHash} from 'node:crypto';
import {hasDashboardTaskCards,taskCardsAnchor,hasComposerHintContrast,composerHintAnchor,hasMobileSendAffordance,mobileSendAnchor,hasMobileTaskLinks,taskLinksAnchor,hasAdaptivePreviewHeight,previewHeightAnchor,hasMobileEditSend,editSendAnchor,hasConsentTarget,consentTargetAnchor,hasFileTarget,fileTargetAnchor,verifyDashboardCandidate} from './dashboard-task-engineering.mjs';

const sha256=value=>createHash('sha256').update(value).digest('hex');
const checks=Object.freeze([
 {id:'task-cards',priority:0,title:'Give task cards a responsive desktop grid while preserving the mobile list',files:['preview/chat-page.mjs'],test:'dashboard-task-cards',verifierAvailable:true,evidence:source=>source['preview/chat-page.mjs'].split(taskCardsAnchor+'\n').length===2&&!hasDashboardTaskCards(source['preview/chat-page.mjs'])},
 {id:'data-freshness',priority:1,title:'Show when the dashboard data was last refreshed',files:['preview/engineering.mjs','preview/chat-page.mjs'],test:'dashboard-data-freshness',verifierAvailable:true,evidence:source=>!(/generatedAt\s*:\s*new Date\(\)\.toISOString\(\)/.test(source['preview/engineering.mjs'])&&/generatedAt/.test(source['preview/chat-page.mjs'])&&/Last updated/.test(source['preview/chat-page.mjs'])&&/آخر تحديث/u.test(source['preview/chat-page.mjs'])&&/new Date\(generatedAt\)/.test(source['preview/chat-page.mjs']))},
 {id:'retry-visibility',priority:2,title:'Show bounded retry attempts and blocked-task reasons',files:['preview/engineering.mjs','preview/chat-page.mjs'],test:'dashboard-retry-visibility',verifierAvailable:true,evidence:source=>!(/SELECT id,kind,recipe,status,run_id,pr,merge_sha,evidence,requested_at,attempts/.test(source['preview/engineering.mjs'])&&/requested_at,attempts,reason,research,provider FROM engineering_model_tasks/.test(source['preview/engineering.mjs'])&&/task\.attempts/.test(source['preview/chat-page.mjs'])&&/Attempts/.test(source['preview/chat-page.mjs'])&&/المحاولات/u.test(source['preview/chat-page.mjs']))},
 {id:'composer-hint-contrast',priority:3,title:'Improve prompt placeholder contrast in both portal themes',files:['preview/chat-page.mjs'],test:'dashboard-composer-hint-contrast',verifierAvailable:true,evidence:source=>source['preview/chat-page.mjs'].split(composerHintAnchor).length===2&&!hasComposerHintContrast(source['preview/chat-page.mjs'])},
 {id:'mobile-send-affordance',priority:4,title:'Make the request Send button easier to tap on mobile',files:['preview/chat-page.mjs'],test:'dashboard-mobile-send-affordance',verifierAvailable:true,evidence:source=>source['preview/chat-page.mjs'].split(mobileSendAnchor).length===2&&!hasMobileSendAffordance(source['preview/chat-page.mjs'])},
 {id:'mobile-task-links',priority:5,title:'Make task history links easier to tap on mobile',files:['preview/chat-page.mjs'],test:'dashboard-mobile-task-links',verifierAvailable:true,evidence:source=>source['preview/chat-page.mjs'].split(taskLinksAnchor+'\n').length===2&&!hasMobileTaskLinks(source['preview/chat-page.mjs'])},
 {id:'preview-adaptive-height',priority:6,title:'Fit the private preview to the dynamic viewport',files:['preview/chat-page.mjs'],test:'dashboard-preview-adaptive-height',verifierAvailable:true,evidence:source=>source['preview/chat-page.mjs'].split(previewHeightAnchor+'\n').length===2&&!hasAdaptivePreviewHeight(source['preview/chat-page.mjs'])},
 {id:'mobile-edit-send',priority:7,title:'Make the Save as new version button easier to tap on mobile',files:['preview/chat-page.mjs'],test:'dashboard-mobile-edit-send',verifierAvailable:true,evidence:source=>source['preview/chat-page.mjs'].split(editSendAnchor+'\n').length===2&&!hasMobileEditSend(source['preview/chat-page.mjs'])},
 {id:'consent-target',priority:8,title:'Give the AI-draft consent checkbox a 24px minimum tap target',files:['preview/chat-page.mjs'],test:'dashboard-consent-target',verifierAvailable:true,evidence:source=>source['preview/chat-page.mjs'].split(consentTargetAnchor+'\n').length===2&&!hasConsentTarget(source['preview/chat-page.mjs'])},
 {id:'file-target',priority:9,title:'Give the attach-file input the 44px minimum height of the other controls',files:['preview/chat-page.mjs'],test:'dashboard-file-target',verifierAvailable:true,evidence:source=>source['preview/chat-page.mjs'].split(fileTargetAnchor+'\n').length===2&&!hasFileTarget(source['preview/chat-page.mjs'])},
 {id:'service-health',priority:3,title:'Show live status for connected engineering services',files:['preview/worker.mjs','preview/chat-page.mjs'],test:'dashboard-service-health',evidence:source=>!/service-health/.test(source['preview/worker.mjs']+source['preview/chat-page.mjs'])},
 {id:'quota-transparency',priority:4,title:'Show observed free-provider reservations and unknown cost distinctly',files:['preview/engineering.mjs','preview/chat-page.mjs'],test:'dashboard-quota-transparency',verifierAvailable:true,evidence:source=>!verifyDashboardCandidate('dashboard-quota-transparency',source)},
]);

// This is a read-only evidence inventory. Even trusted verifiers do not grant
// authority; the execution queue applies owner policy and leases separately.
export function discoverDashboardOpportunities({base,read}={}){
 if(!/^[a-f0-9]{40}$/.test(base||'')||typeof read!=='function')throw Error('invalid_dashboard_inventory');
 const paths=[...new Set(checks.flatMap(check=>check.files))].sort();
 const source=Object.fromEntries(paths.map(path=>[path,read(path)]));
 if(Object.values(source).some(text=>typeof text!=='string'||Buffer.byteLength(text)>300000))throw Error('invalid_dashboard_source');
 return checks.filter(check=>check.evidence(source)).map(check=>({
  id:sha256(JSON.stringify([base,check.id,check.files.map(path=>[path,sha256(source[path])])])),
  requirement:check.id,title:check.title,priority:check.priority,base,
  evidence:check.files.map(path=>({path,sha256:sha256(source[path])})),
  allowedFiles:check.files,acceptanceTest:check.test,
  verifierAvailable:check.verifierAvailable===true,
  excludedReason:check.verifierAvailable===true?null:'trusted_task_specific_verifier_missing',status:'review-required',executionAuthorized:false,
 }));
}
