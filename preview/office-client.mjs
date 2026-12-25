import {office3d, personLook} from './office-3d.mjs';

// BADP office control-room client + shared floor/coordination/motion helpers,
// split from office-page.mjs (2026-12-25): the combined file exceeded the
// 60,000-byte editable-file cap in free-agent-shadow, so the office-page
// lane's feature12/feature13 tasks could never be claimed. office-page.mjs
// re-exports the shared helpers and concatenates these functions into
// officeScript exactly as before; behaviour is unchanged.

// Desk positions on the isometric floor (diamond centred at 160,128), back rows first.
// Up to 9 desks sit in rows of three; up to 12 by widening the middle row, the floor's widest line.
export function floorSlots(n) {
  if (n > 12) throw RangeError('office_room_capacity');
  const rows = Math.ceil(Math.min(n, 9) / 3), ys = rows === 1 ? [128] : rows === 2 ? [108, 150] : [92, 128, 164];
  const counts = n > 9 ? [3, n - 6, 3] : Array.from({length: rows}, (_, r) => Math.min(3, n - 3 * r));
  const slots = [];
  for (let r = 0, i = 0; r < rows; r++) {
    const m = counts[r], shift = rows === 3 && (r === 1 ? m % 2 === 1 : m === 2) ? 24 : 0;
    for (let k = 0; k < m; k++, i++) slots.push({x: 160 + (k - (m - 1) / 2) * 48 + shift, y: ys[r], index: i});
  }
  return slots;
}
// Team conversation: recorded activity rows grouped by run, each addressed by
// the role's recorded handoff. Unknown roles are dropped; nothing is invented.
export function coordination(feed, colleagues) {
  const known = new Map(colleagues.map(c => [c.id, c]));
  const runs = new Map();
  for (const a of feed ?? []) {
    const c = known.get(a.role_id);
    if (!c) continue;
    const key = a.run_id != null && a.run_id !== '' ? String(a.run_id) : a.task ? 'task:' + a.task : 'row:' + a.id;
    if (!runs.has(key)) runs.set(key, []);
    const handoff = c.profile?.handoff;
    // Qualification is a role's own exam, not work passed on, so it hands nothing off.
    const to = a.state === 'needs_owner' ? 'owner' : a.state === 'done' && handoff && a.phase !== 'qualify' ? handoff : null;
    runs.get(key).push({from:c.id, to, phase:a.phase ?? '', state:a.state ?? '', text:[a.task, a.summary].filter(Boolean).join(' — '),
      at:Number(a.started_at) || 0, id:Number(a.id) || 0, url:typeof a.url === 'string' ? a.url : ''});
  }
  return [...runs].map(([run, rows]) => {
    rows.sort((x, y) => x.at - y.at || x.id - y.id);
    const messages = rows.slice(-6).map(({id, ...m}) => m);
    return {run, url:[...rows].reverse().find(m => m.url)?.url ?? '', latest:rows[rows.length - 1].at, messages};
  }).sort((x, y) => y.latest - x.latest).slice(0, 5).map(({latest, ...t}) => t);
}

// Movement from recorded status only: a role waiting on the owner walks to the
// lobby side of its room, a finished handoff walks to the teammate (same room)
// or to the door (other room). Everyone else stays at their desk.
export function motionOf(c, colleagues, at) {
  const p = at?.[c.id];
  if (!p) return null;
  if (c.status === 'waiting') return {kind:'owner', target:'owner', dx:Math.round((160 - p.x) * .5), dy:Math.round((190 - p.y) * .5)};
  const target = c.profile?.handoff;
  if (c.status !== 'completed' || c.last?.state !== 'done' || !target) return null;
  if (target === 'owner') return {kind:'owner', target:'owner', dx:Math.round((160 - p.x) * .5), dy:Math.round((190 - p.y) * .5)};
  const mate = colleagues.find(x => x.id === target);
  const q = at[target];
  if (mate && mate.team === c.team && q) return {kind:'visit', target, dx:Math.round((q.x - p.x) * .7), dy:Math.round((q.y - p.y) * .7)};
  return {kind:'door', target, dx:Math.round((160 - p.x) * .5), dy:Math.round((196 - p.y) * .5)};
}

