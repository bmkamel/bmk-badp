# BMK Nexus • الحلقة الأولى • أصول شاشة الشرح

حزمة خاصة للمراجعة. تضم ٢١ لوحة و٢٩ حالة عرض مستقلة بنسبة ١٦ إلى ٩. كل المواعيد تقديرية مبنية على الحوار المرجعي. لم تُسجّل الأصوات المعتمدة بعد. راجع التفاصيل الأكاديمية وحقوق الاستخدام قبل أي نشر.

## دليل الاستعمال

- ابدأ بالصورة المجمعة لاختيار اللوحة، ثم افتح ملف المشاهد scenes.estimated.json. يتضمن كل سطر معرّف اللوحة والحالة والمرجع الزمني ومفتاح الدور وملفات العرض. البداية شاملة والنهاية غير شاملة بالمللي ثانية. استخدم صور PNG المرفقة للحصول على نفس النتيجة دون الاعتماد على الخطوط المحلية.
- ملفات SVG قابلة للتحرير. ملفات HTML مستقلة تعمل دون اتصال. موضعا brand-primary وbrand-training يحملان الاسمين نصيًا فقط. لا توجد شعارات معتمدة ضمن الحزمة.
- احتفظ بالسؤال أثناء التفكير على اللوحات 09 و11 و14. يظهر الحل مع بداية الكلام في الأدوار T026 وT031 وT041 بالترتيب. في اللوحة 19 تبدأ مهلة الكتابة بعد انتهاء كلام T057، وتظهر المذكرة بعد عشر ثوانٍ. لا تعرض عنوان الحل من ملف الحوار فوق شاشة السؤال.
- في اللوحة 10 توقيت إظهار شروط السداد تقدير داخل دور T028. اضبطه عند سماع الأرقام الفعلية. تغيير اللوحة 20 عند T062 والختام عند T066. الصورة المجمّعة تعرض حالة واحدة فقط لكل لوحة.
- ملفا captions.estimated.json وcaptions.estimated.vtt يحفظان الدور والنص العربي. تبدأ الترجمة عند الكلام وتستثني الوقفات المبرمجة. استبدل بداية كل دور ومدته بالتسجيل المعتمد ثم أعد توزيع المقاطع على الكلام الفعلي. راجع النطق والوقفات يدويًا قبل التصدير.
- تظل مراجعة أرقام فقرات القدرة الخدمية والإهلاك بالقطاع العام مطلوبة. لا تُعدّ عناوين الفصول اعتمادًا أكاديميًا. القيود أمثلة افتراضية منفصلة لكل جهة.

## Rebuild from the source directory

Keep boards.py, verify_boards.py, BOARDS.md beside the original EP01.md, cues.json and README.md. The three existing source files must match their pinned UTF-8 bytes. Use Python 3.10+ and an output directory outside the source tree.

    python boards.py /tmp/ep01-display
    CHROMIUM=/absolute/path/to/chromium python verify_boards.py /tmp/ep01-display

The first command needs only the standard library. The second requires Playwright for Python, Pillow, Chromium, Noto Sans Arabic and DejaVu Sans. It regenerates and verifies all layouts offline at 1920×1080, exports PNGs and a contact sheet, then writes BMK-Nexus-EP01-boards.zip beside the output directory. The verifier compares both rendered formats, checks text bounds, collisions and directions, journal totals, timings and verbatim caption reconstruction. Run without Python optimization. In the isolated patched checkout also run node test_episode.mjs from its root.

Scene anchors refer to the source turn. atMs is the start of staging, speechMs is speech onset, endSpeech is speech onset plus target duration. Add offsetMs to the specified anchor. Retiming must use real utterance lengths. Preserve the ten-second writing hold exactly once. All source fields and timings are for review. No speaker, voice sample, approved mark or rendered video is included.
