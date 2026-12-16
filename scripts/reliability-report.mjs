#!/usr/bin/env node
// Offline eval runner: reads {attempts:[],publications:[]} JSON from a file
// argument or stdin, prints benchmark + reliability metrics + changelog.
// No model calls, no network, no paid route — scoring recorded evidence only.
import {readFileSync} from 'node:fs';
import {reliabilityMetrics,changelogMarkdown,recallLessons,lessonPromptBlock} from '../src/reliability.mjs';
import {knownBotPublications} from '../src/progress-data.mjs';
const file=process.argv.slice(2).find(a=>!a.startsWith('--'));
const raw=file?readFileSync(file,'utf8'):readFileSync(0,'utf8');
const input=raw.trim()?JSON.parse(raw):{};
const attempts=Array.isArray(input.attempts)?input.attempts:[];
const publications=[...(Array.isArray(input.publications)?input.publications:[]),...knownBotPublications];
const metrics=reliabilityMetrics({attempts,publications});
if(process.argv.includes('--markdown')){
 console.log(changelogMarkdown(metrics.changelog));
 console.log(`Funnel: claimed=${metrics.funnel.claimed} terminal=${metrics.funnel.terminal} handoff=${metrics.funnel.handoffReady} (${metrics.funnel.terminalSuccessPercent}%) shipped=${metrics.funnel.mergedOrDeployed}`);
 console.log(`Cycle median/p90: ${metrics.cycleTimeSeconds.median??'—'}/${metrics.cycleTimeSeconds.p90??'—'}s; stalled=${metrics.stalled} ${metrics.stalls.map(s=>s.kind).join(',')}`);
 const block=lessonPromptBlock(recallLessons(attempts,{limit:5}));
 if(block)console.log('\n'+block);
}else console.log(JSON.stringify({...metrics,lessons:recallLessons(attempts,{limit:5})},null,2));
