import {createDevelopmentRunner} from '../src/development-runner.mjs';
import {d1RunStore} from '../src/d1-run-store.mjs';
import {createStaticSandboxExecutor} from '../src/static-sandbox.mjs';

import {renderResult,taskKind,html as escapeHtml} from './chat-result.mjs';

const projectId = 'badp-chat';
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const encoder = new TextEncoder();
const statement = (db, sql, ...params) => db.prepare(sql).bind(...params);
// A version is an edit of an earlier task's preview. Its link lives in the existing
// attachment_text column with attachment_name NULL; user attachments always carry
// a name, so the two never collide and no schema change is needed.
export function versionLink(task) {
  if (!task || task.attachment_name !== null || typeof task.attachment_text !== 'string') return null;
  try {
    const link = JSON.parse(task.attachment_text);
    return uuid.test(link?.versionOf ?? '') && (typeof link.heading === 'string' || typeof link.paragraph === 'string' || link.restore === true) ? link : null;
  } catch { return null; }
}
// The bounded editor changes exactly one visible element: the page title.
export function parseEdit(prompt) {
  const quote = '[^"“«]{0,40}["“«]([^"”»]{1,80})["”»]';
  const paragraph = new RegExp('(?:\\b(?:subtitle|description)\\b|الوصف|الفقرة)' + quote, 'iu').exec(prompt)?.[1].trim();
  if (paragraph) return {paragraph};
  const heading = new RegExp('(?:\\b(?:title|heading)\\b|العنوان)' + quote, 'iu').exec(prompt)?.[1].trim();
  return heading ? {heading} : null;
}
const replaceHeading = (html, heading) => {
  const start = html.indexOf('<h1>'), end = html.indexOf('</h1>', start);
  if (start < 0 || end < 0) throw Error('edit_target_missing');
  return html.slice(0, start + 4) + escapeHtml(heading) + html.slice(end);
};
const replaceParagraph = (html, text) => {
  const open = '<p dir="auto">', start = html.indexOf(open), end = html.indexOf('</p>', start);
  if (start < 0 || end < 0) throw Error('edit_target_missing');
  return html.slice(0, start + open.length) + escapeHtml(text) + html.slice(end);
};
const internal = (db, owner, id) => statement(db, 'SELECT * FROM chat_tasks WHERE owner=? AND id=?', owner, id).first();

export async function boundedJson(request) {
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') throw Error('invalid_input');
  const reader = request.body?.getReader();
  if (!reader) throw Error('invalid_input');
  const decoder = new TextDecoder('utf-8', {fatal: true});
  let body = '', length = 0;
  try {
    for (;;) {
      const {value, done} = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 32_768) {
        await reader.cancel();
        throw Error('input_too_large');
      }
      body += decoder.decode(value, {stream: true});
    }
    return JSON.parse(body+decoder.decode());
  } finally {
    reader.releaseLock();
  }
}

async function requestAdvice(env, task, kind) {
  if (!env.OPENROUTER_API_KEY || task.allow_ai !== 1 ||
    /(?:BEGIN [A-Z ]*PRIVATE KEY|github_pat_|gh[pousr]_|sk-(?:or-|proj-)?|gsk_|Bearer\s+\S+|(?:password|api[_ -]?key|secret|كلمة المرور)\s*[:=])/iu.test(task.prompt)) return null;
  try {
    const permitted = await statement(env.ENGINE_DB,
      "INSERT INTO ai_daily_budget(provider,day,requests,units) VALUES ('openrouter-chat',CAST(unixepoch()/86400 AS INTEGER),1,2048) ON CONFLICT(provider,day) DO UPDATE SET requests=requests+1,units=units+2048 WHERE requests<5 AND units+2048<=10240").run();
    if (permitted.meta.changes !== 1) return null;
    const response = await globalThis.fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(8_000),
      headers: {Authorization: 'Bearer '+env.OPENROUTER_API_KEY, 'Content-Type': 'application/json'},
      body: JSON.stringify({
        model: 'openrouter/free', max_tokens: 550,
        provider: {max_price: {prompt: 0, completion: 0, request: 0}, data_collection: 'deny'},
        messages: [
          {role: 'system', content: 'Draft a concise useful response in the same language as the request. No tools. Never claim any action was executed. For programming, provide a draft or scoped implementation steps. For reports, do not invent facts or measurements. Request category: '+kind},
          {role: 'user', content: task.prompt},
        ],
      }),
    });
    if (!response.ok) return null;
    const data = await response.json();
    const draft = data.choices?.[0]?.message?.content;
    return data.usage?.cost === 0 && typeof draft === 'string' && draft.trim() && draft.length <= 6500 ? draft.trim() : null;
  } catch {
    return null;
  }
}

