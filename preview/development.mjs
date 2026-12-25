import {createDevelopmentRunner} from '../src/development-runner.mjs';
import {d1RunStore} from '../src/d1-run-store.mjs';
import {createStaticSandboxExecutor} from '../src/static-sandbox.mjs';

const projectId = 'badp-r1';
const id = 'static-engine-validation-v1';
const goal = 'Validate the BADP development lifecycle against persistent storage';
const plan = {
  goal,
  steps: [
    {id: 'inspect', kind: 'inspect', description: 'Inspect the static fixture', dependsOn: []},
    {id: 'test', kind: 'test', description: 'Validate the static document', dependsOn: ['inspect']},
    {id: 'preview', kind: 'preview', description: 'Record the review evidence', dependsOn: ['test']},
  ],
};
const model = {
  async generate({phase}) {
    if (phase === 'plan') return {plan};
    return {patches: [{
      path: 'app/index.html',
      content: '<!doctype html><html><head><title>BADP validation</title></head><body><main>BADP validation</main></body></html>',
    }]};
  },
};

export async function developmentRoute(request, env, headers) {
  const reply = (body, status = 200) => Response.json(body, {status, headers});
  if (!env.ENGINE_DB) return reply({error: 'storage_unavailable'}, 503);
  try {
    const store = d1RunStore(env.ENGINE_DB);
    if (request.method === 'GET') {
      const run = await store.getRun(id, projectId);
      if (!run) return reply({stage: 'pending'});
      const test = await store.latestArtifact(id, projectId, 'test');
      return reply({id, stage: run.stage, revision: run.revision, checks: test?.checks ?? []});
    }
    if (request.method !== 'POST') return reply({error: 'method_not_allowed'}, 405);
    if (request.headers.get('Origin') !== new URL(request.url).origin) {
      return reply({error: 'origin_not_allowed'}, 403);
    }

    const runner = createDevelopmentRunner({model, executor: createStaticSandboxExecutor(), store});
    const current = await store.getRun(id, projectId);
    if (current) return reply(await runner.resume({id, projectId}));
    await env.ENGINE_DB.prepare('INSERT OR IGNORE INTO projects (id, name) VALUES (?, ?)')
      .bind(projectId, 'BMK BADP R1').run();
    return reply(await runner.start({id, projectId, actorId: env.GITHUB_ALLOWED_ID, prompt: goal}), 201);
  } catch (error) {
    if (error?.message === 'run_busy' || /UNIQUE constraint failed: development_runs.id/.test(error?.message ?? '')) {
      return reply({error: 'run_busy'}, 409);
    }
    return reply({error: 'development_unavailable'}, 503);
  }
}

/**
 * Returns a human‑readable label for a development stage.
 * @param {string} stage - One of 'pending','inspect','test','preview','done','failed'.
 * @param {string} lang  - Language code, 'ar' for Arabic, anything else for English.
 * @returns {string} Localised label; unknown stages fall back to the 'pending' label.
 */
export function developmentStageLabel(stage, lang) {
  const labels = {
    pending: { en: 'Pending', ar: 'قيد الانتظار' },
    inspect: { en: 'Inspect', ar: 'فحص' },
    test:    { en: 'Test',    ar: 'اختبار' },
    preview: { en: 'Preview', ar: 'معاينة' },
    done:    { en: 'Done',    ar: 'تم' },
    failed:  { en: 'Failed',  ar: 'فشل' }
  };
  const key = labels[stage] ? stage : 'pending';
  const locale = lang === 'ar' ? 'ar' : 'en';
  return labels[key][locale];
}

export function developmentProgress(stage) {
  const mapping = {
    inspect: { step: 1, of: 3 },
    test: { step: 2, of: 3 },
    preview: { step: 3, of: 3 },
    done: { step: 3, of: 3 }
  };
  const info = mapping[stage];
  if (info) {
    return Object.freeze({ step: info.step, of: info.of, fraction: info.step / info.of });
  }
  return Object.freeze({ step: 0, of: 3, fraction: 0 });
}

