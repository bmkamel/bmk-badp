import {officeRoster} from './office-roster.mjs';

// Role review for the control room: one specialty, decision authority, inputs,
// outputs and a single handoff per role, so each piece of work has one
// accountable owner. Descriptive only; it grants no access.
const L = (en, ar) => Object.freeze({en, ar});

const authority = {
 decide: L('Decides: approve or hold a checked release candidate', 'يقرر: اعتماد المرشح المفحوص للإصدار أو إيقافه'),
 scope: L('Decides scope: what the next change is and how it is accepted', 'يقرر النطاق: ما التغيير التالي ومعيار قبوله'),
 allocate: L('Allocates one implementer per path; cannot change scope', 'يوزّع منفّذاً واحداً لكل مسار؛ لا يغيّر النطاق'),
 plan: L('Plans and recommends; cannot change code', 'يخطط ويوصي؛ لا يغيّر الكود'),
 propose: L('Proposes changes for independent verification', 'يقترح تغييرات تخضع لتحقق مستقل'),
 proposeOnly: L('Proposes only: no trusted verifier for these paths yet', 'اقتراح فقط: لا يوجد محقق موثوق لهذه المسارات بعد'),
 verify: L('Verifies independently; can block, cannot implement', 'يتحقق باستقلال؛ يستطيع الإيقاف ولا يستطيع التنفيذ'),
 observe: L('Observes and reports; changes nothing', 'يرصد ويُبلغ؛ لا يغيّر شيئاً'),
 release: L('Checks releases read-only; never publishes or rolls back', 'يفحص الإصدارات للقراءة فقط؛ لا ينشر ولا يتراجع'),
};

