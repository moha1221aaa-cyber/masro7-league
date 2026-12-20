/* اللاعبين الوهميين في ألعاب الغرفة (js/gamebots.js): جهاز المنظم + مشاهد، بالكود الحقيقي + functions/bara.js و sabq.js الحقيقية.
   كل لعبة: المنظم يضيف وهميين من زر الردهة، ويمشّي اللعبة، والوهميين يلعبون لين النهاية (أو مرحلة معروفة).
   node tests/harness/gamebots.mjs [مجلد الصور] */
import fs from "node:fs";
import { serve, FakeDB, seed, launch, device, until, sleep } from "./harness.mjs";
import { setupAuth, fakeCaches } from "../functions/helpers.mjs";
import { onRequestPost as baraPost } from "../../functions/bara.js";
import { onRequestPost as sabqPost } from "../../functions/sabq.js";

const out = process.argv[2] || "/tmp/harness-gamebots";
fs.mkdirSync(out, { recursive: true });
let ok = true;
const check = (name, v, extra) => { console.log((v ? "PASS " : "FAIL ") + name + (extra !== undefined && !v ? " " + JSON.stringify(extra).slice(0, 400) : "")); if (!v) ok = false; };

const auth = await setupAuth(); fakeCaches();
const db = new FakeDB(40);
seed(db, "intro");
db.docs.set("room/main", { ver: 1, data: { isLive: true, hostUid: "u_host", hostName: "محمد", accessId: "123456", mics: [], chat: [], game: { active: false } } });
const enc = v => v === null || v === undefined ? { nullValue: null } : typeof v === "string" ? { stringValue: v } : typeof v === "boolean" ? { booleanValue: v }
    : typeof v === "number" ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } }
    : (v && typeof v.__ts === "number") ? { timestampValue: new Date(v.__ts).toISOString() }
    : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
auth.routes.push({ match: u => u.startsWith("https://firestore.googleapis.com/"), handle: async u => {
    const p = decodeURIComponent(u.split("/documents/")[1].split("?")[0]);
    const d = db.data(p);
    return d ? new Response(JSON.stringify({ fields: enc(d).mapValue.fields })) : new Response("{}", { status: 404 });
} });
const env = { AGORA_APP_CERTIFICATE: "test-secret-0123456789abcdef", AI: { run: async () => ({ response: '{"w":["فهد","مفترس","محمية"]}' }) } };
const tokens = { host: await auth.token("u_host", "moha1221aaa@gmail.com"), fan: await auth.token("u_fan") };
const fwd = (post, path) => async (b, info) => {
    const pending = [];
    const req = new Request("http://127.0.0.1:8787/" + path, { method: "POST", body: JSON.stringify(b),
        headers: Object.assign({ Origin: "http://127.0.0.1:8787", "Content-Type": "application/json" }, info.headers.authorization ? { Authorization: "Bearer " + tokens[info.who] } : {}) });
    const res = await post({ request: req, env, waitUntil: p => pending.push(p) });
    const text = await res.text();
    await Promise.all(pending);
    return { raw: { status: res.status, contentType: "application/json", body: text } };
};
const QS = [0, 1, 2, 3, 4].map(k => ({ q: "اذكر شي رقم " + k, a: [{ t: "جواب" + k + "أ", n: 40 }, { t: "جواب" + k + "ب", n: 25 }, { t: "جواب" + k + "ج", n: 15 }, { t: "جواب" + k + "د", n: 10 }] }));
const api = { bara: fwd(baraPost, "bara"), sabq: fwd(sabqPost, "sabq"), ai: b => b.task === "survey" ? { qs: QS.slice(0, b.count), ai: 5 } : { status: 400, json: {} } };
const G = id => db.data("room/main/games/" + id);
const bots = s => ((s && s.pids) || []).filter(u => /^bot_\d+$/.test(u));

