# الاختبارات (tests/harness)

التشغيل: `HARNESS_PORT=<منفذ> node tests/harness/<اسم>.mjs` والنتيجة سطور PASS/FAIL. للعد:
```bash
r=$(HARNESS_PORT=8794 timeout 600 node tests/harness/$t.mjs 2>&1); echo "$t PASS=$(echo "$r"|grep -c '^PASS') FAIL=$(echo "$r"|grep -c '^FAIL')"
```
شغّل الطويلة بالخلفية (run_in_background) وكمّل شغلك.

| تعديل في | شغّل |
|---|---|
| الفقرات 2 و 3 | segments, segskip, extras, mini, rehearsal |
| ضد وند | duel, segments |
| أزرار المقدم والقفل | fixes-dec8, fixes-dec8b |
| النتيجة والتعادل والإحصائيات | tie, predict |
| شكل شاشة البث | topbar, smoke, stability |
| المسابقة التجريبية | trialall, trial, mini, knockout |
| القواعد | tests/rules (محاكي Firebase) |

## كتابة اختبار بث
انسخ بداية segments.mjs أو segskip.mjs: `seed(db, "playing", {...})` بحالة الوثيقة اللي تبيها، و `device(browser, db, "host"|"u_p1")`.
- قبل أي ضغطة على زر مقدم انتظر 450-600ms (BC_ACT_COOL_MS 0.4 ث يرفض الضغط بعد تغيّر الشاشة).
- النوافذ (uiConfirm) في الاختبار أصلية وتنقبل لحالها (harness: dialog.accept).
- تقدر تختصر جولة بكتابة مباشرة: `host.evaluate(() => liveTx(openLiveId, (x, n) => sgEndRound(x, n, 1, "found", {})))`.
- آخر الاختبار: no page errors للمقدم والمشاهد.

## صورة جوال
سكربت صغير بنفس الـ harness: `host.setViewportSize({width:360,height:740})`، انتظر 4.5 ث (شارة الفقرة تغطي الشاشة أول 2.5 ث)، ثم screenshot.
