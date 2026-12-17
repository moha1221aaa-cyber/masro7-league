/* فقرات المواجهة (17 ديسمبر 2026): الفقرة 2 اذكر و الفقرة 3 خمّن الكلمة، اذكر 3 جولات بنقطة و3 استرايك، وخمّن الكلمة جولة بـ 3 نقاط. node tests/harness/segments.mjs
   يبدأ من آخر سؤال في الفقرة الأولى، ويمشي: اذكر ← خمّن الكلمة ← ضد وند ← النتيجة، والمقدم هو اللي يقرر دايماً */
import { serve, FakeDB, seed, launch, device, until, sleep, liveDoc } from "./harness.mjs";

const srv = await serve(8787);
let ok = true;
const check = (name, v, extra) => { if (!v) ok = false; console.log((v ? "PASS " : "FAIL ") + name + (extra !== undefined ? " " + JSON.stringify(extra) : "")); };
const browser = await launch({ wav: "silence.wav" });
const db = new FakeDB(30);
const now = Date.now();
seed(db, "playing", { seg: 1, sp: {}, sg: null, phase: "reveal", qIndex: 4, outcome: 1, s1: 3, s2: 1, log: [1, 1, 2, 1, 0], qAt: now - 9000, deadline: now + 60000, ready1: true, ready2: true, hostSeen: now, shown: { "0_4": "الفهد" } });
const host = await device(browser, db, "host", {});
const fan = await device(browser, db, "u_p1", {});
const D = () => liveDoc(db);
const click = async sel => { await sleep(450); return host.evaluate(s => { const b = document.querySelector(s); if (b) b.click(); return !!b; }, sel); };
const dockBtn = async txt => { await sleep(450); return host.evaluate(t => { const b = [...document.querySelectorAll("#sgDock button")].find(x => x.textContent.includes(t) && !x.classList.contains("sg-hold") && getComputedStyle(x).visibility !== "hidden"); if (b) b.click(); return !!b; }, txt); };
const waitBtn = async txt => !!(await until(() => host.evaluate(t => [...document.querySelectorAll("#sgDock button")].some(x => x.textContent.includes(t) && getComputedStyle(x).visibility !== "hidden" && getComputedStyle(x.closest(".sg-hold") || x).visibility !== "hidden"), txt), 12000));
const st = () => { const d = D(); return d && d.sg ? d.sg.st + ":" + d.sg.r : ""; };
try {
    await host.evaluate(() => { SG_SPIN_MS = 500; });
    await fan.evaluate(() => { SG_SPIN_MS = 500; });

    /* ===== أدوات صافية ===== */
    const bank = await host.evaluate(() => SG_CATS3.every(c => (SG_WORDS[c] || []).length >= 15) && Object.values(SG_WORDS).every(l => l.every(w => sgNorm(w).length === 3)) && SG_TURN3_MS === 10000 && SG_LEN === 3 && !SG_WORDS["فعل"] && sgPts(2) === 1 && sgPts(3) === 3 && DU_PTS === 5 && SG_ROUNDS[2] === 3 && SG_ROUNDS[3] === 1);
    check("أنواع الكلمات 4 (بدون فعل)، كلها 3 حروف، والنقاط: اذكر 1 والكلمات 3 وضد وند 5، واذكر 3 جولات", bank);

    /* ===== الفقرة 1 ← 2 ===== */
    check("الزر يقول الفقرة الثانية: اذكر", await until(() => host.evaluate(() => /الفقرة الثانية: اذكر/.test(document.querySelector(".bc-nextq")?.textContent || "")), 8000));
    await click(".bc-nextq");
    const d1 = await until(() => { const d = D(); return d.seg === 2 ? d : null; }, 8000);
    check("بعد آخر سؤال: الفقرة 2 تبدأ بسؤال اذكر على طول (بدون تصنيف ولا حرف)", d1 && d1.phase === "s2" && d1.sg.st === "q" && /^اذكر /.test(d1.sg.q || "") && d1.s1 === 3 && d1.s2 === 1, d1 && { seg: d1.seg, sg: d1.sg });
    check("بنك أسئلة اذكر كبير ومن مجالات مختلفة", await host.evaluate(() => SG_Q2.length >= 20 && new Set(SG_Q2).size === SG_Q2.length && SG_Q2.every(q => /^اذكر /.test(q))));
    check("المقدم يشوف لوحة التحكم، والمشاهد لا", await until(() => host.$("#sgDock"), 5000) && !(await fan.$("#sgDock")));
    check("المشاهد يشوف السؤال", await until(() => fan.evaluate(q => document.querySelector(".sg-q2 b")?.textContent === q, D().sg.q), 5000));
    const q0 = D().sg.q;
    await dockBtn("سؤال غيره");
    check("سؤال غيره يغيّر السؤال قبل البداية", await until(() => D().sg.q !== q0 && /^اذكر /.test(D().sg.q), 5000), D().sg.q);
    await dockBtn("ابدأ الجولة");
    const p = await until(() => D().sg.st === "play" ? D().sg : null, 5000);
    check("ف2: يبدأ الأول ومعه وقت 10 ث", p && p.turn === 1 && p.tEnd > Date.now() + 8000, p && { turn: p.turn });
    await sleep(10600);
    check("ف2: بعد انتهاء 10 ث ما تغيّر شي لحاله (المقدم يقرر)", D().sg.st === "play" && D().sg.turn === p.turn && D().sg.cnt === 0, { st: D().sg.st });
    check("ف2: الشاشة تقول انتهى الوقت عند المقدم والمشاهد", await host.evaluate(() => document.getElementById("sgTurn").classList.contains("over")) && await fan.evaluate(() => document.getElementById("sgTurn").classList.contains("over")));
    await click("#sgDock .bc-verdict .ok");
    check("ف2: صح ← الدور للثاني", await until(() => D().sg.turn === 2 && D().sg.cnt === 1, 5000), D().sg.turn);
    await click("#sgDock .bc-verdict .ok");
    check("ف2: صح ثاني ← الدور للأول", await until(() => D().sg.turn === 1 && D().sg.cnt === 2, 5000), D().sg.turn);
    const before = { s1: D().s1, s2: D().s2 };
    await click("#sgDock .bc-verdict .no");
    check("ف2: غلط ← استرايك والدور للثاني (الجولة مستمرة)", await until(() => D().sg.st === "play" && D().sg.turn === 2 && D().sg.sk[0] === 1, 5000), D().sg);
    check("ف2: الشاشة تعرض الاسترايك", await until(() => fan.evaluate(() => document.querySelectorAll(".sg-sk i.full").length === 1), 5000));
    await click("#sgDock .bc-verdict .ok");
    await until(() => D().sg.turn === 1, 5000);
    await click("#sgDock .bc-verdict .no");
    await until(() => D().sg.sk[0] === 2 && D().sg.turn === 2, 5000);
    await click("#sgDock .bc-verdict .ok");
    await until(() => D().sg.turn === 1, 5000);
    await click("#sgDock .bc-verdict .no");
    const dn2 = await until(() => D().sg.st === "done" ? D() : null, 5000);
    check("ف2: 3 استرايك ← تنتهي الجولة والثاني ياخذ نقطة", dn2 && dn2.sg.why === "strikes" && dn2.sg.win === 2 && dn2.s2 === before.s2 + 1 && dn2.s1 === before.s1 && dn2.sp.g2[1] === 1, dn2 && { win: dn2.sg.win, s1: dn2.s1, s2: dn2.s2 });
    check("ف2: الشاشة تقول +1 نقطة", await until(() => fan.evaluate(() => /\+1/.test(document.querySelector(".sg-win .s")?.textContent || "") && /نقطة/.test(document.querySelector(".sg-win .s")?.textContent || "")), 5000));
    const q1 = dn2.sg.q;
    await waitBtn("الجولة التالية");
    await dockBtn("الجولة التالية");
    const r2 = await until(() => D().sg.r === 1 && D().sg.st === "q" ? D().sg : null, 6000);
    check("ف2: جولة ثانية بسؤال جديد ويبدأها الثاني والاسترايك صفر", r2 && r2.q !== q1 && /^اذكر /.test(r2.q) && r2.first === 2 && r2.sk[0] === 0 && r2.sk[1] === 0, r2);
    await dockBtn("ابدأ الجولة");
    await until(() => D().sg.st === "play", 5000);
    for (let k = 0; k < 3; k++) { await click("#sgDock .bc-verdict .no"); await until(() => D().sg.sk[1] === k + 1 || D().sg.st === "done", 5000); if (D().sg.st === "done") break; await click("#sgDock .bc-verdict .ok"); await until(() => D().sg.turn === 2, 5000); }
    const dn2b = await until(() => D().sg.st === "done" ? D() : null, 5000);
    check("ف2 الجولة 2: الأول ياخذ نقطة", dn2b && dn2b.sg.win === 1 && dn2b.sp.g2[0] === 1 && dn2b.sp.g2[1] === 1, dn2b && dn2b.sp);
    check("بعد الجولة 2: فيه جولة ثالثة", await waitBtn("الجولة التالية"));
    await dockBtn("الجولة التالية");
    const r3 = await until(() => D().sg.r === 2 && D().sg.st === "q" ? D().sg : null, 6000);
    check("ف2: الجولة الثالثة يبدأها الأول", r3 && r3.first === 1 && /^اذكر /.test(r3.q), r3);
    await dockBtn("ابدأ الجولة");
    await until(() => D().sg.st === "play", 5000);
    for (let k = 0; k < 3; k++) { await click("#sgDock .bc-verdict .no"); await until(() => D().sg.sk[0] === k + 1 || D().sg.st === "done", 5000); if (D().sg.st === "done") break; await click("#sgDock .bc-verdict .ok"); await until(() => D().sg.turn === 1, 5000); }
    const dn2c = await until(() => D().sg.st === "done" ? D() : null, 5000);
    check("ف2 الجولة 3: الثاني ياخذ نقطة (اذكر 1-2)", dn2c && dn2c.sg.win === 2 && dn2c.sp.g2[0] === 1 && dn2c.sp.g2[1] === 2, dn2c && dn2c.sp);
    await waitBtn("الفقرة الثالثة: خمّن الكلمة");
    await dockBtn("الفقرة الثالثة: خمّن الكلمة");
    const d3 = await until(() => D().seg === 3 ? D() : null, 6000);
    check("3 جولات في اذكر ← الفقرة 3", d3 && d3.phase === "s3" && d3.sg.st === "cat" && d3.sg.items.join() === "اسم إنسان,اسم حيوان,جماد,نبات", d3 && d3.sg);

    /* ===== الفقرة 3: جولة وحدة، والمقدم يختار النوع بنفسه ===== */
    const norm = s => s.replace(/[ً-ٟ]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
    check("ف3: المقدم يشوف اختيار عشوائي وأزرار الأنواع الأربعة", await until(() => host.evaluate(() => /اختيار عشوائي/.test(document.getElementById("sgDock")?.textContent || "") && [...document.querySelectorAll("#sgDock .sg-pick button")].map(b => b.textContent.trim()).join() === "اسم إنسان,اسم حيوان,جماد,نبات"), 6000));
    await sleep(600); await host.evaluate(() => [...document.querySelectorAll("#sgDock .sg-pick button")].find(b => b.textContent.trim() === "نبات").click());
    const w3 = await until(() => D().sg.picked ? D().sg : null, 5000);
    const sec = () => db.data("liveSecrets/seg_round_2") || {};
    let word = sec()["w0_0"];
    check("ف3: المقدم اختار نبات، والكلمة من بنك النبات ومحفوظة عنده بس", w3 && w3.cat === "نبات" && !w3.wheel && !!word && norm(word).length === 3 && !JSON.stringify(D()).includes(word), w3 && { cat: w3.cat, word });
    check("ف3: المشاهد يشوف النوع (بدون بكرة)", await until(() => fan.evaluate(() => document.querySelector(".sg-res .lbl")?.textContent === "نبات" && !document.querySelector(".sg-reel")), 5000));
    check("ف3: المقدم يشوف الكلمة", await until(() => host.evaluate(w => document.querySelector(".sg-wordbox b")?.textContent === w, word), 6000));
    await dockBtn("كلمة غيرها");
    check("ف3: كلمة غيرها تشتغل بعد الاختيار اليدوي", await until(() => { const v = sec()["w0_0"]; return v && v !== word ? v : null; }, 5000));
    word = sec()["w0_0"];
    await until(() => host.evaluate(w => document.querySelector(".sg-wordbox b")?.textContent === w, word), 5000);
    await dockBtn("ابدأ الجولة");
    const p3 = await until(() => D().sg.st === "play" ? D().sg : null, 5000);
    check("ف3: اللعب يبدأ", p3 && p3.turn === 1 && p3.len === 3);
    for (const [k, n] of [[0, 0], [1, 1], [2, 2]]) {
        await click(`#sgDock .sg-hits .h${n}`);
        await until(() => D().sg.gs.length === k + 1, 5000);
    }
    check("ف3: التخمينات تنسجل والدور يتنقل", D().sg.gs.map(g => g.p + ":" + g.n).join() === "1:0,2:1,1:2" && D().sg.turn === 2, D().sg.gs);
    await click("#sgDock .sg-strike");
    await until(() => D().sg.gs.length === 4, 5000);
    check("ف3: الاسترايك باقي (3 تخسّر)", D().sg.st === "play" && D().sg.sk[1] === 1, D().sg.sk);
    const t3 = D().sg.turn, b3 = D()["s" + t3];
    await click("#sgDock .sg-hits .h3");
    const dn3 = await until(() => D().sg.st === "done" ? D() : null, 5000);
    check("ف3: ثلاث حروف صحيحة = 3 نقاط لصاحب الدور والكلمة تنكشف", dn3 && dn3.sg.win === t3 && dn3.sg.why === "found" && dn3["s" + t3] === b3 + 3 && dn3.sp.g3[t3 - 1] === 3 && dn3.sg.reveal === word, dn3 && { win: dn3.sg.win, sp: dn3.sp });
    await waitBtn("الفقرة الرابعة: ضد وند");
    await dockBtn("الفقرة الرابعة: ضد وند");
    /* الفقرة 4 (ضد وند، تفاصيلها في duel.mjs): هنا ننهيها بدون نقطة ونتأكد إن النتيجة تطلع بعدها */
    check("بعد الفقرة 3: الفقرة الرابعة ضد وند", !!await until(() => { const d = D(); return d.seg === 4 && d.phase === "s4" && d.sg.st === "cat" ? d : null; }, 6000));
    await waitBtn("إنهاء الفقرة بدون نقطة");
    await dockBtn("إنهاء الفقرة بدون نقطة");
    await until(() => D().sg.st === "done", 5000);
    await waitBtn("نتيجة المواجهة");
    await dockBtn("نتيجة المواجهة");
    const res = await until(() => D().scene === "result" ? D() : null, 6000);
    check("بعد الفقرة 4: نتيجة المواجهة", !!res && res.order[0].state === "done" && res.order[0].s1 === res.s1 && res.order[0].s2 === res.s2, res && { s1: res.s1, s2: res.s2, sp: res.sp });
    check("مجموع النقاط = الأسئلة (4) + اذكر (3) + الكلمات (3)", res && res.s1 + res.s2 === 4 + 3 + 3, res && { s1: res.s1, s2: res.s2 });
    check("لوحة المقدم اختفت", await until(() => host.evaluate(() => !document.getElementById("sgDock")), 5000));
    check("شاشة النتيجة تفصّل الفقرات", await until(() => host.evaluate(() => /فقرة اذكر/.test(document.getElementById("liveScreen").innerText) && /فقرة الكلمات/.test(document.getElementById("liveScreen").innerText)), 6000));
    for (const [n, pg] of [["host", host], ["fan", fan]]) {
        if (process.env.LOGS) console.log(pg.__logs.slice(-15));
        const errs = pg.__logs.filter(l => /PAGEERROR/.test(l));
        check(n + ": no page errors", !errs.length, errs.slice(0, 3));
    }
} catch (e) { ok = false; console.log(e); if (process.env.LOGS) console.log(host.__logs.slice(-20)); }
function sgOtherJs(n) { return n === 1 ? 2 : 1; }
await browser.close();
srv.close();
process.exit(ok ? 0 : 1);