async function execute(env, owner, id) {
  const db = env.ENGINE_DB;
  const attempt = crypto.randomUUID();
  const claim = await statement(db,
    "UPDATE chat_tasks SET state='running', attempt=?, updated_at=unixepoch() WHERE owner=? AND id=? AND state='queued'",
    attempt, owner, id).run();
  if (claim.meta.changes !== 1) return;
  const current = await internal(db, owner, id);
  const active = async () => {
    const row = await internal(db, owner, id);
    if (row?.state !== 'running' || row.attempt !== attempt) throw Error('stale_run');
  };
  const setState = state => statement(db,
    "UPDATE chat_tasks SET state=?, attempt=NULL, updated_at=unixepoch() WHERE owner=? AND id=? AND attempt=? AND state='running'",
    state, owner, id, attempt).run();
  try {
    await statement(db, 'INSERT OR IGNORE INTO projects(id,name) VALUES (?,?)', projectId, 'BADP Chat').run();
    const store = d1RunStore(db);
    const guarded = {...store, async renewLease(...args) {
      await active();
      await store.renewLease(...args);
    }};
    const kind = taskKind(current.prompt);
    const link = versionLink(current);
    const generator = {async generate({phase}) {
      if (link && phase === 'plan') return {plan: {goal: current.prompt, steps: [
        {id: 'inspect', kind: 'inspect', description: 'Load the version being edited', dependsOn: []},
        {id: 'test', kind: 'test', description: 'Validate offline static markup', dependsOn: ['inspect']},
        {id: 'preview', kind: 'preview', description: 'Save the new version for review', dependsOn: ['test']},
      ]}};
      if (link) {
        const base = await d1RunStore(db).latestArtifact(link.versionOf, projectId, 'preview');
        if (typeof base?.html !== 'string') throw Error('edit_base_missing');
        return {patches: [{path: 'app/index.html', content: link.restore ? base.html : link.paragraph !== undefined ? replaceParagraph(base.html, link.paragraph) : replaceHeading(base.html, link.heading)}]};
      }
      if (phase === 'plan') return {plan: {goal: current.prompt, steps: [
        {id: 'inspect', kind: 'inspect', description: 'Interpret the request and choose its permitted path', dependsOn: []},
        {id: 'test', kind: 'test', description: 'Validate offline static markup', dependsOn: ['inspect']},
        {id: 'preview', kind: 'preview', description: 'Save preview for review', dependsOn: ['test']},
      ]}};
      let metrics;
      if (kind === 'report') {
        const rows = await statement(db, 'SELECT state,count(*) AS total FROM chat_tasks WHERE owner=? AND id<>? GROUP BY state', owner, id).all();
        metrics = Object.fromEntries(rows.results.map(row => [row.state, row.total]));
      }
      const advice = await requestAdvice(env, current, kind);
      const content = renderResult({task:current, kind, advice, metrics});
      return {patches: [{path: 'app/index.html', content}]};
    }};
    const runner = createDevelopmentRunner({model: generator, executor: createStaticSandboxExecutor(), store: guarded});
    const args = {id, projectId, actorId: owner, prompt: current.prompt};
    const outcome = await store.getRun(id, projectId) ? await runner.resume(args) : await runner.start(args);
    await setState(outcome.stage === 'review' ? 'review' : 'blocked');
  } catch (error) {
    if (error?.message === 'run_busy') {
      await setState('queued');
      return true;
    }
    await setState('blocked');
  }
}

