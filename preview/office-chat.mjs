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
  if (!env.ENGINE_DB || !env.OPENROUTER_API_KEY) return reply({error: 'model_unavailable'}, 503);
  try {
    // Same allowance as the existing owner-chat route; not an extra daily pool.
    const permit = await env.ENGINE_DB.prepare(
      "INSERT INTO ai_daily_budget(provider,day,requests,units) VALUES ('openrouter-chat',CAST(unixepoch()/86400 AS INTEGER),1,2048) ON CONFLICT(provider,day) DO UPDATE SET requests=requests+1,units=units+2048 WHERE requests<5 AND units+2048<=10240",
    ).run();
    if (permit.meta.changes !== 1) return reply({error: 'daily_limit'}, 429);
    const instruction = [
      'You are an AI adviser for BADP in the following role, not a human or a running worker.',
      'Reply in ' + (lang === 'ar' ? 'Arabic' : 'English') + '. Stay within your specialty. No tools. Do not claim you executed, tested, deployed, hired, or approved anything.',
      'You cannot see live work logs. If asked about actual status, direct the owner to the evidence shown beside the chat.',
      'Role: ' + (lang === 'ar' ? role.titleAr : role.title),
      'Charter: ' + (lang === 'ar' ? role.charterAr : role.charter),
      'Authority: ' + profile.authority[lang],
      'Inputs: ' + profile.inputs[lang] + '. Outputs: ' + profile.outputs[lang],
    ].join('\n');
    const res = await fetcher('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(8000),
      headers: {Authorization: 'Bearer ' + env.OPENROUTER_API_KEY, 'Content-Type': 'application/json'},
      body: JSON.stringify({model: 'openrouter/free', max_tokens: 300,
        provider: {max_price: {prompt: 0, completion: 0, request: 0}, data_collection: 'deny'},
        messages: [{role: 'system', content: instruction},
          ...history.map(({role, content}) => ({role, content})), {role: 'user', content: message.trim()}]}),
    });
    if (!res.ok) return reply({error: 'model_unavailable'}, 503);
    const data = await res.json();
    const answer = data.choices?.[0]?.message?.content;
    if (data.usage?.cost !== 0 || !validText(answer)) return reply({error: 'model_unavailable'}, 503);
    return reply({roleId, reply: answer.trim()});
  } catch {
    return reply({error: 'model_unavailable'}, 503);
  }
}
