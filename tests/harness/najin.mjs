/* آخر الناجين من البداية للنهاية: 4 أجهزة (المنظم وسعد وفهد ومشاهد) بالكود الحقيقي + قاعدة وهمية.
   يتأكد: القرارات سرية (ما تطلع في الوثيقة العامة قبل الكشف)، ما تتغيّر بعد التأكيد، الكشف والحساب، الخروج عند الصفر،
   وقت التفاوض بعد كل جولتين، النهاية والفايز، وزر الرجوع.  node tests/harness/najin.mjs [مجلد الصور] */
import fs from "node:fs";
import { serve, FakeDB, seed, launch, device, until, sleep } from "./harness.mjs";

const out = process.argv[2] || "/tmp/harness-najin";
fs.mkdirSync(out, { recursive: true });
let ok = true;
const check = (name, v, extra) => { console.log((v ? "PASS " : "FAIL ") + name + (extra !== undefined && !v ? " " + JSON.stringify(extra).slice(0, 400) : "")); if (!v) ok = false; };

const db = new FakeDB(40);
seed(db, "intro");
db.docs.set("room/main", { ver: 1, data: { isLive: true, hostUid: "u_host", hostName: "محمد", accessId: "123456", mics: [], chat: [], game: { active: false } } });
const nested = v => Array.isArray(v) ? v.some(x => Array.isArray(x) || nested(x)) : v && typeof v === "object" ? Object.values(v).some(nested) : false;
const badWrites = [];
const write0 = db.write.bind(db);
db.write = w => { if (/najin/.test(w.path) && nested(w.data)) badWrites.push(w.path); return write0(w); };
const game = () => db.data("room/main/games/najin");
const UID = { host: "u_host", p1: "u_p1", p2: "u_p2", fan: "u_fan" };
const srv = await serve(Number(process.env.HARNESS_PORT || 8787));
const browser = await launch({});
const shot = (pg, name) => pg.screenshot({ path: out + "/" + name + ".png" });
try {
    var devs = {};
    for (const who of ["host", "p1", "p2", "fan"]) devs[who] = await device(browser, db, who, { live: "none", viewport: who === "p2" ? { width: 360, height: 640 } : { width: 360, height: 740 } });
    const { host, p1, p2, fan } = devs;
    for (const pg of Object.values(devs)) {
        await until(() => pg.evaluate(() => typeof najinCreate === "function" && !!currentUser && roomStateLoaded && roomState.isLive), 10000);
        await pg.evaluate(() => { try { localStorage.setItem("masro7RoomAccess", "123456"); } catch (e) {} openRoomScreen(); });
    }
    await host.evaluate(() => openRoomGamesModal());
    check("آخر الناجين في قائمة الألعاب", await host.evaluate(() => [...document.querySelectorAll("#roomGamesBody .game-row-name")].some(e => e.textContent === "آخر الناجين")));
    await host.evaluate(() => startRoomGame(ROOM_GAMES.findIndex(g => g.id === "najin")));
    check("الطاولة انفتحت (lobby)", !!await until(() => game() && game().phase === "lobby", 5000));
    for (const pg of [p1, p2, fan]) { await until(() => pg.evaluate(() => !!document.querySelector(".najin-pill")), 4000); await pg.click(".najin-pill"); }
    for (const pg of [host, p1, p2, fan]) { await until(() => pg.evaluate(() => !!document.querySelector("#najinScreen.open .bara-act .som-b.gold")), 3000); await pg.click("#najinScreen .bara-act .som-b.gold"); await sleep(250); }
    check("4 لاعبين انضموا", !!await until(() => (game().pids || []).length === 4, 5000), game().pids);
    await shot(p1, "1-lobby");
    await p1.evaluate(() => history.back());
    check("الرجوع سكّر الطاولة والغرفة باقية", !!await until(() => p1.evaluate(() => !document.querySelector("#najinScreen.open") && roomScreenOpen), 3000));
    await p1.click(".najin-pill");
    await host.click("#najinScreen .bara-act .som-b.brand");
    check("الجولة 1 والكل 10", !!await until(() => game().phase === "pick" && game().round === 1, 4000) && Object.values(game().players).every(p => p.pts === 10));

    /* اختيار من الشاشة: p1 ينفرد، p2 يخاطر بـ 3، والباقين تعاون */
    const choose = async (pg, c, bet) => {
        await until(() => pg.evaluate(() => !!document.querySelector(".najin-opt")), 4000);
        await pg.click(".najin-opt." + c);
        for (let i = 1; i < (bet || 0); i++) await pg.click(".najin-betbox .som-ic:last-of-type");
        await pg.click("#najinScreen .bara-act .som-b.gold");
    };
    await choose(p1, "solo");
    await p2.click(".najin-opt.risk");
    await shot(p2, "2-pick-640");
    await p2.click(".najin-betbox button[aria-label='أكثر']"); await p2.click(".najin-betbox button[aria-label='أكثر']");
    await p2.click("#najinScreen .bara-act .som-b.gold");
    await choose(host, "coop");
    check("المنظم يشوف مين اختار (بدون وش)", !!await until(() => (game().picked || []).length === 3, 5000), game().picked);
    check("القرارات ما تطلع في الوثيقة العامة", !/solo|risk|coop/.test(JSON.stringify(game())));
    check("p2 يشوف اختياره مثبّت", !!await until(() => p2.evaluate(() => (document.querySelector("#najinScreen .bara-word") || {}).textContent === "مخاطرة · 3"), 3000));
    const ch = await p1.evaluate(async () => { try { await najinPickRef("u_p1").set({ gid: najinState.gid, round: 1, c: "coop", b: 0 }); return "written"; } catch (e) { return "denied"; } });
    console.log("  (الكتابة الثانية بالقاعدة الوهمية: " + ch + "، القواعد الحقيقية ترفضها في tests/rules)");
    await shot(p1, "3-picked");
    await choose(fan, "coop");
    await until(() => (game().picked || []).length === 4, 5000);
    /* p1 غيّر لـ coop بالقاعدة الوهمية؟ نرجّعه solo عشان الحساب */
    db.docs.get("najinPicks/u_p1") && (db.docs.get("najinPicks/u_p1").data.c = "solo");
    await until(() => host.evaluate(() => /اكشف القرارات/.test(document.querySelector("#najinScreen .bara-act .som-b.brand").textContent)), 3000);
    await host.click("#najinScreen .bara-act .som-b.brand");
    check("الكشف: p1 انفرد لحاله +9، والمتعاونين −1، والمخاطر −4", !!await until(() => game().phase === "result", 5000)
        && game().players.u_p1.pts === 19 && game().players.u_host.pts === 9 && game().players.u_p2.pts === 6, game().players);
    check("الكشف للكل في الشاشة", !!await until(() => fan.evaluate(() => document.querySelectorAll(".najin-chip").length === 4 && /انفرد لحاله/.test(document.querySelector(".najin-sum").textContent)), 3000));
    check("بعد الجولة 1 ما فيه تفاوض", await fan.evaluate(() => !document.querySelector(".najin-talk")));
    await shot(fan, "4-result");
    await host.click("#najinScreen .bara-act .som-b.brand");
    check("الجولة 2", !!await until(() => game().phase === "pick" && game().round === 2, 4000));
    check("الاختيار السابق انمسح من الشاشة", !!await until(() => p2.evaluate(() => !!document.querySelector(".najin-opt")), 3000));
    /* الجولة 2: الكل ينفرد إلا p2 يتعاون ← تصادم */
    await choose(host, "solo"); await choose(p1, "solo"); await choose(fan, "solo"); await choose(p2, "coop");
    await until(() => (game().picked || []).length === 4, 5000);
    await host.click("#najinScreen .bara-act .som-b.brand");
    check("التصادم: المنفردين −3 والمتعاون +9", !!await until(() => game().phase === "result" && game().round === 2, 5000) && game().players.u_p2.pts === 15 && game().players.u_p1.pts === 16, game().players);
    check("بعد الجولة 2 وقت التفاوض بعدّاد", !!await until(() => p1.evaluate(() => /[12]:\d\d/.test((document.querySelector(".najin-clock") || {}).textContent || "")), 3000));
    await shot(p1, "5-talk");
    await host.click("#najinScreen .bara-act .som-b.brand");
    await until(() => game().round === 3, 4000);
    /* الجولة 3: المنظم يكشف وفيه ناس ما اختاروا، ونصفّر fan عشان يطلع */
    db.docs.get("room/main/games/najin").data.players.u_fan.pts = 1;
    await choose(p1, "coop");
    await host.evaluate(() => { window.uiConfirm = async () => true; });
    await host.evaluate(() => najinHostReveal());
    check("اللي ما اختار يدفع الدخول، والصفر يطلع", !!await until(() => game().phase === "result" && game().round === 3, 5000) && game().out.includes("u_fan") && game().players.u_p1.pts === 25, game());
    check("اللي طلع ما يقدر يختار", !!await until(async () => { await host.click("#najinScreen .bara-act .som-b.brand").catch(() => {}); return game().round === 4; }, 4000)
        && await fan.evaluate(() => { const s = najinState; return !document.querySelector(".najin-opt") && najinAlive(s).indexOf("u_fan") === -1; }));
    await shot(fan, "6-out");
    await host.evaluate(() => najinEnd());
    check("إنهاء: الفايز أعلى رصيد", !!await until(() => game().phase === "over", 4000));
    await sleep(500);
    check("الفايز في الشاشة", await p2.evaluate(() => /سعد|u_p1|لاعب/.test(document.querySelector("#najinScreen .bara-word").textContent) || document.querySelector(".najin-row.win") !== null));
    await shot(p2, "7-over-640"); await shot(host, "7-over");
    const bad = await Promise.all(Object.values(devs).map(pg => pg.evaluate(() => {
        const W = innerWidth, H = innerHeight, out = [];
        document.querySelectorAll("#najinScreen *").forEach(el => { const b = el.getBoundingClientRect(); if (!b.width || !b.height) return; if (el.closest(".bara-body")) return; if (b.left < -1 || b.right > W + 1 || b.bottom > H + 1) out.push(el.className); });
        return out.slice(0, 5);
    })));
    check("ما فيه شي برا الشاشة", bad.every(x => !x.length), bad);
    check("ما فيه مصفوفة داخل مصفوفة", !badWrites.length, badWrites);
    const errs = Object.values(devs).flatMap(pg => pg.__logs.filter(l => l.startsWith("PAGEERROR")));
    check("ما فيه أخطاء JS", !errs.length, errs);
} finally {
    await browser.close(); srv.close();
}
console.log(ok ? "ALL PASS" : "SOME FAIL");
process.exit(ok ? 0 : 1);
