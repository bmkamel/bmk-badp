// Seed of proven merged bot publications so progress is visible on every
// open even before migration 0027 lands / bot_publications is backfilled.
// Only facts already proven in docs/STATE.md and owner reports are listed;
// no invented titles or merge SHAs. DB rows with the same PR replace these.
// gap is recorded so the growth report can value feature work honestly.
const pub=(pr,gap,merged)=>Object.freeze({pr,gap,title:'BADP research: '+gap+' (#'+pr+')',
 mergedAt:Date.parse(merged)/1000,deployedAt:Date.parse(merged)/1000});
export const knownBotPublications=Object.freeze([
 pub(494,'production-feature-chat-summary','2026-12-19T13:36:58Z'),
 pub(493,'production-feature-development-timeline','2026-12-19T13:27:00Z'),
 pub(492,'production-feature2-assignment-summary','2026-12-19T13:25:59Z'),
 pub(491,'production-feature-edit-summary','2026-12-19T13:24:17Z'),
 pub(490,'production-feature-office-health','2026-12-19T13:04:59Z'),
 pub(487,'production-queue-stage-labels','2026-12-19T12:46:06Z'),
 pub(486,'production-workspace-summary','2026-12-19T12:44:43Z'),
 pub(482,'production-failed-label','2026-12-19T12:04:48Z'),
 pub(479,'production-development-progress','2026-12-19T11:43:42Z'),
 pub(477,'research-observability','2026-12-19T11:42:27Z'),
 pub(472,'production-development-stage-labels','2026-12-19T11:21:33Z'),
 Object.freeze({pr:325,title:'Bot publication PR #325 (second consecutive autonomous task)',mergedAt:Date.parse('2026-12-16T07:16:00Z')/1000,deployedAt:Date.parse('2026-12-16T07:16:00Z')/1000}),
 Object.freeze({pr:324,title:'Bot publication PR #324 (autonomous research, deployed)',mergedAt:Date.parse('2026-12-16T04:55:00Z')/1000,deployedAt:Date.parse('2026-12-16T04:55:00Z')/1000}),
 Object.freeze({pr:314,title:'Bot publication PR #314 (first bot research publication)',mergedAt:null,deployedAt:null,decision:'deployed'}),
]);
