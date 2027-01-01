// Required practice is separate from evidence of completion or qualification.
const practice={
 'company-director':['Prioritize by benefit, risk and capacity. Record the decision, responsible lead and review gate.','رتّب العمل حسب الفائدة والمخاطر والسعة وحدد المسؤول وبوابة المراجعة.'],
 'staffing-scout':['Compare demand with qualified capacity. Identify missing specialties and avoid overlapping assignments.','قارن الطلب بالسعة المعتمدة وحدد التخصص الناقص وتداخل المسؤوليات.'],
 'capacity-planner':['Estimate the request and token envelope. Defer to the reset window if either cap is exhausted.','احسب حصص الطلبات والرموز وأجّل العمل عند بلوغ أي حد.'],
 'skills-assessor':['Require passing and failing examples, independent review and a reproducible run reference.','اطلب حالة نجاح وحالة رفض ودليل تشغيل ومراجعة مستقلة.'],
 'public-researcher':['Corroborate claims against primary sources. Capture retrieval dates, licenses and conflicting evidence.','قارن المصادر الأصلية وسجل التواريخ والتراخيص والأدلة المتعارضة.'],
 'tool-evaluator':['Benchmark alternatives on identical inputs. Compare latency, accuracy and resource limits.','اختبر البدائل بنفس المدخلات وقارن الزمن والدقة والموارد.'],
 'competitive-analyst':['Map one competitor journey to actual repository evidence. Distinguish partial support from parity.','اربط رحلة استخدام لدى المنافس بأدلة المشروع وميّز التغطية الجزئية عن التكافؤ.'],
 'knowledge-curator':['Normalize duplicate claims and retain provenance and revision dates.','وحّد النتائج المكررة مع حفظ المصدر وتاريخ المراجعة.'],
 'product-owner':['Specify the user outcome, exclusions, measurable acceptance and rollback criteria.','حدد نتيجة المستخدم والاستثناءات ومعايير القبول والتراجع.'],
 'discovery-specialist':['Separate observed pain from assumptions and define the smallest experiment.','افصل المشكلات المرصودة عن الافتراضات وحدد أصغر تجربة.'],
 'technical-writer':['Check examples against the current interface and document recovery steps.','طابق الأمثلة مع النسخة الحالية ووثّق خطوات الاستعادة.'],
 'localization-specialist':['Check Arabic plurals, RTL ordering, mixed identifiers and English fallback.','اختبر صيغ الجمع واتجاه العربية والمعرفات المختلطة واللغة البديلة.'],
 'interaction-designer':['Specify keyboard flow, focus restoration and empty, pending and error states.','صمم التنقل بلوحة المفاتيح واستعادة التركيز وحالات الانتظار والخطأ.'],
 'design-systems-specialist':['Map reusable tokens to components. Compare both themes at mobile and desktop widths.','اربط متغيرات التصميم بالمكونات واختبر المظهرين على الهاتف والحاسوب.'],
 'accessibility-designer':['Specify accessible names, focus visibility and target size for each control.','حدد الاسم الميسر ووضوح التركيز ومساحة اللمس لكل عنصر.'],
 'solution-architect':['Bound interfaces and dependencies. Require independent verification and a rollback path.','حدد الواجهات والاعتماديات واشترط تحققًا مستقلًا ومسار تراجع.'],
 'integration-architect':['Specify versioned contracts, idempotency and timeout handling.','حدد إصدارات العقود ومنع تكرار الأثر وحدود الانتظار.'],
 'data-architect':['Model keys, tenancy, retention and migration invariants before schema changes.','صمم المفاتيح وعزل البيانات والاحتفاظ بها وشروط الترحيل.'],
 'reliability-architect':['Define failure domains, retry budgets and measurable recovery targets.','حدد نطاقات الأعطال وحدود المحاولة وأهداف التعافي.'],
 'implementation-lead':['Assign one writer per file. Sequence dependencies and reserve a separate verifier.','عيّن منفذًا واحدًا لكل ملف ورتّب الاعتماديات وحدد مراجعًا مستقلًا.'],
 'frontend-engineer':['Handle asynchronous states, preserve focus and verify responsive RTL layout.','عالج التحديثات غير المتزامنة واحفظ التركيز واختبر التصميم العربي المتجاوب.'],
 'backend-engineer':['Specify Worker request validation, bounded retries and idempotent state transitions.','حدد تحقق الطلبات في Workers وإعادة المحاولة وانتقالات الحالة الآمنة.'],
 'data-engineer':['Use parameterized queries and compare indexed plans and row counts before and after changes.','استخدم معاملات الاستعلام وقارن الفهارس وأعداد الصفوف قبل التعديل وبعده.'],
 'integration-engineer':['Check adapter schemas and distinguish temporary failures from permanent rejections.','راجع عقود الربط وميّز الأعطال المؤقتة عن الرفض الدائم.'],
 'maintenance-engineer':['Reproduce on current main, isolate the smallest fix and pin a regression test.','أعد إنتاج الخطأ على النسخة الحالية وحدد أصغر إصلاح واختبار منع التكرار.'],
 'platform-engineer':['Verify Worker bindings, environment separation and deployment provenance.','راجع ارتباطات Workers وعزل البيئات ومصدر النشر.'],
 'observability-engineer':['Correlate request, run, assignment and release IDs without logging user content.','اربط معرفات الطلب والتشغيل والتكليف والنشر دون تسجيل محتوى المستخدم.'],
 'build-engineer':['Check repeatable builds, dependency versions and artifact integrity.','تحقق من قابلية تكرار البناء وإصدارات الاعتماديات وسلامة المخرجات.'],
 'efficiency-analyst':['Compare accepted outcomes per request and latency. Keep unknown cost explicit.','قارن النتائج المقبولة لكل طلب وزمن الاستجابة وبيّن التكلفة المجهولة.'],
 'quality-lead':['Require independent positive, negative and regression evidence for the exact candidate.','اشترط اختبارات مستقلة للقبول والرفض ومنع التكرار لنفس التغيير.'],
 'unit-test-specialist':['Exercise boundaries, invalid input and counterexamples that fail on the old revision.','اختبر الحدود والمدخلات غير الصالحة وحالات تفشل على النسخة القديمة.'],
 'integration-test-specialist':['Exercise retries, partial failures and state persistence with isolated adapters.','اختبر إعادة المحاولة والأعطال الجزئية واستمرار الحالة في بيئة معزولة.'],
 'browser-qa':['Run real Chromium journeys in Arabic and English and assert persisted side effects.','نفّذ رحلة استخدام حقيقية في Chromium باللغتين وافحص ما حُفظ فعليًا.'],
 'accessibility-auditor':['Audit keyboard access, semantics and visible focus against the rendered interface.','دقق التنقل بلوحة المفاتيح والدلالات والتركيز في الواجهة المعروضة.'],
 'performance-qa':['Compare latency percentiles and payload sizes under a controlled workload.','قارن نسب زمن الاستجابة وأحجام البيانات تحت حمل مضبوط.'],
 'scope-reviewer':['Compare exact changed paths with the approved contract and flag unrelated changes.','قارن الملفات المعدلة بالعقد المعتمد وأبلغ عن أي تغيير خارج نطاقه.'],
 'release-verifier':['Match reviewed commit, artifact digest and live source revision. Hold on mismatch.','طابق المراجعة وبصمة المخرجات ونسخة النشر وأوقف الاعتماد عند الاختلاف.'],
 'release-readiness-specialist':['Check CI, additive migrations and the verified recovery candidate.','راجع الاختبارات والترحيلات الإضافية ونسخة الاستعادة الموثقة.'],
 'rollback-verifier':['Check the previous healthy version and recovery evidence without initiating rollback.','افحص النسخة السليمة السابقة وأدلة الاستعادة دون تنفيذ التراجع.'],
 'release-observer':['Correlate live health with the exact deployment and report regressions.','اربط الصحة الحية بالنشر المحدد وسجل أي تراجع.'],
 'improvement-analyst':['Separate idle, blocked and shipped outcomes and compare to a held-out baseline.','افصل الخمول والتعثر والتسليم وقارن بخط أساس مستقل.'],
 'database-administrator':['Replay migrations on disposable SQLite, verify foreign keys and check indexed query plans.','أعد الترحيل في SQLite معزولة وافحص المفاتيح الخارجية وخطط الفهارس.'],
 'application-security':['Review data minimization and validate source access and redaction with offline fixtures.','راجع تقليل البيانات واختبر حدود قراءة الملفات وحجب البيانات الحساسة محليًا.'],
 'cybersecurity-analyst':['Check least privilege, separation of duties and access drift against reviewed policy.','راجع أقل صلاحية وفصل المهام وأي انحراف عن سياسة الوصول.']
};
export function skillFor(id){
 const pair=Object.hasOwn(practice,id)?practice[id]:null;
 return pair?{en:pair[0],ar:pair[1]}:null;
}