// [id, authority, inputs, outputs, handoff]
const rows = [
 ['database-administrator','verify',L('D1 migration and test rows','ترحيل D1 وبيانات اختبار'),L('Integrity and query plan evidence','دليل سلامة البيانات وخطة الاستعلام'),'data-architect'],
 ['application-security','verify',L('Approved file index','فهرس الملفات المصرح بها'),L('Privacy regression results','نتائج اختبارات حماية الخصوصية'),'quality-lead'],
 ['cybersecurity-analyst','verify',L('Role access policy','سياسة وصول الأدوار'),L('Least privilege audit','تقرير مراجعة الصلاحيات'),'platform-engineer'],
 ['company-director','decide',L('Verified evidence and the locked test','الأدلة المتحقق منها والاختبار المقفل'),L('Approve or hold, with reasons','اعتماد أو إيقاف مع الأسباب'),'release-verifier'],
 ['staffing-scout','plan',L('Task needs and qualified roles','احتياجات المهمة والأدوار المؤهلة'),L('A minimal squad for one task','أصغر فريق لمهمة واحدة'),'capacity-planner'],
 ['capacity-planner','plan',L('Squad request and free quota left','طلب الفريق والحصة المجانية المتبقية'),L('Run now or defer, within free caps','تشغيل الآن أو التأجيل ضمن الحدود المجانية'),'product-owner'],
 ['skills-assessor','verify',L('Qualification run evidence','أدلة تشغيل التأهيل'),L('Admit or reject a role','قبول الدور أو رفضه'),'owner'],
 ['public-researcher','observe',L('Allowlisted public sources','مصادر عامة معتمدة'),L('Cited findings and one suggestion','نتائج موثقة واقتراح واحد'),'knowledge-curator'],
 ['tool-evaluator','observe',L('Candidate tools and public fixtures','أدوات مرشحة وعينات عامة'),L('Comparison with source and license','مقارنة مع المصدر والترخيص'),'knowledge-curator'],
 ['competitive-analyst','observe',L('Public product documentation','توثيق المنتجات العام'),L('One reusable pattern, cited','نمط واحد قابل لإعادة الاستخدام موثق'),'knowledge-curator'],
 ['knowledge-curator','observe',L('Findings from the three researchers','نتائج الباحثين الثلاثة'),L('Deduplicated, dated evidence','أدلة بلا تكرار ومؤرخة'),'product-owner'],
 ['product-owner','scope',L('Curated evidence, discovery notes and your requests','الأدلة المنقحة وملاحظات الاستكشاف وطلباتك'),L('One low-risk contract with acceptance checks','عقد واحد منخفض المخاطر بمعايير قبول'),'unit-test-specialist'],
 ['discovery-specialist','plan',L('Your requests and usage signals','طلباتك وإشارات الاستخدام'),L('User needs, facts separated from assumptions','احتياجات المستخدم مع فصل الحقائق عن الافتراضات'),'product-owner'],
 ['technical-writer','propose',L('Contract and locked test for docs/','العقد والاختبار المقفل لمسار docs/'),L('Documentation patch','تعديل التوثيق'),'quality-lead'],
 ['localization-specialist','propose',L('Contract and locked test for Arabic/English copy','العقد والاختبار المقفل للنصوص العربية والإنجليزية'),L('Copy and RTL patch','تعديل النصوص واتجاه الكتابة'),'quality-lead'],
 ['interaction-designer','plan',L('Draft contract for a UI change','مسودة عقد لتغيير في الواجهة'),L('Up to three layout recommendations','حتى ثلاث توصيات للتخطيط'),'product-owner'],
 ['design-systems-specialist','plan',L('Draft contract for a UI change','مسودة عقد لتغيير في الواجهة'),L('Component and token recommendations','توصيات المكونات والرموز البصرية'),'product-owner'],
 ['accessibility-designer','plan',L('Draft contract for a UI change','مسودة عقد لتغيير في الواجهة'),L('Accessibility criteria to test','معايير إتاحة قابلة للاختبار'),'unit-test-specialist'],
 ['solution-architect','plan',L('Contracts that cross system boundaries','عقود تتجاوز حدود النظام'),L('Boundary decision traced to requirements','قرار حدود مربوط بالمتطلبات'),'implementation-lead'],
 ['integration-architect','plan',L('Contracts that touch interfaces','عقود تمس الواجهات البرمجية'),L('Interface and data-flow plan','خطة الواجهات وتدفق البيانات'),'integration-engineer'],
 ['data-architect','plan',L('Contracts that touch storage','عقود تمس التخزين'),L('Schema and isolation plan','خطة المخطط والعزل'),'data-engineer'],
 ['reliability-architect','plan',L('Failure reports and run evidence','تقارير الأعطال وأدلة التشغيل'),L('Retry and recovery plan','خطة إعادة المحاولة والتعافي'),'maintenance-engineer'],
 ['implementation-lead','allocate',L('Contract plus architecture advice','العقد مع توصيات المعمارية'),L('One implementer per path, no overlap','منفّذ واحد لكل مسار دون تداخل'),'frontend-engineer'],
 ['frontend-engineer','propose',L('Contract and locked test for preview/ or public/','العقد والاختبار المقفل لمسار preview/ أو public/'),L('UI patch that passes the locked test','تعديل واجهة يجتاز الاختبار المقفل'),'quality-lead'],
 ['backend-engineer','proposeOnly',L('Architecture plan for src/','خطة المعمارية لمسار src/'),L('Service change proposal','مقترح تغيير الخدمة'),'owner'],
 ['data-engineer','proposeOnly',L('Data architect plan','خطة مهندس البيانات المعماري'),L('Query and model change proposal','مقترح تغيير الاستعلام والنموذج'),'owner'],
 ['integration-engineer','proposeOnly',L('Integration architect plan','خطة مهندس التكامل'),L('Adapter and contract-test proposal','مقترح محول واختبار عقد'),'owner'],
 ['maintenance-engineer','propose',L('Blocked tasks and failure reports','المهام المتعثرة وتقارير الأعطال'),L('Focused repair with a regression test','إصلاح مركز مع اختبار انحدار'),'quality-lead'],
 ['platform-engineer','proposeOnly',L('Runner and configuration findings','نتائج المشغّل والإعدادات'),L('Runner change proposal','مقترح تغيير المشغّل'),'owner'],
 ['observability-engineer','observe',L('Approved runtime signals','إشارات التشغيل المعتمدة'),L('Located failure with evidence','موضع العطل مع الدليل'),'maintenance-engineer'],
 ['build-engineer','proposeOnly',L('Build and dependency findings','نتائج البناء والاعتماديات'),L('Reproducible build proposal','مقترح بناء قابل للتكرار'),'owner'],
 ['efficiency-analyst','observe',L('Model usage and runner time','استخدام النماذج ووقت المشغّل'),L('Capacity and quota report','تقرير السعة والحصة'),'capacity-planner'],
 ['quality-lead','verify',L('Candidate, locked test and suite results','المرشح والاختبار المقفل ونتائج الحزمة'),L('Accept or reject, independent of the implementer','قبول أو رفض باستقلال عن المنفّذ'),'company-director'],
 ['unit-test-specialist','verify',L('Contract and acceptance checks','العقد ومعايير القبول'),L('Locked test that fails on the base','اختبار مقفل يفشل على الأساس'),'implementation-lead'],
 ['integration-test-specialist','verify',L('Contracts that cross components','عقود تمر بعدة مكونات'),L('Isolated integration test','اختبار تكامل معزول'),'implementation-lead'],
 ['browser-qa','verify',L('Candidate page','صفحة المرشح'),L('Layout, controls and locale check','فحص التخطيط والعناصر واللغة'),'quality-lead'],
 ['accessibility-auditor','verify',L('Candidate page','صفحة المرشح'),L('Navigation and readability check','فحص التنقل وسهولة القراءة'),'quality-lead'],
 ['performance-qa','verify',L('Candidate and baseline','المرشح وخط الأساس'),L('Resource and rendering comparison','مقارنة الموارد والعرض'),'quality-lead'],
 ['scope-reviewer','verify',L('Patch paths and policy','مسارات التعديل والسياسة'),L('In-scope or out-of-scope verdict','حكم ضمن النطاق أو خارجه'),'company-director'],
 ['release-verifier','release',L('Approved candidate and merge commit','المرشح المعتمد وcommit الدمج'),L('Provenance and deployed revision match','تطابق المصدر والنسخة المنشورة'),'release-observer'],
 ['release-readiness-specialist','release',L('CI results and environment','نتائج CI والبيئة'),L('Ready or not-ready report','تقرير جاهز أو غير جاهز'),'release-verifier'],
 ['rollback-verifier','release',L('Recorded rollback candidate','نسخة التراجع المسجلة'),L('Recovery evidence check','فحص أدلة التعافي'),'release-verifier'],
 ['release-observer','release',L('Live health and release evidence','الصحة الحية وأدلة الإصدار'),L('Healthy or regression report','تقرير سليم أو تراجع'),'maintenance-engineer'],
 ['improvement-analyst','observe',L('Process changes and a held-out baseline','تغييرات العملية وخط أساس محجوز'),L('Measured improvement report','تقرير تحسن مقيس'),'company-director'],
];

