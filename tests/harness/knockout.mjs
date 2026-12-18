/* المسابقة التجريبية بنظام الإقصاء (7 ديسمبر 2026، knockout.js): القرعة، التأهل للدور اللي بعده، قرار التعادل،
   النهائي وجائزته، نتيجة البث تأهّل الفائز، والشجرة في الترتيب.
   node tests/harness/knockout.mjs */
import { serve, FakeDB, seed, launch, device, until, sleep } from "./harness.mjs";

const srv = await serve(8788);
let ok = true;
const check = (name, v, extra) => { if (!v) ok = false; console.log((v ? "PASS " : "FAIL ") + name + (extra !== undefined ? " " + JSON.stringify(extra) : "")); };
const db = new FakeDB(30);
seed(db, "intro", { status: "ended" });
const browser = await launch({ wav: "silence.wav" });
const NAMES = "احمد، مشاري، خلود، ياي، عبدالرحمن، سعود";
const PRIZE = "الجائزة ٢٠ بدون الف ريال";
const cur = () => db.data("league/current");
try {
    const host = await device(browser, db, "host", { live: "none" });
    host.removeAllListeners("dialog");
    host.on("dialog", d => { (d.type() === "prompt" ? d.accept(NAMES) : d.accept()).catch(() => {}); });
    await until(() => host.evaluate(() => { const b = document.getElementById("trialBtn"); return b && b.offsetParent !== null; }), 10000);
    await host.click("#trialBtn");
    const c0 = await until(() => { const c = cur(); return c && c.trial && c.trial.ko ? c : null; }, 8000);
    const seeds = c0 && c0.trial.ko.seeds;
    check("draw: size 8, every name once, 2 byes never against each other", c0 && c0.trial.ko.size === 8 && seeds.filter(Boolean).sort().join() === NAMES.split("، ").sort().join() && [0, 1, 2, 3].every(k => seeds[2 * k] || seeds[2 * k + 1]), seeds);
    check("first round: 2 matches with k", c0 && c0.matches.length === 2 && c0.matches.every(m => m.round === 1 && typeof m.k === "number"), c0 && c0.matches);
    check("round header is the round name", await until(() => host.evaluate(() => [...document.querySelectorAll("#upcoming .round-head")].some(h => h.textContent === "ربع النهائي")), 5000));
    /* المنظم يكتب نتايج الدور الأول من البطاقات */
    const setScores = async (round, a, b) => host.evaluate(([round, a, b]) => {
        matches.filter(m => Number(m.round) === round && m.s1 === "").forEach(m => { m.s1 = String(a); m.s2 = String(b); });
        save();
    }, [round, a, b]);
    await setScores(1, 3, 1);
    const c1 = await until(() => { const c = cur(); return c.matches.some(m => m.round === 2) ? c : null; }, 8000);
    check("winners + byes go to semi final (2 matches)", c1 && c1.matches.filter(m => m.round === 2).length === 2 && c1.matches.filter(m => m.round === 1).every(m => m.s1 === "3"), c1 && c1.matches);
    /* تعادل في نصف النهائي: ما يتأهل أحد لين المنظم يختار */
    await until(() => host.evaluate(() => matches.some(m => m.round === 2)), 5000);
    await setScores(2, 2, 2);
    await sleep(800);
    check("tie: no final yet", !cur().matches.some(m => m.round === 3), cur().matches);
    check("tie: admin sees pick buttons", await until(() => host.evaluate(() => document.querySelectorAll(".ko-tie button").length >= 4), 5000));
    const semis = cur().matches.filter(m => m.round === 2);
    await host.evaluate(() => { [...document.querySelectorAll(".ko-tie")].forEach(r => r.querySelectorAll("button")[1].click()); });
    await until(() => cur().matches.filter(m => m.round === 2 && m.w).length === 1, 5000);
    await host.evaluate(() => { const r = [...document.querySelectorAll(".ko-tie")].find(x => !x.querySelector("button.on")); if (r) r.querySelectorAll("button")[1].click(); });
    const c3 = await until(() => { const c = cur(); return c.matches.some(m => m.round === 3) ? c : null; }, 8000);
    const fin = c3 && c3.matches.find(m => m.round === 3);
    check("picked winners meet in the final", fin && fin.p1 === semis[0].p2 && fin.p2 === semis[1].p2, { fin, semis });
    check("final card shows the prize", await until(() => host.evaluate(p => [...document.querySelectorAll("#upcoming .match.ko-final-card .ko-prize")].some(x => x.textContent.includes(p)), PRIZE), 5000));
    check("final header + start button name the final", await host.evaluate(() => [...document.querySelectorAll("#upcoming .round-head")].some(h => h.textContent === "النهائي") && [...document.querySelectorAll(".live-start-btn")].some(b => /النهائي/.test(b.textContent))));
    /* نتيجة النهائي من البث (bcApplyResults) */
    const lp = "room/main/liveMatches/round_trialall";
    db.docs.set(lp, { ver: 1, data: { type: "round", trial: 1, round: "التجريبية", status: "ended", order: [{ p1: fin.p1, p2: fin.p2, round: 3, s1: 1, s2: 4, state: "done", applied: false }] } });
    db.write({ op: "update", path: lp, data: { v: 2 } });
    const c4 = await until(() => { const c = cur(); const f = c.matches.find(m => m.round === 3); return f && f.s1 === "1" ? c : null; }, 10000);
    check("broadcast result applied to the final", !!c4, cur().matches.find(m => m.round === 3));
    await host.evaluate(() => showTab(null, "table"));
    check("bracket shows the champion and the prize", await until(() => host.evaluate(([w, p]) => { const b = document.getElementById("koBracket"); return b && b.offsetParent !== null && b.querySelector(".ko-champ") && b.querySelector(".ko-champ").textContent.includes(w) && b.textContent.includes(p) && document.querySelector("#table table").style.display === "none"; }, [fin.p2, PRIZE]), 5000));
    check("summary card says champion", await host.evaluate(w => document.getElementById("leagueSummaryBox").textContent.includes("البطل") && document.getElementById("leagueSummaryBox").textContent.includes(w), fin.p2));
    /* الإضافة بعد ما انلعبت مواجهات ترفض، والقرعة الجديدة تمسح */
    const before = JSON.stringify(cur().matches);
    await host.evaluate(() => { document.getElementById("trialPlayersBtn").click(); });
    await host.fill("#trialAddName", "فيصل");
    await host.click(".trial-players-add button");
    await sleep(800);
    check("add after play refused (bracket unchanged)", JSON.stringify(cur().matches) === before && cur().playersList.length === 6);
    await host.evaluate(() => koNewDraw());
    const c5 = await until(() => { const c = cur(); return c.matches.length === 2 && c.matches.every(m => m.s1 === "" && m.round === 1) && JSON.stringify(c.matches) !== before ? c : null; }, 8000);
    check("new draw resets the bracket", !!c5, cur().matches);
    await host.fill("#trialAddName", "فيصل");
    await host.click(".trial-players-add button");
    const c6 = await until(() => { const c = cur(); return c.playersList.length === 7 ? c : null; }, 8000);
    check("add before play → new draw with 7 (3 first-round matches)", c6 && c6.matches.length === 3 && c6.trial.ko.seeds.filter(Boolean).length === 7, c6 && c6.matches);
    /* 18 ديسمبر: المنظم يحوّل التجربة لدوري، ويرجعها إقصاء */
    await host.evaluate(() => trialToLeague());
    const lg = await until(() => { const c = cur(); return c.trial && !c.trial.ko && c.matches.length > 3 ? c : null; }, 8000);
    check("تحويل التجربة لدوري: بدون شجرة وكل واحد ضد الكل", lg && lg.playersList.length === 7 && lg.matches.every(m => m.k == null && m.s1 === ""), lg && { n: lg.matches.length, ko: lg.trial.ko });
    check("زر الدوري يطلع في صفحة المتسابقين والنظام مكتوب دوري", !!await until(() => host.evaluate(() => /النظام: دوري/.test((document.querySelector("#trialPlayersModalBody .trial-sys") || {}).textContent || "")), 5000));
    check("الترتيب يرجع جدول (بدون الشجرة)", await host.evaluate(() => { showTab(null, "table"); const b = document.getElementById("koBracket"); return (!b || b.offsetParent === null) && document.querySelector("#table table").style.display !== "none"; }));
    await host.evaluate(() => koNewDraw());
    check("ويرجع إقصاء", !!await until(() => { const c = cur(); return c.trial.ko && c.matches.length === 3 ? c : null; }, 8000));
    const errs = host.__logs.filter(l => /PAGEERROR/.test(l));
    check("no page errors", !errs.length, errs.slice(0, 3));
} catch (e) { ok = false; console.log(e); }
await browser.close();
srv.close();
process.exit(ok ? 0 : 1);
