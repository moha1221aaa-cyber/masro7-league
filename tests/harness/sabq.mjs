/* من سبق لبق من البداية للنهاية: 4 أجهزة (المنظم وسعد وفهد ومشاهد) بالكود الحقيقي + functions/sabq.js الحقيقي
   + قاعدة وهمية (Firestore REST للسيرفر يقرا من نفس القاعدة). يتأكد: الكلمات ما تطلع قبل العرض، ومين صاحب الكلمة ما يطلع
   في أي وثيقة عامة لين النهاية، والتخمين بالدور، والغلط يمرر الدور والصح يكشف ويخلي الدور، والفايز، وزر الرجوع.
   node tests/harness/sabq.mjs [مجلد الصور] */
import fs from "node:fs";
import { serve, FakeDB, seed, launch, device, until, sleep } from "./harness.mjs";
import { setupAuth, fakeCaches } from "../functions/helpers.mjs";
import { onRequestPost as sabqPost } from "../../functions/sabq.js";

const out = process.argv[2] || "/tmp/harness-sabq";
fs.mkdirSync(out, { recursive: true });
let ok = true;
const check = (name, v, extra) => { console.log((v ? "PASS " : "FAIL ") + name + (extra !== undefined && !v ? " " + JSON.stringify(extra).slice(0, 400) : "")); if (!v) ok = false; };

const auth = await setupAuth(); fakeCaches();
const db = new FakeDB(40);
seed(db, "intro");
db.docs.set("room/main", { ver: 1, data: { isLive: true, hostUid: "u_host", hostName: "محمد", accessId: "123456", mics: [], chat: [], game: { active: false } } });
const nested = v => Array.isArray(v) ? v.some(x => Array.isArray(x) || nested(x)) : v && typeof v === "object" ? Object.values(v).some(nested) : false;
const badWrites = [];
const write0 = db.write.bind(db);
db.write = w => { if (/games\/sabq/.test(w.path) && nested(w.data)) badWrites.push(w.path); return write0(w); };
const enc = v => v === null || v === undefined ? { nullValue: null } : typeof v === "string" ? { stringValue: v } : typeof v === "boolean" ? { booleanValue: v }
    : typeof v === "number" ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } }
    : (v && typeof v.__ts === "number") ? { timestampValue: new Date(v.__ts).toISOString() }
    : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