/**
 * Returns the label for the failed development stage in the requested language.
 * @param {string} lang - Language code, 'ar' for Arabic, anything else for English.
 * @returns {string} Localised failed label.
 */
export function developmentFailedLabel(lang) {
  return developmentStageLabel('failed', lang);
}

/**
 * Returns an HTML ordered list of development steps with bilingual labels.
 * @param {string} stage - The current stage.
 * @param {string} lang - Language code.
 * @returns {string} HTML string.
 */
export function developmentTimeline(stage, lang) {
  const isAr = lang === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const steps = [
    { id: 'inspect', label: developmentStageLabel('inspect', lang) },
    { id: 'test',    label: developmentStageLabel('test', lang) },
    { id: 'preview', label: developmentStageLabel('preview', lang) },
    { id: 'done',    label: developmentStageLabel('done', lang) }
  ];

  let html = `<ol dir="${dir}">`;
  
  if (stage === 'failed') {
    html += `<li role="alert">${developmentFailedLabel(lang)}</li>`;
  } else {
    for (const step of steps) {
      const isCurrent = stage === step.id ? ' aria-current="step"' : '';
      html += `<li${isCurrent}>${step.label}</li>`;
    }
  }
  
  html += '</ol>';
  return html;
}

export function stageProgress(stage, lang) {
  const percentMap = {
    pending: 0,
    inspect: 25,
    test: 50,
    preview: 75,
    done: 100
  };
  const percent = Object.prototype.hasOwnProperty.call(percentMap, stage) ? percentMap[stage] : null;
  const label = developmentStageLabel(stage, lang);
  return Object.freeze({ percent, label });
}
export function stageChecklist(stage, lang) {
  const stages = ['inspect', 'test', 'preview', 'done'];
  const currentIdx = stages.indexOf(stage);
  const result = stages.map((s, i) => {
    const done = currentIdx >= 0 && i <= currentIdx;
    return Object.freeze({ stage: s, done, label: developmentStageLabel(s, lang) });
  });
  return Object.freeze(result);
}

export function isTerminalStage(stage) {
  return stage === 'done' || stage === 'failed';
}

/**
 * Maps a development stage string to its numeric index.
 * @param {string} stage - One of 'pending','inspect','test','preview','done','failed'.
 * @returns {number} The corresponding index, or -1 for unknown stages.
 */
export function developmentStageIndex(stage) {
  const mapping = {
    pending: 0,
    inspect: 1,
    test: 2,
    preview: 3,
    done: 4,
    failed: -1
  };
  return Object.prototype.hasOwnProperty.call(mapping, stage) ? mapping[stage] : -1;
}

export function developmentStageBoard(stage, lang) {
  const stages = ['inspect', 'test', 'preview', 'done'];
  const isFailed = stage === 'failed';
  const isUnknown = !['inspect', 'test', 'preview', 'done', 'failed'].includes(stage);

  return Object.freeze(stages.map(s => {
    let state = 'upcoming';
    if (isFailed) {
      state = 'failed';
    } else if (isUnknown) {
      state = 'upcoming';
    } else {
      const currentIdx = stages.indexOf(stage);
      const targetIdx = stages.indexOf(s);
      if (targetIdx < currentIdx) state = 'done';
      else if (targetIdx === currentIdx) state = 'current';
      else state = 'upcoming';
    }
    return Object.freeze({ stage: s, label: developmentStageLabel(s, lang), state });
  }));
}

/**
 * Returns the next development stage after the given one.
 * @param {string} stage - Current stage.
 * @param {string} lang - Language code, 'ar' for Arabic, anything else for English.
 * @returns {{stage: string|null, label: string}} Frozen object with next stage and bilingual label.
 */
export function nextDevelopmentStage(stage, lang) {
  const order = ['pending', 'inspect', 'test', 'preview', 'done'];
  const idx = order.indexOf(stage);
  if (idx === -1 || idx === order.length - 1) {
    const label = lang === 'ar' ? 'لا يوجد مرحلة تالية' : 'No next stage';
    return Object.freeze({ stage: null, label });
  }
  const next = order[idx + 1];
  const label = developmentStageLabel(next, lang);
  return Object.freeze({ stage: next, label });
}

