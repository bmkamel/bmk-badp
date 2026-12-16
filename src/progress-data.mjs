// Seed of proven merged bot publications so progress is visible on every
// open even before migration 0027 lands / bot_publications is backfilled.
// Only facts already proven in docs/STATE.md and owner reports are listed;
// no invented titles or merge SHAs. DB rows with the same PR replace these.
export const knownBotPublications=Object.freeze([
 Object.freeze({pr:325,title:'Bot publication PR #325 (second consecutive autonomous task)',mergedAt:Date.parse('2026-12-16T07:16:00Z')/1000,deployedAt:Date.parse('2026-12-16T07:16:00Z')/1000}),
 Object.freeze({pr:324,title:'Bot publication PR #324 (autonomous research, deployed)',mergedAt:Date.parse('2026-12-16T04:55:00Z')/1000,deployedAt:Date.parse('2026-12-16T04:55:00Z')/1000}),
 Object.freeze({pr:314,title:'Bot publication PR #314 (first bot research publication)',mergedAt:null,deployedAt:null,decision:'deployed'}),
]);