auth.routes.push({ match: u => u.startsWith("https://firestore.googleapis.com/"), handle: async u => {
    const p = decodeURIComponent(u.split("/documents/")[1].split("?")[0]);
    const d = db.data(p);
    return d ? new Response(JSON.stringify({ fields: enc(d).mapValue.fields })) : new Response("{}", { status: 404 });
} });
/* الذكاء الاصطناعي وهمي: 3 كلمات مرتبطة */
const env = { AGORA_APP_CERTIFICATE: "test-secret-0123456789abcdef", AI: { run: async () => ({ response: '{"w":["فهد","مفترس","محمية"]}' }) } };
const tokens = { host: await auth.token("u_host", "moha1221aaa@gmail.com"), p1: await auth.token("u_p1"), p2: await auth.token("u_p2"), fan: await auth.token("u_fan") };
const api = {
    sabq: async (b, info) => {
        const pending = [];
        const req = new Request("http://127.0.0.1:8787/sabq", { method: "POST", body: JSON.stringify(b),
            headers: Object.assign({ Origin: "http://127.0.0.1:8787", "Content-Type": "application/json" }, info.headers.authorization ? { Authorization: "Bearer " + tokens[info.who] } : {}) });
        const res = await sabqPost({ request: req, env, waitUntil: p => pending.push(p) });
        const text = await res.text();
        await Promise.all(pending);
        return { raw: { status: res.status, contentType: "application/json", body: text } };
    }
};
const game = () => db.data("room/main/games/sabq");
const UID = { host: "u_host", p1: "u_p1", p2: "u_p2", fan: "u_fan" };
const WORD = { host: "غابة", p1: "أسد", p2: "نمر", fan: "صيد" };
const srv = await serve(8787);
const browser = await launch({});
const shot = (pg, name) => pg.screenshot({ path: out + "/" + name + ".png" });
try {
    var devs = {};
    for (const who of ["host", "p1", "p2", "fan"]) devs[who] = await device(browser, db, who, { api, live: "none", viewport: who === "p2" ? { width: 360, height: 640 } : { width: 360, height: 740 } });
    const { host, p1, p2, fan } = devs;
    for (const pg of Object.values(devs)) {
        await until(() => pg.evaluate(() => typeof sabqCreate === "function" && !!currentUser && roomStateLoaded && roomState.isLive), 10000);
        await pg.evaluate(() => { try { localStorage.setItem("masro7RoomAccess", "123456"); } catch (e) {} openRoomScreen(); });
    }
    await host.evaluate(() => openRoomGamesModal());
    check("من سبق لبق في قائمة الألعاب", await host.evaluate(() => [...document.querySelectorAll("#roomGamesBody .game-row-name")].some(e => e.textContent === "من سبق لبق")));
    await shot(host, "0-games");
    await host.evaluate(() => startRoomGame(ROOM_GAMES.findIndex(g => g.id === "sabq")));
    check("الطاولة انفتحت (lobby)", !!await until(() => game() && game().phase === "lobby", 5000));
    for (const pg of [p1, p2, fan]) { await until(() => pg.evaluate(() => !!document.querySelector(".sabq-pill")), 4000); await pg.click(".sabq-pill"); }
    for (const pg of [host, p1, p2, fan]) { await until(() => pg.evaluate(() => !!document.querySelector("#sabqScreen.open .bara-act .som-b.gold")), 3000); await pg.click("#sabqScreen .bara-act .som-b.gold"); await sleep(250); }
    check("4 لاعبين انضموا", !!await until(() => (game().pids || []).length === 4, 5000), game().pids);
    await p1.evaluate(() => history.back());
    check("الرجوع سكّر الطاولة والغرفة باقية", !!await until(() => p1.evaluate(() => !document.querySelector("#sabqScreen.open") && roomScreenOpen), 3000));
    await p1.click(".sabq-pill");
    await shot(p1, "1-lobby");
    await host.click("#sabqScreen .bara-act .som-b.brand");
    check("مرحلة الكتابة", !!await until(() => game().phase === "write", 4000));
    for (const [who, pg] of Object.entries(devs)) {
        await until(() => pg.evaluate(() => !!document.getElementById("sabqWordIn")), 4000);
        await pg.fill("#sabqWordIn", WORD[who]);
        if (who === "p2") await shot(pg, "2-write");
        await pg.click("#sabqScreen .sabq-write .som-b.gold");
    }
    check("الكل كتب (مختوم)", !!await until(() => Object.keys(game().subs || {}).length === 4, 6000), game().subs);
    check("الكلمات ما طلعت في الوثيقة العامة", !Object.values(WORD).some(w => JSON.stringify(game()).includes(w)));
    await shot(p1, "3-written");
    await until(() => host.evaluate(() => !document.querySelector("#sabqScreen .bara-act .som-b.brand").disabled), 4000);
    await host.click("#sabqScreen .bara-act .som-b.brand");
    check("الكلمات انعرضت: 7 (4 + 3 وهمية)", !!await until(() => game().phase === "guess" && game().words.length === 7, 8000), game());
    const g0 = game();
    check("مين صاحب الكلمة مختوم وما فيه أسماء", /^v1\./.test(g0.plan) && !/u_host|u_p1|u_p2|u_fan/.test(g0.plan));
    check("الوهمية من الذكاء الاصطناعي", ["فهد", "مفترس", "محمية"].every(w => g0.words.includes(w)));
    await sleep(800);
    check("كلمتي معلّمة ومقفلة عندي", await p1.evaluate(() => { const m = document.querySelector(".sabq-w.mine"); return !!m && m.textContent.includes("أسد") && m.tagName !== "BUTTON"; }));
    await shot(p2, "4-guess-360x640");

    const turnWho = () => Object.keys(UID).find(k => UID[k] === game().order[game().turn]);
    /* غلط: كلمة وهمية ← الدور للي بعده */
    let w0 = turnWho(), pg0 = devs[w0];
    const other = Object.keys(UID).find(k => k !== w0);
    await until(() => pg0.evaluate(() => document.querySelectorAll("button.sabq-w").length > 0), 4000);
    await shot(pg0, "5-myturn");
    await pg0.evaluate(i => sabqPickWord(i), g0.words.indexOf("مفترس"));
    await pg0.evaluate(u => sabqPickPlayer(u), UID[other]);
    await pg0.click("#sabqScreen .bara-act .som-b.gold");
    check("الغلط مرّر الدور", !!await until(() => game().last && game().last.ok === false && turnWho() !== w0 && !game().g, 6000), game());
    check("ما انكشف أحد بالغلط", (game().out || []).length === 0);
    /* لاعب مو دوره ما يقدر يخمّن */
    const notTurn = Object.keys(UID).find(k => k !== turnWho());
    const r = await devs[notTurn].evaluate(async () => { const o = await sabqDo({ t: "guess", i: 0, t2: "u_host" }, true); return o && o.err; });
    check("مو دورك ينرفض", !!r, r);
    /* صح لين يبقى واحد */
    let guard = 0;
    while (game().phase === "guess" && guard++ < 6) {
        const w = turnWho(), pg = devs[w];
        const target = Object.keys(UID).find(k => k !== w && (game().out || []).indexOf(UID[k]) === -1);
        const n0 = (game().last && game().last.n) || 0;
        await until(() => pg.evaluate(() => document.querySelectorAll("button.sabq-w").length > 0 && !sabqState.g), 4000);
        await pg.evaluate(i => sabqPickWord(i), game().words.indexOf(WORD[target]));
        await pg.evaluate(u => sabqPickPlayer(u), UID[target]);
        await pg.click("#sabqScreen .bara-act .som-b.gold");
        await until(() => game().last && game().last.n > n0, 6000);
        check("صح: " + w + " كشف " + target + " وكمّل دوره", game().last.ok === true && (game().out || []).includes(UID[target]) && (game().phase === "over" || turnWho() === w), game());
        if (guard === 1) await shot(p1, "6-found");
    }
    check("اللعبة خلصت وباقي واحد", game().phase === "over" && sabqAliveCount() === 1, game());
    function sabqAliveCount() { const g = game(); return g.pids.filter(u => g.out.indexOf(u) === -1).length; }
    check("بعد النهاية: صاحب كل كلمة والوهمية تنكشف", !!await until(() => Array.isArray(game().owners) && game().owners.filter(x => x === "").length === 3, 6000), game().owners);
    await sleep(600);
    check("الفايز في الشاشة", await fan.evaluate(() => document.querySelector("#sabqScreen .bara-word").textContent.length > 0));
    check("الوهمية معلّمة", await fan.evaluate(() => document.querySelectorAll(".sabq-w.fake").length === 3));
    await shot(fan, "7-over"); await shot(p2, "7-over-640");
    const bad = await Promise.all(Object.values(devs).map(pg => pg.evaluate(() => {
        const W = innerWidth, H = innerHeight, out = [];
        document.querySelectorAll("#sabqScreen *").forEach(el => { const b = el.getBoundingClientRect(); if (!b.width || !b.height) return; if (el.closest(".bara-body")) return; if (b.left < -1 || b.right > W + 1 || b.bottom > H + 1) out.push(el.className); });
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
