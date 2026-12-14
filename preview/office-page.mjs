import {officeTeams} from './office-roster.mjs';

// The BADP virtual office: the 41 roster roles drawn as colleagues at desks.
// Original look, inline SVG and CSS only (no external assets, no game engine),
// so it fits the dashboard's CSP: script-src 'self', no img/font sources.
function client() {
  const root = document.documentElement;
  const ar = root.lang === 'ar';
  const t = (english, arabic) => ar ? arabic : english;
  const $ = id => document.getElementById(id);
  const teams = JSON.parse($('office-teams').textContent);
  const themes = ['system','light','dark'];
  const themeControl = $('office-theme');
  const applyTheme = v => { if (v === 'system') delete root.dataset.theme; else root.dataset.theme = v; };
  let saved; try { saved = localStorage.getItem('badp-dashboard-theme'); } catch {}
  themeControl.value = themes.includes(saved) ? saved : (root.dataset.theme ?? 'system');
  applyTheme(themeControl.value);
  themeControl.addEventListener('change', () => {
    if (!themes.includes(themeControl.value)) return;
    applyTheme(themeControl.value);
    try { localStorage.setItem('badp-dashboard-theme', themeControl.value); } catch {}
  });

  const statusLabel = {needs_you:t('Needs you','يحتاجك'), working:t('Working','يعمل الآن'), next:t('Up next','التالي'),
    break:t('Quota break','استراحة الحصة'), blocked:t('Stuck','تعثّر'), paused:t('Paused','متوقف'), idle:t('Available','متفرغ'), training:t('In qualification','قيد التأهيل')};
  const phaseLabel = {qualify:t('qualification','التأهيل'), research:t('research','البحث'), plan:t('planning','التخطيط'), advise:t('advice','المشورة'),
    test:t('writing the locked test','كتابة الاختبار المقفل'), implement:t('implementation','التنفيذ'), verify:t('verification','التحقق'), review:t('review','المراجعة')};
  const stateLabel = {running:t('in progress','جارٍ'), done:t('done','تم'), failed:t('stuck','تعثّر'), needs_owner:t('waiting for you','ينتظرك')};
  const svgNS = 'http://www.w3.org/2000/svg';
  const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };
  const s = (tag, attrs) => { const n = document.createElementNS(svgNS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
  const hash = id => { let h = 2166136261; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const skins = ['#f1c7a3','#d9a077','#b97a50','#8d5a3b','#f5d6bf','#a86b45'];
  const hairs = ['#2b1d14','#5b3a22','#1f2937','#9a5b2f','#d6b370','#6b7280','#7c2d12'];
  const fmt = n => new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US').format(n);
  const when = sec => new Intl.DateTimeFormat(ar ? 'ar-EG' : 'en-US', {hour:'2-digit', minute:'2-digit', day:'numeric', month:'short'}).format(new Date(sec * 1000));
  const roleName = c => ar ? c.titleAr : c.title;

  // Each colleague is generated from the role id: shirt in the team colour,
  // skin, hair and style from a stable hash. Deterministic roles get a visor.
  function avatar(c, big) {
    const h = hash(c.id), team = teams.find(x => x.id === c.team);
    const svg = s('svg', {viewBox:'0 0 80 84', class: big ? 'avatar big' : 'avatar', 'aria-hidden':'true'});
    svg.append(s('rect', {x:20, y:20, width:40, height:40, rx:10, class:'chair'}));
    svg.append(s('path', {d:'M18 66 Q18 42 40 42 Q62 42 62 66 Z', fill: team?.color ?? '#64748b'}));
    svg.append(s('rect', {x:35, y:38, width:10, height:7, fill: skins[h % skins.length]}));
    svg.append(s('circle', {cx:40, cy:28, r:13, fill: skins[h % skins.length]}));
    const hair = hairs[(h >> 3) % hairs.length], style = (h >> 6) % 4;
    if (style === 0) svg.append(s('path', {d:'M27 27 Q27 13 40 13 Q53 13 53 27 Q47 19 40 20 Q33 19 27 27 Z', fill: hair}));
    else if (style === 1) svg.append(s('path', {d:'M26 30 Q25 12 40 12 Q55 12 54 30 L54 40 Q50 30 50 24 Q40 22 30 24 Q30 30 26 40 Z', fill: hair}));
    else if (style === 2) svg.append(s('circle', {cx:40, cy:17, r:8, fill: hair}), s('path', {d:'M27 26 Q28 15 40 15 Q52 15 53 26 Q46 20 40 21 Q34 20 27 26 Z', fill: hair}));
    else svg.append(s('path', {d:'M27 25 Q30 14 40 14 Q50 14 53 25 Z', fill: hair}));
    if (c.execution === 'deterministic') {
      svg.append(s('rect', {x:29, y:24, width:22, height:7, rx:3.5, class:'visor'}));
      svg.append(s('line', {x1:40, y1:15, x2:40, y2:6, class:'antenna'}), s('circle', {cx:40, cy:5, r:2.5, class:'antenna-tip'}));
    } else {
      svg.append(s('circle', {cx:35, cy:29, r:1.7, class:'eye'}), s('circle', {cx:45, cy:29, r:1.7, class:'eye'}));
      if ((h >> 9) % 3 === 0) svg.append(s('rect', {x:31, y:26, width:8, height:6, rx:2, class:'glasses'}), s('rect', {x:41, y:26, width:8, height:6, rx:2, class:'glasses'}));
    }
    svg.append(s('path', {d:'M36 34 Q40 37 44 34', class:'mouth'}));
    svg.append(s('rect', {x:6, y:58, width:68, height:12, rx:3, class:'desk-top'}));
    svg.append(s('rect', {x:10, y:70, width:4, height:12, class:'desk-leg'}), s('rect', {x:66, y:70, width:4, height:12, class:'desk-leg'}));
    svg.append(s('path', {d:'M28 58 L31 47 L49 47 L52 58 Z', class:'laptop'}), s('rect', {x:33, y:49, width:14, height:7, rx:1, class:'screen'}));
    const cup = s('g', {class:'cup'});
    cup.append(s('rect', {x:58, y:50, width:8, height:8, rx:2}), s('path', {d:'M66 52 q4 0 4 3 q0 3 -4 3', fill:'none'}), s('path', {d:'M60 47 q1 -3 0 -5 M63 47 q1 -3 0 -5', class:'steam'}));
    svg.append(cup);
    return svg;
  }

  function bubbleText(c) {
    const last = c.last;
    if (c.status === 'needs_you') return c.note === 'needs_scope' ? t(fmt(c.needsScope)+' request(s) need scope', fmt(c.needsScope)+' طلب يحتاج تحديد نطاق') : (last?.summary ?? statusLabel.needs_you);
    if (c.status === 'working') return last?.task ?? phaseLabel[last?.phase] ?? '';
    if (c.status === 'next') return t('Starts after the current step','يبدأ بعد الخطوة الحالية');
    if (c.status === 'blocked') return last?.summary ?? statusLabel.blocked;
    return null;
  }

  let state = null, openId = null, lastFocus = null;
  function render() {
    const floor = $('floor');
    floor.replaceChildren();
    for (const team of teams) {
      const members = state.colleagues.filter(c => c.team === team.id);
      const zone = el('section', 'zone');
      zone.style.setProperty('--team', team.color);
      zone.setAttribute('aria-label', ar ? team.ar : team.en);
      zone.append(el('h2', 'zone-name', ar ? team.ar : team.en));
      const desks = el('div', 'desks');
      for (const c of members) {
        const desk = el('button', 'desk s-' + c.status);
        desk.type = 'button';
        desk.dataset.id = c.id;
        desk.setAttribute('aria-label', roleName(c) + ' · ' + statusLabel[c.status]);
        const stand = el('span', 'stand');
        const bubble = bubbleText(c);
        if (bubble) {
          const b = el('span', 'bubble');
          b.append(el('b', null, statusLabel[c.status]), el('span', null, bubble));
          stand.append(b);
        }
        if (c.status === 'needs_you') stand.append(el('span', 'alert', '!'));
        stand.append(avatar(c, false), el('span', 'name', roleName(c)));
        if (c.status === 'training') stand.append(el('span', 'tag', t('Wave ','الموجة ') + fmt(c.wave)));
        desk.append(stand);
        desk.addEventListener('click', () => openDetail(c.id, desk));
        desks.append(desk);
      }
      zone.append(desks);
      floor.append(zone);
    }
    const st = state.stats;
    $('hud-needs').textContent = fmt(st.needsYou);
    $('hud-working').textContent = fmt(st.working);
    $('hud-qualified').textContent = fmt(st.qualified) + ' / ' + fmt(st.roles);
    $('hud-verified').textContent = fmt(st.verifiedTasks);
    $('hud-merged').textContent = fmt(st.mergedTasks);
    $('hud-needs-chip').classList.toggle('hot', st.needsYou > 0);
    $('office-paused').hidden = !state.paused;
    const quota = $('quota');
    quota.replaceChildren();
    for (const q of state.quota) {
      const row = el('li');
      const pct = Math.min(100, Math.round(Math.max(q.tokens / q.tokenCap, q.requests / q.requestCap) * 100));
      row.append(el('span', 'q-name', q.model.replace('openai/', '')), el('span', 'q-num', fmt(q.requests) + ' / ' + fmt(q.requestCap) + t(' requests',' طلب')));
      const bar = el('span', 'bar' + (q.exhausted ? ' full' : ''));
      const fill = el('span');
      fill.style.inlineSize = pct + '%';
      bar.append(fill);
      row.append(bar);
      quota.append(row);
    }
    const feed = $('feed');
    feed.replaceChildren();
    for (const a of state.feed) feed.append(feedItem(a));
    $('feed-empty').hidden = state.feed.length > 0;
    $('updated').textContent = t('Updated ','آخر تحديث ') + new Intl.DateTimeFormat(ar ? 'ar-EG' : 'en-US', {timeStyle:'medium'}).format(new Date(state.generatedAt));
    if (openId) fillDetail(openId);
  }

  function feedItem(a) {
    const c = state.colleagues.find(x => x.id === a.role_id);
    const li = el('li', 'f-' + a.state);
    li.append(el('time', null, when(a.started_at)));
    const line = el('span');
    line.append(el('b', null, c ? roleName(c) : a.role_id), document.createTextNode(' · ' + (phaseLabel[a.phase] ?? a.phase) + ' · ' + (stateLabel[a.state] ?? a.state)));
    li.append(line);
    if (a.task || a.summary) li.append(el('small', null, [a.task, a.summary].filter(Boolean).join(' — ')));
    return li;
  }

  function fillDetail(id) {
    const c = state.colleagues.find(x => x.id === id);
    if (!c) return;
    const team = teams.find(x => x.id === c.team);
    const body = $('detail-body');
    body.replaceChildren();
    const head = el('div', 'detail-head');
    head.append(avatar(c, true));
    const names = el('div');
    names.append(el('h2', null, roleName(c)), el('p', 'muted', (ar ? c.title : c.titleAr) + ' · ' + (ar ? team.ar : team.en)));
    head.append(names);
    body.append(head);
    const facts = el('dl', 'facts');
    const fact = (k, v) => facts.append(el('dt', null, k), el('dd', null, v));
    fact(t('Status','الحالة'), statusLabel[c.status]);
    fact(t('Wave','الموجة'), fmt(c.wave));
    fact(t('Works with','يعمل بـ'), c.execution === 'model' ? t('Free model routes, rotated','نماذج مجانية بالتناوب') : t('Deterministic checks, no model','فحوص حتمية بلا نموذج'));
    fact(t('Qualified','مؤهَّل'), c.qualified ? t('Yes','نعم') : t('Not yet','ليس بعد'));
    body.append(facts, el('p', null, ar ? c.charterAr : c.charter));
    if (c.status === 'needs_you') {
      const ask = el('p', 'ask');
      ask.textContent = c.note === 'needs_scope'
        ? t('Open the dashboard and add scope to the waiting requests.','افتح لوحة التحكم وحدّد نطاق الطلبات المنتظرة.')
        : c.last?.phase === 'qualify'
          ? t('Passed qualification. Add this role to BADP_QUALIFIED_ROLES to admit it.','اجتاز التأهيل. أضف هذا الدور إلى BADP_QUALIFIED_ROLES لقبوله.')
          : t('Waiting for your decision.','ينتظر قرارك.');
      body.append(ask);
    }
    const mine = state.feed.filter(a => a.role_id === c.id).slice(0, 5);
    body.append(el('h3', null, t('Recent work','آخر الأعمال')));
    if (!mine.length) body.append(el('p', 'muted', t('No recorded work yet.','لا يوجد عمل مسجل بعد.')));
    else { const list = el('ul', 'feed'); for (const a of mine) { const li = feedItem(a); if (a.route) li.append(el('small', null, a.route + (a.tokens ? ' · ' + fmt(a.tokens) + t(' tokens',' رمز') : ''))); list.append(li); } body.append(list); }
  }
  function openDetail(id, from) {
    openId = id; lastFocus = from;
    fillDetail(id);
    $('detail').hidden = false;
    $('detail-close').focus();
  }
  function closeDetail() {
    openId = null;
    $('detail').hidden = true;
    lastFocus?.isConnected ? lastFocus.focus() : document.querySelector('.desk[data-id="'+CSS.escape(lastFocus?.dataset.id ?? '')+'"]')?.focus();
  }
  $('detail-close').addEventListener('click', closeDetail);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && openId) closeDetail(); });

  async function load() {
    try {
      const r = await fetch('/api/office', {headers:{accept:'application/json'}});
      if (r.status === 401) { location.assign('/'); return; }
      if (!r.ok) throw Error('office_unavailable');
      state = await r.json();
      $('office-error').hidden = true;
      render();
    } catch {
      $('office-error').hidden = false;
    }
  }
  load();
  setInterval(() => { if (!document.hidden) load(); }, 10000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
}

