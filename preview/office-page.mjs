import {officeTeams} from './office-roster.mjs';
import {layout3d, office3d, personLook, route3d, walkAt} from './office-3d.mjs';

// BADP office control room: who is working on what, where work is blocked,
// who owns the next action, and what shipped. Compact team list on mobile,
// team overview with a detail panel on desktop. Inline SVG/CSS only, text set
// with textContent, no external assets (CSP: script-src 'self').
function client() {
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

export function officePage(lang) {
  const ar = lang === 'ar';
  const t = (english, arabic) => ar ? arabic : english;
  const teams = JSON.stringify(officeTeams).replace(/</g, '\\u003c');
  const chip = (id, label, chipId = '') => `<div class="chip"${chipId ? ` id="${chipId}"` : ''} role="listitem"><b id="${id}">–</b><span>${label}</span></div>`;
  return `<!doctype html><html lang="${lang}" dir="${ar ? 'rtl' : 'ltr'}"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>BADP · ${t('Control room','غرفة التحكم')}</title>
<style>
:root{color-scheme:dark;--bg:#101726;--surface:#151f30;--raised:#1c283c;--line:#384a62;--ink:#f1f5fb;--muted:#afbdd0;--accent:#a9def6;--run:#4ade80;--wait:#fb923c;--bad:#f87171;--assigned:#60a5fa;--done:#2dd4bf;--qual:#c4b5fd}
@media(prefers-color-scheme:light){:root{color-scheme:light;--bg:#f2f5f9;--surface:#fff;--raised:#f4f7fb;--line:#c9d4e0;--ink:#192638;--muted:#475a71;--accent:#17547b;--run:#15803d;--wait:#c2410c;--bad:#b91c1c;--assigned:#1d4ed8;--done:#0f766e;--qual:#6d28d9}}
[data-theme=light]{color-scheme:light;--bg:#f2f5f9;--surface:#fff;--raised:#f4f7fb;--line:#c9d4e0;--ink:#192638;--muted:#475a71;--accent:#17547b;--run:#15803d;--wait:#c2410c;--bad:#b91c1c;--assigned:#1d4ed8;--done:#0f766e;--qual:#6d28d9}
[data-theme=dark]{color-scheme:dark;--bg:#101726;--surface:#151f30;--raised:#1c283c;--line:#384a62;--ink:#f1f5fb;--muted:#afbdd0;--accent:#a9def6;--run:#4ade80;--wait:#fb923c;--bad:#f87171;--assigned:#60a5fa;--done:#2dd4bf;--qual:#c4b5fd}
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;background:var(--bg);color:var(--ink);font:1rem/1.5 system-ui,sans-serif}
a{color:var(--accent)}
:is(a,button,select):focus-visible{outline:2px solid var(--accent);outline-offset:2px}
button,select{font:inherit;color:inherit;background:var(--raised);border:1px solid var(--line);border-radius:10px;padding:.4rem .7rem;min-height:44px}
.top{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:space-between;padding:10px 16px;border-bottom:1px solid var(--line);background:var(--surface)}
.brand{display:flex;gap:10px;align-items:center}.brand-mark{display:grid;place-items:center;width:36px;height:36px;border-radius:10px;background:var(--accent);color:var(--bg);font-weight:800}
.brand h1{font-size:1.1rem;margin:0}.brand p{margin:0;color:var(--muted);font-size:.8rem}
nav{display:flex;flex-wrap:wrap;gap:8px;align-items:center}nav a{display:inline-flex;align-items:center;min-height:44px;padding:0 .7rem;border:1px solid var(--line);border-radius:10px;text-decoration:none;color:var(--ink)}
.hud{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:10px 16px}
.chip{display:grid;padding:8px 10px;border-radius:12px;background:var(--surface);border:1px solid var(--line)}
.chip b{font-size:1.15rem}.chip span{font-size:.72rem;color:var(--muted)}
.chip.hot{border-color:var(--wait)}.chip.hot b{color:var(--wait)}.chip.bad{border-color:var(--bad)}.chip.bad b{color:var(--bad)}
.banner{margin:0 16px 8px;padding:10px 14px;border-radius:12px;border:1px solid var(--line);background:var(--raised);font-size:.9rem}
.tabs{display:flex;gap:6px;padding:0 16px;border-bottom:1px solid var(--line);overflow-x:auto}
.tabs button{border:0;border-bottom:3px solid transparent;border-radius:0;background:none;font-weight:600;white-space:nowrap}
.tabs button[aria-selected=true]{border-bottom-color:var(--accent);color:var(--accent)}
.layout{padding:12px 16px 24px}
.floor{margin:0 0 14px;padding:14px;border:1px solid var(--line);border-radius:18px;background:var(--surface)}
.floor h2{margin:0;font-size:1.15rem}.floor p{margin:4px 0 10px}
#office-map{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:10px;background:linear-gradient(180deg,var(--raised),var(--bg));border-radius:14px}
.room{display:grid;align-content:start;border-radius:14px;background:var(--surface);border:1px solid var(--line);border-block-start:3px solid var(--room);overflow:hidden}
.room.here{outline:2px solid var(--accent);outline-offset:1px}
.room-btn{display:grid;justify-items:start;text-align:start;gap:0;border:0;border-radius:0;background:none;padding:.45rem .6rem .1rem;min-height:44px;overflow-wrap:anywhere}
.room-name{font-size:.84rem;font-weight:700}.room-count{font-size:.68rem;color:var(--muted)}.room-marker{display:none;font-size:.68rem;color:var(--accent);font-weight:700}.room-btn[aria-pressed=true] .room-marker{display:block}
.scene{display:block;width:100%;height:auto}
.wall-l{fill:color-mix(in srgb,var(--room) 16%,var(--raised))}.wall-r{fill:color-mix(in srgb,var(--room) 8%,var(--surface))}.stripe{opacity:.85}
.window{fill:color-mix(in srgb,#7dd3fc 45%,var(--surface));stroke:var(--line);stroke-width:1.5}
.floor-tile{fill:color-mix(in srgb,var(--room) 10%,var(--bg));stroke:var(--line)}.grout{stroke:var(--line);stroke-width:.6;opacity:.7}
.pot{fill:#a0673f}.leaf{fill:#3f9f62}.sofa{fill:color-mix(in srgb,var(--accent) 35%,var(--raised))}.sofa.back{opacity:.75}
.owner-body{fill:var(--accent)}.shadow{fill:#000;opacity:.14}.chair{fill:color-mix(in srgb,var(--ink) 25%,var(--raised))}
.desk-top{fill:#c99b6d}.desk-l{fill:#9c7049}.desk-r{fill:#b4835a}.screen{fill:#334155}
.seat{cursor:pointer;outline:none}.seat:focus-visible .shadow,.seat.sel .shadow{fill:var(--accent);opacity:.6}
.seat.st-running .screen{fill:var(--run)}.seat.st-blocked .screen{fill:var(--bad)}
.seat.st-not_verified,.seat.st-needs_qualification{opacity:.5}.seat.st-not_verified .desk-top,.seat.st-needs_qualification .desk-top{stroke:var(--muted);stroke-dasharray:3 2}
.bubble rect,.bubble path{fill:var(--surface);stroke:var(--line)}.bubble text{font:700 10px system-ui,sans-serif;fill:var(--ink)}
.st-running .bubble rect,.st-running .bubble path{fill:var(--run);stroke:none}.st-waiting .bubble rect,.st-waiting .bubble path{fill:var(--wait);stroke:none}
.st-blocked .bubble rect,.st-blocked .bubble path{fill:var(--bad);stroke:none}.st-assigned .bubble rect,.st-assigned .bubble path{fill:var(--assigned);stroke:none}
.st-completed .bubble rect,.st-completed .bubble path{fill:var(--done);stroke:none}
.st-running .bubble text,.st-waiting .bubble text,.st-blocked .bubble text,.st-assigned .bubble text,.st-completed .bubble text{fill:#fff}
@media(min-width:620px){#office-map{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(prefers-reduced-motion:no-preference){.seat.st-running .bubble{animation:bob 1.6s ease-in-out infinite}.seat.st-running .screen{animation:glow 1.2s ease-in-out infinite alternate}.seat:hover{filter:brightness(1.08)}}
@keyframes bob{50%{transform:translate(11px,-47px)}}@keyframes glow{to{opacity:.55}}
.paper{fill:#fff;stroke:color-mix(in srgb,var(--ink) 40%,transparent);stroke-width:.8}
@media(prefers-reduced-motion:no-preference){.walk-owner,.walk-visit,.walk-door{animation:walk 7s ease-in-out infinite}}
@keyframes walk{0%,15%{transform:none}40%,70%{transform:translate(var(--dx),var(--dy))}95%,100%{transform:none}}
.viewbar{display:flex;gap:6px;margin:6px 0}.viewbar button[aria-pressed=true]{border-color:var(--accent);color:var(--accent);font-weight:700}
.w3{position:relative;isolation:isolate;block-size:min(72vh,560px);border-radius:14px;overflow:hidden;border:1px solid var(--line);background:var(--bg);margin-block-end:8px}
@media(max-width:700px){.w3{block-size:min(70vh,460px)}}
#office-3d{display:block;inline-size:100%;block-size:100%;touch-action:pan-y;cursor:grab}
#office-3d-overlay{z-index:0;position:absolute;inset:0;pointer-events:none;overflow:hidden}
#office-3d-overlay button{position:absolute;top:0;left:0;pointer-events:auto}
.p3{border:0;border-radius:50%;background:transparent;padding:0;min-height:0}
.p3:focus-visible,.p3.sel{outline:2px solid var(--accent);outline-offset:1px}
.p3-label{position:absolute;bottom:100%;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:.75rem;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:1px 6px;display:none}
.p3:hover .p3-label,.p3:focus-visible .p3-label,.p3.sel .p3-label{display:block}
.z3{min-height:30px;padding:2px 8px;font-size:.75rem;font-weight:700;border-radius:999px;background:color-mix(in srgb,var(--surface) 85%,transparent);border:1px solid var(--room);white-space:nowrap}
.z3[aria-pressed=true]{background:var(--room);color:#fff}
.w3-ctl{position:absolute;inset-block-end:8px;inset-inline-end:8px;display:flex;gap:6px}.w3-ctl button{min-width:44px;font-weight:700}
.p3-label,.p3-tag{pointer-events:none}
.p3.labels .p3-label{display:block}
.p3-tag{position:absolute;bottom:calc(100% + 22px);left:50%;transform:translateX(-50%);max-width:190px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:700 .68rem/1.5 ui-monospace,monospace;letter-spacing:.02em;padding:1px 8px;border-radius:999px;background:#0b1220e6;color:#e2f3ff;border:1px solid #38bdf8}
.p3-tag.t-waiting{border-color:#fb923c;color:#ffedd5}.p3-tag.t-blocked{border-color:#f87171;color:#fee2e2}
.p3:not(.labels) .p3-tag{bottom:calc(100% + 4px)}
.ctl3{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;margin:4px 0 8px;font-size:.85rem}.ctl3 label{display:flex;gap:6px;align-items:center;min-height:44px}.ctl3 input{inline-size:20px;block-size:20px}
.live{margin-block:8px}.live h3{margin:0 0 6px;font-size:1rem;display:flex;gap:8px;align-items:center}
#live-work-list{list-style:none;padding:0;margin:0;display:grid;gap:6px;grid-template-columns:repeat(auto-fill,minmax(230px,1fr))}
.live-row{inline-size:100%;display:grid;text-align:start;border-inline-start:4px solid var(--run)}.live-row.t-waiting{border-inline-start-color:var(--wait)}.live-row.t-blocked{border-inline-start-color:var(--bad)}
.live-row b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.live-row small{color:var(--muted)}
.talk{margin-block:14px}.talk h2{font-size:1.05rem;margin:0 0 2px}
#team-talk{display:grid;gap:10px;margin-block-start:8px}
.talk-run{border:1px solid var(--line);border-radius:12px;padding:8px 10px;background:var(--surface)}
.talk-run>header{display:flex;justify-content:space-between;gap:8px;align-items:center;font-size:.85rem}
.talk-run ol{list-style:none;padding:0;margin:6px 0 0;display:grid;gap:6px}
.msg{display:grid;grid-template-columns:30px 1fr;gap:8px;align-items:start}
.msg .bubbletext{background:var(--raised);border-radius:12px;padding:6px 9px;min-width:0}
.msg.m-needs_owner .bubbletext{outline:2px solid var(--accent)}.msg.m-failed .bubbletext{outline:1px dashed #dc2626}
.msg b{font-size:.85rem}.msg .route{font-size:.8rem;color:var(--muted)}.msg p{margin:2px 0 0;overflow-wrap:anywhere;font-size:.9rem}
.msg time{font-size:.75rem;color:var(--muted)}
.role-task{margin-block-start:6px}#role-task-note{font-size:.8rem}
.role-talk{margin-block-start:8px}
#role-chat{margin-block-start:12px;padding:10px;background:var(--raised);border-radius:12px}
#role-chat-list{display:grid;gap:6px;max-block-size:230px;overflow:auto;list-style:none;padding:0}
#role-chat-list li{overflow-wrap:anywhere;white-space:pre-wrap}
#role-chat-form{display:grid;gap:6px}#role-chat-input{width:100%;min-height:70px;resize:vertical;font:inherit;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:8px}
.filters{display:flex;gap:6px;overflow-x:auto;padding-bottom:8px}
.chipbtn{flex:0 0 auto;border-radius:999px;font-size:.8rem;min-height:36px;padding:.2rem .7rem}
.chipbtn[aria-pressed=true]{background:var(--accent);color:var(--bg);border-color:var(--accent)}
.team{background:var(--surface);border:1px solid var(--line);border-top:4px solid var(--team);border-radius:14px;padding:8px 10px;margin-bottom:10px}
.team h3{margin:2px 4px 6px;font-size:.95rem;display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline}.team h3 small{color:var(--muted);font-weight:400;font-size:.72rem}
.rows,.mini,.feed,.tasks,.quota{list-style:none;margin:0;padding:0}
.row{display:flex;align-items:center;gap:10px;width:100%;text-align:start;background:none;border:0;border-radius:10px;padding:6px;min-height:52px}
.row:hover,.row.sel{background:var(--raised)}.row.sel{outline:1px solid var(--accent)}
.avatar{flex:0 0 auto;display:block}
.who{display:grid;min-width:0;flex:1}.who b{font-size:.9rem;font-weight:600}.who small{color:var(--muted);font-size:.75rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pill{flex:0 0 auto;font-size:.7rem;font-weight:700;padding:2px 8px;border-radius:999px;border:1px solid currentColor;white-space:nowrap}
.p-running,.t-running{color:var(--run)}.p-waiting,.t-needs_scope,.t-paused{color:var(--wait)}.p-blocked,.t-blocked{color:var(--bad)}.p-assigned,.t-queued{color:var(--assigned)}
.p-completed,.t-verified,.t-inspected{color:var(--done)}.p-available{color:var(--muted)}.p-needs_qualification{color:var(--qual)}.p-not_verified{color:var(--muted);border-style:dashed}
.task{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin-bottom:8px}
.task-top{display:flex;justify-content:space-between;gap:8px;align-items:start}.task p{margin:4px 0;font-size:.85rem}
.linkbtn{background:none;border:0;padding:0 2px;min-height:0;color:var(--accent);text-decoration:underline;font-weight:600}
.you{color:var(--wait)}.evidence{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center}
.ev{display:inline-flex;align-items:center;min-height:32px;font-size:.8rem}
.muted,time{color:var(--muted);font-size:.75rem}
.side{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin-bottom:10px}.side h2{font-size:1rem;margin:2px 0 8px}
.feed{display:grid;gap:8px}.feed li{display:grid;gap:2px;padding-inline-start:10px;border-inline-start:3px solid var(--line);font-size:.82rem}
.feed li.f-running{border-color:var(--run)}.feed li.f-needs_owner{border-color:var(--wait)}.feed li.f-failed{border-color:var(--bad)}.feed small{color:var(--muted)}
.quota{display:grid;gap:8px;font-size:.8rem}.quota li{display:grid;grid-template-columns:1fr auto;gap:2px 8px}
.bar{grid-column:1/-1;height:6px;border-radius:9px;background:var(--raised);overflow:hidden}.bar span{display:block;height:100%;background:var(--accent)}.bar.full span{background:var(--wait)}
#detail{display:none}.layout:not(.with-detail) #detail{display:none!important}
#detail.open{display:block;position:fixed;inset:auto 0 0 0;z-index:40;max-height:86vh;overflow:auto;background:var(--surface);border-top:1px solid var(--line);border-radius:18px 18px 0 0;padding:12px 16px 24px;box-shadow:0 -12px 40px #0007}
.detail-head{display:flex;gap:12px;align-items:center}.detail-head h2{margin:0;font-size:1.1rem}.detail-head p{margin:2px 0 4px}
.box{margin:10px 0;padding:10px 12px;border-radius:12px;background:var(--raised)}.box h3{margin:0 0 4px;font-size:.85rem;color:var(--muted)}.box p{margin:0 0 4px}
.facts{display:grid;grid-template-columns:auto 1fr;gap:6px 12px;font-size:.86rem}.facts dt{color:var(--muted)}.facts dd{margin:0}
#detail h3{font-size:.9rem;margin:14px 0 6px}#detail-close{float:inline-end}
.mini li{font-size:.85rem;padding:2px 0}
@media(min-width:700px){.hud{grid-template-columns:repeat(6,1fr)}}
@media(min-width:1000px){
 .layout.with-detail{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:16px;align-items:start}
 #team-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px;align-items:start}.team{margin:0}
 .layout.with-detail #detail{display:block;position:sticky;top:12px;max-height:calc(100vh - 24px);overflow:auto;background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:12px 14px;box-shadow:none;inset:auto}
 #shipped-board:not([hidden]){display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:16px;align-items:start}
 .tasks{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:8px}.task{margin:0}
}
</style>
<header class="top"><div class="brand"><span class="brand-mark" aria-hidden="true">B</span><div><h1>${t('BADP control room','غرفة تحكم BADP')}</h1><p>${t('Who is working on what, from live records','من يعمل على ماذا، من السجلات الحية')}</p></div></div>
<nav aria-label="${t('Office navigation','التنقل')}"><a href="/dashboard?lang=${lang}">${t('Dashboard','لوحة التحكم')}</a><a href="?lang=${ar ? 'en' : 'ar'}">${ar ? 'English' : 'العربية'}</a>
<label class="muted" for="office-theme">${t('Day / night','نهار / ليل')}</label><select id="office-theme"><option value="system">${t('System','النظام')}</option><option value="light">${t('Day','نهار')}</option><option value="dark">${t('Night','ليل')}</option></select></nav></header>
<div class="hud" role="list" aria-label="${t('Summary','الملخص')}">
${chip('hud-waiting', t('Waiting on you','ينتظرونك'), 'hud-waiting-chip')}${chip('hud-running', t('Running','يعملون الآن'))}${chip('hud-blocked', t('Blocked','متعثرون'), 'hud-blocked-chip')}
${chip('hud-assigned', t('Assigned','مكلّفون'))}${chip('hud-qualified', t('Qualified roles','أدوار مؤهلة'))}${chip('hud-shipped', t('Shipped tasks','مهام تم شحنها'))}</div>
<p class="banner" id="office-paused" hidden>${t('Engineering is paused. Nothing new starts until you resume it from the dashboard.','التشغيل الهندسي متوقف. لن يبدأ عمل جديد حتى تستأنفه من لوحة التحكم.')}</p>
<p class="banner" id="office-unverified" hidden>${t('No qualification record has reached the office yet, so roles show as “Not verified”. The next free agent team run records it.','لم يصل سجل التأهيل إلى المكتب بعد، لذلك تظهر الأدوار «غير متحقق». يسجله التشغيل التالي لفريق الوكلاء.')}</p>
<p class="banner" id="office-error" hidden role="alert">${t('The control room could not be refreshed. Retrying.','تعذّر تحديث غرفة التحكم. ستتم إعادة المحاولة.')}</p>
<div class="tabs" id="tabs" role="tablist" aria-label="${t('Boards','اللوحات')}">
<button type="button" role="tab" id="tab-team" aria-controls="team-board">${t('Team board','لوحة الفريق')}</button>
<button type="button" role="tab" id="tab-assignments" aria-controls="assignment-board">${t('Assignments','لوحة التكليفات')}</button>
<button type="button" role="tab" id="tab-shipped" aria-controls="shipped-board">${t('Shipped and activity','ما تم شحنه والنشاط')}</button></div>
<div class="layout" id="layout">
<main>
<section id="team-board" role="tabpanel" aria-labelledby="tab-team"><p id="team-checks" hidden></p><section class="floor" aria-labelledby="office-floor-title"><h2 id="office-floor-title">${t('Company floor','طابق الشركة')}</h2><p class="muted">${t('Select a colleague at their desk to open their file. Choose a room name, or use the arrow keys on room names, to show only that team. Dimmed desks are roles not yet qualified or with no qualification record.','اضغط على زميل في مكتبه لفتح ملفه. اختر اسم غرفة، أو استخدم مفاتيح الأسهم على أسماء الغرف، لعرض فريقها فقط. المكاتب الباهتة لأدوار لم تتأهل بعد أو بلا سجل تأهيل.')}</p><div class="viewbar" role="group" aria-label="${t('Office view','عرض المكتب')}"><button type="button" id="view-3d" aria-pressed="false">${t('3D view','عرض ثلاثي الأبعاد')}</button><button type="button" id="view-2d" aria-pressed="true">${t('2D view','عرض ثنائي الأبعاد')}</button></div><p id="view-3d-help" class="muted" hidden>${t('Drag sideways to turn the office (drag up or down with a mouse to tilt), use + and − to zoom, and choose a team name to walk there. Select a person to open their file. Walking shows recorded handoffs; dimmed people are not qualified yet.','اسحب أفقياً لتدوير المكتب (وبالماوس لأعلى أو لأسفل للإمالة)، واستخدم + و − للتكبير، واختر اسم فريق للانتقال إليه. اضغط على شخص لفتح ملفه. المشي يعكس التسليمات المسجلة؛ الأشخاص الباهتون لم يتأهلوا بعد.')}</p><div id="office-3d-wrap" class="w3" hidden><canvas id="office-3d" tabindex="0" role="img" aria-label="${t('3D office floor. Use the arrow keys to turn and + or − to zoom.','طابق المكتب ثلاثي الأبعاد. استخدم الأسهم للتدوير و + أو − للتكبير.')}"></canvas><div id="office-3d-overlay"></div><div class="w3-ctl"><button type="button" id="zoom-in" aria-label="${t('Zoom in','تكبير')}">+</button><button type="button" id="zoom-out" aria-label="${t('Zoom out','تصغير')}">−</button><button type="button" id="view-reset" aria-label="${t('Show the whole floor','عرض الطابق كاملاً')}">⤢</button></div></div><div id="view-3d-controls" class="ctl3" hidden><label>${t('Lighting','الإضاءة')} <select id="light-mode"><option value="day">${t('Day','نهار')}</option><option value="night">${t('Night','ليل')}</option></select></label><label><input type="checkbox" id="role-labels"> ${t('Role labels','أسماء الأدوار')}</label><label><input type="checkbox" id="low-power"> ${t('Low performance mode','وضع الأداء المنخفض')}</label></div><section id="live-work" class="live" aria-labelledby="live-work-title"><h3 id="live-work-title">${t('Working now','يعمل الآن')} <span id="live-work-count" class="pill"></span></h3><p id="live-work-empty" class="muted" hidden>${t('No role is executing work right now.','لا يوجد دور ينفذ عملاً الآن.')}</p><ul id="live-work-list"></ul></section><section id="attention-work" class="live" aria-labelledby="attention-title" hidden><h3 id="attention-title">${t('Needs attention','تحتاج متابعة')} <span id="attention-count" class="pill"></span></h3><ul id="attention-list"></ul></section><p id="office-location" role="status" class="muted"></p><div id="office-map" role="group" aria-labelledby="office-floor-title"></div></section><section class="talk" aria-labelledby="team-talk-title"><h2 id="team-talk-title">${t('Team conversation','حديث الفريق')}</h2><p class="muted">${t('Recorded handoffs between agents, newest run first. Read-only: built from the activity record, nothing is invented.','التسليمات المسجلة بين الوكلاء، الأحدث أولاً. للقراءة فقط: مأخوذة من سجل النشاط ولا شيء مختلَق.')}</p><div id="team-talk"></div></section><div class="filters" id="team-filters" aria-label="${t('Filter by status','تصفية حسب الحالة')}"></div><div id="team-list"></div></section>
<section id="assignment-board" role="tabpanel" aria-labelledby="tab-assignments" hidden><div class="filters" id="task-filters"></div>
<p class="muted">${t('Each task has one accountable owner, set by a fixed rule from its recorded state. It shows who owns the next action, not that an agent has started.','لكل مهمة مسؤول واحد تحدده قاعدة ثابتة من حالتها المسجلة. يوضح من عليه الإجراء التالي، لا أن وكيلاً بدأ العمل.')}</p>
<p class="muted" id="task-empty" hidden>${t('No tasks in this view.','لا توجد مهام في هذا العرض.')}</p><ul class="tasks" id="task-list"></ul></section>
<section id="shipped-board" role="tabpanel" aria-labelledby="tab-shipped" hidden><div><h2>${t('Shipped','تم شحنه')}</h2><p class="muted" id="shipped-empty" hidden>${t('Nothing shipped through the queue yet.','لم يُشحن شيء عبر القائمة بعد.')}</p><ul class="tasks" id="shipped-list"></ul><h2>${t('Research and delivery','البحث والتنفيذ')}</h2><ul class="tasks" id="research-cycles"></ul><details><summary>${t('Proposals and decisions','المقترحات والقرارات')}</summary><ul id="research-gaps"></ul></details></div>
<div><div class="side"><h2>${t('Free quota today','الحصة المجانية اليوم')}</h2><ul class="quota" id="quota"></ul></div>
<div class="side"><h2>${t('Activity','النشاط')}</h2><p class="muted" id="feed-empty" hidden>${t('No work recorded yet.','لم يُسجَّل عمل بعد.')}</p><ul class="feed" id="feed"></ul><p class="muted" id="updated"></p></div></div></section>
</main>
<aside id="detail" aria-label="${t('Colleague details','تفاصيل الزميل')}"><button id="detail-close" type="button" hidden>${t('Close','إغلاق')}</button><div id="detail-body"></div><section id="role-chat" aria-labelledby="role-chat-title" hidden><h3 id="role-chat-title"></h3><p class="muted">${t('Questions go to an AI model. Direct commands like “Add …” go to the team. Use /files and /read PATH LINE to browse this release locally.','الأسئلة تذهب لنموذج ذكاء اصطناعي. الأوامر مثل «أضف …» تُرسل للفريق. اكتب «ملفات المشروع» ثم «اقرأ المسار رقم_السطر» لاستعراض النسخة محليًا.')}</p><ul id="role-chat-list" role="log" aria-live="polite"></ul><p id="role-chat-error" role="status" class="muted"></p><form id="role-chat-form"><label for="role-chat-input">${t('Your message','رسالتك')}</label><textarea id="role-chat-input" maxlength="600" required dir="auto"></textarea><button type="submit">${t('Send','إرسال')}</button></form><button type="button" id="role-task" class="role-task">${t('Send as a task to the team','أرسل كمهمة للفريق')}</button><p id="role-task-note" class="muted">${t('The director evaluates each request. Nothing changes until it passes tests, independent review and the protected release.','يراجع المدير العام كل طلب. لا شيء يتغير قبل أن تجتاز الاختبارات والمراجعة المستقلة والنشر المحمي.')}</p><p id="role-task-status" role="status" class="muted"></p></section></aside>
</div>
<script type="application/json" id="office-teams">${teams}</script>
<script src="/dashboard/office.js"></script></html>`;
}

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

export const officeScript = [floorSlots, coordination, motionOf, personLook, layout3d, route3d, walkAt, office3d].map(f => f.toString()).join(';') + ';(' + client.toString() + ')();';

