import {officeTeams} from './office-roster.mjs';
import {layout3d, office3d, personLook, route3d, walkAt} from './office-3d.mjs';
import {coordination, floorSlots, motionOf, officeClient} from './office-client.mjs';
export {coordination, floorSlots, motionOf} from './office-client.mjs';

// BADP office control room: who is working on what, where work is blocked,
// who owns the next action, and what shipped. Compact team list on mobile,
// team overview with a detail panel on desktop. Inline SVG/CSS only, text set
// with textContent, no external assets (CSP: script-src 'self').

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


export const officeScript = [floorSlots, coordination, motionOf, personLook, layout3d, route3d, walkAt, office3d].map(f => f.toString()).join(';') + ';(' + officeClient.toString() + ')();';

export function attentionPanel(state, lang) {
  const ar = lang === 'ar';
  const t = (en, arT) => ar ? arT : en;
  const list = (state.colleagues || []).filter(c => c.status === 'blocked' || c.status === 'waiting');
  if (list.length === 0) return `<p>${t('No colleagues blocked or waiting', 'لا يوجد زملاء محجوزون أو في الانتظار')}</p>`;
  const items = list.map(c => `<li>${c.id}</li>`).join('');
  return `<section><ul>${items}</ul></section>`;
}