// -------------------------------------------------------------------
// Skill Gap Report
// -------------------------------------------------------------------
/**
 * Generate an HTML section that lists known roles with their bilingual skill
 * names and marks unknown ids as gaps that need hiring or training.
 *
 * @param {string[]} ids  Array of role identifiers (may contain unknown ids).
 * @param {string}   lang Language code – "en" for English, "ar" for Arabic.
 * @returns {string} HTML string respecting directionality and honest empty state.
 */
export function skillGapReport(ids, lang) {
  // Helper to HTML‑escape identifiers.
  const esc = (str) => String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

  // Empty / no‑role case – must be honest and match the test regex.
  if (!Array.isArray(ids) || ids.length === 0) {
    const en = "No roles assessed — unverified";
    const ar = "لم تُقيَّم أي أدوار — غير مُتحقَّق منها";
    return `<section data-badp-maintenance="empty-state" dir="ltr"><p lang="en">${en}</p><p lang="ar" dir="rtl">${ar}</p></section>`;
  }

  const direction = lang === "ar" ? "rtl" : "ltr";
  const listItems = ids.map((id) => {
    const skill = skillFor(id);
    if (skill) {
      const name = skill[lang] || skill.en; // fallback to English if missing
      return `<li>${esc(name)}</li>`;
    }
    // Unknown id – mark as a gap.
    const gapLabel = lang === "ar" ? "فجوة" : "gap";
    return `<li class="gap">${esc(id)} (${gapLabel})</li>`;
  }).join("\n");

  return `<section dir="${direction}"><ul>\n${listItems}\n</ul></section>`;
}

