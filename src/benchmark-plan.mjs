// Each benchmark is a question for the local product, never an execution permit.
export const roadmap=new Map([
 ['browser testing',[1,'browser-qa','Run the BADP office in Chromium in Arabic and English. Verify project lookup and persisted team intake. Open and close generated design sections and verify task report counts and literal attachment text.','اختبار المكتب في Chromium بالعربية والإنجليزية وقراءة الملفات وتسجيل الطلبات، وفتح أقسام التصميم المولّد وإغلاقها والتحقق من أعداد التقرير وعرض المرفق كنص.']],
 ['design system',[2,'design-systems-specialist','Use shared design tokens in generated design and report views. Verify 360px, RTL and both color themes.','توحيد متغيرات التصميم في التصميم والتقرير المولّدين واختبار عرض 360 بكسل واتجاه العربية والمظهرين.']],
 ['version history',[3,'frontend-engineer','Compare two versions and restore the selected one as a new revision without losing either original.','مقارنة نسختين واستعادة إحداهما كإصدار جديد مع الاحتفاظ بالأصلين.']],
 ['visual edits',[4,'interaction-designer','Edit a selected preview element and verify that unrelated elements remain unchanged.','تعديل عنصر محدد بالمعاينة مع اختبار بقاء العناصر الأخرى دون تغيير.']],
 ['security scan',[5,'quality-lead','Show the outcome of existing checks per release with links and an explicit unknown state.','عرض نتائج الفحوص الحالية لكل إصدار مع روابط وحالة صريحة عند غياب الأدلة.']],
 ['observability',[6,'observability-engineer','Trace a request from intake through QA to deployment using its request ID.','ربط رقم الطلب بسجل الفحص والنشر.']]
]);
