/* تخطي الفقرة والرجوع لها (17 ديسمبر 2026). node tests/harness/segskip.mjs
   الأسئلة (عند السؤال 3) ← تخطي ← اذكر ← تخطي ← خمّن الكلمة ← ارجع للأسئلة (تكمل من السؤال 4) ← بعد آخر سؤال: ضد وند (اذكر للحين متخطاة)
   ← نهاية ضد وند ← ترجع لاذكر لحالها ← النتيجة */
import { serve, FakeDB, seed, launch, device, until, sleep, liveDoc } from "./harness.mjs";

const srv = await serve(8787);
let ok = true;
const check = (name, v, extra) => { if (!v) ok = false; console.log((v ? "PASS " : "FAIL ") + name + (extra !== undefined ? " " + JSON.stringify(extra) : "")); };
const browser = await launch({ wav: "silence.wav" });
const db = new FakeDB(30);
const now = Date.now();
seed(db, "playing", { seg: 1, sp: {}, sg: null, skp: [], sgd: [], phase: "reveal", qIndex: 2, outcome: 1, s1: 2, s2: 1, log: [1, 1, 2, -1, -1], qAt: now - 9000, deadline: now + 60000, ready1: true, ready2: true, hostSeen: now, shown: { "0_2": "الفهد" } });
const host = await device(browser, db, "host", {});
const fan = await device(browser, db, "u_p1", {});
const D = () => liveDoc(db);
const hostBtn = async (sel, txt) => { await sleep(600); return host.evaluate(([s, t]) => { const b = [...document.querySelectorAll(s)].find(x => x.textContent.includes(t) && getComputedStyle(x).visibility !== "hidden"); if (b) b.click(); return !!b; }, [sel, txt]); };
const hasBtn = (sel, txt) => until(() => host.evaluate(([s, t]) => [...document.querySelectorAll(s)].some(x => x.textContent.includes(t) && getComputedStyle(x).visibility !== "hidden"), [sel, txt]), 8000);
try {
    /* ===== 1) تخطي فقرة الأسئلة عند السؤال 3 ===== */
    check("المقدم يشوف «تخطي الفقرة» تحت السؤال التالي", !!await hasBtn(".bc-admin .lv-link", "تخطي الفقرة"));
    check("المشاهد ما يشوفه", !(await fan.evaluate(() => /تخطي الفقرة/.test(document.getElementById("liveScreen").innerText))));
    await hostBtn(".bc-admin .lv-link", "تخطي الفقرة");
    const a = await until(() => D().seg === 2 ? D() : null, 8000);
    check("انتقل لاذكر، والأسئلة متخطاة من السؤال 4", a && a.phase === "s2" && a.sg.st === "q" && JSON.stringify(a.skp) === '[{"s":1,"r":3}]', a && { skp: a.skp, seg: a.seg });

    /* ===== 2) تخطي اذكر ← خمّن الكلمة، وفيه زر الرجوع للأسئلة ===== */
    check("في اذكر: زر الرجوع للأسئلة وزر التخطي", !!await hasBtn("#sgDock .sg-segctl button", "ارجع لفقرة الأسئلة") && !!await hasBtn("#sgDock .sg-segctl button", "تخطي الفقرة"));
    await hostBtn("#sgDock .sg-segctl button", "تخطي الفقرة");
    const b = await until(() => D().seg === 3 ? D() : null, 8000);
    check("انتقل لخمّن الكلمة، والأسئلة واذكر متخطاة", b && b.sg.st === "cat" && b.skp.map(k => k.s + ":" + k.r).join() === "1:3,2:0", b && b.skp);
    check("زرين الرجوع للفقرتين", !!await hasBtn("#sgDock .sg-segctl button", "ارجع لفقرة الأسئلة") && !!await hasBtn("#sgDock .sg-segctl button", "ارجع لفقرة اذكر"));

    /* ===== 3) الرجوع للأسئلة: تكمل من السؤال 4، وخمّن الكلمة (ما بدأت) تنحفظ متخطاة ===== */
    await hostBtn("#sgDock .sg-segctl button", "ارجع لفقرة الأسئلة");
    const c = await until(() => D().seg === 1 ? D() : null, 8000);
    check("رجع للأسئلة عند السؤال 4 (الجرس)", c && c.qIndex === 3 && c.phase === "buzz" && c.s1 === 2 && c.s2 === 1, c && { q: c.qIndex, ph: c.phase });
    check("خمّن الكلمة صارت متخطاة بدال الأسئلة", c && c.skp.map(k => k.s).sort().join() === "2,3", c && c.skp);
    /* نخلّص السؤال 4 و 5 بسرعة (كشف بدون جواب) */
    for (const qi of [3, 4]) {
        await host.evaluate(() => liveTx(openLiveId, (x, n) => liveRevealUpd(x, 0, n, null)));
        await until(() => D().phase === "reveal" && D().qIndex === qi, 6000);
        if (qi === 3) { await hostBtn(".bc-nextq", "السؤال التالي"); await until(() => D().qIndex === 4 && D().phase === "buzz", 6000); }
    }
    check("بعد آخر سؤال: الزر يروح لضد وند (اذكر والكلمات متخطاة)", !!await hasBtn(".bc-nextq", "الفقرة الرابعة: ضد وند"));
    await hostBtn(".bc-nextq", "الفقرة الرابعة");
    const e = await until(() => D().seg === 4 ? D() : null, 8000);
    check("ضد وند، والأسئلة خلصت", e && e.phase === "s4" && e.sgd.indexOf(1) >= 0 && e.skp.length === 2, e && { sgd: e.sgd, skp: e.skp });

    /* ===== 4) الرجوع لخمّن الكلمة من ضد وند، ثم ضد وند ترجع لحالها بعدها ===== */
    await hostBtn("#sgDock .sg-segctl button", "ارجع لفقرة خمّن الكلمة");
    const f = await until(() => D().seg === 3 ? D() : null, 8000);
    check("رجع لخمّن الكلمة، وضد وند متخطاة", f && f.sg.st === "cat" && f.skp.map(k => k.s).sort().join() === "2,4", f && f.skp);
    await host.evaluate(() => liveTx(openLiveId, (x, n) => sgEndRound(x, n, 1, "found", {})));
    await until(() => D().sg.st === "done", 6000);
    check("بعد خمّن الكلمة ما فيه فقرة جاية: الزر نتيجة المواجهة، وأزرار الرجوع ظاهرة", !!await hasBtn("#sgDock .bc-go", "نتيجة المواجهة") && !!await hasBtn("#sgDock .sg-segctl button", "ارجع لفقرة ضد وند") && !(await host.evaluate(() => /تخطي الفقرة/.test(document.getElementById("sgDock").textContent))));
    await hostBtn("#sgDock .sg-segctl button", "ارجع لفقرة ضد وند");
    const g = await until(() => D().seg === 4 ? D() : null, 8000);
    check("رجع لضد وند، وخمّن الكلمة خلصت ونقاطها انحسبت", g && g.sgd.indexOf(3) >= 0 && (g.sp.g3 || [])[0] === 3 && g.skp.map(k => k.s).join() === "2", g && { sgd: g.sgd, sp: g.sp });

    /* ===== 5) آخر فقرة تتخطى ← ترجع لاذكر لحالها (ما تضيع) ===== */
    await hostBtn("#sgDock .sg-segctl button", "تخطي الفقرة");
    const h = await until(() => D().seg === 2 ? D() : null, 8000);
    check("تخطي ضد وند وما بعدها شي ← رجع لاذكر من أول جولة", h && h.sg.st === "q" && h.sg.r === 0 && h.skp.map(k => k.s).join() === "4", h && h.skp);
    /* نخلّص الجولتين */
    for (const r of [0, 1, 2]) {
        await host.evaluate(() => liveTx(openLiveId, (x, n) => sgEndRound(x, n, 2, "strikes", {})));
        await until(() => D().sg.st === "done" && D().sg.r === r, 6000);
        if (r < 2) { await hostBtn("#sgDock .bc-go", "الجولة التالية"); await until(() => D().sg.r === r + 1 && D().sg.st === "q", 6000); }
    }
    check("بعد اذكر: الزر نتيجة المواجهة وفيه رجوع لضد وند", !!await hasBtn("#sgDock .bc-go", "نتيجة المواجهة") && !!await hasBtn("#sgDock .sg-segctl button", "ارجع لفقرة ضد وند"));
    await hostBtn("#sgDock .bc-go", "نتيجة المواجهة");
    const res = await until(() => D().scene === "result" ? D() : null, 8000);
    check("النتيجة بدون ضد وند، والنقاط: الأسئلة 3 + الكلمات 3 + اذكر 3", res && res.s1 === 2 + 3 && res.s2 === 1 + 3 && res.order[0].state === "done", res && { s1: res.s1, s2: res.s2, sp: res.sp });
    for (const [n, pg] of [["host", host], ["fan", fan]]) {
        const errs = pg.__logs.filter(l => /PAGEERROR/.test(l));
        check(n + ": no page errors", !errs.length, errs.slice(0, 3));
    }
} catch (e) { ok = false; console.log(e); }
await browser.close(); srv.close();
console.log(ok ? "ALL PASS" : "SOME FAILED");
process.exit(ok ? 0 : 1);