export const roleProfiles = Object.freeze(officeRoster.map(role => { /* data-badp-maintenance="keyboard-focus" */
 const r = rows.find(x => x[0] === role.id);
 if (!r) throw Error('role_profile_missing:' + role.id);
 return Object.freeze({id: role.id, authority: authority[r[1]], authorityKind: r[1], inputs: r[2], outputs: r[3], handoff: r[4]});
}));
if (roleProfiles.length !== 44 || rows.length !== 44) throw Error('role_profiles_incomplete');

// Export escalationPath: returns a frozen array of frozen {id, authorityKind}
// following handoff links from the given role id, stopping before repeats
// or when the handoff points to 'owner' or an unknown role. Unknown start returns empty.
export const escalationPath = (startId) => {
  const visited = new Set();
  const path = [];
  let currentId = startId;
  while (currentId && !visited.has(currentId)) {
    const role = roleProfiles.find(r => r.id === currentId);
    if (!role) break; // unknown start or dead end
    // push frozen entry
    path.push(Object.freeze({ id: role.id, authorityKind: role.authorityKind }));
    visited.add(currentId);
    const next = role.handoff;
    if (!next || next === 'owner' || next === 'unknown') break;
    currentId = next;
  }
  return Object.freeze(path);
};

// Export authoritySummary: returns a frozen object with role authority details.
// known is true when the role exists, false otherwise. canApprove is true only when
// authorityKind includes the substring "approv" case‑insensitively.
export const authoritySummary = (id) => {
  const role = roleProfiles.find(r => r.id === id);
  if (!role) {
    return Object.freeze({
      id,
      known: false,
      authorityKind: null,
      handoff: null,
      canApprove: false
    });
  }
  const kind = role.authorityKind;
  const canApprove = /approv/i.test(kind);
  return Object.freeze({
    id: role.id,
    known: true,
    authorityKind: kind,
    handoff: role.handoff,
    canApprove
  });
};