export function skillCoverage(ids, lang) {
  const arr = Array.isArray(ids) ? ids : [];
  const total = arr.length;
  const known = arr.filter(id => skillFor(id) !== null).length;
  const unknown = total - known;
  const percent = total === 0 ? null : Math.round((known / total) * 100);
  const label = lang === 'ar'
    ? (total === 0 ? 'لا توجد أدوار' : unknown > 0 ? `تغطية ${percent}٪ مع فجوات` : `تغطية كاملة ${percent}٪`)
    : (total === 0 ? 'No roles assessed' : unknown > 0 ? `Coverage ${percent}% with gaps` : `Full coverage ${percent}%`);
  return Object.freeze({ total, known, unknown, percent, label });
}

export function trainingPlan(ids, lang) {
  if (!Array.isArray(ids)) return Object.freeze([]);
  const plan = ids.map(id => {
    const skill = skillFor(id);
    const action = skill ? 'practice' : 'train';
    const label = skill ? skill[lang] || skill.en : (lang === 'ar' ? 'فجوة' : 'gap');
    return Object.freeze({ id, action, label });
  });
  return Object.freeze(plan);
}

export function practiceChecklist(id, lang) {
  const skill = skillFor(id);
  if (!skill) return Object.freeze([]);
  const text = lang === 'ar' ? skill.ar : skill.en;
  return Object.freeze([text]);
}

export function skillNames(id){
  const skill=skillFor(id);
  return skill?Object.freeze({en:skill.en,ar:skill.ar}):null;
}

export function skillPractice(id, lang) {
  const skill = skillFor(id);
  if (!skill) return null;
  return lang === 'ar' ? skill.ar : skill.en;
}

export function knownSkillCount(ids){
  if (!Array.isArray(ids)) return 0;
  return ids.filter(id=>skillFor(id) !== null).length;
}

export function skillBoard(ids, lang) {
  if (!Array.isArray(ids)) return Object.freeze([]);
  const board = ids.map(id => {
    const skill = skillFor(id);
    const known = skill !== null;
    const label = known ? (skill[lang] || skill.en) : (lang === 'ar' ? 'فجوة' : 'gap');
    return Object.freeze({ id, known, label });
  });
  return Object.freeze(board);
}

export function skillReadinessBoard(ids, lang) {
  const arr = Array.isArray(ids) ? ids : [];
  const total = arr.length;
  const known = arr.filter(id => skillFor(id) !== null).length;
  const gaps = total - known;
  const ready = total > 0 && gaps === 0;
  const label = lang === 'ar'
    ? (total === 0 ? 'لا توجد أدوار' : gaps > 0 ? `جاهزية مع فجوات (${gaps})` : 'جاهزية كاملة')
    : (total === 0 ? 'No roles assessed' : gaps > 0 ? `Readiness with gaps (${gaps})` : 'Fully ready');
  return Object.freeze({ total, known, gaps, ready, label });
}

