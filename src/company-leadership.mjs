// Owner-delegated operating mandates for the existing BADP roster.
// These are application decisions, not GitHub or Cloudflare account permissions.
const L=(en,ar)=>Object.freeze({en,ar});
const mandate=(id,title,reportsTo,skills,actions,scope)=>Object.freeze({
 id,title,reportsTo,skills:Object.freeze(skills),actions:Object.freeze(actions),scope,
});
export const leadership=Object.freeze({
 'company-director':mandate('company-director',L('General Manager','المدير العام'),'owner',
  [L('Prioritization and delivery','ترتيب الأولويات والتسليم'),L('Risk and release governance','إدارة المخاطر وحوكمة الإصدارات'),L('Budget and capacity control','ضبط التكلفة والسعة')],
  ['select-authorized-work','hold-release','hand-off-verified-release'],
  L('Select and assign authorized BADP work; hold a release when evidence is missing; hand routine verified releases to the release verifier. No direct merge or deploy.',
    'يختار ويوزع مهام BADP المصرح بها، ويوقف الإصدار عند نقص الأدلة، ويسلّم الإصدار المتحقق منه لمسؤول النشر. لا يدمج أو ينشر بنفسه.')),
 'solution-architect':mandate('solution-architect',L('Technical Director','المدير التقني'),'company-director',
  [L('Software architecture and technical trade-offs','معمارية البرمجيات والمفاضلات التقنية'),L('Reliability and provider routing','الاعتمادية وتوجيه المزودين'),L('Testable contracts and isolation','عقود قابلة للاختبار وعزل التنفيذ')],
  ['set-technical-contract','hold-out-of-scope-work'],
  L('Set the technical contract and allowed paths for a delegated task. Hold work outside the contract and hand implementation to delivery and verification to independent QA.',
    'يحدد العقد التقني والملفات المسموح بها للمهمة المفوضة، ويوقف ما يتجاوز النطاق، ويسلّم التنفيذ للفريق والفحص لمراجع مستقل.')),
 'staffing-scout':mandate('staffing-scout',L('HR manager','مدير الموارد البشرية'),'company-director',
  [L('Skill-gap analysis and squad design','تحليل فجوات المهارات وتشكيل الفرق'),L('Competency assessment and onboarding','تقييم الكفاءات وتأهيل الموظفين'),L('Workload and capacity planning','توزيع الحمل والتخطيط للسعة')],
  ['staff-qualified-sandbox-role','open-specialist-candidate'],
  L('Staff isolated work with independently qualified specialists. Define new role charters, skills, experience and qualification requirements; never self-qualify or grant infrastructure access.',
    'يوزّع المختصين المؤهلين باستقلال على العمل المعزول، ويضع مهام الدور الجديد ومهاراته وخبراته وشروط تأهيله. لا يعتمد تأهيله بنفسه ولا يمنح وصولاً للبنية التحتية.')),
});

export function requireLeadershipDecision(actor,action) {
 if(typeof actor!=='string'||!Object.hasOwn(leadership,actor)||!leadership[actor].actions.includes(action))throw Error('leadership_decision_not_delegated');
 return actor;
}