export function stageAttentionBoard(stage, lang) {
  if (typeof stage !== 'string') {
    return Object.freeze({ stage: null, percent: null, terminal: false, attention: false, label: null });
  }
  const percent = stageProgress(stage, lang).percent;
  const terminal = isTerminalStage(stage);
  const attention = stage === 'failed';
  const label = developmentStageLabel(stage, lang);
  return Object.freeze({ stage, percent, terminal, attention, label });
}

export function stageProgressBoard(lang) {
  const stages = ['pending', 'inspect', 'test', 'preview', 'done'];
  return Object.freeze(stages.map(stage => {
    const { percent, label } = stageProgress(stage, lang);
    return Object.freeze({ stage, percent, label });
  }));
}

export function stageTerminalBoard(lang) {
  const stages = ['pending', 'inspect', 'test', 'preview', 'done', 'failed'];
  return Object.freeze(stages.map(stage => {
    return Object.freeze({ stage, terminal: isTerminalStage(stage), label: developmentStageLabel(stage, lang) });
  }));
}

export function stageDoneBoard(stage, lang) {
  if (typeof stage !== 'string') {
    return Object.freeze({ stage: null, done: false, label: 'Unverified / غير مؤكد' });
  }
  const done = stage === 'done';
  const label = developmentStageLabel(stage, lang);
  return Object.freeze({ stage, done, label });
}

export function stageIndexBoard(stage, lang) {
  if (typeof stage !== 'string') {
    return Object.freeze({ stage: null, index: -1, label: { en: 'Unknown', ar: 'غير معروف' } });
  }
  return Object.freeze({
    stage,
    index: developmentStageIndex(stage),
    label: developmentStageLabel(stage, lang)
  });
}

export function stagePercentBoard(stage, lang) {
  if (typeof stage !== 'string') {
    return Object.freeze({ stage: null, percent: 0, complete: false, label: null });
  }
  const progress = stageProgress(stage, lang);
  return Object.freeze({
    stage,
    percent: progress.percent,
    complete: progress.percent === 100,
    label: developmentStageLabel(stage, lang)
  });
}

export function developmentBoard(stage, lang) {
  if (typeof stage !== 'string') {
    return Object.freeze({ stage: null, percent: null, terminal: false, next: null, label: null });
  }
  const percent = stageProgress(stage, lang).percent;
  const terminal = isTerminalStage(stage);
  const order = ['pending', 'inspect', 'test', 'preview', 'done'];
  const idx = order.indexOf(stage);
  const next = idx !== -1 && idx < order.length - 1 ? order[idx + 1] : null;
  const label = developmentStageLabel(stage, lang);
  return Object.freeze({ stage, percent, terminal, next, label });
}

export function stageRemainingBoard(stage, lang) {
  if (typeof stage !== 'string') {
    return Object.freeze({ stage: null, percent: null, remaining: null, label: lang === 'ar' ? 'غير موثّق' : 'unverified' });
  }
  const percent = stageProgress(stage, lang).percent;
  const remaining = 100 - percent;
  const label = lang === 'ar' ? 'متبقٍ' : 'remaining';
  return Object.freeze({ stage, percent, remaining, label });
}

export function stageStartedBoard(stage, lang) {
  if (typeof stage !== 'string') {
    return Object.freeze({ stage: null, started: false, label: 'Unverified / غير مؤكد' });
  }
  const started = developmentStageIndex(stage) > 0;
  const label = developmentStageLabel(stage, lang);
  return Object.freeze({ stage, started, label });
}

/**
 * Returns an HTML section containing the development timeline with a bilingual heading.
 * @param {string} stage - Current stage.
 * @param {string} lang - Language code.
 * @returns {string} HTML string.
 */
export function timelinePanel(stage, lang) {
  const heading = developmentStageLabel(stage, lang);
  return `<section><h2>${heading}</h2>${developmentTimeline(stage, lang)}</section>`;
}
