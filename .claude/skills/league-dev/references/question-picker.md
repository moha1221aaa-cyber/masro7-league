# صفحة اختيار الأسئلة (artifact)

لما محمد يبي «ملف فيه الأسئلة وأحدد اللي أبيها وتنحفظ»:
1. صدّر الأسئلة من الكود: `node -e` يقرا المصفوفة (مثلاً SG_Q2 في segments.js) ويكتبها JSON.
2. ابنِ الصفحة من references/question-picker.html (بدّل __Q__ و __G__: الأسئلة والمجموعات {n, a, b}): مربع اختيار لكل سؤال (الكل مختار)، النص يتعدّل بالضغط، إضافة أسئلة، «اختر الكل/شيل الكل»، والحفظ لحاله في db.doc("picks/main") = {off: [أرقام المشالة], ed: {رقم: نص}, add: [جديدة], at}.
3. انشرها بـ publish_files (title ثم declare_capabilities: `{db: {rules: [{path: "picks", read: "view", write: "owner"}]}}`)، و db_list picks يتأكد إنها فاضية. قل «سويت الصفحة» مو «نشرت».
4. الصفحة الحالية: https://claude.ai/artifact/JbsAMB8nSP2CpzGKEhioiX (slug 8e898eed-fded-4397-8782-7f21a48a1ae8).
5. لما يقول «خلصت»: db_get picks/main ← احذف off، طبّق ed، ضيف add (اللي يبدأ بـ «اذكر»)، وحدّث SG_Q2 والاختبار (segments.mjs يفحص إن البنك ≥ 60 ومن غير تكرار؛ لو قلّ عدّل الحد)، ثم الطريقة العادية والسؤال عن الدمج.