export function officeClient() {
  const root = document.documentElement;
  const ar = root.lang === 'ar';
  const t = (english, arabic) => ar ? arabic : english;
  const pick = l => l ? (ar ? l.ar : l.en) : '';
  const $ = id => document.getElementById(id);
  const teams = JSON.parse($('office-teams').textContent);
  const themes = ['system','light','dark'];
  const themeControl = $('office-theme');
  const applyTheme = v => { if (v === 'system') delete root.dataset.theme; else root.dataset.theme = v; };
  let saved; try { saved = localStorage.getItem('badp-dashboard-theme'); } catch {}
  themeControl.value = themes.includes(saved) ? saved : 'system';
  applyTheme(themeControl.value);
  themeControl.addEventListener('change', () => {
    if (!themes.includes(themeControl.value)) return;
    applyTheme(themeControl.value);
    try { localStorage.setItem('badp-dashboard-theme', themeControl.value); } catch {}
  });

  const statusLabel = {running:t('Running','يعمل الآن'), waiting:t('Waiting on you','ينتظرك'), blocked:t('Blocked','متعثر'), assigned:t('Assigned','مكلّف'),
    completed:t('Completed','مكتمل'), available:t('Available','متاح'), needs_qualification:t('Needs qualification','يحتاج تأهيلاً'), not_verified:t('Not verified','غير متحقق')};
  const taskStatus = {queued:t('Queued','في الانتظار'), running:t('Running','قيد التنفيذ'), blocked:t('Blocked','متعثرة'), paused:t('Paused','متوقفة'),
    verify_release:t('Deployment not verified','النشر غير متحقق'), linked:t('Linked work active','تنفيذ مرتبط مفتوح'), historical:t('Past attempt','محاولة سابقة'), transferred:t('Transferred','أُحيلت للمدير'), verified:t('Verified','تم التحقق'), needs_scope:t('Needs scope','تحتاج نطاقاً'), inspected:t('Inspected','تم فحصها')};
  const qualLabel = {qualified:t('Qualified','مؤهَّل'), not_qualified:t('Not qualified yet','غير مؤهل بعد'), not_verified:t('Not verified: no qualification record','غير متحقق: لا يوجد سجل تأهيل')};
  const phaseLabel = {qualify:t('qualification','التأهيل'), research:t('research','البحث'), plan:t('planning','التخطيط'), advise:t('advice','المشورة'),
    test:t('locked test','الاختبار المقفل'), implement:t('implementation','التنفيذ'), verify:t('verification','التحقق'), review:t('review','المراجعة')};
  const stateLabel = {running:t('in progress','جارٍ'), done:t('done','تم'), failed:t('stuck','تعثّر'), needs_owner:t('waiting for you','ينتظرك')};
  const order = ['waiting','blocked','running','assigned','completed','available','needs_qualification','not_verified'];
  const svgNS = 'http://www.w3.org/2000/svg';
  const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };
  const s = (tag, attrs) => { const n = document.createElementNS(svgNS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
  const hash = id => { let h = 2166136261; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const skins = ['#f1c7a3','#d9a077','#b97a50','#8d5a3b','#f5d6bf','#a86b45'];
  const hairs = ['#2b1d14','#5b3a22','#1f2937','#9a5b2f','#d6b370','#6b7280','#7c2d12'];
  const fmt = n => new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US').format(n);
  const when = sec => sec ? new Intl.DateTimeFormat(ar ? 'ar-EG' : 'en-US', {hour:'2-digit', minute:'2-digit', day:'numeric', month:'short'}).format(new Date(sec * 1000)) : '';
  const nameOf = c => ar ? c.titleAr : c.title;
  const teamOf = id => teams.find(x => x.id === id);

  function avatar(c, size) {
    const h = hash(c.id), team = teamOf(c.team);
    const svg = s('svg', {viewBox:'0 0 80 72', class:'avatar', width:size, height:Math.round(size * .9), 'aria-hidden':'true'});
    svg.append(s('path', {d:'M16 70 Q16 44 40 44 Q64 44 64 70 Z', fill: team?.color ?? '#64748b'}));
    // Same person as in the 3D office: skin, hair and glasses come from personLook.
    const look = personLook(c.id);
    svg.append(s('circle', {cx:40, cy:28, r:15, fill: look.skin}));
    const hair = look.hair, style = look.gender === 'man' ? 0 : ['bun','ponytail'].includes(look.hairStyle) ? 2 : 1;
    if (style === 0) svg.append(s('path', {d:'M25 27 Q25 11 40 11 Q55 11 55 27 Q48 18 40 19 Q32 18 25 27 Z', fill: hair}));
    else if (style === 1) svg.append(s('path', {d:'M24 30 Q23 10 40 10 Q57 10 56 30 L56 42 Q51 30 51 23 Q40 21 29 23 Q29 30 24 42 Z', fill: hair}));
    else svg.append(s('circle', {cx:40, cy:13, r:8, fill: hair}), s('path', {d:'M25 26 Q26 13 40 13 Q54 13 55 26 Q47 19 40 20 Q33 19 25 26 Z', fill: hair}));
    svg.append(s('path', {d:'M33 46 L40 56 L47 46', stroke:'#ffffff', 'stroke-opacity':'.65', 'stroke-width':2, fill:'none'}),
      s('circle', {cx:34, cy:29, r:1.6, fill:'#1f2937'}), s('circle', {cx:46, cy:29, r:1.6, fill:'#1f2937'}),
      s('path', {d:'M36 36 Q40 39 44 36', stroke:'#633f35', 'stroke-width':1.1, fill:'none'}));
    if (look.glasses) svg.append(s('path', {d:'M29 26 H38 V32 H29 Z M42 26 H51 V32 H42 Z M38 28 H42', stroke:'#334155', fill:'none'}));
    return svg;
  }
  function link(e) {
    const id = e.url.split('/').pop();
    const a = el('a', 'ev', e.kind === 'pr' ? 'PR #' + id : e.kind === 'commit' ? 'commit ' + id.slice(0, 7) : t('Run #','تشغيل #') + id);
    a.href = e.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    return a;
  }
  const kindOf = url => url.includes('/pull/') ? 'pr' : url.includes('/commit/') ? 'commit' : 'run';
  const pill = status => el('span', 'pill p-' + status, statusLabel[status] ?? status);
  function headline(c) {
    if (c.current?.task) return c.current.task === 'stalled' ? t('Run stopped reporting','توقف التشغيل عن الإبلاغ') : c.current.task;
    if (c.evidence?.summary) return c.evidence.summary;
    if (c.status === 'needs_qualification' || c.status === 'not_verified') return pick(c.qualificationTask);
    if (c.status === 'available') return t('No assignment','بلا تكليف');
    return '';
  }

  let state = null, selected = null, tab = 'team', teamFilter = 'all', room = 'all', taskFilter = 'open';
  const wide = matchMedia('(min-width: 1000px)');
  const openSet = a => !['verified','inspected','historical','transferred'].includes(a.status);

  function renderStats() {
    const st = state.stats;
    const checks=state.checks??[];
    const panel=$('team-checks');
    panel.hidden=!checks.length;
    const count=status=>fmt(checks.filter(c=>c.state===status).length);
    panel.textContent=t('Release checks','فحوص الإصدار')+' · '+count('done')+' '+t('passed','ناجحة')+
      ' · '+count('running')+' '+t('running','جارية')+' · '+count('failed')+' '+t('failed','فشلت');

    $('hud-waiting').textContent = fmt(st.waitingOnYou);
    $('hud-running').textContent = fmt(st.running);
    $('hud-blocked').textContent = fmt(st.blocked);
    $('hud-assigned').textContent = fmt(st.assigned);
    $('hud-qualified').textContent = st.qualificationVerified ? fmt(st.qualified) + ' / ' + fmt(st.roles) : t('Not verified','غير متحقق');
    $('hud-shipped').textContent = fmt(st.shipped);
    $('hud-waiting-chip').classList.toggle('hot', st.waitingOnYou > 0);
    $('hud-blocked-chip').classList.toggle('bad', st.blocked > 0);
    $('office-paused').hidden = !state.paused;
    $('office-unverified').hidden = st.qualificationVerified;
  }

  // Re-rendering replaces buttons; keep keyboard focus on the same control.
  function keepFocus(draw) {
    const a = document.activeElement;
    const rowId = a?.closest?.('.row')?.dataset.id;
    const seatId = a?.closest?.('.seat')?.dataset?.id, onOwner = a?.closest?.('.seat.owner');
    const talkLink = a?.closest?.('#team-talk a')?.getAttribute('href');
    const liveId = a?.closest?.('.live-row')?.dataset.id;
    const chip = a?.classList?.contains('chipbtn') ? [a.parentElement.id, [...a.parentElement.children].indexOf(a)] : null;
    draw();
    if (seatId) document.querySelector('.seat[data-id="' + CSS.escape(seatId) + '"]')?.focus();
    else if (onOwner) document.querySelector('.seat.owner')?.focus();
    else if (rowId) document.querySelector('.row[data-id="' + CSS.escape(rowId) + '"]')?.focus();
    else if (chip) $(chip[0])?.children[chip[1]]?.focus();
    else if (liveId) document.querySelector('.live-row[data-id="' + CSS.escape(liveId) + '"]')?.focus();
    else if (talkLink) [...document.querySelectorAll('#team-talk a')].find(x => x.getAttribute('href') === talkLink)?.focus();
  }
  const map = $('office-map');
  const lobby = {id:'all',en:'Lobby',ar:'الاستقبال',color:'#a87938'};
  const roomLabels = [lobby, ...teams];
  const scenes = new Map();
  const roomButtons = roomLabels.map(item => {
    const box = el('div', 'room');
    box.style.setProperty('--room', item.color);
    const b = el('button', 'room-btn');
    b.type = 'button';
    const count = el('span', 'room-count');
    b.append(el('span', 'room-name', ar ? item.ar : item.en), count, el('span', 'room-marker', t('You are here','أنت هنا')));
    b.addEventListener('click', () => move(item.id));
    const scene = s('svg', {viewBox:'0 0 320 214', class:'scene', role:'group', 'aria-label':(ar ? item.ar : item.en)});
    box.append(b, scene);
    map.append(box);
    scenes.set(item.id, {scene, count, box});
    return b;
  });
  // Isometric room shell: two walls, a window, a team stripe, a tiled floor and a plant.
  const edge = f => [160 + 145 * f, 62 + 66 * f];
  function shell(scene, color) {
    scene.append(s('polygon', {points:'15,128 160,62 160,12 15,78', class:'wall-l'}),
      s('polygon', {points:'160,62 305,128 305,78 160,12', class:'wall-r'}),
      s('polygon', {points:'15,78 160,12 160,20 15,86', fill:color, class:'stripe'}));
    const [x1, y1] = edge(.3), [x2, y2] = edge(.7);
    scene.append(s('polygon', {points:`${x1},${y1 - 14} ${x2},${y2 - 14} ${x2},${y2 - 40} ${x1},${y1 - 40}`, class:'window'}));
    scene.append(s('polygon', {points:'160,62 305,128 160,194 15,128', class:'floor-tile'}));
    for (const f of [.25, .5, .75]) {
      scene.append(s('line', {x1:160 + 145 * f, y1:62 + 66 * f, x2:15 + 145 * f, y2:128 + 66 * f, class:'grout'}),
        s('line', {x1:160 - 145 * f, y1:62 + 66 * f, x2:305 - 145 * f, y2:128 + 66 * f, class:'grout'}));
    }
    scene.append(s('rect', {x:36, y:112, width:12, height:12, rx:2, class:'pot'}),
      s('circle', {cx:42, cy:104, r:9, class:'leaf'}), s('circle', {cx:36, cy:98, r:6, class:'leaf'}), s('circle', {cx:48, cy:97, r:6, class:'leaf'}));
  }
  const marks = {running:'…', waiting:'!', blocked:'×', assigned:'•', completed:'✓', needs_qualification:'?', not_verified:'?'};
  function figure(g, color, h, bodyClass, look) {
    if (look?.gender === 'woman' && !['bun','ponytail'].includes(look.hairStyle)) g.append(s('rect', {x:-10, y:-31, width:20, height:look.hairStyle === 'long' ? 19 : 12, rx:6, fill:look.hair}));
    g.append(s('ellipse', {cx:0, cy:14, rx:22, ry:8, class:'shadow'}),
      s('path', {d:'M-10 0 Q-10 -17 0 -17 Q10 -17 10 0 Z', ...(bodyClass ? {class:bodyClass} : {fill:color})}),
      s('circle', {cx:0, cy:-24, r:7.5, fill:look?.skin ?? skins[h % skins.length]}),
      s('path', {d:'M-7.5 -25 Q-8 -33.5 0 -33.5 Q8 -33.5 7.5 -25 Q3.5 -29.5 0 -29.5 Q-3.5 -29.5 -7.5 -25 Z', fill:look?.hair ?? hairs[(h >>> 3) % hairs.length]}));
    if (look && ['bun','ponytail'].includes(look.hairStyle)) g.append(s('circle', {cx:0, cy:-34, r:3.6, fill:look.hair}));
  }
  function desk(g) {
    g.append(s('polygon', {points:'-20,6 0,16 0,22 -20,12', class:'desk-l'}), s('polygon', {points:'0,16 20,6 20,12 0,22', class:'desk-r'}),
      s('polygon', {points:'-20,6 0,-4 20,6 0,16', class:'desk-top'}),
      s('polygon', {points:'-7,6 5,0 5,-9 -7,-3', class:'screen'}));
  }
  function bubble(g, mark) {
    const b = s('g', {class:'bubble', transform:'translate(11 -44)'});
    b.append(s('rect', {x:-8, y:-8, width:16, height:14, rx:5}), s('path', {d:'M-3 6 L0 10 L3 6 Z'}));
    const tx = s('text', {x:0, y:2.5, 'text-anchor':'middle'}); tx.textContent = mark; b.append(tx);
    g.append(b);
  }
  function goingText(motion) {
    if (!motion) return '';
    if (motion.target === 'owner') return t('On the way to you','في الطريق إليك');
    const mate = state.colleagues.find(x => x.id === motion.target);
    return t('Handing off to ','يسلّم إلى ') + (mate ? nameOf(mate) : motion.target);
  }
  function seat(scene, c, x, y, motion) {
    const g = s('g', {class:'seat st-' + c.status + (selected === c.id ? ' sel' : ''), transform:`translate(${x} ${y})`, tabindex:'0', role:'button',
      'aria-label':nameOf(c) + ' · ' + statusLabel[c.status]});
    g.dataset.id = c.id;
    const going = goingText(motion);
    const tip = s('title', {}); tip.textContent = [nameOf(c), statusLabel[c.status], going, headline(c)].filter(Boolean).join(' · '); g.append(tip);
    // The chair and desk stay; the person (and their bubble) walks.
    g.append(s('rect', {x:-10, y:-30, width:20, height:24, rx:6, class:'chair'}));
    const who = s('g', {class:'who' + (motion ? ' walk-' + motion.kind : '')});
    if (motion) {
      who.style.setProperty('--dx', motion.dx + 'px'); who.style.setProperty('--dy', motion.dy + 'px');
      // Phase from the wall clock so the 10 s refresh does not restart the walk.
      who.style.animationDelay = -(Date.now() % 7000) + 'ms';
    }
    figure(who, teamOf(c.team)?.color ?? '#64748b', hash(c.id), null, personLook(c.id));
    if (motion && motion.kind !== 'owner') who.append(s('rect', {x:6, y:-14, width:9, height:11, rx:1.5, class:'paper'}));
    if (marks[c.status]) bubble(who, marks[c.status]);
    g.append(who);
    desk(g);
    const go = () => select(c.id, true);
    g.addEventListener('click', go);
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    scene.append(g);
  }
  function owner(scene) {
    const waiting = state.stats.waitingOnYou;
    const g = s('g', {class:'seat owner' + (waiting ? ' st-waiting' : ''), transform:'translate(160 104)', tabindex:'0', role:'button',
      'aria-label':t('You','أنت') + ' · ' + fmt(waiting) + ' ' + t('waiting on you','ينتظرونك')});
    const tip = s('title', {}); tip.textContent = g.getAttribute('aria-label'); g.append(tip);
    g.append(s('rect', {x:-10, y:-30, width:20, height:24, rx:6, class:'chair'}));
    figure(g, null, hash('owner'), 'owner-body');
    if (waiting) bubble(g, waiting > 9 ? '9+' : String(waiting));
    const go = () => { switchTab('assignments'); $('tab-assignments').focus(); };
    g.addEventListener('click', go);
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    scene.append(g);
    scene.append(s('polygon', {points:'80,150 160,110 200,130 120,170', class:'desk-top'}),
      s('polygon', {points:'80,150 120,170 120,180 80,160', class:'desk-l'}), s('polygon', {points:'120,170 200,130 200,140 120,180', class:'desk-r'}));
    scene.append(s('rect', {x:214, y:128, width:56, height:16, rx:6, class:'sofa'}), s('rect', {x:214, y:118, width:56, height:12, rx:5, class:'sofa back'}));
  }
  function drawFloor() {
    const at = {}, plan = new Map();
    for (const item of teams) {
      const members = state.colleagues.filter(c => c.team === item.id).sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
      const slots = floorSlots(Math.min(members.length, 12));
      for (const p of slots) at[members[p.index].id] = {x:p.x, y:p.y};
      plan.set(item.id, {members, slots});
    }
    for (const item of roomLabels) {
      const {scene, count, box} = scenes.get(item.id);
      scene.replaceChildren();
      shell(scene, item.color);
      box.classList.toggle('here', item.id === room);
      if (item.id === 'all') { owner(scene); count.textContent = fmt(state.stats.waitingOnYou) + ' ' + t('waiting on you','ينتظرونك'); continue; }
      const {members, slots} = plan.get(item.id);
      for (const p of slots) seat(scene, members[p.index], p.x, p.y, motionOf(members[p.index], state.colleagues, at));
      const live = ['running','waiting','blocked'].filter(st => members.some(c => c.status === st));
      count.textContent = live.length ? live.map(st => fmt(members.filter(c => c.status === st).length) + ' ' + statusLabel[st]).join(' · ') : fmt(members.length) + ' ' + t('colleagues','زملاء');
    }
  }
  function move(id) {
    room = id;
    teamFilter = 'all';
    const here = roomLabels.find(x => x.id === id);
    $('office-location').textContent = t('Current room: ','الموقع الحالي: ') + (ar ? here.ar : here.en);
    roomButtons.forEach((btn, i) => btn.setAttribute('aria-pressed', String(roomLabels[i].id === room)));
    view3d?.focus(id);
    if (state) {
      if (selected && id !== 'all' && state.colleagues.find(c => c.id === selected)?.team !== id) {
        selected = null; renderDetail();
      }
      renderTeam();
    }
  }
  map.addEventListener('keydown', e => {
    const i = roomButtons.indexOf(document.activeElement);
    if (i < 0) return;
    const cols = getComputedStyle(map).gridTemplateColumns.split(' ').length;
    const horizontal = (e.key === 'ArrowRight' ? 1 : -1) * (ar ? -1 : 1);
    const next = ({ArrowRight:i + horizontal,ArrowLeft:i + horizontal,ArrowUp:i-cols,ArrowDown:i+cols,Home:0,End:roomButtons.length-1})[e.key];
    if (next == null) return;
    e.preventDefault();
    if (roomButtons[next]) {
      move(roomLabels[next].id);
      roomButtons[next].focus();
    }
  });
  // 3D view: WebGL, original procedural models, same data. Falls back to the 2D
  // floor when WebGL is missing or lost; starts in 2D for reduced motion and low-end devices.
  let view3d = null, view = '2d';
  const lowEnd = (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
  // Viewer preferences for the 3D room, kept on this device only.
  let view3dSettings = {light:'day', labels:false, low:Boolean(lowEnd)};
  try { const kept = localStorage.getItem('badp-office-3d'); if (kept) Object.assign(view3dSettings, JSON.parse(kept)); } catch {}
  const lightControl = $('light-mode'), labelControl = $('role-labels'), lowControl = $('low-power');
  if (!['day','night'].includes(view3dSettings.light)) view3dSettings.light = 'day';
  lightControl.value = view3dSettings.light; labelControl.checked = Boolean(view3dSettings.labels);
  lowControl.checked = Boolean(view3dSettings.low);
  const saveSettings = () => {
    view3dSettings = {light:lightControl.value === 'night' ? 'night' : 'day', labels:labelControl.checked, low:lowControl.checked};
    try { localStorage.setItem('badp-office-3d', JSON.stringify(view3dSettings)); } catch {}
    view3d?.redraw();
  };
  for (const control of [lightControl, labelControl, lowControl]) control.addEventListener('change', saveSettings);
  const wrap3d = $('office-3d-wrap');
  const webgl = (() => { try { return Boolean(document.createElement('canvas').getContext('webgl')); } catch { return false; } })();
  let savedView; try { savedView = localStorage.getItem('badp-office-view'); } catch {}
  function setView(next, remember) {
    if (next === '3d' && !webgl) next = '2d';
    if (next === '3d' && !view3d && state) {
      view3d = office3d({canvas:$('office-3d'), overlay:$('office-3d-overlay'), teams, state:() => state, selected:() => selected, room:() => room,
        select:id => select(id, true), move:id => move(id), nameOf, statusLabel:st => statusLabel[st] ?? st,
        motion:c => { const m = motionOf(c, state.colleagues, {[c.id]:{x:0, y:0}}); return m && {target:m.target}; },
        going:c => goingText(motionOf(c, state.colleagues, {[c.id]:{x:0, y:0}})),
        teamColor:id => teamOf(id)?.color ?? '#64748b', accent:() => getComputedStyle(root).getPropertyValue('--accent').trim() || '#17547b',
        zoneName:id => id === 'all' ? t('Lobby · you','الاستقبال · أنت') : (ar ? teamOf(id)?.ar : teamOf(id)?.en) ?? id,
        headline, settings:() => view3dSettings,
        lost:() => { view3d = null; setView('2d'); }});
      if (!view3d) next = '2d';
    }
    view = next;
    if (remember) try { localStorage.setItem('badp-office-view', next); } catch {}
    wrap3d.hidden = view !== '3d';
    map.hidden = view === '3d';
    $('view-3d').setAttribute('aria-pressed', String(view === '3d'));
    $('view-2d').setAttribute('aria-pressed', String(view === '2d'));
    $('view-3d-help').hidden = view !== '3d';
    $('view-3d-controls').hidden = view !== '3d';
    if (view === '3d' && view3d) { view3d.update(); view3d.focus(room); }
  }
  $('view-3d').disabled = true;
  $('view-3d').addEventListener('click', () => setView('3d', true));
  $('view-2d').addEventListener('click', () => setView('2d', true));
  let viewChosen = false;
  function initView() {
    if (viewChosen) return;
    viewChosen = true;
    $('view-3d').disabled = !webgl;
    const auto = webgl && !lowEnd && !matchMedia('(prefers-reduced-motion: reduce)').matches ? '3d' : '2d';
    setView(savedView === '3d' || savedView === '2d' ? savedView : auto);
  }
  move('all');
  function renderTeam() { keepFocus(drawTeam); }
  function drawTalk() {
    const box = $('team-talk');
    box.replaceChildren();
    const threads = coordination(state.feed, state.colleagues);
    if (!threads.length) { box.append(el('p', 'muted', t('No recorded conversation yet. Handoffs appear here once agents record work.','لا يوجد حديث مسجل بعد. تظهر التسليمات هنا عندما يسجل الوكلاء عملهم.'))); return; }
    const who = id => state.colleagues.find(x => x.id === id);
    for (const th of threads) {
      const run = el('section', 'talk-run');
      const head = el('header');
      if (th.url) head.append(link({kind:'run', url:th.url}));
      else head.append(el('b', null, !/^\d+$/.test(th.run) ? (th.messages[0]?.text || t('Recorded work','عمل مسجل')) : t('Run #','تشغيل #') + th.run));
      run.append(head);
      const ol = el('ol');
      for (const m of th.messages) {
        const c = who(m.from), li = el('li', 'msg m-' + m.state);
        li.append(avatar(c, 30));
        const b = el('div', 'bubbletext');
        const to = m.to === 'owner' ? t('you','أنت') : m.to ? (who(m.to) ? nameOf(who(m.to)) : m.to) : '';
        const name = el('b', null, nameOf(c));
        b.append(name);
        if (to) b.append(document.createTextNode(ar ? ' ← ' + to : ' → ' + to));
        b.append(el('div', 'route', (phaseLabel[m.phase] ?? m.phase) + ' · ' + (stateLabel[m.state] ?? m.state)));
        if (m.text) b.append(el('p', null, m.text));
        b.append(el('time', null, when(m.at)));
        li.append(b);
        ol.append(li);
      }
      run.append(ol);
      box.append(run);
    }
  }
  function drawLive() {
    const running = state.colleagues.filter(c => c.status === 'running');
    const attention = state.colleagues.filter(c => ['waiting','blocked'].includes(c.status))
      .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
    $('live-work-count').textContent = fmt(running.length);
    $('live-work-empty').hidden = running.length > 0;
    $('attention-count').textContent = fmt(attention.length);
    $('attention-work').hidden = attention.length === 0;
    $('live-work-list').replaceChildren();
    $('attention-list').replaceChildren();
    for (const c of [...running, ...attention]) {
      const list = $(c.status === 'running' ? 'live-work-list' : 'attention-list');
      const li = el('li');
      const b = el('button', 'live-row t-' + c.status);
      b.type = 'button';
      b.dataset.id = c.id;
      b.append(el('b', null, headline(c) || statusLabel[c.status]), el('small', null, nameOf(c) + ' · ' + statusLabel[c.status]));
      b.addEventListener('click', () => select(c.id, view === '3d'));
      li.append(b);
      list.append(li);
    }
  }
  function drawTeam() {
    drawFloor();
    drawLive();
    view3d?.update();
    drawTalk();
    const filters = $('team-filters');
    filters.replaceChildren();
    const roster = state.colleagues.filter(c => room === 'all' || c.team === room);
    for (const f of ['all', ...order]) {
      const n = f === 'all' ? roster.length : roster.filter(c => c.status === f).length;
      if (f !== 'all' && !n) continue;
      const b = el('button', 'chipbtn', (f === 'all' ? t('All','الكل') : statusLabel[f]) + ' · ' + fmt(n));
      b.type = 'button'; b.setAttribute('aria-pressed', String(teamFilter === f));
      b.addEventListener('click', () => { teamFilter = f; renderTeam(); });
      filters.append(b);
    }
    const board = $('team-list');
    board.replaceChildren();
    for (const team of teams) {
      const members = roster.filter(c => c.team === team.id && (teamFilter === 'all' || c.status === teamFilter))
        .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
      if (!members.length) continue;
      const box = el('section', 'team');
      box.style.setProperty('--team', team.color);
      const h = el('h3', null, ar ? team.ar : team.en);
      h.append(el('small', null, order.filter(st => members.some(c => c.status === st)).map(st => fmt(members.filter(c => c.status === st).length) + ' ' + statusLabel[st]).join(' · ')));
      box.append(h);
      const list = el('ul', 'rows');
      for (const c of members) {
        const li = el('li');
        const b = el('button', 'row' + (selected === c.id ? ' sel' : ''));
        b.type = 'button'; b.dataset.id = c.id;
        b.setAttribute('aria-label', nameOf(c) + ' · ' + statusLabel[c.status]);
        b.append(avatar(c, 34));
        const mid = el('span', 'who');
        mid.append(el('b', null, nameOf(c)), el('small', null, headline(c)));
        b.append(mid, pill(c.status));
        b.addEventListener('click', () => select(c.id));
        li.append(b);
        list.append(li);
      }
      box.append(list);
      board.append(box);
    }
  }

  function renderAssignments() { keepFocus(drawAssignments); }
  function drawAssignments() {
    const filters = $('task-filters');
    filters.replaceChildren();
    const sets = {open:openSet, you:a => a.owner === 'you', blocked:a => a.status === 'blocked', shipped:a => a.shipped, all:() => true};
    const names = {open:t('Open','مفتوحة'), you:t('Your next action','الإجراء عليك'), blocked:t('Blocked','متعثرة'), shipped:t('Shipped','تم شحنها'), all:t('All','الكل')};
    for (const f of Object.keys(sets)) {
      const b = el('button', 'chipbtn', names[f] + ' · ' + fmt(state.assignments.filter(sets[f]).length));
      b.type = 'button'; b.setAttribute('aria-pressed', String(taskFilter === f));
      b.addEventListener('click', () => { taskFilter = f; renderAssignments(); });
      filters.append(b);
    }
    const list = $('task-list');
    list.replaceChildren();
    const rows = state.assignments.filter(sets[taskFilter]);
    $('task-empty').hidden = rows.length > 0;
    for (const a of rows) {
      const li = el('li', 'task');
      const top = el('div', 'task-top');
      top.append(el('b', null, a.title), el('span', 'pill t-' + a.status, a.shipped ? t('Shipped','تم شحنها') : taskStatus[a.status] ?? a.status));
      li.append(top);
      const owner = el('p', 'owner');
      owner.append(el('span', 'muted', t('Accountable owner: ','المسؤول: ')));
      if (a.owner === 'you') owner.append(el('b', 'you', t('You','أنت')));
      else {
        const c = state.colleagues.find(x => x.id === a.owner);
        const b = el('button', 'linkbtn', c ? nameOf(c) : a.owner);
        b.type = 'button'; b.addEventListener('click', () => { switchTab('team'); select(a.owner); });
        owner.append(b);
        if (!a.ownerQualified) owner.append(el('span', 'pill p-not_verified', t('owner not qualified yet','المسؤول غير مؤهل بعد')));
      }
      if(a.requestId) li.append(el('small','muted',a.requestId));
      if(a.progress) {
        const role=state.colleagues.find(c=>c.id===a.progress.role);
        const who=role?nameOf(role)+(a.progress.qualified?'':t(' (qualification unverified)',' (التأهيل غير متحقق)')):t('Unverified','غير متحقق');
        li.append(el('p','next',t('Linked work: ','حالة التنفيذ المرتبط: ')+pick(a.progress.stage)),
          el('p','owner',t('Current stage owner: ','مسؤول المرحلة الحالية: ')+who));
      }
      li.append(owner, el('p', 'next', t('Next: ','التالي: ') + pick(a.next)));
      const ev = el('p', 'evidence');
      if (a.evidence.length) for (const e of a.evidence) ev.append(link(e));
      else ev.append(el('span', 'muted', t('No evidence recorded yet','لا يوجد دليل مسجل بعد')));
      ev.append(el('time', null, when(a.requestedAt)));
      li.append(ev);
      list.append(li);
    }
  }

  function feedItem(a) {
    const c = state.colleagues.find(x => x.id === a.role_id);
    const li = el('li', 'f-' + a.state);
    li.append(el('time', null, when(a.started_at)));
    const line = el('span');
    line.append(el('b', null, c ? nameOf(c) : a.role_id), document.createTextNode(' · ' + (phaseLabel[a.phase] ?? a.phase) + ' · ' + (stateLabel[a.state] ?? a.state)));
    li.append(line);
    if (a.task || a.summary) li.append(el('small', null, [a.task, a.summary].filter(Boolean).join(' — ')));
    if (a.url) li.append(link({kind:'run', url:a.url}));
    return li;
  }
  function renderShipped() {
    const cycles = $('research-cycles');
    cycles.replaceChildren();
    for (const c of (state.cycles ?? []).slice(0, 5)) {
      const row = el('li','task');
      row.append(el('b',null,c.outcome),el('time',null,when(c.started)));
      if (c.link) row.append(link(c.link));
      cycles.append(row);
    }
    const proposals = $('research-gaps');
    proposals.replaceChildren();
    for (const p of state.proposals ?? []) {
      const item=el('li','task');
      item.append(el('b',null,p.gap+' · '+p.decision));
      if(p.origin) item.append(el('p','muted',p.origin+' · '+p.lead));
      if(p.metric) item.append(el('p',null,(ar?p.metric_ar:null)||p.metric));
      if(p.link)item.append(link(p.link));
      proposals.append(item);
    }
    const list = $('shipped-list');
    list.replaceChildren();
    $('shipped-empty').hidden = state.shipped.length > 0;
    for (const a of state.shipped) {
      const li = el('li', 'task');
      li.append(el('b', null, a.title));
      const ev = el('p', 'evidence');
      for (const e of a.evidence) ev.append(link(e));
      ev.append(el('time', null, when(a.requestedAt)));
      li.append(ev);
      list.append(li);
    }
    const feed = $('feed');
    feed.replaceChildren();
    for (const a of state.feed) feed.append(feedItem(a));
    $('feed-empty').hidden = state.feed.length > 0;
    const quota = $('quota');
    quota.replaceChildren();
    for (const q of state.quota) {
      const row = el('li');
      const pct = Math.min(100, Math.round(Math.max(q.tokens / q.tokenCap, q.requests / q.requestCap) * 100));
      row.append(el('span', null, q.model.replace('openai/', '')), el('span', 'muted', fmt(q.requests) + ' / ' + fmt(q.requestCap) + t(' requests',' طلب')));
      const bar = el('span', 'bar' + (q.exhausted ? ' full' : ''));
      const fill = el('span'); fill.style.inlineSize = pct + '%'; bar.append(fill);
      row.append(bar);
      quota.append(row);
    }
  }

  const chats = new Map();
  const chat = $('role-chat'), form = $('role-chat-form'), input = $('role-chat-input');
  const chatError = code => ({
    400:t('Check your message and retry.','تحقق من الرسالة وحاول مجدداً.'),
    401:t('Sign in again to continue.','سجّل الدخول مجدداً للمتابعة.'),
    403:t('This conversation is not available for your account.','هذه المحادثة غير متاحة لحسابك.'),
    404:t('This role is unavailable.','هذا الدور غير متاح.'),
    429:t('Chat quota is temporarily exhausted.','حصة المحادثة نفدت مؤقتاً.'),
    503:t('Every free model route is busy right now. Try again in a minute.','كل مسارات النماذج المجانية مشغولة الآن. حاول مجدداً بعد دقيقة.')
  })[code] || t('Role chat could not be reached. Check your connection and retry.','تعذّر الوصول لمحادثة الدور. تحقق من الاتصال وحاول مجدداً.');
  function renderRoleChat() {
    if (chat.hidden || !selected) return;
    const thread = chats.get(selected);
    const list = $('role-chat-list');
    list.replaceChildren();
    for (const message of thread?.messages ?? []) list.append(el('li', null, (message.role === 'user' ? t('You: ','أنت: ') : t('Agent: ','الوكيل: ')) + message.content));
    $('role-chat-error').textContent = thread?.pending ? t('Waiting for reply…','في انتظار الرد…') : thread?.error || '';
    form.querySelector('button').disabled = Boolean(thread?.pending);
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const roleId = selected, message = input.value.trim();
    if (!roleId || !message || chat.hidden) return;
    const directive=/^(?:please\s+|من فضلك\s+|لو سمحت\s+)?(?:implement|develop|build|fix|add|create|نفذ|نفّذ|قم ب(?:تنفيذ|إضافة|تطوير|إصلاح)|طوّر|طور|أضف|اضف|أصلح|اصلح|اعمل|أنشئ|انشئ)\s+/iu;
    if (directive.test(message) && !/[?؟]$/u.test(message)) { taskButton.click(); return; }
    if (!chats.has(roleId)) chats.set(roleId, {messages:[], pending:false});
    const thread = chats.get(roleId);
    if (thread.pending) return;
    thread.pending = true; thread.error = '';
    input.value = '';
    renderRoleChat();
    try {
      const r = await fetch('/api/office/chat', {method:'POST', headers:{'content-type':'application/json',accept:'application/json'}, body:JSON.stringify({roleId,message,lang:ar?'ar':'en',history:thread.messages.filter(m=>!m.local).slice(-4).map(m => ({role:m.role, content:m.role === 'assistant' ? m.content.slice(0, 600) : m.content}))})});
      if (!r.ok) { thread.error = chatError(r.status); return; }
      const result = await r.json();
      if (result.roleId !== roleId || typeof result.reply !== 'string' || !result.reply.trim()) throw Error('invalid_reply');
      thread.messages = [...thread.messages.slice(-18), {role:'user',content:message}, {role:'assistant',content:result.reply,local:result.local===true}];
    } catch { thread.error = chatError(0); }
    finally {
      thread.pending = false;
      if (selected === roleId) {
        if (thread.error && !input.value) input.value = message;
        renderRoleChat();
      }
    }
  });
  const taskError = code => ({
    400:t('Check the task text and retry.','تحقق من نص المهمة وحاول مجدداً.'),
    401:t('Sign in again to continue.','سجّل الدخول مجدداً للمتابعة.'),
    403:t('Tasks can only be sent from this page while signed in.','يمكن إرسال المهام من هذه الصفحة فقط أثناء تسجيل الدخول.'),
    429:t('Daily task limit reached. Try again tomorrow.','وصلت للحد اليومي للمهام. حاول غداً.')
  })[code] || t('The task queue is temporarily unavailable.','طابور المهام غير متاح مؤقتاً.');
  const taskButton = $('role-task'), taskStatusLine = $('role-task-status');
  const pendingRequests = new Map();
  taskButton.addEventListener('click', async () => {
    const roleId = selected, message = input.value.trim();
    const c = state?.colleagues.find(x => x.id === roleId);
    if (!c || chat.hidden) return;
    if (!message) { taskStatusLine.textContent = t('Write the task first.','اكتب المهمة أولاً.'); input.focus(); return; }
    const key=roleId+'\n'+message;
    if (!pendingRequests.has(key)) pendingRequests.set(key,crypto.randomUUID());
    taskButton.disabled = true;
    taskStatusLine.textContent = t('Sending…','جارٍ الإرسال…');
    try {
      const r = await fetch('/api/engineering', {method:'POST', headers:{'content-type':'application/json',accept:'application/json'},
        // The role is noted by its id: ids never match the intake scope words, so the note cannot change the scope decision.
        body:JSON.stringify({action:'inspect', id:pendingRequests.get(key), teamRole:c.id, command:message + '\n(@' + c.id + ')'})});
      const result = await r.json().catch(() => ({}));
      if (selected !== roleId) return;
      if (!r.ok) taskStatusLine.textContent = taskError(r.status);
      else {
        input.value = '';
        pendingRequests.delete(key);
        const receipt=t('Recorded for director review. Track under Assignments. ','سُجّل للمراجعة لدى المدير العام. تابعه في التكليفات. ')+result.id;
        taskStatusLine.textContent=receipt;
        const thread=chats.get(roleId)??{messages:[],pending:false};
        thread.messages=[...thread.messages.slice(-18),{role:'user',content:message,local:true},{role:'assistant',content:receipt,local:true}];
        chats.set(roleId,thread);
        renderRoleChat();
        load();
      }
    } catch { if (selected === roleId) taskStatusLine.textContent = taskError(503); }
    finally { taskButton.disabled = false; }
  });
  function renderDetail() {
    const panel = $('detail'), body = $('detail-body');
    const c = state.colleagues.find(x => x.id === selected);
    body.replaceChildren();
    if (!c) { chat.hidden = true; input.value = ''; panel.classList.remove('open'); $('detail-close').hidden = true; body.append(el('p', 'muted', t('Select a colleague to see their role, current work and evidence.','اختر زميلاً لرؤية دوره وعمله الحالي وأدلته.'))); return; }
    panel.classList.add('open');
    $('detail-close').hidden = false;
    const team = teamOf(c.team);
    const head = el('div', 'detail-head');
    head.append(avatar(c, 64));
    const names = el('div');
    names.append(el('h2', null, nameOf(c)), el('p', 'muted', (ar ? c.title : c.titleAr) + ' · ' + (ar ? team.ar : team.en) + ' · ' + t('Wave ','الموجة ') + fmt(c.wave)), pill(c.status));
    head.append(names);
    const talk = el('button', 'role-talk', t('Talk to this agent','تحدث مع الوكيل'));
    talk.type = 'button';
    talk.addEventListener('click', () => {
      chat.hidden = false;
      $('role-chat-title').textContent = t('Talk to ','تحدث مع ') + nameOf(c);
      taskStatusLine.textContent = '';
      renderRoleChat();
      input.focus();
    });
    body.append(head, talk);
    const now = el('div', 'box');
    if (c.current) {
      now.append(el('h3', null, c.status === 'running' ? t('Working on','يعمل على') : c.status === 'waiting' ? t('Waiting for you','ينتظرك') : c.status === 'blocked' ? t('Blocked on','متعثر في') : t('Assigned to','مكلّف بـ')));
      now.append(el('p', null, headline(c)));
      if (c.current.url) now.append(link({kind: kindOf(c.current.url), url: c.current.url}));
    } else if (c.evidence) {
      now.append(el('h3', null, t('Completed','أنجز')), el('p', null, c.evidence.summary ?? ''));
      if (c.evidence.url) now.append(link({kind:'run', url:c.evidence.url}));
    } else now.append(el('p', 'muted', c.status === 'available' ? t('Available: no assignment right now.','متاح: لا يوجد تكليف الآن.') : pick(c.qualificationTask)));
    body.append(now);
    const facts = el('dl', 'facts');
    const fact = (k, v) => { facts.append(el('dt', null, k)); const d = el('dd'); if (v instanceof Node) d.append(v); else d.textContent = v; facts.append(d); };
    fact(t('Specialty','التخصص'), ar ? c.charterAr : c.charter);
    fact(t('Authority','الصلاحية'), c.mandate ? pick(c.mandate.scope) : pick(c.profile.authority));
    fact(t('Required practice','المهارات المطلوبة'),pick(c.practice));
    {
      const supervisor = state.colleagues.find(p => p.id === c.reportsTo);
      fact(t('Reports to','يتبع'), supervisor ? nameOf(supervisor) : t('Company owner','مالك الشركة'));
      if(c.mandate)fact(t('Core skills','المهارات الأساسية'), c.mandate.skills.map(pick).join(' · '));
    }
    const check=state.checks?.find(a=>a.role===c.id);
    if(check){
      fact(t('Release check','فحص الإصدار'),check.suite+' · '+(stateLabel[check.state]??check.state));
      if(check.link)fact(t('Test run','سجل الاختبار'),link(check.link));
    }
    const appointed=state.staffing?.appointed?.find(a=>a.id===c.id);
    if(appointed){
      fact(t('Current appointment','التكليف الحالي'),appointed.work);
      if(state.staffing.link)fact(t('Review evidence','دليل المراجعة'),link(state.staffing.link));
    }
    const directReports=state.colleagues.filter(r=>r.reportsTo===c.id);
    if(directReports.length)fact(t('Direct reports','الفريق المباشر'),directReports.map(nameOf).join(' · '));
    fact(t('Inputs','المدخلات'), pick(c.profile.inputs));
    fact(t('Outputs','المخرجات'), pick(c.profile.outputs));
    if (c.profile.handoff === 'owner') fact(t('Hands off to','يسلّم إلى'), t('You (owner approval)','أنت (موافقة المالك)'));
    else {
      const to = state.colleagues.find(x => x.id === c.profile.handoff);
      const b = el('button', 'linkbtn', to ? nameOf(to) : c.profile.handoff);
      b.type = 'button'; b.addEventListener('click', () => select(c.profile.handoff));
      fact(t('Hands off to','يسلّم إلى'), b);
    }
    fact(t('Runs on','يعمل بـ'), c.execution === 'model' ? t('Free model routes, rotated','نماذج مجانية بالتناوب') : t('Deterministic checks, no model','فحوص حتمية بلا نموذج'));
    fact(t('Qualification','التأهيل'), qualLabel[c.qualification]);
    if (c.qualificationTask) fact(t('Qualification task','مهمة التأهيل'), pick(c.qualificationTask));
    body.append(facts);
    if (c.performance?.source === 'office-activity-sample') {
      const perf = c.performance;
      const box = el('section', 'box');
      box.append(el('h3', null, t('Recent performance evidence','أدلة الأداء الحديثة')));
      const label = {
        qualify:t('Qualification needed','يحتاج إلى تأهيل'),
        needs_execution_evidence:t('Needs execution evidence','يحتاج إلى دليل تنفيذ'),
        review_failure:t('Review recent failure','راجع التعثر الأخير'),
        monitor:t('Keep monitoring','استمر في المتابعة')
      };
      box.append(el('p', null, fmt(perf.completed) + t(' completed · ',' مكتملة · ') + fmt(perf.failed) + t(' failed',' متعثرة')));
      box.append(el('p', 'muted', fmt(perf.samples) + t(' recorded samples over ',' عينة مسجلة خلال ') + fmt(perf.windowDays) + t(' days. This is not a rating.',' أيام. هذا ليس تقييمًا.')));
      if (label[perf.next]) box.append(el('p', null, label[perf.next]));
      if (typeof perf.lastOutcome?.url === 'string' && /^https:\/\/github\.com\/bmkamel\/bmk-badp\/actions\/runs\/[0-9]{1,20}$/.test(perf.lastOutcome.url)) box.append(link({kind:'run',url:perf.lastOutcome.url}));
      body.append(box);
    }
    const owned = state.assignments.filter(a => a.owner === c.id && openSet(a));
    if (owned.length) {
      body.append(el('h3', null, t('Accountable for','مسؤول عن')));
      const ul = el('ul', 'mini');
      for (const a of owned) ul.append(el('li', null, a.title + ' · ' + (taskStatus[a.status] ?? a.status)));
      body.append(ul);
    }
    const mine = state.feed.filter(a => a.role_id === c.id).slice(0, 5);
    body.append(el('h3', null, t('Recent work','آخر الأعمال')));
    if (!mine.length) body.append(el('p', 'muted', t('No recorded work yet.','لا يوجد عمل مسجل بعد.')));
    else { const ul = el('ul', 'feed'); for (const a of mine) ul.append(feedItem(a)); body.append(ul); }
  }

  function select(id, fromFloor = false) {
    const target = state.colleagues.find(c => c.id === id);
    if (!fromFloor && target && room !== 'all' && target.team !== room) move(target.team);
    if (selected !== id) { chat.hidden = true; input.value = ''; }
    selected = id;
    renderTeam(); renderDetail();
    if (!wide.matches) $('detail-close').focus();
    else if (fromFloor && view === '3d') view3d?.focusPerson(id);
    else if (fromFloor) document.querySelector('.seat[data-id="' + CSS.escape(id) + '"]')?.focus();
    else document.querySelector('.row[data-id="' + CSS.escape(id) + '"]')?.focus();
  }
  $('detail-close').addEventListener('click', () => {
    const id = selected; selected = null; renderTeam(); renderDetail();
    document.querySelector('.row[data-id="' + CSS.escape(id ?? '') + '"]')?.focus();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && selected) $('detail-close').click(); });

  const panels = {team:'team-board', assignments:'assignment-board', shipped:'shipped-board'};
  function switchTab(name) {
    tab = name;
    for (const n of Object.keys(panels)) {
      $('tab-' + n).setAttribute('aria-selected', String(n === name));
      $('tab-' + n).tabIndex = n === name ? 0 : -1;
      $(panels[n]).hidden = n !== name;
    }
    $('layout').classList.toggle('with-detail', name === 'team');
  }
  for (const n of Object.keys(panels)) $('tab-' + n).addEventListener('click', () => switchTab(n));
  $('tabs').addEventListener('keydown', e => {
    if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    const names = Object.keys(panels), i = names.indexOf(tab);
    const step = (e.key === 'ArrowRight') !== ar ? 1 : -1;
    const next = names[(i + step + names.length) % names.length];
    switchTab(next); $('tab-' + next).focus();
  });

  const detailHasFocus = () => $('detail').contains(document.activeElement);
  function render() {
    initView();
    renderStats(); renderTeam(); renderAssignments(); renderShipped(); if (chat.hidden || !detailHasFocus()) renderDetail();
    const fmtTime = v => v ? new Intl.DateTimeFormat(ar ? 'ar-EG' : 'en-US', {timeStyle:'medium'}).format(new Date(v)) : '—';
    $('updated').textContent = t('Updated ','آخر تحديث ') + fmtTime(state.generatedAt)
      + t(' · last team activity ',' · آخر نشاط للفريق ') + fmtTime(state.lastActivityAt)
      + (state.activityStale ? t(' · stale',' · بيانات قديمة') : '')
      + (state.stale ? t(' · serving cached data',' · بيانات مخزنة مؤقتاً') : state.cached ? t(' · cached ',' · مخزن مؤقتاً ') + fmt(state.cacheAgeSeconds ?? 0) + 's' : '');
  }
  async function load() {
    try {
      const r = await fetch('/api/office', {headers:{accept:'application/json'}});
      if (r.status === 401) { location.assign('/'); return; }
      if (!r.ok) throw Error('office_unavailable');
      state = await r.json();
      $('office-error').hidden = true;
      render();
    } catch { $('office-error').hidden = false; }
  }
  switchTab('team');
  load();
  setInterval(() => { if (!document.hidden) load(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
}
