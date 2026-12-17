# الشعار وأيقونة التطبيق

الشعار المعتمد (اختيار محمد «ب»، 17 ديسمبر 2026): بدون رموز، «مسروح» ممدودة بخط Marhey Bold بالأبيض، «بنو» بالذهبي #FFC531 فوق المدّة، خط ذهبي منحني تحت، على تدرّج #0E1650 ← #1B2BE0 ← #E3263C.

## كيف تعرف وش يبي محمد
مر بمراحل: تاج/م ← «أكثر احترافية» ← لوحة بتاج ← «بدون أي تاج أو رموز، خلفية واسم» ← «الاسم بطريقة احترافية» ← «بخط احترافي وفيه خطوط» ← «حروف ممدودة وملتوية مثل البراندات» ← «الخلفية أزرق وأحمر متدرج» ← اختار «ب». الدرس: اعرض 3 خيارات مرقّمة (أ، ب، ج) بصورة وحدة، وكل جولة غيّر شي واحد حسب كلامه.

## البناء (scripts/logo)
```bash
D=$(bash .claude/skills/league-dev/scripts/logo/fonts.sh)   # الخطوط من npm + uharfbuzz و fonttools
cd <مجلد شغل في scratchpad> && cp .../scripts/logo/*.py .../scripts/logo/*.cjs .
LOGO_FONTS=$D python3 build.py        # L.html: 3 خيارات (لالةزار، مرحي، كوفي)
node shot.cjs L.html L.png            # صورة المقارنة
LOGO_FONTS=$D python3 final.py        # sq.html (512 مربع) و wide.html (1200×630)
node render.cjs                       # logo.png و logo.svg و wide.png و icon-192.png
```
- shape.py يشكّل النص العربي بـ HarfBuzz ويحوّله مسارات SVG (الحروف ما تحتاج الخط عند العرض).
- build.py logo(خط, عدد التطويلات, حجم «بنو»): «بنو» تنحط فوق وسط المدّة.
- glyphs.py <خط> <نص>: حدود كل حرف (للتعديل).
- ESM ما يقرا playwright هنا: السكربتات .cjs بـ require.

## الملفات في الدوري
logo.png (512)، icon-192.png، media/brand/logo.svg و wordmark.svg و og.png (1200×630، og:image في index.html).
**أيقونة التطبيق المثبّت:** manifest.json icons بأسماء ملفات جديدة (media/brand/app-192.png و app-512.png و app-mask-*.png بـ purpose maskable، النص بعرض ~62% عشان القص الدائري)، و apple-touch-icon و icon في index.html، و background_color #0E1650. كروم أندرويد يحدّث الأيقونة لحاله لما تتغير روابطها (ممكن ياخذ أيام)، والآيفون ما يحدّثها أبد: يحذف التطبيق ويضيفه من جديد.
- logo.png هو كمان صورة المتسابق اللي ما عنده صورة.
