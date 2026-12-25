import {leadership} from '../src/company-leadership.mjs';
import {companyRoster} from '../src/company-roster.mjs';
import {essentialRoleIds,roleStatus} from '../src/roster-restructure.mjs';

// Virtual office view of the 44 roster roles. Wave and execution mirror
// src/role-activation.mjs (a test keeps them in step); that module cannot be
// bundled into the Worker because it pulls in the node-only verifier.
// Arabic copy is presentation only and grants nothing.
const rows = [
 ['database-administrator',4,'d','مسؤول قواعد بيانات D1','يفحص ترحيل الجداول وسلامة العلاقات وخطط الفهارس في قاعدة اختبار معزولة.'],
 ['application-security',4,'d','مهندس أمن التطبيقات','يتحقق من حجب البيانات الحساسة وعزل ملفات المشروع في اختبارات محلية.'],
 ['cybersecurity-analyst',4,'d','محلل الأمن السيبراني','يراجع حدود الوصول ومبدأ أقل صلاحية ويرفع أي انحراف لمدير المنصة.'],
 ['company-director',1,'m','مدير الشركة','يراجع المرشحين المفحوصين ويوافق أو يوقف، ويسلّم العمل المعتمد للناشر.'],
 ['staffing-scout',1,'d','مدير الموارد البشرية','يجمع أصغر فريق متخصص ويشترط تأهيلاً معزولاً.'],
 ['capacity-planner',1,'d','مخطط السعة','يوزع المؤهلين ضمن حدود السعة والتكلفة المعتمدة.'],
 ['skills-assessor',1,'d','مقيّم المهارات','يتحقق من أدلة التأهيل قبل قبول أي متخصص.'],
 ['public-researcher',1,'m','محلل البحث العام','يجد المصادر العامة الأصلية ويوثق الاستشهادات وحدودها.'],
 ['tool-evaluator',3,'m','مقيّم الأدوات','يقارن الأدوات المرشحة على عينات عامة معزولة.'],
 ['competitive-analyst',3,'m','المحلل المقارن','يقارن مسارات المنتجات العامة دون نسخ تصاميم خاصة.'],
 ['knowledge-curator',3,'d','أمين المعرفة','يزيل التكرار ويرصد الأدلة القديمة أو المتعارضة.'],
 ['product-owner',1,'m','مالك المنتج','يحوّل الأهداف إلى عمل محدد بمعايير قبول قابلة للرصد.'],
 ['discovery-specialist',3,'m','أخصائي الاستكشاف','يستخرج احتياجات المستخدم ويفصل الحقائق عن الافتراضات.'],
 ['technical-writer',2,'m','الكاتب التقني','يقترح الإرشاد والتوثيق وملاحظات الإصدار من سلوك مُتحقق منه.'],
 ['localization-specialist',2,'m','أخصائي التعريب','يقترح نصوصاً عربية وإنجليزية واضحة وسلوك لغة سليماً.'],
 ['interaction-designer',2,'m','مصمم التفاعل','يقترح تفاعلات متسقة وتخطيطات للجوال أولاً.'],
 ['design-systems-specialist',2,'m','أخصائي نظام التصميم','يقترح مكونات قابلة لإعادة الاستخدام ورموزاً بصرية.'],
 ['accessibility-designer',2,'m','مصمم الإتاحة','يحوّل معايير الإتاحة إلى مقترحات واجهة وفحوص.'],
 ['solution-architect',3,'m','مهندس الحلول','يخطط حدود النظام ويربط القرارات بالمتطلبات.'],
 ['integration-architect',3,'m','مهندس التكامل','يعرّف واجهات المكونات وتدفقات البيانات الموثوقة.'],
 ['data-architect',3,'m','معماري قواعد البيانات','يخطط المخططات وحدود الاستعلام وعزل البيانات.'],
 ['reliability-architect',3,'m','مهندس الاعتمادية','يخطط إعادة المحاولة المحدودة والتعافي والأعطال المرصودة.'],
 ['implementation-lead',3,'m','قائد التنفيذ','يقترح تعديلات محددة ويوزع أعمال التنفيذ.'],
 ['frontend-engineer',1,'m','مبرمج الواجهة','يقترح تعديلات الواجهة مع الحفاظ على الإتاحة واللغة.'],
 ['backend-engineer',4,'m','مبرمج الخادم','يقترح تعديلات الخدمات مع الحفاظ على الصلاحيات والعقود.'],
 ['data-engineer',4,'m','مبرمج قواعد البيانات','يقترح تعديلات الاستعلام ونموذج البيانات ضمن الحدود.'],
 ['integration-engineer',4,'m','مهندس التكامل التنفيذي','يقترح محولات محدودة واختبارات عقود دون تغيير الصلاحيات.'],
 ['maintenance-engineer',2,'m','مهندس الصيانة','يقترح إصلاحات مركزة مع فحوص انحدار قابلة للتكرار.'],
 ['platform-engineer',4,'m','مهندس المنصة','يقترح تعديلات المشغّل أو الإعدادات لمراجعة منفصلة.'],
 ['observability-engineer',3,'d','مهندس الرصد','يفحص إشارات التشغيل المعتمدة ويحدد مواضع الأعطال.'],
 ['build-engineer',4,'m','مهندس البناء','يقترح بناءً قابلاً للتكرار وتحسين الاعتماديات.'],
 ['efficiency-analyst',3,'d','محلل الكفاءة','يقارن سعة النماذج والمشغلات واستخدامها.'],
 ['quality-lead',1,'d','قائد الجودة','يتحقق من القبول باستقلال عن المنفّذ.'],
 ['unit-test-specialist',1,'m','أخصائي اختبارات الوحدة','يصمم اختبارات السلوك والرفض الصريح.'],
 ['integration-test-specialist',2,'m','أخصائي اختبارات التكامل','يتحقق من التفاعلات بعينات معزولة.'],
 ['browser-qa',2,'d','فاحص المتصفح','يتحقق من التخطيطات والعناصر والتعريب المدعومة.'],
 ['accessibility-auditor',2,'d','مدقق الإتاحة','يتحقق من التنقل وسهولة القراءة.'],
 ['performance-qa',2,'d','فاحص الأداء','يقارن حدود الموارد والعرض المتفق عليها بخط أساس.'],
 ['scope-reviewer',1,'d','مراجع النطاق','يتحقق من المسارات المسموحة وحدود السياسة بدقة.'],
 ['release-verifier',1,'d','محقق الإصدار','يتحقق من المصدر والنسخة المنشورة دون نشر.'],
 ['release-readiness-specialist',4,'d','أخصائي جاهزية الإصدار','يفحص CI وجاهزية التعافي والبيئة.'],
 ['rollback-verifier',4,'d','محقق التراجع','يتحقق من أدلة التعافي دون تنفيذ تراجع.'],
 ['release-observer',1,'d','مراقب الإصدار','يقارن الصحة الحية بأدلة الإصدار الموثوقة.'],
 ['improvement-analyst',3,'d','محلل التحسين','يقارن تغييرات العملية بخط أساس محجوز.'],
];