export function skillPracticeBoard(ids, lang) {
  if (!Array.isArray(ids)) return Object.freeze([]);
  const board = ids.map(id => {
    const skill = skillFor(id);
    const known = skill !== null;
    const mode = known ? 'practice' : 'train';
    const label = lang === 'ar'
      ? (known ? 'تدريب عملي' : 'تدريب')
      : (known ? 'Practice' : 'Train');
    return Object.freeze({ id, known, mode, label });
  });
  return Object.freeze(board);
}

export function skillGapBoard(ids, lang) {
  if (!Array.isArray(ids)) return Object.freeze([]);
  const board = ids.map(id => {
    const skill = skillFor(id);
    const known = skill !== null;
    const action = known ? 'practice' : 'train';
    const label = lang === 'ar'
      ? (known ? 'تدريب عملي' : 'تدريب')
      : (known ? 'Practice' : 'Train');
    return Object.freeze({ id, known, action, label });
  });
  return Object.freeze(board);
}

export function skillCoverageBoard(ids, lang) {
  const arr = Array.isArray(ids) ? ids : [];
  const total = arr.length;
  const known = arr.filter(id => skillFor(id) !== null).length;
  const percent = total === 0 ? null : Math.round((known / total) * 100);
  const label = lang === 'ar'
    ? (total === 0 ? 'لا توجد أدوار' : `تغطية ${percent}٪`)
    : (total === 0 ? 'No roles assessed' : `Coverage ${percent}%`);
  return Object.freeze({ total, known, percent, label });
}

export function skillGapCountBoard(ids, lang){
  const arr = Array.isArray(ids) ? ids : [];
  const total = arr.length;
  const known = arr.filter(id=>skillFor(id) !== null).length;
  const gaps = total - known;
  const label = lang === 'ar'
    ? (total === 0 ? 'لا توجد أدوار' : `فجوات ${gaps}`)
    : (total === 0 ? 'No roles assessed' : `Gaps ${gaps}`);
  return Object.freeze({ total, known, gaps, label });
}

export function skillKnownBoard(ids, lang) {
  if (!Array.isArray(ids)) return Object.freeze([]);
  const board = ids.map(id => {
    const skill = skillFor(id);
    const known = skill !== null;
    const label = known
      ? (lang === 'ar' ? 'معرفة' : 'Known')
      : (lang === 'ar' ? 'فجوة' : 'Gap');
    return Object.freeze({ id, known, label });
  });
  return Object.freeze(board);
}

export function skillCoverageShareBoard(ids, lang) {
  const arr = Array.isArray(ids) ? ids : [];
  const total = arr.length;
  const known = arr.filter(id => skillFor(id) !== null).length;
  const percent = total === 0 ? null : Math.round((known / total) * 100);
  const label = lang === 'ar'
    ? (total === 0 ? 'غير مُتحقَّق' : `نسبة التغطية ${percent}٪`)
    : (total === 0 ? 'Unverified' : `Coverage share ${percent}%`);
  return Object.freeze({ total, known, percent, label });
}

export function skillDuplicateBoard(ids, lang) {
  const arr = Array.isArray(ids) ? ids : [];
  const total = arr.length;
  const unique = new Set(arr).size;
  const duplicates = total - unique;
  const label = lang === 'ar' ? `تكرارات: ${duplicates}` : `Duplicates: ${duplicates}`;
  return Object.freeze({ total, unique, duplicates, label });
}

// -------------------------------------------------------------------
// Skill Coverage Panel
// Returns an HTML section listing known role names and unknown ids as gaps.
// Bilingual support with proper dir attribute for Arabic and an honest empty state.
export function skillCoveragePanel(ids, lang) {
  // Helper to HTML‑escape text.
  const esc = (str) => String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

  // Empty or invalid input – honest empty state.
  if (!Array.isArray(ids) || ids.length === 0) {
    const enMsg = "No roles assessed";
    const arMsg = "لم تُقيَّم أي أدوار — غير مُتحقَّق منها";
    const dir = lang === "ar" ? "rtl" : "ltr";
    return `<section dir="${dir}"><p lang="en">${enMsg}</p><p lang="ar" dir="rtl">${arMsg}</p></section>`;
  }

  const direction = lang === "ar" ? "rtl" : "ltr";
  const listItems = ids.map((id) => {
    const skill = skillFor(id);
    if (skill) {
      const name = skill[lang] || skill.en; // fallback to English
      return `<li>${esc(name)}</li>`;
    }
    // Unknown identifier – treat as a hiring gap.
    const gapLabel = lang === "ar" ? "فجوة" : "gap";
    return `<li>${esc(gapLabel)}: ${esc(id)}</li>`;
  }).join("\n");

  return `<section dir="${direction}"><ul>\n${listItems}\n</ul></section>`;
}