const srv = await serve(Number(process.env.HARNESS_PORT || 8787));
const browser = await launch({});
const shot = (pg, name) => pg.screenshot({ path: out + "/" + name + ".png" });
try {
    const host = await device(browser, db, "host", { live: "none", api, viewport: { width: 360, height: 740 } });
    const fan = await device(browser, db, "fan", { live: "none", api, viewport: { width: 360, height: 740 } });
    for (const pg of [host, fan]) {
        await until(() => pg.evaluate(() => typeof gbAdd === "function" && !!currentUser && roomStateLoaded && roomState.isLive), 10000);
        await pg.evaluate(() => { try { localStorage.setItem("masro7RoomAccess", "123456"); } catch (e) {} openRoomScreen(); });
    }
    await host.evaluate(() => { GB.SPEED = 0.12; });
    const open = id => host.evaluate(i => startRoomGame(ROOM_GAMES.findIndex(g => g.id === i)), id);
    const addBots = async (id, n, screen) => {
        await until(() => host.evaluate(sc => !!document.querySelector(sc + " .gb-row"), screen), 4000);
        for (let k = 0; k < n; k++) { await host.click(screen + " .gb-row .gb-b:first-of-type"); await until(() => bots(G(id)).length === k + 1, 3000); }
    };
    const close = async id => { await host.evaluate(i => ({ bara: baraDo, sabq: sabqDo, najin: najinDo, jabha: jabhaDo, shifra: shifraDo, qalu: qaluDo })[i]({ t: "close" }), id); await until(() => !G(id).active, 3000); };

    /* ===== برا السالفة ===== */
    await open("bara");
    await until(() => G("bara") && G("bara").phase === "lobby", 4000);
    await host.click("#baraScreen .gb-row .gb-b:nth-of-type(2)");
    check("برا السالفة: زر +3 أضاف 3 وهميين بأسماء 🤖", !!await until(() => bots(G("bara")).length === 3, 4000) && bots(G("bara")).every(u => / 🤖$/.test(G("bara").players[u].name)), G("bara"));
    check("المشاهد ما يشوف أزرار الوهميين", await fan.evaluate(() => !document.querySelector(".gb-row")));
    await shot(host, "1-bara-lobby");
    await host.evaluate(() => { for (let i = 0; i < 5; i++) baraSetRounds(-1); });
    await until(() => G("bara").rounds === 1, 3000);
    await host.evaluate(() => baraHostRound());
    check("الجولة بدأت والوهميين فيها", !!await until(() => G("bara").phase === "ask", 5000));
    check("فقاعة سؤال الوهمي طلعت عند المنظم", !!await until(() => host.evaluate(() => !!document.querySelector("#gbSay .gb-bub")), 4000));
    check("المشاهد ما يشوف الفقاعة", await fan.evaluate(() => !document.querySelector("#gbSay .gb-bub")));
    await shot(host, "2-bara-bubble");
    while (G("bara").turn < G("bara").asks.length) { await host.evaluate(() => baraHostNext()); await sleep(150); }
    await host.evaluate(() => baraHostVote());
    check("الوهميين الثلاثة صوّتوا", !!await until(() => G("bara").phase === "vote" && (G("bara").voted || []).length === 3, 8000), G("bara").voted);
    /* ===== شوفها مثل اللاعبين ===== */
    check("زر العين للمنظم بس", await host.evaluate(() => !!document.querySelector("#baraScreen .gb-eye")) && await fan.evaluate(() => !document.querySelector(".gb-eye")));
    await host.click("#baraScreen .gb-eye");
    check("العرض بدأ كأنك أول لاعب: بدون أزرار المنظم", !!await until(() => host.evaluate(() => !!document.getElementById("gbViewBar") && !document.querySelector("#baraScreen .som-host") && !document.querySelector("#baraScreen .gb-row")), 3000));
    const b1 = G("bara").pids[0];
    check("بطاقته السرية طلعت (من السيرفر بـ as)", !!await until(() => host.evaluate(() => /أنت|داخل السالفة/.test((document.querySelector("#baraScreen .bara-card") || {}).textContent || "") && !/لحظة/.test(document.querySelector("#baraScreen .bara-card").textContent)), 5000));
    check("صوته مكتوب «صوتك» على اللي صوّت له", await host.evaluate(() => !!document.querySelector("#baraScreen .bara-pick")));
    await shot(host, "5-view-player");
    const v0 = G("bara").v;
    await host.click("#baraScreen .bara-tile.vote");
    await sleep(500);
    check("الضغط وقت العرض ما يكتب شي", G("bara").v === v0 && !db.data("baraVotes/u_host"));
    await host.click("#gbViewBar .gb-vc:first-of-type");
    check("مشاهد: بدون بطاقة، ويشوف «يصوّتون الحين»", !!await until(() => host.evaluate(() => !document.querySelector("#baraScreen .bara-card") && /يصوّتون/.test(document.querySelector("#baraScreen .bara-body").textContent)), 3000));
    await shot(host, "6-view-fan");
    await host.click("#gbViewBar .gb-vx");
    check("الرجوع: أزرار المنظم رجعت", !!await until(() => host.evaluate(() => !document.getElementById("gbViewBar") && !!document.querySelector("#baraScreen .som-b.gold")), 3000));
    await host.evaluate(() => baraHostReveal());
    await until(() => G("bara").phase === "guess", 5000);
    await sleep(600);
    await host.evaluate(() => baraHostSettle(false));
    check("الوهمي اللي برا خمّن من الخيارات", !!await until(() => G("bara").phase === "result", 5000) && G("bara").res.choice && G("bara").res.opts.includes(G("bara").res.choice), G("bara").res);
    await close("bara");

    /* ===== من سبق لبق ===== */
    await open("sabq");
    await until(() => G("sabq") && G("sabq").phase === "lobby", 4000);
    await addBots("sabq", 3, "#sabqScreen");
    await host.evaluate(() => sabqHostStart());
    check("من سبق لبق: الوهميين كتبوا كلماتهم (السيرفر ختمها باسمهم)", !!await until(() => G("sabq").phase === "write" && Object.keys(G("sabq").subs || {}).length === 3, 10000), G("sabq").subs);
    await until(() => host.evaluate(() => Object.keys(sabqState.subs || {}).length === 3), 4000);
    await host.evaluate(() => sabqHostDeal());
    check("الكلمات انعرضت (3 + 3 وهمية)", !!await until(() => G("sabq").phase === "guess" && G("sabq").words.length === 6, 6000));
    check("الوهميين يخمّنون والمنظم يحكم لين النهاية", !!await until(() => G("sabq").phase === "over", 90000), { last: G("sabq").last, out: G("sabq").out, log: G("sabq").log });
    check("ما أحد خمّن كلمته", (G("sabq").log || []).every(l => !/كشف نفسه/.test(l)));
    await close("sabq");

    /* ===== آخر الناجين ===== */
    await open("najin");
    await until(() => G("najin") && G("najin").phase === "lobby", 4000);
    await addBots("najin", 4, "#najinScreen");
    await host.evaluate(() => najinHostStart());
    await until(() => G("najin").phase === "pick", 4000);
    let rounds = 0;
    while (G("najin").phase !== "over" && rounds < 12) {
        const okPick = await until(() => G("najin").phase === "pick" && (G("najin").picked || []).length === najinAliveN(), 8000);
        if (!okPick) break;
        await host.evaluate(() => najinHostReveal());
        await until(() => G("najin").phase === "result" || G("najin").phase === "over", 5000);
        rounds++;
        if (G("najin").phase === "result") { await host.evaluate(() => najinHostNext()); await until(() => G("najin").phase === "pick", 4000); }
    }
    function najinAliveN() { const s = G("najin"); return s.pids.filter(u => (s.out || []).indexOf(u) === -1).length; }
    check("آخر الناجين: الوهميين اختاروا كل جولة لين النهاية", G("najin").phase === "over" && rounds >= 1, { phase: G("najin").phase, rounds, res: G("najin").res });
    check("الاختيارات انحسبت (مو كلهم ما اختاروا)", Object.values((G("najin").res || {}).picks || {}).some(p => p.c && p.c !== "none"), G("najin").res);
    await close("najin");

    /* ===== الجبهات الثلاث ===== */
    await open("jabha");
    await until(() => G("jabha") && G("jabha").phase === "lobby", 4000);
    await addBots("jabha", 4, "#jabhaScreen");
    const tj = G("jabha");
    check("الجبهات: الوهميين انقسموا فريقين بالتساوي", tj.pids.filter(u => tj.players[u].t === "b").length === 2 && tj.pids.filter(u => tj.players[u].t === "r").length === 2, tj.players);
    await host.evaluate(() => jabhaHostStart());
    let jr = 0;
    while (G("jabha").phase !== "over" && jr < 12) {
        if (!await until(() => G("jabha").phase === "plan" && (G("jabha").ready || []).length === 2, 8000)) break;
        await host.evaluate(() => jabhaHostReveal());
        await until(() => G("jabha").phase === "result" || G("jabha").phase === "over", 5000);
        jr++;
        if (G("jabha").phase === "result") { await host.evaluate(() => jabhaHostNext()); await until(() => G("jabha").phase === "plan", 4000); }
    }
    check("القادة الوهميين وزّعوا كل جولة لين النهاية", G("jabha").phase === "over" && jr >= 1, { phase: G("jabha").phase, jr, base: G("jabha").base });
    await close("jabha");

    /* ===== الشفرة ===== */
    await open("shifra");
    await until(() => G("shifra") && G("shifra").phase === "lobby", 4000);
    await addBots("shifra", 4, "#shifraScreen");
    await host.evaluate(() => shifraHostStart());
    check("الشفرة: القائد الوهمي لمّح", !!await until(() => G("shifra").phase === "guess" && G("shifra").clue && G("shifra").clue.w, 8000), G("shifra"));
    await shot(host, "3-shifra");
    check("الوهميين لعبوا الشفرة لين فاز فريق", !!await until(() => G("shifra").phase === "over", 120000), { open: G("shifra").open, log: G("shifra").log });
    await close("shifra");

    /* ===== وش قالوا؟ ===== */
    await open("qalu");
    await until(() => G("qalu") && G("qalu").phase === "lobby" && G("qalu").qok === 5, 5000);
    await addBots("qalu", 4, "#qaluScreen");
    await host.evaluate(() => { gbSayClear(); qaluHostStart(); });
    check("وش قالوا؟: وهمي ضغط الجرس", !!await until(() => G("qalu").phase === "face" && /^bot_/.test(G("qalu").bz || ""), 8000), G("qalu"));
    check("قال جوابه في فقاعة عند المنظم (فقاعات الشفرة انشالت)", !!await until(() => host.evaluate(() => { const b = [...document.querySelectorAll("#gbSay .gb-bub")]; return b.length > 0 && b.every(x => !/نختار|تلميحي|نوقف/.test(x.textContent)) && b.every(x => x.dataset.g === qaluState.gid); }), 4000));
    await shot(host, "4-qalu-buzz");
    await host.click("#qaluScreen .gb-eye");
    check("وش قالوا؟ كأنك لاعب: الأجوبة مخفية (أرقام بس)", !!await until(() => host.evaluate(() => !!document.getElementById("gbViewBar") && document.querySelectorAll("#qaluScreen .qalu-ans").length === 4 && !/جواب0/.test(document.querySelector("#qaluScreen .qalu-board").textContent)), 3000));
    await shot(host, "7-qalu-view");
    await host.click("#gbViewBar .gb-vx");
    await until(() => host.evaluate(() => /جواب0/.test(document.querySelector("#qaluScreen .qalu-board").textContent)), 3000);
    await host.evaluate(() => qaluHostReveal(0));
    await until(() => G("qalu").bank > 0, 3000);
    await host.evaluate(() => qaluHostCtrl("b"));
    await until(() => G("qalu").phase === "play", 3000);
    const before = await host.evaluate(() => document.querySelectorAll("#gbSay .gb-bub").length);
    await host.evaluate(() => qaluHostStrike());
    check("الوهمي اللي عليه الدور قال جواب", !!await until(() => host.evaluate(n => document.querySelectorAll("#gbSay .gb-bub").length !== n || document.querySelector("#gbSay .gb-bub:last-child"), before), 4000));
    await close("qalu");

    /* شيل الوهميين */
    await open("najin");
    await until(() => G("najin") && G("najin").active && G("najin").phase === "lobby", 4000);
    await addBots("najin", 2, "#najinScreen");
    await host.click("#najinScreen .gb-b.off");
    check("شيل الوهميين يفضّي الطاولة", !!await until(() => bots(G("najin")).length === 0, 4000));
    await close("najin");
} catch (e) {
    console.log("FAIL exception " + (e && e.stack || e));
    ok = false;
} finally {
    await browser.close();
    srv.close();
    console.log(ok ? "ALL PASS" : "SOME FAIL");
    process.exit(ok ? 0 : 1);
}