export const officeTeams = Object.freeze([
 ['governance','الحوكمة','Governance','#c2410c'],
 ['people-ops','شؤون الفريق','People ops','#be185d'],
 ['research','البحث','Research','#7c3aed'],
 ['product','المنتج','Product','#2563eb'],
 ['design','التصميم','Design','#db2777'],
 ['architecture','المعمارية','Architecture','#0f766e'],
 ['delivery','التنفيذ','Delivery','#16a34a'],
 ['platform','المنصة','Platform','#0891b2'],
 ['quality','الجودة','Quality','#ca8a04'],
 ['release','الإصدار','Release','#4f46e5'],
].map(([id,ar,en,color]) => Object.freeze({id,ar,en,color})));

export const officeRoster = Object.freeze(companyRoster.map(role => {
 const row = rows.find(r => r[0] === role.id);
 if (!row) throw Error('office_role_missing:' + role.id);
 return Object.freeze({id: role.id, team: role.team, wave: row[1], execution: row[2] === 'm' ? 'model' : 'deterministic',
  title: leadership[role.id]?.title.en ?? role.title, titleAr: leadership[role.id]?.title.ar ?? row[3], charter: role.charter, charterAr: row[4]});
}));
if (officeRoster.length !== 44 || rows.length !== 44) throw Error('office_roster_incomplete');
// Restructured office: only essential roles are active staff; retired-merged
// roles stay in the registry for history and are not shown as employees.
export const activeOfficeRoster = Object.freeze(officeRoster.filter(r => essentialRoleIds.includes(r.id))
 .map(r => Object.freeze({...r, status: roleStatus(r.id)})));

export const teamWorkload = (assignments) => {
  const base = officeTeams.map(t => Object.freeze({team: t.id, total: 0, blocked: 0, active: 0}));
  if (!Array.isArray(assignments)) return Object.freeze(base);
  const result = base.map(b => ({...b}));
  for (const a of assignments) {
    const roleId = a.role ?? a.id;
    const rosterEntry = officeRoster.find(r => r.id === roleId);
    if (!rosterEntry) continue;
    const entry = result.find(r => r.team === rosterEntry.team);
    if (!entry) continue;
    entry.total++;
    if (a.status === 'blocked') entry.blocked++; else entry.active++;
  }
  return Object.freeze(result.sort((x, y) => y.total - x.total).map(Object.freeze));
};