export function officePage(lang) {
  const ar = lang === 'ar';
  const t = (english, arabic) => ar ? arabic : english;
  const teams = JSON.stringify(officeTeams).replace(/</g, '\\u003c');
  return `<!doctype html><html lang="${lang}" dir="${ar ? 'rtl' : 'ltr'}"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>BADP · ${t('Office','المكتب')}</title>
<style>
:root{color-scheme:dark;--bg:#101726;--surface:#151f30;--raised:#1c283c;--line:#384a62;--ink:#f1f5fb;--muted:#afbdd0;--accent:#a9def6;--floor:#2a3448;--floor2:#313c52;--wall:#1b2436;--window:#0b1530;--desk:#a07a55;--alert:#fb923c;--work:#4ade80;--next:#c4b5fd;--glow:#fde68a}
@media(prefers-color-scheme:light){:root{color-scheme:light;--bg:#eef2f7;--surface:#fff;--raised:#f4f7fb;--line:#c9d4e0;--ink:#192638;--muted:#475a71;--accent:#17547b;--floor:#e9dcc8;--floor2:#e2d3bc;--wall:#dfe8e4;--window:#9fd3f5;--desk:#c9a27a;--alert:#c2410c;--work:#15803d;--next:#6d28d9;--glow:#fef9c3}}
[data-theme=light]{color-scheme:light;--bg:#eef2f7;--surface:#fff;--raised:#f4f7fb;--line:#c9d4e0;--ink:#192638;--muted:#475a71;--accent:#17547b;--floor:#e9dcc8;--floor2:#e2d3bc;--wall:#dfe8e4;--window:#9fd3f5;--desk:#c9a27a;--alert:#c2410c;--work:#15803d;--next:#6d28d9;--glow:#fef9c3}
[data-theme=dark]{color-scheme:dark;--bg:#101726;--surface:#151f30;--raised:#1c283c;--line:#384a62;--ink:#f1f5fb;--muted:#afbdd0;--accent:#a9def6;--floor:#2a3448;--floor2:#313c52;--wall:#1b2436;--window:#0b1530;--desk:#a07a55;--alert:#fb923c;--work:#4ade80;--next:#c4b5fd;--glow:#fde68a}
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;background:var(--bg);color:var(--ink);font:1rem/1.5 system-ui,sans-serif}
a{color:var(--accent)}
:is(a,button,select):focus-visible{outline:2px solid var(--accent);outline-offset:3px}
button,select{font:inherit;color:inherit;background:var(--raised);border:1px solid var(--line);border-radius:10px;padding:.45rem .7rem;min-height:44px}
.top{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid var(--line);background:var(--surface);position:sticky;top:0;z-index:20}
.brand{display:flex;gap:10px;align-items:center}.brand-mark{display:grid;place-items:center;width:36px;height:36px;border-radius:10px;background:var(--accent);color:var(--bg);font-weight:800}
.brand h1{font-size:1.1rem;margin:0}.brand p{margin:0;color:var(--muted);font-size:.8rem}
nav{display:flex;flex-wrap:wrap;gap:8px;align-items:center}nav a{display:inline-flex;align-items:center;min-height:44px;padding:0 .7rem;border:1px solid var(--line);border-radius:10px;text-decoration:none;color:var(--ink)}
.hud{display:flex;gap:8px;overflow-x:auto;padding:10px 16px;scrollbar-width:thin}
.chip{flex:0 0 auto;display:grid;min-width:92px;padding:8px 12px;border-radius:14px;background:var(--surface);border:1px solid var(--line)}
.chip b{font-size:1.25rem}.chip span{font-size:.75rem;color:var(--muted)}
.chip.hot{border-color:var(--alert);box-shadow:0 0 0 2px color-mix(in srgb,var(--alert) 35%,transparent)}.chip.hot b{color:var(--alert)}
.banner{margin:0 16px 8px;padding:10px 14px;border-radius:12px;border:1px solid var(--line);background:var(--raised)}
.layout{display:grid;gap:16px;padding:0 16px 24px}
.room{position:relative;border-radius:22px;overflow:hidden;background:var(--wall);border:1px solid var(--line)}
.wall{display:flex;gap:16px;align-items:center;padding:14px 16px;background:linear-gradient(var(--wall),color-mix(in srgb,var(--wall) 80%,var(--floor)))}
.window{width:72px;height:40px;border-radius:8px;background:var(--window);border:4px solid color-mix(in srgb,var(--wall) 60%,#fff);position:relative;overflow:hidden}
.window::after{content:"";position:absolute;inset:6px auto auto 10px;width:12px;height:12px;border-radius:50%;background:var(--glow);box-shadow:30px 10px 0 -4px var(--glow)}
.sign{padding:6px 14px;border-radius:10px;background:#0b1220;color:#e2e8f0;font-weight:800;letter-spacing:.04em;box-shadow:0 0 14px color-mix(in srgb,var(--accent) 45%,transparent)}
.sign small{display:block;font-weight:400;font-size:.7rem;color:#94a3b8;letter-spacing:0}
.stage{padding:12px}
.floor{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr));background:repeating-conic-gradient(var(--floor) 0 25%,var(--floor2) 0 50%) 0 0/48px 48px;border-radius:16px;padding:12px}
.zone{border-radius:16px;padding:8px;background:color-mix(in srgb,var(--team) 12%,transparent);border:2px solid color-mix(in srgb,var(--team) 45%,transparent)}
.zone-name{margin:0 0 4px;font-size:.8rem;color:var(--ink);display:inline-block;padding:2px 10px;border-radius:999px;background:color-mix(in srgb,var(--team) 30%,var(--surface))}
.desks{display:flex;flex-wrap:wrap;gap:4px}
.desk{all:unset;cursor:pointer;display:block;width:84px;border-radius:12px;padding:4px 2px;text-align:center;position:relative}
.desk:focus-visible{outline:2px solid var(--accent)}.desk:hover{background:color-mix(in srgb,var(--team) 14%,transparent)}
.stand{display:grid;justify-items:center;position:relative;padding-top:4px}
.avatar{width:54px;height:58px;display:block}.avatar.big{width:84px;height:88px;flex:0 0 auto}
.chair{fill:#334155}.eye,.mouth{stroke:#1f2937;fill:#1f2937}.mouth{fill:none;stroke-width:1.5;stroke-linecap:round}
.glasses{fill:none;stroke:#111827;stroke-width:1.2}.visor{fill:#22d3ee;opacity:.9}.antenna{stroke:#94a3b8;stroke-width:2}.antenna-tip{fill:#22d3ee}
.desk-top{fill:var(--desk)}.desk-leg{fill:color-mix(in srgb,var(--desk) 70%,#000)}.laptop{fill:#475569}.screen{fill:#0f172a}
.cup{display:none;fill:#f8fafc;stroke:#64748b;stroke-width:1}.cup .steam{fill:none;stroke:#94a3b8}
.name{font-size:.7rem;line-height:1.25;max-width:82px;color:var(--ink)}
.tag{font-size:.65rem;color:var(--muted)}
.bubble{pointer-events:none;position:absolute;bottom:calc(100% - 6px);inset-inline-start:50%;transform:translateX(-50%);z-index:3;width:max-content;max-width:150px;padding:4px 8px;border-radius:10px;background:var(--surface);border:1px solid var(--line);font-size:.68rem;line-height:1.3;box-shadow:0 4px 12px #0004;text-align:start}
[dir=rtl] .bubble{transform:translateX(50%)}
.bubble b{display:block;font-size:.62rem;letter-spacing:.03em}.bubble span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.alert{pointer-events:none;position:absolute;top:18px;inset-inline-end:6px;z-index:2;display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:var(--alert);color:#fff;font-weight:900;font-size:.8rem;animation:pulse 1.4s infinite}
.s-needs_you .bubble{border-color:var(--alert)}.s-needs_you .bubble b{color:var(--alert)}
.s-working .bubble b{color:var(--work)}.s-working .screen{fill:var(--work);animation:flicker 1.2s infinite}.s-working .avatar{animation:typing .6s infinite alternate}
.s-working .eye{transform:translateY(1.5px)}
.s-next .bubble b{color:var(--next)}.s-next .bubble{border-style:dashed}
.s-break .cup{display:inline}.s-blocked .bubble b{color:#f87171}
.s-paused,.s-training{opacity:.55}.s-training .avatar{filter:grayscale(1)}.s-training .desk-top{fill:transparent;stroke:var(--muted);stroke-dasharray:3 3}
.s-idle .screen{fill:#1e293b}
@keyframes pulse{50%{transform:scale(1.18)}}@keyframes typing{to{transform:translateY(1px)}}@keyframes flicker{50%{opacity:.7}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}}
aside.panel{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:12px 14px}
aside.panel h2{font-size:1rem;margin:4px 0 8px}
.feed{list-style:none;margin:0;padding:0;display:grid;gap:8px;max-height:420px;overflow:auto}
.feed li{display:grid;gap:2px;padding-inline-start:10px;border-inline-start:3px solid var(--line);font-size:.82rem}
.feed li.f-running{border-color:var(--work)}.feed li.f-needs_owner{border-color:var(--alert)}.feed li.f-failed{border-color:#f87171}
.feed time,.feed small,.muted{color:var(--muted);font-size:.75rem}
.quota{list-style:none;margin:0 0 12px;padding:0;display:grid;gap:8px;font-size:.78rem}
.quota li{display:grid;grid-template-columns:1fr auto;gap:2px 8px}.bar{grid-column:1/-1;height:6px;border-radius:9px;background:var(--raised);overflow:hidden}
.bar span{display:block;height:100%;background:var(--accent)}.bar.full span{background:var(--alert)}
#detail{position:fixed;inset:auto 0 0 0;z-index:40;max-height:85vh;overflow:auto;background:var(--surface);border-top:1px solid var(--line);border-radius:20px 20px 0 0;padding:14px 16px 24px;box-shadow:0 -12px 40px #0007}
.detail-head{display:flex;gap:12px;align-items:center}.detail-head h2{margin:0;font-size:1.15rem}.detail-head p{margin:2px 0 0}
.facts{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;font-size:.88rem}.facts dt{color:var(--muted)}.facts dd{margin:0}
.ask{padding:10px 12px;border-radius:12px;border:1px solid var(--alert);font-weight:600}
#detail-close{float:inline-end}
@media(min-width:1000px){
 .layout{grid-template-columns:minmax(0,1fr) 320px;align-items:start}
 .stage{perspective:1800px;padding:8px 8px 40px}
 .floor{grid-template-columns:repeat(4,1fr);transform:rotateX(52deg) rotateZ(-38deg) scale(.68);transform-origin:50% 45%;transform-style:preserve-3d;margin:-170px -80px -230px;box-shadow:0 40px 60px #0005}
 [dir=rtl] .floor{transform:rotateX(52deg) rotateZ(38deg) scale(.68)}
 .zone,.desks,.desk{transform-style:preserve-3d}
 .stand{transform:rotateZ(38deg) rotateX(-52deg) scale(1.25);transform-origin:50% 100%}
 [dir=rtl] .stand{transform:rotateZ(-38deg) rotateX(-52deg) scale(1.25)}
 #detail{inset:0 0 0 auto;inline-size:380px;max-height:none;border-radius:0;border-top:0;border-inline-start:1px solid var(--line)}
 [dir=rtl] #detail{inset:0 auto 0 0}
}
</style>
<header class="top"><div class="brand"><span class="brand-mark" aria-hidden="true">B</span><div><h1>${t('BADP Office','مكتب BADP')}</h1><p>${t('The BADP agent team as colleagues, from live records','فريق وكلاء BADP كزملاء، من السجلات الحية')}</p></div></div>
<nav aria-label="${t('Office navigation','التنقل في المكتب')}"><a href="/dashboard?lang=${lang}">${t('Dashboard','لوحة التحكم')}</a><a href="?lang=${ar ? 'en' : 'ar'}">${ar ? 'English' : 'العربية'}</a>
<label class="muted" for="office-theme">${t('Day / night','نهار / ليل')}</label><select id="office-theme"><option value="system">${t('System','النظام')}</option><option value="light">${t('Day','نهار')}</option><option value="dark">${t('Night','ليل')}</option></select></nav></header>
<div class="hud" role="list" aria-label="${t('Office summary','ملخص المكتب')}">
<div class="chip" id="hud-needs-chip" role="listitem"><b id="hud-needs">–</b><span>${t('Need you','يحتاجونك')}</span></div>
<div class="chip" role="listitem"><b id="hud-working">–</b><span>${t('Working now','يعملون الآن')}</span></div>
<div class="chip" role="listitem"><b id="hud-qualified">–</b><span>${t('Qualified roles','أدوار مؤهلة')}</span></div>
<div class="chip" role="listitem"><b id="hud-verified">–</b><span>${t('Verified tasks','مهام مكتملة')}</span></div>
<div class="chip" role="listitem"><b id="hud-merged">–</b><span>${t('Merged by the queue','مدمجة عبر القائمة')}</span></div></div>
<p class="banner" id="office-paused" hidden>${t('Engineering is paused. Everyone is on a break until you resume it from the dashboard.','التشغيل الهندسي متوقف. الجميع في استراحة حتى تستأنفه من لوحة التحكم.')}</p>
<p class="banner" id="office-error" hidden role="alert">${t('The office could not be refreshed. Retrying.','تعذّر تحديث المكتب. ستتم إعادة المحاولة.')}</p>
<div class="layout"><main class="room"><div class="wall" aria-hidden="true"><span class="window"></span><span class="sign">BADP<small>${t('Office','المكتب')}</small></span><span class="window"></span></div>
<div class="stage"><div class="floor" id="floor"></div></div></main>
<aside class="panel"><h2>${t('Free quota today','الحصة المجانية اليوم')}</h2><ul class="quota" id="quota"></ul>
<h2>${t('Activity','الأحداث')}</h2><p class="muted" id="feed-empty" hidden>${t('No work recorded yet. Run the free agent team workflow and colleagues will start appearing here.','لم يُسجَّل عمل بعد. شغّل مسار فريق الوكلاء المجاني وسيظهر الزملاء وهم يعملون هنا.')}</p><ul class="feed" id="feed"></ul><p class="muted" id="updated"></p></aside></div>
<section id="detail" role="dialog" aria-modal="false" aria-label="${t('Colleague details','تفاصيل الزميل')}" hidden><button id="detail-close" type="button">${t('Close','إغلاق')}</button><div id="detail-body"></div></section>
<script type="application/json" id="office-teams">${teams}</script>
<script src="/dashboard/office.js"></script></html>`;
}

export const officeScript = '(' + client.toString() + ')();';