export async function chatRoute(request, env, context, headers) {
  const url = new URL(request.url);
  const owner = env.GITHUB_ALLOWED_ID;
  const db = env.ENGINE_DB;
  const reply = (body, status = 200) => Response.json(body, {status, headers});
  const start = id => {
    const work = (async () => {
      for (let tries = 0; tries < 6; tries++) {
        if (!await execute(env, owner, id)) return;
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    })().catch(() => {});
    if (context?.waitUntil) context.waitUntil(work);
    else return work;
  };
  if (!db) return reply({error: 'storage_unavailable'}, 503);
  if (request.method === 'POST' && request.headers.get('Origin') !== url.origin) {
    return reply({error: 'origin_not_allowed'}, 403);
  }
  try {
    if (url.pathname === '/api/chat' && request.method === 'GET') {
      const {results} = await statement(db,
        "SELECT id,prompt,attachment_name,attachment_text,state,created_at,updated_at FROM chat_tasks WHERE owner=? ORDER BY created_at DESC,rowid DESC LIMIT 30",
        owner).all();
      const store = d1RunStore(db);
      const latest = await Promise.all(results.map(async row => {
        const run = await store.getRun(row.id, projectId);
        const {attachment_text, ...visible} = row;
        return {...visible, kind: taskKind(row.prompt), stage: run?.stage ?? null, versionOf: versionLink(row)?.versionOf ?? null};
      }));
      return reply({tasks: latest});
    }
    if (url.pathname === '/api/chat' && request.method === 'POST') {
      let payload;
      try { payload = await boundedJson(request); }
      catch (error) { return reply({error: 'invalid_input'}, error.message === 'input_too_large' ? 413 : 400); }
      const {id, prompt, attachment, allowAi, editOf, restoreOf} = payload ?? {};
      if (!uuid.test(id ?? '') || typeof prompt !== 'string' || !prompt.trim() || prompt.length > 2000) {
        return reply({error: 'invalid_input'}, 400);
      }
      if (restoreOf !== undefined) {
        if (!uuid.test(restoreOf ?? '') || attachment || editOf !== undefined) return reply({error: 'invalid_input'}, 400);
        const base = await internal(db, owner, restoreOf);
        if (base?.state !== 'review' || !await d1RunStore(db).latestArtifact(restoreOf, projectId, 'preview')) return reply({error: 'invalid_base'}, 409);
        await statement(db,
          "INSERT OR IGNORE INTO chat_tasks(id,owner,prompt,attachment_name,attachment_text,allow_ai,state) SELECT ?,?,?,NULL,?,0,'queued' WHERE (SELECT count(*) FROM chat_tasks WHERE owner=? AND created_at/86400=unixepoch()/86400)<12",
          id, owner, prompt.trim(), JSON.stringify({versionOf: restoreOf, restore: true}), owner).run();
        const stored = await internal(db, owner, id);
        if (!stored) return reply({error: 'daily_limit'}, 429);
        if (versionLink(stored)?.versionOf !== restoreOf) return reply({error: 'invalid_input'}, 409);
        await start(id);
        return reply({id}, 202);
      }
      if (editOf !== undefined) {
        const edit = parseEdit(prompt);
        if (!uuid.test(editOf ?? '') || attachment || !edit) return reply({error: edit ? 'invalid_input' : 'unsupported_edit'}, 400);
        const base = await internal(db, owner, editOf);
        if (base?.state !== 'review' || !await d1RunStore(db).latestArtifact(editOf, projectId, 'preview')) return reply({error: 'invalid_base'}, 409);
        await statement(db,
          "INSERT OR IGNORE INTO chat_tasks(id,owner,prompt,attachment_name,attachment_text,allow_ai,state) SELECT ?,?,?,NULL,?,0,'queued' WHERE (SELECT count(*) FROM chat_tasks WHERE owner=? AND created_at/86400=unixepoch()/86400)<12",
          id, owner, prompt.trim(), JSON.stringify({versionOf: editOf, ...edit}), owner).run();
        const stored = await internal(db, owner, id);
        if (!stored) return reply({error: 'daily_limit'}, 429);
        if (versionLink(stored)?.versionOf !== editOf) return reply({error: 'invalid_input'}, 409);
        await start(id);
        return reply({id}, 202);
      }
      if (attachment && (typeof attachment.name !== 'string' || attachment.name.length > 120 ||
        !/\.(txt|md|json|csv)$/i.test(attachment.name) || typeof attachment.text !== 'string' ||
        encoder.encode(attachment.text).byteLength > 4000)) return reply({error: 'invalid_attachment'}, 400);
      await statement(db,
        "INSERT OR IGNORE INTO chat_tasks(id,owner,prompt,attachment_name,attachment_text,allow_ai,state) SELECT ?,?,?,?,?,?,'queued' WHERE (SELECT count(*) FROM chat_tasks WHERE owner=? AND created_at/86400=unixepoch()/86400)<12",
        id, owner, prompt.trim(), attachment?.name ?? null, attachment?.text ?? null, allowAi === true ? 1 : 0, owner).run();
      if (!await internal(db, owner, id)) return reply({error: 'daily_limit'}, 429);
      await start(id);
      return reply({id}, 202);
    }
    const match = /^\/api\/chat\/([^/]+)(?:\/(pause|resume|preview(?:\/inline)?))?$/.exec(url.pathname);
    if (!match || !uuid.test(match[1])) return reply({error: 'not_found'}, 404);
    const [, id, action] = match;
    const task = await internal(db, owner, id);
    if (!task) return reply({error: 'not_found'}, 404);
    const inlinePreview = action === 'preview/inline';
    if (request.method === 'GET' && (!action || action === 'preview' || inlinePreview)) {
      const store = d1RunStore(db);
      if (action === 'preview' || inlinePreview) {
        const preview = task.state === 'review' && await store.latestArtifact(id, projectId, 'preview');
        if (!preview) return reply({error: 'not_found'}, 404);
        return new Response(preview.html, {headers: {...headers, 'Content-Type': 'text/html; charset=utf-8',
          'Content-Security-Policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors " + (inlinePreview ? "'self'" : "'none'"),
          'X-Frame-Options': inlinePreview ? 'SAMEORIGIN' : 'DENY'}});
      }
      const run = await store.getRun(id, projectId);
      const test = await store.latestArtifact(id, projectId, 'test');
      return reply({state: task.state, stage: run?.stage, checks: test?.checks ?? [], versionOf: versionLink(task)?.versionOf ?? null});
    }
    if (request.method === 'POST' && (action === 'pause' || action === 'resume')) {
      const sql = action === 'pause'
        ? "UPDATE chat_tasks SET state='paused',attempt=NULL,updated_at=unixepoch() WHERE owner=? AND id=? AND state IN ('queued','running')"
        : "UPDATE chat_tasks SET state='queued',attempt=NULL,updated_at=unixepoch() WHERE owner=? AND id=? AND (state IN ('paused','queued') OR (state='running' AND updated_at<unixepoch()-120))";
      if ((await statement(db, sql, owner, id).run()).meta.changes !== 1) return reply({error: 'invalid_state'}, 409);
      if (action === 'resume') await start(id);
      return reply({id}, 202);
    }
    return reply({error: 'method_not_allowed'}, 405);
  } catch {
    return reply({error: 'storage_unavailable'}, 503);
  }
}

export function editSummary(prompt, lang) {
  const edit = parseEdit(prompt);
  if (!edit) return {kind: 'none', label: lang === 'ar' ? 'لا تعديل تم اكتشافه' : 'No edit detected'};
  const kind = edit.heading ? 'heading' : edit.paragraph ? 'paragraph' : 'none';
  let label;
  if (kind === 'heading') {
    label = lang === 'ar' ? `تغيير العنوان إلى "${edit.heading}"` : `Change title to "${edit.heading}"`;
  } else if (kind === 'paragraph') {
    label = lang === 'ar' ? `تغيير الفقرة إلى "${edit.paragraph}"` : `Change paragraph to "${edit.paragraph}"`;
  } else {
    label = lang === 'ar' ? 'لا تعديل تم اكتشافه' : 'No edit detected';
  }
  return {kind, label};
}

// Exported utility to profile a prompt
export function promptProfile(prompt, lang) {
  // Ensure prompt is a string; otherwise return zeros
  if (typeof prompt !== 'string') {
    return Object.freeze({ chars: 0, words: 0, arabic: false, label: '' });
  }
  const trimmed = prompt.trim();
  const chars = trimmed.length;
  // Simple word split on whitespace for counting
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  // Detect any Arabic script characters
  const arabic = /[\u0600-\u06FF]/u.test(trimmed);
  // Build a bilingual label: "English (2 words) / العربية (كلمتين)"
  const enLabel = `${lang === 'ar' ? '' : 'English'} (${words} word${words === 1 ? '' : 's'})`;
  const arLabel = `${lang === 'ar' ? '' : 'العربية'} (${words} كلمة${words === 1 ? '' : 'ات'})`;
  const label = lang === 'ar' ? `${arLabel} / ${enLabel}` : `${enLabel} / ${arLabel}`;
  return Object.freeze({ chars, words, arabic, label });
}

// Exported utility to generate a conversation title from a prompt
export function conversationTitle(prompt, lang) {
  // If prompt is not a string, return a bilingual untitled label
  if (typeof prompt !== 'string') {
    return lang === 'ar' ? 'بدون عنوان' : 'Untitled';
  }
  // Trim and collapse whitespace to single spaces
  const collapsed = prompt.trim().replace(/\s+/g, ' ');
  // If the result is empty, also return the untitled label
  if (!collapsed) {
    return lang === 'ar' ? 'بدون عنوان' : 'Untitled';
  }
  // Truncate to 48 characters, adding an ellipsis if longer
  const max = 48;
  if (collapsed.length > max) {
    return collapsed.slice(0, max) + '…';
  }
  return collapsed;
}

export function versionOf(task) {
  return versionLink(task)?.versionOf ?? null;
}

export function promptKindLabel(kind, lang) {
  const map = {
    en: { code: 'Code', design: 'Design', general: 'General', report: 'Report' },
    ar: { code: 'كود', design: 'تصميم', general: 'عام', report: 'تقرير' }
  };
  const lower = String(kind).toLowerCase();
  const labels = map[lang] || map.en;
  return labels[lower] || labels.general;
}

export function isEditPrompt(prompt){
  if(typeof prompt!=='string') return false;
  return !!parseEdit(prompt);
}

export function isVersionTask(task) {
  return !!versionLink(task);
}

export function promptBoard(prompts, lang) {
  if (!Array.isArray(prompts)) return Object.freeze({ total: 0, arabic: 0, edits: 0, label: lang === 'ar' ? 'إجمالي المطالبات' : 'Total prompts' });

  const total = prompts.length;
  const arabic = prompts.filter(p => /[\u0600-\u06FF]/.test(p)).length;
  const edits = prompts.filter(p => editSummary(p, lang).kind !== 'none').length;
  const label = lang === 'ar' ? `إجمالي المطالبات: ${total}` : `Total prompts: ${total}`;

  return Object.freeze({ total, arabic, edits, label });
}

export function promptSummaryBoard(prompts, lang) {
  if (!Array.isArray(prompts)) {
    return Object.freeze({ total: 0, arabic: 0, latin: 0, label: lang === 'ar' ? 'إجمالي المطالبات: 0' : 'Total prompts: 0' });
  }
  const strings = prompts.filter(p => typeof p === 'string');
  const total = strings.length;
  const arabic = strings.filter(p => /[\u0600-\u06FF]/.test(p)).length;
  const latin = strings.filter(p => /[a-zA-Z]/.test(p)).length;
  const label = lang === 'ar' ? `إجمالي المطالبات: ${total}` : `Total prompts: ${total}`;
  return Object.freeze({ total, arabic, latin, label });
}

export function promptLengthBoard(prompts, lang) {
  if (!Array.isArray(prompts)) {
    return Object.freeze({ total: 0, longest: 0, label: lang === 'ar' ? 'إجمالي: 0' : 'Total: 0' });
  }
  const strings = prompts.filter(p => typeof p === 'string');
  const total = strings.length;
  const longest = strings.reduce((max, s) => Math.max(max, s.length), 0);
  const label = lang === 'ar' ? `إجمالي: ${total}` : `Total: ${total}`;
  return Object.freeze({ total, longest, label });
}

export function promptQuestionBoard(prompts, lang) {
  if (!Array.isArray(prompts)) return Object.freeze({ total: 0, questions: 0, percent: null, label: lang === 'ar' ? 'إجمالي: 0' : 'Total: 0' });
  const strings = prompts.filter(p => typeof p === 'string');
  const total = strings.length;
  const questions = strings.filter(p => p.includes('?')).length;
  const percent = total === 0 ? null : Math.round((questions / total) * 100);
  const label = lang === 'ar' ? `إجمالي: ${total}` : `Total: ${total}`;
  return Object.freeze({ total, questions, percent, label });
}

export function promptScriptBoard(prompts, lang) {
  if (!Array.isArray(prompts)) return Object.freeze([]);
  const results = prompts.filter(p => typeof p === 'string').map((p, index) => {
    const hasArabic = /[\u0600-\u06FF]/.test(p);
    const hasLatin = /[a-zA-Z]/.test(p);
    let script = 'none';
    let label = '';
    if (hasArabic && hasLatin) {
      script = 'mixed';
      label = lang === 'ar' ? 'مختلط/Mixed' : 'Mixed/مختلط';
    } else if (hasArabic) {
      script = 'arabic';
      label = lang === 'ar' ? 'عربي' : 'Arabic';
    } else if (hasLatin) {
      script = 'latin';
      label = lang === 'ar' ? 'لاتيني' : 'Latin';
    }
    return Object.freeze({ index, script, label });
  });
  return Object.freeze(results);
}

export function promptEmptyBoard(prompts, lang) {
  if (!Array.isArray(prompts)) {
    return Object.freeze({ total: 0, empty: 0, label: lang === 'ar' ? 'إجمالي: 0، فارغة: 0' : 'Total: 0, Empty: 0' });
  }
  const strings = prompts.filter(p => typeof p === 'string');
  const total = strings.length;
  const empty = strings.filter(p => p.trim().length === 0).length;
  const label = lang === 'ar' ? `إجمالي: ${total}، فارغة: ${empty}` : `Total: ${total}, Empty: ${empty}`;
  return Object.freeze({ total, empty, label });
}

export function promptMixedBoard(prompts, lang) {
  if (!Array.isArray(prompts)) {
    return Object.freeze({ total: 0, mixed: 0, label: lang === 'ar' ? 'مطالبات مختلطة: 0' : 'Mixed prompts: 0' });
  }
  const strings = prompts.filter(p => typeof p === 'string');
  const total = strings.length;
  const mixed = strings.filter(p => /[\u0600-\u06FF]/.test(p) && /[a-zA-Z]/.test(p)).length;
  const label = lang === 'ar' ? `مطالبات مختلطة: ${mixed}` : `Mixed prompts: ${mixed}`;
  return Object.freeze({ total, mixed, label });
}

export function promptEditBoard(prompts, lang) {
  if (!Array.isArray(prompts)) return Object.freeze([]);
  return Object.freeze(prompts.map((p, i) => {
    const s = editSummary(p, lang);
    return Object.freeze({ index: i, kind: s.kind, label: s.label });
  }));
}

export function promptLongBoard(prompts, lang) {
  if (!Array.isArray(prompts)) {
    return Object.freeze({ total: 0, long: 0, label: lang === 'ar' ? 'المطالَبات الطويلة: 0 من 0' : 'Long prompts: 0 of 0' });
  }
  const strings = prompts.filter(p => typeof p === 'string');
  const total = strings.length;
  const long = strings.filter(p => p.trim().length >= 80).length;
  const label = lang === 'ar' ? `المطالَبات الطويلة: ${long} من ${total}` : `Long prompts: ${long} of ${total}`;
  return Object.freeze({ total, long, label });
}

export function promptShortBoard(prompts, lang) {
  if (!Array.isArray(prompts)) {
    return Object.freeze({ total: 0, short: 0, label: lang === 'ar' ? 'إجمالي المطالبات: 0' : 'Total prompts: 0' });
  }
  const strings = prompts.filter(p => typeof p === 'string');
  const total = strings.length;
  const short = strings.filter(p => p.trim().length < 20).length;
  const label = lang === 'ar' ? `إجمالي المطالبات: ${total}` : `Total prompts: ${total}`;
  return Object.freeze({ total, short, label });
}

export function promptLatinBoard(prompts, lang) {
  if (!Array.isArray(prompts)) return Object.freeze({ total: 0, latin: 0, percent: null, label: lang === 'ar' ? 'إجمالي: 0، لاتينية: 0' : 'Total: 0, Latin: 0' });
  const strings = prompts.filter(p => typeof p === 'string');
  const total = strings.length;
  const latin = strings.filter(p => /[a-zA-Z]/.test(p) && !/[\u0600-\u06FF]/.test(p)).length;
  const percent = total === 0 ? null : Math.round((latin / total) * 100);
  const label = lang === 'ar' ? `إجمالي: ${total}، لاتينية: ${latin}` : `Total: ${total}, Latin: ${latin}`;
  return Object.freeze({ total, latin, percent, label });
}

export function promptEmptyCountBoard(prompts, lang) {
  if (!Array.isArray(prompts)) {
    return Object.freeze({ total: 0, empty: 0, label: lang === 'ar' ? 'إجمالي المطالبات: 0' : 'Total prompts: 0' });
  }
  const strings = prompts.filter(p => typeof p === 'string');
  const total = strings.length;
  const empty = strings.filter(p => p.trim().length === 0).length;
  const label = lang === 'ar' ? `إجمالي المطالبات: ${total}` : `Total prompts: ${total}`;
  return Object.freeze({ total, empty, label });
}