export const idleRoles = (assignments) => {
  // Return frozen array of activeOfficeRoster ids with no assignment in running/assigned/review status
  if (!Array.isArray(assignments)) {
    return Object.freeze(activeOfficeRoster.map(r => r.id));
  }
  const assignedIds = new Set();
  for (const a of assignments) {
    if (!a) continue;
    const status = a.status;
    if (status === 'running' || status === 'assigned' || status === 'review') {
      if (a.role) assignedIds.add(a.role);
      if (a.id) assignedIds.add(a.id);
    }
  }
  const idle = activeOfficeRoster.filter(r => !assignedIds.has(r.id)).map(r => r.id);
  return Object.freeze(idle);
};

export const overloadAlert = (assignments, lang) => {
  // Return frozen result with overloaded role ids and a bilingual label
  if (!Array.isArray(assignments)) {
    const labelAr = 'لا يوجد تحميل زائد';
    const labelEn = 'No overload';
    return Object.freeze({
      overloaded: Object.freeze([]),
      label: lang === 'ar' ? labelAr : labelEn
    });
  }
  const counts = {};
  for (const a of assignments) {
    const roleId = a.role ?? a.id;
    counts[roleId] = (counts[roleId] || 0) + 1;
  }
  const overloaded = Object.freeze(
    Object.entries(counts)
      .filter(([, cnt]) => cnt >= 3)
      .map(([roleId]) => roleId)
      .sort((a, b) => counts[b] - counts[a])
  );
  const labelEn = overloaded.length ? `${overloaded.length} overload` : 'No overload';
  const labelAr = overloaded.length ? `${overloaded.length} تحميل زائد` : 'لا يوجد تحميل زائد';
  const label = lang === 'ar' ? labelAr : labelEn;
  return Object.freeze({ overloaded, label });
};

export const teamOf = (roleId) => {
  const entry = officeRoster.find(r => r.id === roleId);
  if (!entry) return null;
  return officeTeams.find(t => t.id === entry.team) ?? null;
};

export const rosterByTeam = (teamId) => Object.freeze(officeRoster.filter(r => r.team === teamId).map(r => r.id));
export const activeRosterCount = () => activeOfficeRoster.length;

export const officeTeamCount = () => officeTeams.length;

export const isActiveRole = (id) => activeOfficeRoster.some(r => r.id === id);

export const teamBoard = (assignments, lang) => {
  const workload = teamWorkload(assignments);
  return Object.freeze(workload.map(w => {
    const label = lang === 'ar'
      ? `الإجمالي: ${w.total}، المحجوب: ${w.blocked}`
      : `Total: ${w.total}, Blocked: ${w.blocked}`;
    return Object.freeze({ team: w.team, total: w.total, blocked: w.blocked, label });
  }));
};

export const teamLoadBoard = (assignments, lang) => {
  const workload = teamWorkload(assignments);
  return Object.freeze(workload.map(w => {
    const load = w.total > 0 ? 'busy' : 'idle';
    const label = lang === 'ar'
      ? `الحمل: ${w.total}، الحالة: ${load === 'busy' ? 'مشغول' : 'خامل'}`
      : `Load: ${w.total}, Status: ${load === 'busy' ? 'busy' : 'idle'}`;
    return Object.freeze({ team: w.team, total: w.total, load, label });
  }));
};

export const rosterAttentionSummary = (assignments, lang) => {
  const workload = teamWorkload(assignments);
  const teams = workload.length;
  const attention = workload.filter(w => w.blocked > 0).length;
  const label = lang === 'ar'
    ? `الانتباه: ${attention} فريق محجوب`
    : `Attention: ${attention} blocked team(s)`;
  return Object.freeze({ teams, attention, label });
};

export const teamAttentionBoard = (assignments, lang) => {
  const workload = teamWorkload(assignments);
  return Object.freeze(workload.map(w => {
    const attention = w.blocked > 0;
    const label = lang === 'ar'
      ? `الفريق: ${w.team}، المحجوب: ${w.blocked}${attention ? '، يحتاج انتباه' : ''}`
      : `Team: ${w.team}, Blocked: ${w.blocked}${attention ? ', Needs attention' : ''}`;
    return Object.freeze({ team: w.team, total: w.total, blocked: w.blocked, attention, label });
  }));
};

export const rosterSummaryBoard = (assignments, lang) => {
  const workload = teamWorkload(assignments);
  const total = workload.reduce((s, w) => s + w.total, 0);
  const blocked = workload.reduce((s, w) => s + w.blocked, 0);
  const teams = workload.length;
  const label = lang === 'ar'
    ? `الإجمالي: ${total}، المحجوب: ${blocked}`
    : `Total: ${total}, Blocked: ${blocked}`;
  return Object.freeze({ teams, total, blocked, label });
};

