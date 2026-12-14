import {boundedJson} from './chat.mjs';
import {officeRoster} from './office-roster.mjs';
import {roleProfiles} from './office-roles.mjs';

const secretLike = /(?:BEGIN [A-Z ]*PRIVATE KEY|github_pat_|gh[pousr]_|sk-(?:or-|proj-)?|gsk_|Bearer\s+\S+|(?:password|api[_ -]?key|secret|كلمة المرور)\s*[:=])/iu;
function validText(value) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 1200;
}

// Called only after owner authentication by the Worker. Role chat cannot invoke tools
// or delegate writes. Live work stays in /api/office and is not sent to a provider.
export async function officeChatRoute(request, env, headers, fetcher = (...args) => fetch(...args)) {
  const reply = (data, status = 200) => Response.json(data, {headers, status});
  if (request.method !== 'POST') return reply({error: 'method_not_allowed'}, 405);
  if (request.headers.get('Origin') !== new URL(request.url).origin) return reply({error: 'origin_not_allowed'}, 403);
  let body;
  try { body = await boundedJson(request); }
  catch (e) { return reply({error: 'invalid_input'}, e.message === 'input_too_large' ? 413 : 400); }
  const {roleId, message, history = [], lang = 'en'} = body ?? {};
  if (!validText(message) || !['en', 'ar'].includes(lang) || !Array.isArray(history) || history.length > 4 ||
      history.some(turn => !['user', 'assistant'].includes(turn?.role) || !validText(turn.content))) {
    return reply({error: 'invalid_input'}, 400);
  }
  if (new TextEncoder().encode([message, ...history.map(turn => turn.content)].join(' ')).byteLength > 3500) {
    return reply({error: 'invalid_input'}, 413);
  }
  const role = officeRoster.find(item => item.id === roleId);
  const profile = roleProfiles.find(item => item.id === roleId);
  if (!role || !profile) return reply({error: 'role_not_found'}, 404);
  if ([message, ...history.map(turn => turn.content)].some(value => secretLike.test(value))) {
    return reply({error: 'sensitive_input'}, 400);
  }
  if (!env.ENGINE_DB || (!env.OPENROUTER_API_KEY && !env.AI)) return reply({error: 'model_unavailable'}, 503);
  const instruction = [
    'You are an AI adviser for BADP in the following role, not a human or a running worker.',
    'Reply in ' + (lang === 'ar' ? 'Arabic' : 'English') + '. Stay within your specialty. No tools. Do not claim you executed, tested, deployed, hired, or approved anything.',
    'You cannot see live work logs. If asked about actual status, direct the owner to the evidence shown beside the chat.',
    'Role: ' + (lang === 'ar' ? role.titleAr : role.title),
    'Charter: ' + (lang === 'ar' ? role.charterAr : role.charter),
    'Authority: ' + profile.authority[lang],
    'Inputs: ' + profile.inputs[lang] + '. Outputs: ' + profile.outputs[lang],
  ].join('\n');
  const messages = [{role: 'system', content: instruction},
    ...history.map(({role, content}) => ({role, content})), {role: 'user', content: message.trim()}];
  // Free routes in order. Each spends only its own daily allowance, so one
  // provider's outage, slowness or spent quota no longer silences role chat.
  let limited = 0, available = 0;
  for (const route of [openRouterFree, workersAi]) {
    const result = await route(env, messages, fetcher).catch(() => ({failed: true}));
    if (result.reply) return reply({roleId, reply: result.reply, provider: result.provider});
    if (!result.skipped) available++;
    if (result.limited) limited++;
  }
  return available && limited === available ? reply({error: 'daily_limit'}, 429) : reply({error: 'model_unavailable'}, 503);
}

// One permit per attempt from a provider's own row of ai_daily_budget.
async function permit(env, provider, requests, units) {
  const row = await env.ENGINE_DB.prepare(
    "INSERT INTO ai_daily_budget(provider,day,requests,units) VALUES ('" + provider + "',CAST(unixepoch()/86400 AS INTEGER),1,2048) ON CONFLICT(provider,day) DO UPDATE SET requests=requests+1,units=units+2048 WHERE requests<" + requests + ' AND units+2048<=' + units,
  ).run();
  return row.meta.changes === 1;
}

// OpenRouter's zero-price router. Shares the owner-chat allowance (5 a day);
// the reply is used only when OpenRouter reports a cost of exactly 0.
async function openRouterFree(env, messages, fetcher) {
  if (!env.OPENROUTER_API_KEY) return {skipped: true};
  if (!await permit(env, 'openrouter-chat', 5, 10240)) return {limited: true};
  const res = await fetcher('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(20000),
    headers: {Authorization: 'Bearer ' + env.OPENROUTER_API_KEY, 'Content-Type': 'application/json'},
    body: JSON.stringify({model: 'openrouter/free', max_tokens: 300, usage: {include: true},
      provider: {max_price: {prompt: 0, completion: 0, request: 0}, data_collection: 'deny'}, messages}),
  });
  if (!res.ok) return {failed: true};
  const data = await res.json();
  const answer = data.choices?.[0]?.message?.content;
  return data.usage?.cost === 0 && validText(answer) ? {reply: answer.trim(), provider: 'openrouter-free'} : {failed: true};
}

// Cloudflare Workers AI through the Worker's own AI binding: no API key leaves
// GitHub. Capped at 10 short replies a day, a small slice of the free daily
// Neuron allocation the team already budgets for; a quota error is a failure,
// never a reason to pay. https://developers.cloudflare.com/workers-ai/platform/pricing/
async function workersAi(env, messages) {
  if (!env.AI?.run) return {skipped: true};
  if (!await permit(env, 'workers-ai-chat', 10, 20480)) return {limited: true};
  let timer;
  const out = await Promise.race([
    env.AI.run('@cf/google/gemma-4-26b-a4b-it', {messages, max_tokens: 300, temperature: 0.3}),
    new Promise((_, reject) => { timer = setTimeout(() => reject(Error('timeout')), 25000); }),
  ]).finally(() => clearTimeout(timer));
  const answer = typeof out?.response === 'string' ? out.response : out?.choices?.[0]?.message?.content;
  return validText(answer) ? {reply: answer.trim(), provider: 'workers-ai'} : {failed: true};
}
