/* «وش قالوا؟»: 4 أجهزة (المنظم وسعد وفهد ومشاهد) بالكود الحقيقي + قاعدة وهمية + /ai وهمي.
   يتأكد: الأسئلة تجهز عند المنظم بس (ما تطلع في الوثيقة)، الفرق، المواجهة والجرس، الكشف والصندوق، 3 ✕ والسرقة والكتم،
   اكشف الباقي، الجولة الأخيرة ×2، والنتيجة.  node tests/harness/qalu.mjs [مجلد الصور] */
import fs from "node:fs";
import { serve, FakeDB, seed, launch, device, until, sleep } from "./harness.mjs";

const out = process.argv[2] || "/tmp/harness-qalu";
fs.mkdirSync(out, { recursive: true });
let ok = true;
const check = (name, v, extra) => { console.log((v ? "PASS " : "FAIL ") + name + (extra !== undefined && !v ? " " + JSON.stringify(extra).slice(0, 400) : "")); if (!v) ok = false; };

const db = new FakeDB(40);
seed(db, "intro");
db.docs.set("room/main", { ver: 1, data: { isLive: true, hostUid: "u_host", hostName: "محمد", accessId: "123456", mics: [], chat: [], game: { active: false } } });
const Q = () => db.data("room/main/games/qalu");
const QS = [
    { q: "اذكر شي تاخذه معك للبر", a: [{ t: "حطب", n: 30 }, { t: "خيمة", n: 20 }, { t: "دلة القهوة", n: 15 }, { t: "فحم", n: 10 }, { t: "فرشة", n: 8 }] },
    { q: "اذكر فاكهة الصيف", a: [{ t: "حبحب", n: 40 }, { t: "مانجو", n: 20 }, { t: "عنب", n: 12 }, { t: "شمام", n: 10 }] },
    { q: "اذكر مشروب الشتاء", a: [{ t: "شاهي", n: 30 }, { t: "قهوة", n: 25 }, { t: "سحلب", n: 12 }, { t: "كرك", n: 10 }] },
    { q: "اذكر شي في المجلس", a: [{ t: "دلة", n: 35 }, { t: "تمر", n: 20 }, { t: "مساند", n: 15 }, { t: "تلفزيون", n: 12 }] },
    { q: "اذكر لون السيارات", a: [{ t: "أبيض", n: 50 }, { t: "أسود", n: 20 }, { t: "فضي", n: 15 }, { t: "رمادي", n: 8 }] }
];
const aiCalls = [];
const api = { ai: (b, m) => { aiCalls.push({ b, who: m.who }); return b.task === "survey" ? { qs: QS.slice(0, b.count), ai: 5 } : { status: 400, json: {} }; } };
const srv = await serve(Number(process.env.HARNESS_PORT || 8787));
const browser = await launch({});
const shot = (pg, name) => pg.screenshot({ path: out + "/" + name + ".png" });
const gates = pg => pg.evaluate(() => ROOM_GATES.flatMap(f => f() || []).sort().join());
try {
    const devs = {};
    for (const who of ["host", "p1", "p2", "fan"]) devs[who] = await device(browser, db, who, { live: "none", api, viewport: who === "p2" ? { width: 360, height: 640 } : { width: 360, height: 740 } });
    const { host, p1, p2, fan } = devs;
    for (const pg of Object.values(devs)) {
        await until(() => pg.evaluate(() => typeof qaluCreate === "function" && !!currentUser && roomStateLoaded && roomState.isLive), 10000);
        await pg.evaluate(() => { try { localStorage.setItem("masro7RoomAccess", "123456"); } catch (e) {} openRoomScreen(); });
    }
    await host.evaluate(() => openRoomGamesModal());
    check("وش قالوا؟ في قائمة الألعاب", await host.evaluate(() => [...document.querySelectorAll("#roomGamesBody .game-row-name")].some(e => e.textContent === "وش قالوا؟")));
    await host.evaluate(() => { closeAllModalsDirectly(); startRoomGame(ROOM_GAMES.findIndex(g => g.id === "qalu")); });
    check("الطاولة انفتحت", !!await until(() => Q() && Q().phase === "lobby", 5000));
    check("الأسئلة انطلبت من الذكاء الاصطناعي (المنظم بس)", !!await until(() => aiCalls.length >= 1, 5000) && aiCalls.every(c => c.who === "host" && c.b.task === "survey"));
    check("الأسئلة انحفظت في السر والوثيقة فيها العدد بس", !!await until(() => db.data("liveSecrets/qalu_" + Q().gid) && Q().qok === 5, 5000) && !/حطب|حبحب/.test(JSON.stringify(Q())));
    const joinT = async (pg, t) => { await until(() => pg.evaluate(() => !!document.querySelector(".qalu-pill")), 4000); await pg.click(".qalu-pill"); await pg.click("#qaluScreen .som-b.jabha-j" + t); await sleep(250); };
    await joinT(p1, "b"); await joinT(fan, "b"); await joinT(p2, "r");
    check("3 انضموا", !!await until(() => (Q().pids || []).length === 3, 4000));
    await host.click("#qaluScreen .qalu-rounds button[aria-label='جولات أقل']");
    await host.click("#qaluScreen .qalu-rounds button[aria-label='جولات أقل']");
    await host.click("#qaluScreen .qalu-rounds button[aria-label='جولات أقل']");
    check("الجولات صارت 2", !!await until(() => Q().maxRounds === 2, 3000));
    await shot(p1, "1-lobby");
    await host.click("#qaluScreen .bara-act .som-b.brand");
    check("بدأت: السؤال الأول والمواجهة سعد ضد فهد", !!await until(() => Q().phase === "face" && Q().q === "اذكر شي تاخذه معك للبر" && Q().n === 5, 4000) && Q().face.b === "u_p1" && Q().face.r === "u_p2", Q());
    check("اللاعب يشوف أرقام بس، والمنظم يشوف الأجوبة", !!await until(async () => await p1.evaluate(() => document.querySelectorAll(".qalu-ans").length === 5 && !/حطب/.test(document.querySelector(".qalu-board").textContent)) && await host.evaluate(() => /حطب/.test(document.querySelector(".qalu-board").textContent)), 4000));
    check("المشاهد (مو في المواجهة) ما عنده جرس", await fan.evaluate(() => !document.querySelector(".qalu-buzz")));
    await shot(host, "2-host-face");
    await p2.click(".qalu-buzz");
    check("فهد ضغط الجرس أول", !!await until(() => Q().bz === "u_p2", 3000));
    check("سعد يشوف سبقك فهد", !!await until(() => p1.evaluate(() => /سبقك/.test(document.querySelector(".qalu-buzz").textContent) && document.querySelector(".qalu-buzz").disabled), 3000));
    await shot(p2, "3-buzz-640");
    await host.click(".qalu-ans.host:nth-child(2)");
    check("كشف خيمة 20 في الصندوق", !!await until(() => Q().shown[1] && Q().shown[1].t === "خيمة" && Q().bank === 20, 3000));
    check("خيمة ظهرت عند اللاعبين", !!await until(() => p1.evaluate(() => /خيمة/.test(document.querySelector(".qalu-board").textContent)), 3000));
    await host.click("#qaluScreen .som-b.jabha-jr");
    check("الأحمر يلعب", !!await until(() => Q().phase === "play" && Q().ctrl === "r", 3000));
    await host.click(".qalu-ans.host:nth-child(1)");
    check("حطب: الصندوق 50", !!await until(() => Q().bank === 50, 3000));
    for (let i = 1; i <= 3; i++) { await host.click("#qaluScreen .qalu-xb"); await until(() => Q().strikes === i || Q().phase === "steal", 3000); await sleep(150); }
    check("3 ✕ ← سرقة الأزرق", Q().phase === "steal");
    check("الكتم: الأزرق يتشاور ما يسمع فهد، والباقين يسمعون الكل", !!await until(async () => await gates(p1) === "u_p2" && await gates(fan) === "u_p2" && await gates(p2) === "" && await gates(host) === "", 4000));
    await shot(p1, "4-steal");
    await host.click(".qalu-ans.host:nth-child(3)");
    check("الأزرق سرق: 50 + 15 = 65", !!await until(() => Q().phase === "done" && Q().score.b === 65 && Q().score.r === 0, 3000), Q().score);
    await host.click("#qaluScreen .bara-act .som-b.ghost");
    check("اكشف الباقي: كل الأجوبة بدون نقاط", !!await until(() => Object.keys(Q().shown).length === 5 && Q().score.b === 65, 3000));
    await shot(fan, "5-done");
    await host.click("#qaluScreen .bara-act .som-b.brand");
    check("الجولة 2 ×2 والمواجهة مشاهد ضد فهد", !!await until(() => Q().round === 2 && Q().mult === 2 && Q().q === "اذكر فاكهة الصيف", 4000) && Q().face.b === "u_fan" && Q().face.r === "u_p2", Q());
    await host.click("#qaluScreen .som-b.jabha-jb");
    await until(() => Q().phase === "play", 3000);
    for (let i = 1; i <= 4; i++) { await host.click(".qalu-ans.host"); await until(() => Object.keys(Q().shown).length === i, 3000); }
    check("الأزرق كشف الكل ×2: 65 + 164 = 229", !!await until(() => Q().phase === "done" && Q().score.b === 229, 3000), Q().score);
    await host.click("#qaluScreen .bara-act .som-b.brand");
    check("النتيجة: فاز الأزرق", !!await until(() => Q().phase === "over" && Q().win === "b", 3000));
    check("الأسئلة المستخدمة انحفظت عند المنظم", await host.evaluate(() => qaluUsed().length === 2));
    await shot(p1, "6-over");
} catch (e) {
    console.error(e); ok = false;
} finally {
    await browser.close(); srv.close();
}
console.log(ok ? "ALL PASS" : "SOME FAILED");
process.exit(ok ? 0 : 1);