export const teamBlockedBoard = (assignments, lang) => {
  const workload = teamWorkload(assignments);
  return Object.freeze(workload.map(w => {
    const label = lang === 'ar'
      ? `الفريق: ${w.team}، المحجوب: ${w.blocked}`
      : `Team: ${w.team}, Blocked: ${w.blocked}`;
    return Object.freeze({ team: w.team, blocked: w.blocked, label });
  }));
};

export const rosterBusyBoard = (assignments, lang) => {
  const workload = teamWorkload(assignments);
  const teams = workload.length;
  const busy = workload.filter(w => w.total > 0).length;
  const label = lang === 'ar'
    ? `المشغول: ${busy} من ${teams} فريق`
    : `Busy: ${busy} of ${teams} teams`;
  return Object.freeze({ teams, busy, label });
};

export const rosterIdleBoard = (assignments, lang) => {
  const workload = teamWorkload(assignments);
  const teams = workload.length;
  const idle = workload.filter(w => w.total === 0).length;
  const label = lang === 'ar'
    ? `الخامل: ${idle} من ${teams} فريق`
    : `Idle: ${idle} of ${teams} teams`;
  return Object.freeze({ teams, idle, label });
};

export const teamTotalBoard = (assignments, lang) => {
  const workload = teamWorkload(assignments);
  return Object.freeze(workload.map(w => {
    const label = lang === 'ar'
      ? `الإجمالي: ${w.total}`
      : `Total: ${w.total}`;
    return Object.freeze({ team: w.team, total: w.total, label });
  }));
};

export const teamBlockedShareBoard = (assignments, lang) => {
  const workload = teamWorkload(assignments);
  const total = workload.reduce((s, w) => s + w.total, 0);
  const blocked = workload.reduce((s, w) => s + w.blocked, 0);
  const percent = total === 0 ? null : Math.round((blocked / total) * 100);
  const label = lang === 'ar'
    ? `الإجمالي: ${total}، المحجوب: ${blocked}`
    : `Total: ${total}, Blocked: ${blocked}`;
  return Object.freeze({ total, blocked, percent, label });
};

export const teamActiveShareBoard = (assignments, lang) => {
  const workload = teamWorkload(assignments);
  const total = workload.reduce((s, w) => s + w.total, 0);
  const active = workload.reduce((s, w) => s + w.active, 0);
  const percent = total === 0 ? null : Math.round((active / total) * 100);
  const label = lang === 'ar'
    ? `الإجمالي: ${total}، النشط: ${active}`
    : `Total: ${total}, Active: ${active}`;
  return Object.freeze({ total, active, percent, label });
};

export const teamDoneShareBoard = (assignments, lang) => {
  const total = Array.isArray(assignments) ? assignments.length : 0;
  const done = Array.isArray(assignments) ? assignments.filter(a => a.status === 'done').length : 0;
  const percent = total === 0 ? null : Math.round((done / total) * 100);
  const label = lang === 'ar'
    ? `المنجز: ${done} من ${total}`
    : `Done: ${done} of ${total}`;
  return Object.freeze({ total, done, percent, label });
};

export const teamQueuedShareBoard = (assignments, lang) => {
  const total = Array.isArray(assignments) ? assignments.length : 0;
  const queued = Array.isArray(assignments) ? assignments.filter(a => a.status === 'queued').length : 0;
  const percent = total === 0 ? null : Math.round((queued / total) * 100);
  const label = lang === 'ar'
    ? `الإجمالي: ${total}، في الانتظار: ${queued}`
    : `Total: ${total}, Queued: ${queued}`;
  return Object.freeze({ total, queued, percent, label });
};

/**
 * Render a simple HTML panel showing workload per team.
 * @param {Array} assignments - role assignments array passed to teamWorkload.
 * @param {string} lang - 'en' or 'ar' for language.
 * @returns {string} HTML string with a <section> containing one line per team.
 */
export const workloadPanel = (assignments, lang) => {
  const workload = teamWorkload(assignments);
  const rows = workload.map(w => {
    const teamLabel = lang === 'ar' ? `الفريق: ${w.team}` : `Team: ${w.team}`;
    const totalLabel = lang === 'ar' ? `الإجمالي: ${w.total}` : `Total: ${w.total}`;
    const blockedLabel = lang === 'ar' ? `المحجوب: ${w.blocked}` : `Blocked: ${w.blocked}`;
    const activeLabel = lang === 'ar' ? `النشط: ${w.active}` : `Active: ${w.active}`;
    return `<div>${teamLabel}, ${totalLabel}, ${blockedLabel}, ${activeLabel}</div>`;
  }).join('');
  return `<section>${rows}</section>`;
};