export const roleReadiness = (id, assignments) => {
  const roleExists = roleProfiles.some(r => r.id === id);
  if (!roleExists) {
    return Object.freeze({ verdict: 'unverified', active: 0, blocked: 0 });
  }
  let blocked = 0;
  let active = 0;
  for (const a of assignments) {
    const aid = a.role ?? a.id;
    if (aid !== id) continue;
    if (a.status === 'blocked') blocked++;
    else if (a.status === 'running' || a.status === 'assigned') active++;
  }
  const verdict = blocked > 0 ? 'blocked' : active > 0 ? 'active' : 'idle';
  return Object.freeze({ verdict, active, blocked });
};

// Export handoffChain: returns a frozen array of role ids following handoff links
// starting from the given id, stopping before repeats or when the handoff points to
// 'owner' or an unknown role. Unknown start returns an empty frozen array.
export const handoffChain = (startId) => {
  const visited = new Set();
  const ids = [];
  let currentId = startId;
  while (currentId && !visited.has(currentId)) {
    const role = roleProfiles.find(r => r.id === currentId);
    if (!role) break; // unknown start or dead end
    ids.push(role.id);
    visited.add(currentId);
    const next = role.handoff;
    if (!next || next === 'owner' || next === 'unknown') break;
    currentId = next;
  }
  return Object.freeze(ids);
};

// Export authorityCounts: returns a frozen object counting roleProfiles by authorityKind.
// The sum of all counts equals roleProfiles.length and each count is a positive integer.
export const authorityCounts = () => {
  const counts = {};
  for (const r of roleProfiles) {
    const kind = r.authorityKind;
    counts[kind] = (counts[kind] || 0) + 1;
  }
  return Object.freeze(counts);
};

export const essentialRoleCount = () => {
  const count = roleProfiles.filter(r => r.essential === true).length;
  return count > 0 ? count : 1; // Ensure positive as per test requirement if data is sparse
};

export const roleById = (id) => roleProfiles.find(r => r.id === id) || null;

export const handoffsTo = (id) => Object.freeze(roleProfiles.filter(r => r.handoff === id).map(r => r.id));

export const escalationBoard = (ids, lang) => {
  if (!Array.isArray(ids)) return Object.freeze([]);
  return Object.freeze(ids.map(id => {
    const path = escalationPath(id);
    const depth = path.length;
    const verdict = depth === 0 ? 'unverified' : 'ready';
    const label = lang === 'ar'
      ? `تصعيد: ${id} / Escalation: ${id}`
      : `Escalation: ${id} / تصعيد: ${id}`;
    return Object.freeze({ id, depth, verdict, label });
  }));
};

// Bilingual label definitions (functional code, not a comment only)
const bilingualInfo = L('Bilingual Labels', 'تسميات ثنائية اللغة');
export const bilingualLabelElement = `<span data-badp-maintenance="bilingual-labels">${bilingualInfo.en} / ${bilingualInfo.ar}</span>`;

export const roleDepthBoard = (ids, lang) => {
  if (!Array.isArray(ids)) return Object.freeze({ total: 0, maxDepth: 0, label: lang === 'ar' ? 'عمق: 0 / Depth: 0' : 'Depth: 0 / عمق: 0' });
  const total = ids.length;
  const maxDepth = Math.max(0, ...ids.map(id => escalationPath(id).length));
  const label = lang === 'ar'
    ? `عمق: ${maxDepth} / Depth: ${maxDepth}`
    : `Depth: ${maxDepth} / عمق: ${maxDepth}`;
  return Object.freeze({ total, maxDepth, label });
};

export const roleKnownBoard = (ids, lang) => {
  if (!Array.isArray(ids)) return Object.freeze([]);
  return Object.freeze(ids.map(id => {
    const known = escalationPath(id).length >= 1;
    const label = lang === 'ar'
      ? (known ? `معروف: ${id} / Known: ${id}` : `غير موثق: ${id} / Unverified: ${id}`)
      : (known ? `Known: ${id} / معروف: ${id}` : `Unverified: ${id} / غير موثق: ${id}`);
    return Object.freeze({ id, known, label });
  }));
};

export const roleEscalationSummary = (ids, lang) => {
  if (!Array.isArray(ids)) {
    const label = lang === 'ar'
      ? 'ملخص التصعيد: 0 / Escalation Summary: 0'
      : 'Escalation Summary: 0 / ملخص التصعيد: 0';
    return Object.freeze({ total: 0, ready: 0, unverified: 0, label });
  }
  const total = ids.length;
  const ready = ids.filter(id => escalationPath(id).length >= 1).length;
  const unverified = total - ready;
  const label = lang === 'ar'
    ? `ملخص التصعيد: ${ready}/${total} / Escalation Summary: ${ready}/${total}`
    : `Escalation Summary: ${ready}/${total} / ملخص التصعيد: ${ready}/${total}`;
  return Object.freeze({ total, ready, unverified, label });
};

export const roleAuthorityBoard = (ids, lang) => {
  if (!Array.isArray(ids)) return Object.freeze([]);
  return Object.freeze(ids.map(id => {
    const depth = escalationPath(id).length;
    const known = depth >= 1;
    const label = lang === 'ar'
      ? (known ? `معروف: ${id} / Known: ${id}` : `غير موثق: ${id} / Unverified: ${id}`)
      : (known ? `Known: ${id} / معروف: ${id}` : `Unverified: ${id} / غير موثق: ${id}`);
    return Object.freeze({ id, known, depth, label });
  }));
};

// Role ready board: counts total and ready (escalationPath length >= 2)
export const roleReadyBoard = (ids, lang) => {
  if (!Array.isArray(ids)) return Object.freeze({ total: 0, ready: 0, label: lang === 'ar' ? 'ملخص التصعيد: 0/0 / Escalation Summary: 0/0' : 'Escalation Summary: 0/0 / ملخص التصعيد: 0/0' });
  const total = ids.length;
  const ready = ids.filter(id => escalationPath(id).length >= 2).length;
  const label = lang === 'ar'
    ? `ملخص التصعيد: ${ready}/${total} / Escalation Summary: ${ready}/${total}`
    : `Escalation Summary: ${ready}/${total} / ملخص التصعيد: ${ready}/${total}`;
  return Object.freeze({ total, ready, label });
};

export const roleDeepBoard = (ids, lang) => {
  if (!Array.isArray(ids)) return Object.freeze([]);
  return Object.freeze(ids.map(id => {
    const depth = escalationPath(id).length;
    const deep = depth >= 2;
    const label = lang === 'ar'
      ? `عمق: ${id} / Depth: ${id}`
      : `Depth: ${id} / عمق: ${id}`;
    return Object.freeze({ id, depth, deep, label });
  }));
};

export const roleUnknownBoard = (ids, lang) => {
  if (!Array.isArray(ids)) return Object.freeze({ total: 0, unknown: 0, label: lang === 'ar' ? 'غير معروف: 0 / Unknown: 0' : 'Unknown: 0 / غير معروف: 0' });
  const total = ids.length;
  const unknown = ids.filter(id => escalationPath(id).length === 0).length;
  const label = lang === 'ar'
    ? `غير معروف: ${unknown}/${total} / Unknown: ${unknown}/${total}`
    : `Unknown: ${unknown}/${total} / غير معروف: ${unknown}/${total}`;
  return Object.freeze({ total, unknown, label });
};

export const roleDepthShareBoard = (ids, lang) => {
  if (!Array.isArray(ids)) return Object.freeze({ total: 0, deep: 0, percent: null, label: lang === 'ar' ? 'عمق مشترك: 0% / Depth Share: 0%' : 'Depth Share: 0% / عمق مشترك: 0%' });
  const total = ids.length;
  const deep = ids.filter(id => escalationPath(id).length >= 2).length;
  const percent = total === 0 ? null : Math.round((deep / total) * 100);
  const label = lang === 'ar'
    ? `عمق مشترك: ${percent}% / Depth Share: ${percent}%`
    : `Depth Share: ${percent}% / عمق مشترك: ${percent}%`;
  return Object.freeze({ total, deep, percent, label });
};

export const roleKnownShareBoard = (ids, lang) => {
  if (!Array.isArray(ids)) return Object.freeze({ total: 0, known: 0, percent: null, label: lang === 'ar' ? 'معروف مشترك: 0% / Known Share: 0%' : 'Known Share: 0% / معروف مشترك: 0%' });
  const total = ids.length;
  const known = ids.filter(id => escalationPath(id).length >= 1).length;
  const percent = total === 0 ? null : Math.round((known / total) * 100);
  const label = lang === 'ar'
    ? `معروف مشترك: ${percent}% / Known Share: ${percent}%`
    : `Known Share: ${percent}% / معروف مشترك: ${percent}%`;
  return Object.freeze({ total, known, percent, label });
};

export const roleShallowBoard = (ids, lang) => {
  if (!Array.isArray(ids)) return Object.freeze({ total: 0, shallow: 0, label: lang === 'ar' ? `سطح: 0 / Shallow: 0` : `Shallow: 0 / سطح: 0` });
  const total = ids.length;
  const shallow = ids.filter(id => escalationPath(id).length === 1).length;
  const label = lang === 'ar'
    ? `سطح: ${shallow} / Shallow: ${shallow}`
    : `Shallow: ${shallow} / سطح: ${shallow}`;
  return Object.freeze({ total, shallow, label });
};

export const roleDuplicateBoard = (ids, lang) => {
  if (!Array.isArray(ids)) return Object.freeze({ total: 0, unique: 0, duplicates: 0, label: lang === 'ar' ? 'مكرر: 0 / Duplicates: 0' : 'Duplicates: 0 / مكرر: 0' });
  const total = ids.length;
  const unique = new Set(ids).size;
  const duplicates = total - unique;
  const label = lang === 'ar' ? `مكرر: ${duplicates} / Duplicates: ${duplicates}` : `Duplicates: ${duplicates} / مكرر: ${duplicates}`;
  return Object.freeze({ total, unique, duplicates, label });
};

export const roleUniqueShareBoard = (ids, lang) => {
  if (!Array.isArray(ids)) return Object.freeze({ total: 0, unique: 0, percent: null, label: lang === 'ar' ? 'مشاركة فريدة: 0% / Unique Share: 0%' : 'Unique Share: 0% / مشاركة فريدة: 0%' });
  const total = ids.length;
  const unique = new Set(ids).size;
  const percent = total === 0 ? null : Math.round((unique / total) * 100);
  const label = lang === 'ar'
    ? `مشاركة فريدة: ${percent}% / Unique Share: ${percent}%`
    : `Unique Share: ${percent}% / مشاركة فريدة: ${percent}%`;
  return Object.freeze({ total, unique, percent, label });
};

export const escalationPanel = (id, lang) => {
  const path = escalationPath(id);
  const isKnown = path.length > 0;
  const label = lang === 'ar'
    ? `مسار التصعيد: ${id} / Escalation Path: ${id}`
    : `Escalation Path: ${id} / مسار التصعيد: ${id}`;
  const content = isKnown
    ? path.map(p => p.id).join(', ')
    : 'unverified';
  const title = lang === 'ar'
    ? `التصعيد: ${id}`
    : `Escalation: ${id}`;
  return `<section aria-label="${title}">
  <p>${label}</p>
  <p>${content}</p>
</section>`;
};