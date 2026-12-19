/* قواعد Firestore (firestore.rules) بمحاكي Firebase: الحركات الصحيحة من كود الموقع تنقبل، والتلاعب ينرفض.
   المرحلة 2 (26 أكتوبر 2026): الغرفة والبث والسوم والحضور والتشخيص والتوقعات والإيميلات.
   التشغيل: cd tests/rules && npm i && npx firebase emulators:exec --only firestore --project masro7league "node rules.test.mjs" */
import fs from "node:fs";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import firebase from "firebase/compat/app";
import "firebase/compat/firestore";

const RULES = fs.readFileSync(new URL("../../firestore.rules", import.meta.url), "utf8");
const env = await initializeTestEnvironment({ projectId: "masro7league", firestore: { rules: RULES, host: "127.0.0.1", port: 8085 } });
const TS = () => firebase.firestore.FieldValue.serverTimestamp();
const DEL = () => firebase.firestore.FieldValue.delete();
const ADMIN = "moha1221aaa@gmail.com";
const ctx = {
    admin: env.authenticatedContext("u_admin", { email: ADMIN }).firestore(),
    p1: env.authenticatedContext("u_p1", { email: "p1@t.local" }).firestore(),
    p2: env.authenticatedContext("u_p2", { email: "p2@t.local" }).firestore(),
    fan: env.authenticatedContext("u_fan", { email: "fan@t.local" }).firestore(),
    guest: env.unauthenticatedContext().firestore()
};
let failed = 0;
async function ok(name, p) { try { await assertSucceeds(p); console.log("PASS " + name); } catch (e) { failed++; console.log("FAIL " + name + " → " + (e && e.message || e).split("\n")[0]); } }
async function no(name, p) { try { await assertFails(p); console.log("PASS " + name); } catch (e) { failed++; console.log("FAIL " + name + " (was allowed)"); } }
async function seed(path, data) { await env.withSecurityRulesDisabled(async c => { await c.firestore().doc(path).set(data); }); }

/* ===== وثيقة البث ===== */
const LIVE = "room/main/liveMatches/round_2";
const now = () => Date.now();
const live = extra => Object.assign({
    type: "round", status: "live", scene: "playing", phase: "buzz", cur: 0, qIndex: 1, v: 10, round: 2, hostUid: "u_admin",
    order: [{ p1: "سعد", p2: "فهد", uid1: "u_p1", uid2: "u_p2", s1: 0, s2: 0, state: "pending" }],
    questions: [{ text: "س1", seal: "x" }, { text: "س2", seal: "y" }], shown: {},
    ready1: false, ready2: false, buzzer: 0, answerer: 0, tried1: false, tried2: false, passed: false, lastAnswer: null, outcome: 0,
    s1: 1, s2: 0, log: [1, -1, -1, -1, -1], fb1: 0, fb2: 0, bh1: 0, bh2: 0, qAt: now() - 2000, deadline: now() + 13000
}, extra || {});
const L = db => db.doc(LIVE);
const stamp = (u, v) => Object.assign(u, { v: (v || 10) + 1, updatedAt: TS() });

await seed(LIVE, live({ scene: "intro", phase: "wait" }));
await ok("p1 ready (own)", L(ctx.p1).update(stamp({ ready1: true })));
await seed(LIVE, live({ scene: "intro", phase: "wait", ready1: true }));
await ok("p2 ready → both ready → talk", L(ctx.p2).update(stamp({ ready2: true, scene: "talk", sceneAt: now() })));
await seed(LIVE, live({ scene: "intro", phase: "wait" }));
await no("p1 marks p2 ready", L(ctx.p1).update(stamp({ ready2: true })));
await no("p1 skips to talk without p2", L(ctx.p1).update(stamp({ ready1: true, scene: "talk", sceneAt: now() })));
await no("fan ready", L(ctx.fan).update(stamp({ ready1: true })));
await no("v not bumped", L(ctx.p1).update({ ready1: true, updatedAt: TS() }));

/* الجرس */
const buzz = n => stamp({ phase: "answer", buzzer: n, answerer: n, passed: false, deadline: now() + 7000, ansAt: now(), ["tried" + n]: true, ["fb" + n]: 2100 });
await seed(LIVE, live());
await ok("p1 buzz", L(ctx.p1).update(buzz(1)));
await seed(LIVE, live());
await ok("p2 buzz", L(ctx.p2).update(buzz(2)));
await seed(LIVE, live());
await no("p2 buzzes as player 1", L(ctx.p2).update(buzz(1)));
await no("fan buzz", L(ctx.fan).update(buzz(1)));
await no("guest buzz", L(ctx.guest).update(buzz(1)));
await no("p1 buzz + score", L(ctx.p1).update(Object.assign(buzz(1), { s1: 5 })));
/* 9 ديسمبر 2026: وقت الجواب 10 ث، وساعة الجوال ممكن تسبق ساعة السيرفر بثواني، فالجرس كان ينرفض (لازم أضغطه خمس مرات) */
await seed(LIVE, live());
await ok("p1 buzz with the real answer time (10s)", L(ctx.p1).update(Object.assign(buzz(1), { deadline: now() + 10000 })));
await seed(LIVE, live());
await ok("p1 buzz from a phone clock 2.5s ahead", L(ctx.p1).update(Object.assign(buzz(1), { deadline: now() + 12500, ansAt: now() + 2500 })));
await seed(LIVE, live());
await no("p1 buzz with a long answer time", L(ctx.p1).update(Object.assign(buzz(1), { deadline: now() + 60000 })));
await seed(LIVE, live({ deadline: now() - 10000 }));
await no("p1 buzz after the time is over", L(ctx.p1).update(buzz(1)));
await seed(LIVE, live({ phase: "answer", buzzer: 2, answerer: 2, tried2: true }));
await no("p1 buzz while p2 answers", L(ctx.p1).update(buzz(1)));

/* الأتيام (10 ديسمبر 2026): أي عضو في order[cur].t1/t2 يضغط الجرس وجاهز عن فريقه */
const teamLive = extra => live(Object.assign({ order: [{ p1: "الصقور", p2: "فهد", uid1: "u_p1", uid2: "u_p2", t1: ["u_p1", "u_fan"], tn1: ["سعد", "مشاهد"], s1: 0, s2: 0, state: "pending" }] }, extra || {}));
await seed(LIVE, teamLive());
await ok("team member (not captain) buzzes for team 1", L(ctx.fan).update(buzz(1)));
await seed(LIVE, teamLive());
await no("team member buzzes as team 2", L(ctx.fan).update(buzz(2)));
await seed(LIVE, teamLive({ scene: "intro", phase: "wait" }));
await ok("team member ready for team 1", L(ctx.fan).update(stamp({ ready1: true })));
await seed(LIVE, teamLive());
await no("team member writes score", L(ctx.fan).update(Object.assign(buzz(1), { s1: 3 })));
/* مايك الحضور: المنظم بس يكتب amic */
await seed(LIVE, live());
await ok("admin gives a viewer the mic (amic)", L(ctx.admin).update({ amic: { u_fan: "مشاهد" } }));
await no("viewer gives himself the mic", L(ctx.fan).update(stamp({ amic: { u_fan: "مشاهد" } })));

/* النقاط والنتائج: المنظم بس */
await seed(LIVE, live({ phase: "answer", buzzer: 1, answerer: 1, tried1: true, deadline: now() + 5000 }));
const reveal = (w, extra) => stamp(Object.assign({ phase: "reveal", outcome: w, log: [1, w, -1, -1, -1], deadline: now() + 6500, pend: null, lastAnswer: { by: 1, text: "", correct: w === 1 }, bh1: 0, bh2: 0 }, extra || {}));
await no("p1 judges himself correct", L(ctx.p1).update(reveal(1, { s1: 2 })));
await no("fan awards a point", L(ctx.fan).update(reveal(1, { s1: 2 })));
await ok("admin verdict correct (+1)", L(ctx.admin).update(reveal(1, { s1: 2 })));
await seed(LIVE, live());
await no("p1 rewrites the match order (results)", L(ctx.p1).update(stamp({ order: [{ uid1: "u_p1", uid2: "u_p2", s1: 5, s2: 0, state: "done" }] })));
await no("p1 rewrites questions", L(ctx.p1).update(stamp({ questions: [] })));
await no("p1 writes shown answers", L(ctx.p1).update(stamp({ shown: { "0_1": "x" } })));
await no("p1 ends the broadcast", L(ctx.p1).update(stamp({ status: "ended" })));
await no("p1 jumps to the next match", L(ctx.p1).update(stamp({ cur: 1, scene: "intro" })));
await no("fan creates a broadcast", ctx.fan.doc("room/main/liveMatches/round_9").set(live()));
await ok("admin creates a broadcast", ctx.admin.doc("room/main/liveMatches/round_9").set(live()));
await no("fan deletes a broadcast", ctx.fan.doc("room/main/liveMatches/round_9").delete());

/* انتهاء الوقت: أي أحد مسجّل، بس بعد وقته */
await seed(LIVE, live({ deadline: now() - 500 }));
await ok("fan: buzz time over → reveal with no points", L(ctx.fan).update(reveal(0, { lastAnswer: null })));
await seed(LIVE, live({ deadline: now() + 9000 }));
await no("fan: early reveal (time not over)", L(ctx.fan).update(reveal(0, { lastAnswer: null })));
await seed(LIVE, live({ deadline: now() - 500 }));
await no("fan: timeout reveal that marks a winner", L(ctx.fan).update(reveal(1, { lastAnswer: null })));
await no("fan: timeout reveal that rewrites old log entries", L(ctx.fan).update(reveal(0, { lastAnswer: null, log: [2, 0, -1, -1, -1] })));
await no("fan: timeout reveal with fake comeback stat", L(ctx.fan).update(reveal(0, { lastAnswer: null, bh2: 3 })));
await seed(LIVE, live({ phase: "answer", buzzer: 1, answerer: 1, tried1: true, deadline: now() - 500 }));
const pass = extra => stamp(Object.assign({ phase: "answer", answerer: 2, passed: true, lastAnswer: { by: 1, text: "", correct: false, timeout: true }, deadline: now() + 7000, ansAt: now(), pend: null, tried2: true }, extra || {}));
await ok("fan: answer time over → passes to p2", L(ctx.fan).update(pass()));
await seed(LIVE, live({ phase: "answer", buzzer: 1, answerer: 1, tried1: true, deadline: now() - 500 }));
await ok("fan: pass with the real answer time from a clock 2.5s ahead", L(ctx.fan).update(pass({ deadline: now() + 12500, ansAt: now() + 2500 })));
await seed(LIVE, live({ phase: "answer", buzzer: 1, answerer: 1, tried1: true, deadline: now() - 500 }));
await no("fan: pass with a long answer time", L(ctx.fan).update(pass({ deadline: now() + 20000 })));
await no("fan: pass marked correct", L(ctx.fan).update(pass({ lastAnswer: { by: 1, correct: true } })));
await no("fan: pass back to the same player", L(ctx.fan).update(pass({ answerer: 1, tried1: true, tried2: DEL() })));
/* 27 أكتوبر 2026: علامة انتهاء الوقت (to1/to2) عشان المقدم يثبّت الجواب بعدها (bcHostLateOk) */
const ansOver = () => seed(LIVE, live({ phase: "answer", buzzer: 1, answerer: 1, tried1: true, deadline: now() - 500 }));
await ansOver(); await no("fan: timeout mark for the other player", L(ctx.fan).update(pass({ to2: "0_1" })));
await ansOver(); await no("fan: timeout mark for another question", L(ctx.fan).update(pass({ to1: "9_9" })));
await ansOver(); await ok("fan: pass with the timeout mark (to1) for this question", L(ctx.fan).update(pass({ to1: "0_1" })));
await seed(LIVE, live({ phase: "answer", buzzer: 1, answerer: 2, tried1: true, tried2: true, passed: true, deadline: now() - 500, to1: "0_1" }));
await ok("fan: p2 time over too → reveal with to2", L(ctx.fan).update(reveal(0, { lastAnswer: { by: 2, text: "", correct: false, timeout: true }, to2: "0_1" })));
await seed(LIVE, live({ phase: "answer", buzzer: 1, answerer: 1, tried1: true, tried2: true, passed: true, deadline: now() - 500 }));
await ok("fan: both tried, time over → reveal", L(ctx.fan).update(reveal(0, { lastAnswer: { by: 2, text: "", correct: false, timeout: true } })));
await seed(LIVE, live({ scene: "countdown", phase: "wait", qIndex: 0, deadline: now() - 300 }));
const firstQ = () => stamp({ scene: "playing", qIndex: 0, phase: "buzz", buzzer: 0, answerer: 0, tried1: false, tried2: false, passed: false, lastAnswer: null, outcome: 0, qAt: now(), deadline: now() + 15000 });
await ok("fan: countdown over → first question", L(ctx.fan).update(firstQ()));
await seed(LIVE, live({ scene: "countdown", phase: "wait", qIndex: 0, deadline: now() + 3000 }));
await no("fan: first question before the countdown ends", L(ctx.fan).update(firstQ()));
await seed(LIVE, live({ scene: "talk", phase: "wait" }));
await no("p1 starts the countdown (host only)", L(ctx.p1).update(stamp({ scene: "countdown", deadline: now() + 3500 })));
await ok("admin heartbeat", L(ctx.admin).update({ hostSeen: now() }));
await no("p1 heartbeat", L(ctx.p1).update({ hostSeen: now() }));
await no("rx doc by a fan", ctx.fan.doc("room/main/liveMatches/rx_round_2").set({ type: "rx", n: 1 }));

/* ثغرات المراجعة الأمنية (security-auditor، 26 أكتوبر): حرق السؤال، تقديم الوقت، تثبيت قيم غلط */
await seed(LIVE, live());
await no("p1 buzz with deadline 0 (to burn the question)", L(ctx.p1).update(Object.assign(buzz(1), { deadline: 0 })));
await seed(LIVE, live({ deadline: now() - 500 }));
await no("fan: reveal with an instant deadline", L(ctx.fan).update(reveal(0, { lastAnswer: null, deadline: 0 })));
await seed(LIVE, live({ phase: "answer", buzzer: 1, answerer: 1, tried1: true, deadline: now() - 500 }));
await no("fan: reveal before p2 got the question (skips the pass)", L(ctx.fan).update(reveal(0, { lastAnswer: { by: 1, text: "", correct: false, timeout: true } })));
await seed(LIVE, live({ phase: "answer", buzzer: 1, answerer: 2, tried1: true, tried2: true, passed: true, deadline: now() - 500 }));
await no("fan: pass back to p1 who already tried", L(ctx.fan).update(pass({ answerer: 1, tried1: true, tried2: DEL() })));
await seed(LIVE, live({ deadline: now() + 1500 }));
await no("fan: reveal 1.5 s before the time is over", L(ctx.fan).update(reveal(0, { lastAnswer: null })));
await seed(LIVE, live({ scene: "countdown", phase: "wait", qIndex: 0, deadline: now() - 300 }));
await no("fan: first question with both players locked out", L(ctx.fan).update(Object.assign(firstQ(), { tried1: true, tried2: true })));
await no("fan: first question with a fake correct answer", L(ctx.fan).update(Object.assign(firstQ(), { lastAnswer: { by: 1, text: "", correct: true } })));
await no("fan: first question with a 1-second buzz window", L(ctx.fan).update(Object.assign(firstQ(), { deadline: now() + 1000 })));
await seed(LIVE, live({ deadline: now() - 500 }));
await no("fan: timeout reveal with a big text in lastAnswer", L(ctx.fan).update(reveal(0, { lastAnswer: { by: 1, text: "x".repeat(5000), correct: false, timeout: true } })));
await no("fan: timeout reveal that truncates the log", L(ctx.fan).update(reveal(0, { lastAnswer: null, log: [1, 0] })));
await seed(LIVE, live({ deadline: now() - 500, bh1: 2 }));
await no("fan: timeout reveal that lowers a comeback stat", L(ctx.fan).update(reveal(0, { lastAnswer: null, bh1: 0 })));
await seed(LIVE, live());
await no("p1 buzz with a fake buzz speed", L(ctx.p1).update(Object.assign(buzz(1), { fb1: 1 })));

/* صناديق الأسئلة والتشخيص والتوقعات */
await no("fan writes question boxes", ctx.fan.doc("room/main/liveBoxes/round_2").set({ boxes: [] }));
await ok("admin writes question boxes", ctx.admin.doc("room/main/liveBoxes/round_2").set({ boxes: ["v1.x"], at: 1 }));
const DIAG = "room/main/liveDiag/round_2";
await ok("p1 diag (create)", ctx.p1.doc(DIAG).set({ bcDiag: { u_p1: { buzz: [{ at: 1, local: 20 }] } }, at: 1 }, { merge: true }));
await ok("p2 diag (merge)", ctx.p2.doc(DIAG).set({ bcDiag: { u_p2: { buzz: [{ at: 2 }] } }, at: 2 }, { merge: true }));
await no("p2 overwrites p1 diag", ctx.p2.doc(DIAG).set({ bcDiag: { u_p1: { buzz: [] } }, at: 3 }, { merge: true }));
await no("p1 writes extra fields in diag", ctx.p1.doc(DIAG).set({ hack: 1 }, { merge: true }));
await no("fan writes question history", ctx.fan.doc("room/main/liveDiag/_qhistory").set({ bcDiag: { u_fan: {} } }));
await ok("fan prediction (own doc)", ctx.fan.doc("room/main/livePred/round_2/u/u_fan").set({ p: { c0: 1 }, name: "مشاهد" }, { merge: true }));
await no("fan prediction in p1's doc", ctx.fan.doc("room/main/livePred/round_2/u/u_p1").set({ p: { c0: 2 }, name: "x" }));
await no("guest prediction", ctx.guest.doc("room/main/livePred/round_2/u/g").set({ p: { c0: 1 } }));
await no("fan writes the old prediction map", ctx.fan.doc("room/main/livePred/round_2").set({ c0: { u_fan: { n: 1 } } }));

/* ===== الغرفة ===== */
const ROOM = "room/main";
const mics = (over) => { const m = Array(15).fill(null); Object.assign(m, over || {}); return m; };
const room = extra => Object.assign({ isLive: true, hostUid: "u_admin", hostName: "محمد", mics: mics({ 2: { uid: "u_admin", name: "محمد", avatar: "", muted: false }, 5: { uid: "u_p2", name: "فهد", avatar: "", muted: false } }),
    chat: [{ senderUid: "u_p2", senderName: "فهد", text: "هلا", time: "1" }], pinnedMsg: null, game: { active: true, status: "running", qText: "س", s1: 0, s2: 0, p1Name: "أ", p2Name: "ب" } }, extra || {});
const R = db => db.doc(ROOM);
const seat = (uid, muted) => ({ uid, name: "x", avatar: "", muted: !!muted });
await seed(ROOM, room());
await ok("p1 takes an empty seat", R(ctx.p1).update({ mics: mics({ 2: room().mics[2], 5: room().mics[5], 7: seat("u_p1") }) }));
await seed(ROOM, room());
await no("p1 takes p2's seat", R(ctx.p1).update({ mics: mics({ 2: room().mics[2], 5: seat("u_p1") }) }));
await no("p1 kicks p2", R(ctx.p1).update({ mics: mics({ 2: room().mics[2] }) }));
await no("p1 sits as someone else", R(ctx.p1).update({ mics: mics({ 2: room().mics[2], 5: room().mics[5], 7: seat("u_fan") }) }));
await ok("p2 mutes own seat", R(ctx.p2).update({ mics: mics({ 2: room().mics[2], 5: seat("u_p2", true) }) }));
await ok("p2 leaves own seat", R(ctx.p2).update({ mics: mics({ 2: room().mics[2] }) }));
await seed(ROOM, room({ isLive: false }));
await no("p1 takes a seat while the room is closed", R(ctx.p1).update({ mics: mics({ 2: room().mics[2], 5: room().mics[5], 7: seat("u_p1") }) }));
await seed(ROOM, room());
const msg = (uid, t) => ({ senderUid: uid, senderName: "x", text: t || "مرحبا", time: "2" });
await ok("p1 sends a chat message", R(ctx.p1).update({ chat: room().chat.concat([msg("u_p1")]) }));
await seed(ROOM, room());
await no("p1 sends as p2", R(ctx.p1).update({ chat: room().chat.concat([msg("u_p2")]) }));
await no("p1 deletes p2's message", R(ctx.p1).update({ chat: [msg("u_p1")] }));
await no("p1 edits p2's message", R(ctx.p1).update({ chat: [msg("u_p2", "تعديل"), msg("u_p1")] }));
await no("guest sends chat", R(ctx.guest).update({ chat: room().chat.concat([msg("g")]) }));
const full = Array.from({ length: 50 }, (_, i) => msg("u_p2", "م" + i));
await seed(ROOM, room({ chat: full }));
await ok("p1 message on a full chat (oldest drops)", R(ctx.p1).update({ chat: full.slice(1).concat([msg("u_p1")]) }));
await seed(ROOM, room());
await no("p1 wipes the chat (keeps only his message)", R(ctx.p1).update({ chat: [msg("u_p1")] }));
/* حذف وتعديل رسالتي (19 ديسمبر 2026): chatOp {k, t} */
const three = [msg("u_p2", "أ"), msg("u_p1", "ب"), msg("u_p2", "ج")];
await seed(ROOM, room({ chat: three }));
await ok("p1 deletes own message", R(ctx.p1).update({ chat: [three[0], three[2]], chatOp: { k: 1, t: "del" } }));
await seed(ROOM, room({ chat: three }));
await no("p1 deletes p2's message with chatOp", R(ctx.p1).update({ chat: [three[1], three[2]], chatOp: { k: 0, t: "del" } }));
await no("p1 deletes own + another message", R(ctx.p1).update({ chat: [three[0]], chatOp: { k: 1, t: "del" } }));
await no("p1 points chatOp at own but removes p2's", R(ctx.p1).update({ chat: [three[0], three[1]], chatOp: { k: 1, t: "del" } }));
await ok("p1 edits own message", R(ctx.p1).update({ chat: [three[0], Object.assign({}, three[1], { text: "ب مصححة", ed: true }), three[2]], chatOp: { k: 1, t: "edit" } }));
await seed(ROOM, room({ chat: three }));
await no("p1 edits p2's message with chatOp", R(ctx.p1).update({ chat: [Object.assign({}, three[0], { text: "غيّرتها", ed: true }), three[1], three[2]], chatOp: { k: 0, t: "edit" } }));
await no("p1 edit changes his name too", R(ctx.p1).update({ chat: [three[0], Object.assign({}, three[1], { text: "ب2", senderName: "المنظم", ed: true }), three[2]], chatOp: { k: 1, t: "edit" } }));
await no("p1 edit to a huge text", R(ctx.p1).update({ chat: [three[0], Object.assign({}, three[1], { text: "x".repeat(501), ed: true }), three[2]], chatOp: { k: 1, t: "edit" } }));
await no("p1 edit also changes another message", R(ctx.p1).update({ chat: [msg("u_p2", "تغيّر"), Object.assign({}, three[1], { text: "ب2", ed: true }), three[2]], chatOp: { k: 1, t: "edit" } }));
await no("p1 writes chatOp alone", R(ctx.p1).update({ chatOp: { k: 1, t: "del" } }));
await no("guest deletes a message", R(ctx.guest).update({ chat: [three[0], three[2]], chatOp: { k: 1, t: "del" } }));
await ok("admin deletes p2's message", R(ctx.admin).update({ chat: [three[1], three[2]], chatOp: { k: 0, t: "del" } }));
await seed(ROOM, room());
await no("p1 takes two seats", R(ctx.p1).update({ mics: mics({ 2: room().mics[2], 5: room().mics[5], 7: seat("u_p1"), 8: seat("u_p1") }) }));
await seed(ROOM, room({ mics: mics({ 5: room().mics[5] }) }));
await no("p1 takes the host seat", R(ctx.p1).update({ mics: mics({ 2: seat("u_p1"), 5: room().mics[5] }) }));
await seed(ROOM, (() => { const r = room(); delete r.chat; return r; })());
await ok("p1 takes a seat in a room doc with no chat field", R(ctx.p1).update({ mics: mics({ 2: room().mics[2], 5: room().mics[5], 7: seat("u_p1") }) }));
await ok("p1 first message in a room doc with no chat field", R(ctx.p1).update({ chat: [msg("u_p1")] }));
/* إعدادات الغرفة (19 ديسمبر 2026): الاسم والوصف والأقفال للمنظم، والأقفال تمنع المقعد الجديد والرسالة الجديدة */
await seed(ROOM, room());
await no("room cfg: p1 renames the room", R(ctx.p1).update({ cfg: { name: "غرفتي" } }));
await no("room cfg: p1 unlocks the chat", R(ctx.p1).update({ "cfg.chatLock": false }));
await ok("room cfg: admin renames and locks", R(ctx.admin).update({ cfg: { name: "مجلس مسروح", desc: "هلا", chatLock: true, micLock: true } }));
await no("room cfg: chat locked, p1 sends a message", R(ctx.p1).update({ chat: room().chat.concat([msg("u_p1")]) }));
await ok("room cfg: chat locked, admin sends a message", R(ctx.admin).update({ chat: room().chat.concat([msg("u_admin")]) }));
await no("room cfg: mics locked, p1 takes a seat", R(ctx.p1).update({ mics: mics({ 2: room().mics[2], 5: room().mics[5], 7: seat("u_p1") }) }));
await ok("room cfg: mics locked, p2 mutes own seat", R(ctx.p2).update({ mics: mics({ 2: room().mics[2], 5: seat("u_p2", true) }) }));
await ok("room cfg: mics locked, p2 leaves own seat", R(ctx.p2).update({ mics: mics({ 2: room().mics[2] }) }));
await ok("room cfg: mics locked, admin raises p1", R(ctx.admin).update({ mics: mics({ 2: room().mics[2], 7: seat("u_p1") }) }));
await seed(ROOM, room({ cfg: { chatLock: true }, chat: [msg("u_p2", "أ"), msg("u_p1", "ب")] }));
await ok("room cfg: chat locked, p1 still deletes own message", R(ctx.p1).update({ chat: [msg("u_p2", "أ")], chatOp: { k: 1, t: "del" } }));
await seed(ROOM, room({ chat: [msg("u_p2", "أ"), msg("u_p1", "ب")] }));
await ok("room cfg: unlocked, p1 deletes own last message", R(ctx.p1).update({ chat: [msg("u_p2", "أ")], chatOp: { k: 1, t: "del" } }));
await seed(ROOM, room({ chat: [msg("u_p2", "أ"), msg("u_p1", "ب")] }));
await ok("p1 edits own last message", R(ctx.p1).update({ chat: [msg("u_p2", "أ"), Object.assign(msg("u_p1", "ب2"), { ed: true })], chatOp: { k: 1, t: "edit" } }));
await seed(ROOM, room({ chat: [msg("u_p1", "ب"), msg("u_p2", "أ")] }));
await ok("p1 deletes own first message", R(ctx.p1).update({ chat: [msg("u_p2", "أ")], chatOp: { k: 0, t: "del" } }));
await seed(ROOM, room({ chat: [msg("u_p1", "ب"), msg("u_p2", "أ")] }));
await ok("p1 edits own first message", R(ctx.p1).update({ chat: [Object.assign(msg("u_p1", "ب2"), { ed: true }), msg("u_p2", "أ")], chatOp: { k: 0, t: "edit" } }));
await seed(ROOM, room({ chat: [msg("u_p1", "ب")] }));
await ok("p1 deletes the only message", R(ctx.p1).update({ chat: [], chatOp: { k: 0, t: "del" } }));
await seed(ROOM, room({ chat: [msg("u_p2", "أ"), msg("u_p2", "ج")] }));
await no("p1 deletes p2's last message", R(ctx.p1).update({ chat: [msg("u_p2", "أ")], chatOp: { k: 1, t: "del" } }));
await seed(ROOM, room({ cfg: { chatLock: false, micLock: false } }));
await ok("room cfg: unlocked, p1 sends a message", R(ctx.p1).update({ chat: room().chat.concat([msg("u_p1")]) }));
await ok("room cfg: unlocked, p1 takes a seat", R(ctx.p1).update({ mics: mics({ 2: room().mics[2], 5: room().mics[5], 7: seat("u_p1") }) }));
await seed(ROOM, room());
await no("p1 writes a huge game answer", R(ctx.p1).update({ "game.revealText1": "x".repeat(500) }));
await ok("p1 answers the room game", R(ctx.p1).update({ "game.revealText1": "الرياض" }));
await no("p1 gives himself game points", R(ctx.p1).update({ "game.s1": 3 }));
await no("p1 opens the room", R(ctx.p1).update({ isLive: true, hostUid: "u_p1" }));
await no("p1 pins a message", R(ctx.p1).update({ pinnedMsg: "x" }));
await no("p1 writes a question bank", R(ctx.p1).update({ qbank: [{ text: "س", answer: "ج" }] }));
await no("p1 changes the room ID", R(ctx.p1).update({ accessId: "123" }));
await ok("admin writes the whole room", R(ctx.admin).set(room({ pinnedMsg: "تثبيت" }), { merge: true }));
await seed(ROOM, room({ game: { active: false } }));
await no("p1 answers a finished game", R(ctx.p1).update({ "game.revealText1": "x" }));

/* الحضور */
const pres = { name: "سعد", photoURL: "", isAdmin: false, lastSeen: TS() };
await ok("p1 presence (own)", ctx.p1.doc("room/main/presence/u_p1").set(pres, { merge: true }));
await no("p1 presence as p2", ctx.p1.doc("room/main/presence/u_p2").set(pres));
await no("p1 presence claiming admin", ctx.p1.doc("room/main/presence/u_p1").set(Object.assign({}, pres, { isAdmin: true })));
await ok("guest presence", ctx.guest.doc("room/main/presence/guest_gabc123xyz").set(pres, { merge: true }));
await no("guest presence on a user's doc", ctx.guest.doc("room/main/presence/u_p1").set(pres));
await ok("p1 removes own presence", ctx.p1.doc("room/main/presence/u_p1").delete());

/* ===== السوم ===== */
const SOM = "room/main/games/som";
const som = extra => Object.assign({ active: true, gid: "sabc123", phase: "bid", hostUid: "u_admin", deal: "v1.deal", players: [{ uid: "u_p1", bal: 10000 }, { uid: "u_p2", bal: 10000 }],
    pids: ["u_p1", "u_p2"], bids: {}, v: 3 }, extra || {});
await seed(SOM, som());
await ok("som: player bids", ctx.p1.doc(SOM).set(som({ bids: { u_p1: 500 }, v: 4 })));
await seed(SOM, som());
await no("som: outsider writes", ctx.fan.doc(SOM).set(som({ bids: { u_fan: 500 } })));
await no("som: player swaps the sealed cards", ctx.p1.doc(SOM).set(som({ deal: "v1.other" })));
await no("som: player adds an outsider", ctx.p1.doc(SOM).set(som({ pids: ["u_p1", "u_p2", "u_fan"] })));
await no("som: player closes the table", ctx.p1.doc(SOM).set(som({ active: false })));
await seed(SOM, som({ phase: "lobby" }));
await ok("som: fan joins the lobby", ctx.fan.doc(SOM).set(som({ phase: "lobby", pids: ["u_p1", "u_p2", "u_fan"], players: som().players.concat([{ uid: "u_fan", bal: 10000 }]) })));
await seed(SOM, som({ phase: "lobby" }));
await ok("som: player leaves the lobby", ctx.p2.doc(SOM).set(som({ phase: "lobby", pids: ["u_p1"], players: [som().players[0]] })));
await seed(SOM, som());
await no("som: fan joins mid-game", ctx.fan.doc(SOM).set(som({ pids: ["u_p1", "u_p2", "u_fan"] })));
await seed(SOM, som({ round: 2, seats: ["u_p1", "u_p2"], starter: "u_p1" }));
await no("som: player changes the round", ctx.p1.doc(SOM).set(som({ round: 3, seats: ["u_p1", "u_p2"], starter: "u_p1" })));
await no("som: player changes who starts", ctx.p1.doc(SOM).set(som({ round: 2, seats: ["u_p1", "u_p2"], starter: "u_p2" })));
await no("som: player replaces a player (same pids)", ctx.p1.doc(SOM).set(som({ round: 2, seats: ["u_p1", "u_p2"], starter: "u_p1", players: [som().players[0], { uid: "u_fan", bal: 10000 }] })));
await ok("som: player bids (round 2)", ctx.p1.doc(SOM).set(som({ round: 2, seats: ["u_p1", "u_p2"], starter: "u_p1", bids: { u_p1: 600 } })));
await ok("som: admin opens a new table", ctx.admin.doc(SOM).set(som({ gid: "snew999", phase: "lobby", pids: [], players: [] })));
await no("som: anything else under room by a fan", ctx.fan.doc("room/main/games/other").set({ x: 1 }));

/* ===== الإيميلات ===== */
await ok("contacts: own email", ctx.p1.doc("contacts/u_p1").set({ email: "p1@t.local" }, { merge: true }));
await no("contacts: someone else's email", ctx.p1.doc("contacts/u_p1").set({ email: "other@t.local" }));
await no("contacts: writing another user's contact", ctx.p1.doc("contacts/u_p2").set({ email: "p1@t.local" }));
await no("contacts: reading another user's email", ctx.p2.doc("contacts/u_p1").get());
await ok("contacts: reading own email", ctx.p1.doc("contacts/u_p1").get());
await ok("contacts: admin reads all", ctx.admin.collection("contacts").get());
await no("contacts: guest reads", ctx.guest.collection("contacts").get());
await no("users: new account with email in the public doc", ctx.p1.doc("users/u_p1").set({ name: "سعد", email: "p1@t.local" }));
await ok("users: new account without email", ctx.p1.doc("users/u_p1").set({ name: "سعد" }));
await seed("users/u_p2", { name: "فهد", email: "p2@t.local" });
await ok("users: legacy doc with email, rename", ctx.p2.doc("users/u_p2").set({ name: "فهد 2" }, { merge: true }));
await ok("users: removing the legacy email", ctx.p2.doc("users/u_p2").update({ email: DEL() }));
/* 17 ديسمبر 2026: حذف الحساب من الإعدادات: صاحبه يحذف ملفه وإيميله، وغيره لا */
await seed("users/u_fan", { name: "مشاهد" });
await seed("contacts/u_fan", { email: "fan@t.local" });
await no("users: deleting someone else's profile", ctx.p1.doc("users/u_fan").delete());
await no("contacts: deleting someone else's email", ctx.p1.doc("contacts/u_fan").delete());
await ok("users: owner deletes own profile", ctx.fan.doc("users/u_fan").delete());
await ok("contacts: owner deletes own email", ctx.fan.doc("contacts/u_fan").delete());
await ok("users: bio and favorite category", ctx.p1.doc("users/u_p1").set({ bio: "أحب التاريخ", fav: "تاريخ" }, { merge: true }));
await no("users: adding email back", ctx.p2.doc("users/u_p2").update({ email: "p2@t.local" }));
await no("predictions: new with userEmail", ctx.p1.doc("predictions/u_p1_m1").set({ userId: "u_p1", matchId: "m1", s1: 1, s2: 0, userEmail: "p1@t.local" }));
await ok("predictions: new without email", ctx.p1.doc("predictions/u_p1_m1").set({ userId: "u_p1", matchId: "m1", s1: 1, s2: 0 }));
await no("predictions: in someone else's name", ctx.p1.doc("predictions/u_p2_m1").set({ userId: "u_p2", matchId: "m1", s1: 1, s2: 0 }));
/* توقعات الموسم (11 نوفمبر 2026، predict.js): 0 تعادل أو 1 أو 2، ووقت كل توقع ساعة السيرفر */
const PD = db => db.doc("predictions/u_fan_r2_سعد_فهد");
const pbase = x => Object.assign({ userId: "u_fan", matchId: "r2_سعد_فهد", name: "مشاهد", updatedAt: TS() }, x);
await ok("pred: winner draw with server time", PD(ctx.fan).set(pbase({ w: 0, tw: TS() }), { merge: true }));
await ok("pred: segment pick with its time", PD(ctx.fan).set(pbase({ g2: 1, t2: TS() }), { merge: true }));
await ok("pred: change the winner (new time)", PD(ctx.fan).set(pbase({ w: 2, tw: TS() }), { merge: true }));
await no("pred: pick without its time", PD(ctx.fan).set(pbase({ g3: 1 }), { merge: true }));
await no("pred: old time (before the lock)", PD(ctx.fan).set(pbase({ w: 1, tw: new Date(Date.now() - 3600000) }), { merge: true }));
await no("pred: moving the time back alone", PD(ctx.fan).set({ tw: new Date(Date.now() - 3600000) }, { merge: true }));
await no("pred: time refresh without changing the pick", PD(ctx.fan).set({ tw: TS() }, { merge: true }));
await no("pred: value 3", PD(ctx.fan).set(pbase({ g4: 3, t4: TS() }), { merge: true }));
await no("pred: doc id not matching the match", ctx.fan.doc("predictions/u_fan_other").set(pbase({ w: 1, tw: TS() })));
await no("pred: fake updatedAt", PD(ctx.fan).set(pbase({ w: 1, tw: TS(), updatedAt: new Date(0) }), { merge: true }));
await no("pred: guest", ctx.guest.doc("predictions/x_r2_سعد_فهد").set({ userId: "x", matchId: "r2_سعد_فهد", w: 1, tw: TS() }));
/* 17 ديسمبر 2026: بعد ما تنسجل النتيجة (league/predRes.k) ما ينحفظ توقع جديد ولا تعديل */
await seed("league/predRes", { k: { "r2_سعد_فهد": { sw: null, lk: { w: Date.now() } } } });
await no("pred: change after the result", PD(ctx.fan).set(pbase({ w: 1, tw: TS() }), { merge: true }));
await no("pred: new after the result", ctx.p1.doc("predictions/u_p1_r2_سعد_فهد").set({ userId: "u_p1", matchId: "r2_سعد_فهد", w: 1, tw: TS(), updatedAt: TS() }));
await ok("pred: another match still open", ctx.p1.doc("predictions/u_p1_r3_سعد_فهد").set({ userId: "u_p1", matchId: "r3_سعد_فهد", w: 1, tw: TS(), updatedAt: TS() }));
await ok("pred: owner can still delete after the result", PD(ctx.fan).delete());
await no("pred board: viewer writes the season board", ctx.fan.doc("league/predBoard").set({ u: { u_fan: { n: "x", p: 999, c: 9, a: 9 } } }));
await ok("pred board: admin writes", ctx.admin.doc("league/predBoard").set({ u: {}, k: [], at: TS() }));
await no("pred res: viewer writes the lock times", ctx.fan.doc("league/predRes").set({ k: {} }));

/* ===== اللي ما تغيّر ===== */
await no("league: player writes the table", ctx.p1.doc("league/current").set({ matches: [] }));
await ok("league: everyone reads", ctx.guest.doc("league/current").get());
await no("liveSecrets: player reads", ctx.p1.doc("liveSecrets/round_2").get());
await no("liveSecrets: player reads the room question bank", ctx.p1.doc("liveSecrets/_roombank").get());
await no("private broadcast (liveSecrets/rehearsal): player reads", ctx.p1.doc("liveSecrets/rehearsal").get());
await no("private broadcast: player writes", ctx.p1.doc("liveSecrets/rehearsal").set({ status: "live" }));
await ok("private broadcast: admin writes", ctx.admin.doc("liveSecrets/rehearsal").set({ type: "round", status: "live", rehearsal: 1 }));
await ok("liveSecrets: admin writes the room question bank", ctx.admin.doc("liveSecrets/_roombank").set({ items: [{ text: "س", answer: "ج" }] }));
await ok("room: everyone reads", ctx.guest.doc(ROOM).get());

/* ===== برا السالفة (27 أكتوبر 2026): الردهة لكل لاعب حقه بس، والأصوات سرية ===== */
const BARA = "room/main/games/bara";
const p3 = env.authenticatedContext("u_p3", { email: "p3@t.local" }).firestore();
const bp = (name, score) => ({ name, av: "", score: score || 0 });
const bara = extra => Object.assign({ active: true, gid: "babc1234", phase: "lobby", hostUid: "u_admin", hostName: "محمد", pids: ["u_p1", "u_p2"],
    players: { u_p1: bp("سعد"), u_p2: bp("فهد") }, rounds: 5, round: 0, cat: "", catName: "", plan: "", asks: [], turn: 0, laps: 0, voted: [], res: null, log: [], v: 3, at: 1 }, extra || {});
const withP = (b, uid, entry) => Object.assign({}, b, { pids: b.pids.concat([uid]), players: Object.assign({}, b.players, { [uid]: entry }) });
await seed(BARA, bara());
await ok("bara: fan joins the lobby", ctx.fan.doc(BARA).set(withP(bara(), "u_fan", bp("مشاهد"))));
await seed(BARA, bara());
await no("bara: fan joins with points", ctx.fan.doc(BARA).set(withP(bara(), "u_fan", bp("مشاهد", 500))));
await no("bara: fan joins as someone else", ctx.fan.doc(BARA).set(withP(bara(), "u_p3", bp("مشاهد"))));
await no("bara: fan joins and changes another player", ctx.fan.doc(BARA).set(Object.assign(withP(bara(), "u_fan", bp("مشاهد")), { players: { u_p1: bp("سعد", 900), u_p2: bp("فهد"), u_fan: bp("مشاهد") } })));
await no("bara: fan joins and starts the game", ctx.fan.doc(BARA).set(Object.assign(withP(bara(), "u_fan", bp("مشاهد")), { phase: "ask" })));
await no("bara: fan joins with extra fields", ctx.fan.doc(BARA).set(withP(bara(), "u_fan", Object.assign(bp("مشاهد"), { out: true }))));
await no("bara: guest joins", ctx.guest.doc(BARA).set(withP(bara(), "u_fan", bp("مشاهد"))));
await ok("bara: player leaves the lobby", ctx.p2.doc(BARA).set(bara({ pids: ["u_p1"], players: { u_p1: bp("سعد") } })));
await seed(BARA, bara());
await no("bara: player removes someone else", ctx.p1.doc(BARA).set(bara({ pids: ["u_p1"], players: { u_p1: bp("سعد") } })));
const ten = {}; const tenIds = Array.from({ length: 10 }, (_, i) => "u_t" + i); tenIds.forEach(u => { ten[u] = bp(u); });
await seed(BARA, bara({ pids: tenIds, players: ten }));
await no("bara: 11th player", ctx.fan.doc(BARA).set(withP(bara({ pids: tenIds, players: ten }), "u_fan", bp("مشاهد"))));
const game = extra => bara(Object.assign({ phase: "ask", round: 2, plan: "v1.plan", cat: "food", catName: "أكلات", pids: ["u_p1", "u_p2", "u_fan"],
    players: { u_p1: bp("سعد", 100), u_p2: bp("فهد"), u_fan: bp("مشاهد") }, asks: [{ a: "u_p1", b: "u_p2" }, { a: "u_p2", b: "u_fan" }, { a: "u_fan", b: "u_p1" }], laps: 1 }, extra || {}));
await seed(BARA, game());
await no("bara: fan joins mid-game", p3.doc(BARA).set(withP(game(), "u_p3", bp("ثالث"))));
await no("bara: player raises his score", ctx.p1.doc(BARA).set(game({ players: { u_p1: bp("سعد", 999), u_p2: bp("فهد"), u_fan: bp("مشاهد") } })));
await no("bara: player swaps the sealed plan", ctx.p1.doc(BARA).set(game({ plan: "v1.other" })));
await no("bara: player starts the vote", ctx.p1.doc(BARA).set(game({ phase: "vote" })));
await no("bara: player moves the turn", ctx.p1.doc(BARA).update({ turn: 1 }));
await no("bara: player closes the table", ctx.p1.doc(BARA).update({ active: false }));
await ok("bara: admin moves the turn", ctx.admin.doc(BARA).update({ turn: 1, v: 4 }));
await ok("bara: everyone reads the table", ctx.guest.doc(BARA).get());

/* الأصوات */
const V = uid => "baraVotes/" + uid;
await seed(BARA, game({ phase: "vote" }));
const vote = (target, extra) => Object.assign({ gid: "babc1234", round: 2, target }, extra || {});
await ok("bara vote: player votes for another player", ctx.p1.doc(V("u_p1")).set(vote("u_p2")));
await ok("bara vote: player changes his vote", ctx.p1.doc(V("u_p1")).set(vote("u_fan")));
await no("bara vote: for himself", ctx.p1.doc(V("u_p1")).set(vote("u_p1")));
await no("bara vote: for someone not at the table", ctx.p1.doc(V("u_p1")).set(vote("u_p3")));
await no("bara vote: in someone else's name", ctx.p1.doc(V("u_p2")).set(vote("u_fan")));
await no("bara vote: not at the table", p3.doc(V("u_p3")).set(vote("u_p1")));
await no("bara vote: wrong round", ctx.p1.doc(V("u_p1")).set(vote("u_p2", { round: 1 })));
await no("bara vote: other game", ctx.p1.doc(V("u_p1")).set(vote("u_p2", { gid: "bzzz9999" })));
await no("bara vote: with a guess receipt", ctx.p1.doc(V("u_p1")).set(vote("u_p2", { g: "v1.x" })));
await no("bara vote: extra field", ctx.p1.doc(V("u_p1")).set(vote("u_p2", { out: "u_p2" })));
await ok("bara vote: owner reads his vote", ctx.p1.doc(V("u_p1")).get());
await no("bara vote: another player reads it (secret)", ctx.p2.doc(V("u_p1")).get());
await no("bara vote: guest reads it", ctx.guest.doc(V("u_p1")).get());
await no("bara vote: player lists all votes", ctx.p2.collection("baraVotes").get());
await ok("bara vote: admin lists all votes", ctx.admin.collection("baraVotes").where("gid", "==", "babc1234").get());
await seed(BARA, game({ phase: "ask" }));
await no("bara vote: before the vote starts", ctx.p2.doc(V("u_p2")).set(vote("u_p1")));
await seed(BARA, game({ phase: "guess" }));
await no("bara vote: changed after the reveal", ctx.p1.doc(V("u_p1")).set(vote("u_p2")));
await ok("bara guess: receipt keeps his vote", ctx.p1.doc(V("u_p1")).set(vote("u_fan", { g: "v1.receipt" })));
await no("bara guess: receipt drops his vote", ctx.p1.doc(V("u_p1")).set(vote(null, { g: "v1.receipt" })));
await ok("bara guess: receipt from someone who didn't vote", ctx.fan.doc(V("u_fan")).set(vote(null, { g: "v1.receipt" })));
await no("bara guess: empty receipt", ctx.p2.doc(V("u_p2")).set(vote(null, { g: "" })));
await no("bara guess: in someone else's name", ctx.p2.doc(V("u_fan")).set(vote(null, { g: "v1.r" })));
await no("bara vote: player deletes his vote", ctx.p1.doc(V("u_p1")).delete());

/* ===== من سبق لبق (19 ديسمبر 2026): الردهة، الكلمة المختومة، والتخمين وقت الدور بس ===== */
const SABQ = "room/main/games/sabq";
const sabq = extra => Object.assign({ active: true, gid: "sabc12345", phase: "lobby", hostUid: "u_admin", hostName: "محمد", pids: ["u_p1", "u_p2"],
    players: { u_p1: bp("سعد"), u_p2: bp("فهد") }, subs: {}, words: [], plan: "", order: [], turn: 0, out: [], found: {}, g: null, last: null, owners: null, log: [], v: 3, at: 1 }, extra || {});
await seed(SABQ, sabq());
await ok("sabq: fan joins the lobby", ctx.fan.doc(SABQ).set(withP(sabq(), "u_fan", bp("مشاهد"))));
await seed(SABQ, sabq());
await no("sabq: fan joins with points", ctx.fan.doc(SABQ).set(withP(sabq(), "u_fan", bp("مشاهد", 3))));
await no("sabq: fan joins as someone else", ctx.fan.doc(SABQ).set(withP(sabq(), "u_p3", bp("مشاهد"))));
await no("sabq: fan joins and starts", ctx.fan.doc(SABQ).set(Object.assign(withP(sabq(), "u_fan", bp("مشاهد")), { phase: "write" })));
await ok("sabq: player leaves the lobby", ctx.p2.doc(SABQ).set(sabq({ pids: ["u_p1"], players: { u_p1: bp("سعد") } })));
await no("sabq: guest joins", ctx.guest.doc(SABQ).set(withP(sabq(), "u_fan", bp("مشاهد"))));
const sw = extra => sabq(Object.assign({ phase: "write", pids: ["u_p1", "u_p2", "u_fan"], players: { u_p1: bp("سعد"), u_p2: bp("فهد"), u_fan: bp("مشاهد") } }, extra || {}));
await seed(SABQ, sw());
await ok("sabq: player writes his sealed word", ctx.p1.doc(SABQ).update({ subs: { u_p1: "v1.word" } }));
await ok("sabq: player changes his word", ctx.p1.doc(SABQ).update({ subs: { u_p1: "v1.word2" } }));
await no("sabq: player writes someone else's word", ctx.p1.doc(SABQ).update({ subs: { u_p1: "v1.word2", u_p2: "v1.fake" } }));
await no("sabq: player wipes the words", ctx.p2.doc(SABQ).update({ subs: {} }));
await no("sabq: not at the table", p3.doc(SABQ).update({ subs: { u_p1: "v1.word2", u_p3: "v1.x" } }));
await no("sabq: empty word", ctx.fan.doc(SABQ).update({ subs: { u_p1: "v1.word2", u_p2: "v1.w", u_fan: "" } }));
await no("sabq: player shows the words", ctx.p1.doc(SABQ).update({ phase: "guess" }));
await seed(SABQ, sabq({ pids: ["u_p1", "u_p2"], phase: "lobby" }));
await no("sabq: word before writing starts", ctx.p1.doc(SABQ).update({ subs: { u_p1: "v1.word" } }));
const sg = extra => sw(Object.assign({ phase: "guess", words: ["أسد", "نمر", "غابة", "فهد", "قفص", "محمية"], plan: "v1.plan", order: ["u_p2", "u_p1", "u_fan"], turn: 1, out: [], found: {} }, extra || {}));
await seed(SABQ, sg());
await ok("sabq: player guesses on his turn", ctx.p1.doc(SABQ).update({ g: { by: "u_p1", i: 2, t: "u_fan" } }));
await seed(SABQ, sg());
await no("sabq: guess when it's not his turn", ctx.p2.doc(SABQ).update({ g: { by: "u_p2", i: 2, t: "u_fan" } }));
await no("sabq: guess in someone else's name", ctx.p1.doc(SABQ).update({ g: { by: "u_p2", i: 2, t: "u_fan" } }));
await no("sabq: guess himself", ctx.p1.doc(SABQ).update({ g: { by: "u_p1", i: 2, t: "u_p1" } }));
await no("sabq: guess someone not at the table", ctx.p1.doc(SABQ).update({ g: { by: "u_p1", i: 2, t: "u_p3" } }));
await no("sabq: guess a word out of range", ctx.p1.doc(SABQ).update({ g: { by: "u_p1", i: 9, t: "u_fan" } }));
await no("sabq: guess with extra field", ctx.p1.doc(SABQ).update({ g: { by: "u_p1", i: 2, t: "u_fan", ok: true } }));
await no("sabq: guess and score himself", ctx.p1.doc(SABQ).update({ g: { by: "u_p1", i: 2, t: "u_fan" }, players: { u_p1: bp("سعد", 5), u_p2: bp("فهد"), u_fan: bp("مشاهد") } }));
await no("sabq: player judges", ctx.p1.doc(SABQ).update({ found: { "2": "u_fan" }, out: ["u_fan"] }));
await no("sabq: player moves the turn", ctx.p1.doc(SABQ).update({ turn: 2 }));
await seed(SABQ, sg({ found: { "2": "u_fan" }, out: ["u_fan"] }));
await no("sabq: guess a found word", ctx.p1.doc(SABQ).update({ g: { by: "u_p1", i: 2, t: "u_p2" } }));
await no("sabq: guess someone who's out", ctx.p1.doc(SABQ).update({ g: { by: "u_p1", i: 3, t: "u_fan" } }));
await seed(SABQ, sg({ g: { by: "u_p1", i: 2, t: "u_fan" } }));
await no("sabq: second guess while one is pending", ctx.p1.doc(SABQ).update({ g: { by: "u_p1", i: 3, t: "u_fan" } }));
await ok("sabq: admin judges", ctx.admin.doc(SABQ).update({ g: null, turn: 2, v: 4 }));
await seed(SABQ, sg({ turn: 2, out: ["u_fan"] }));
await no("sabq: player who's out guesses", ctx.fan.doc(SABQ).update({ g: { by: "u_fan", i: 2, t: "u_p1" } }));
await ok("sabq: everyone reads the table", ctx.guest.doc(SABQ).get());

/* ===== آخر الناجين (19 ديسمبر 2026): الردهة لكل لاعب حقه بس، والقرارات سرية ومرة وحدة بالجولة ===== */
const NAJ = "room/main/games/najin";
const np = name => ({ name, av: "" });
const naj = extra => Object.assign({ active: true, gid: "nabc12345", phase: "lobby", hostUid: "u_admin", hostName: "محمد", pids: ["u_p1", "u_p2"],
    players: { u_p1: np("سعد"), u_p2: np("فهد") }, round: 0, maxRounds: 10, picked: [], out: [], res: null, log: [], v: 1, at: 1 }, extra || {});
await seed(NAJ, naj());
await ok("najin: fan joins the lobby", ctx.fan.doc(NAJ).set(withP(naj(), "u_fan", np("مشاهد"))));
await seed(NAJ, naj());
await no("najin: fan joins with points", ctx.fan.doc(NAJ).set(withP(naj(), "u_fan", Object.assign(np("مشاهد"), { pts: 50 }))));
await no("najin: fan joins as someone else", ctx.fan.doc(NAJ).set(withP(naj(), "u_p3", np("مشاهد"))));
await no("najin: fan joins and starts", ctx.fan.doc(NAJ).set(Object.assign(withP(naj(), "u_fan", np("مشاهد")), { phase: "pick" })));
await no("najin: guest joins", ctx.guest.doc(NAJ).set(withP(naj(), "u_fan", np("مشاهد"))));
await ok("najin: player leaves the lobby", ctx.p2.doc(NAJ).set(naj({ pids: ["u_p1"], players: { u_p1: np("سعد") } })));
await seed(NAJ, naj());
await no("najin: player removes someone else", ctx.p1.doc(NAJ).set(naj({ pids: ["u_p1"], players: { u_p1: np("سعد") } })));
const pl = (n, o) => Object.assign({ name: n, av: "", pts: 10 }, o || {});
const ngame = extra => naj(Object.assign({ phase: "pick", round: 3, pids: ["u_p1", "u_p2", "u_fan"],
    players: { u_p1: pl("سعد"), u_p2: pl("فهد", { pts: 2 }), u_fan: pl("مشاهد") } }, extra || {}));
await seed(NAJ, ngame());
await no("najin: fan joins mid-game", p3.doc(NAJ).set(withP(ngame(), "u_p3", np("ثالث"))));
await no("najin: player raises his points", ctx.p1.doc(NAJ).update({ "players.u_p1.pts": 99 }));
await no("najin: player marks himself picked", ctx.p1.doc(NAJ).update({ picked: ["u_p1"] }));
await no("najin: player reveals", ctx.p1.doc(NAJ).update({ phase: "result" }));
await ok("najin: admin writes picked", ctx.admin.doc(NAJ).update({ picked: ["u_p1"] }));
await ok("najin: everyone reads the table", ctx.guest.doc(NAJ).get());
const NP = uid => "najinPicks/" + uid;
const pick = (c, b, extra) => Object.assign({ gid: "nabc12345", round: 3, c, b }, extra || {});
await seed(NAJ, ngame({ out: ["u_fan"] }));
await ok("najin pick: player cooperates", ctx.p1.doc(NP("u_p1")).set(pick("coop", 0)));
await no("najin pick: changes it after confirming", ctx.p1.doc(NP("u_p1")).set(pick("solo", 0)));
await ok("najin pick: risk within his points", ctx.p2.doc(NP("u_p2")).set(pick("risk", 2)));
await seed("najinPicks/u_p2", pick("solo", 0, { round: 2 }));
await no("najin pick: risk above his points", ctx.p2.doc(NP("u_p2")).set(pick("risk", 3)));
await seed("najinPicks/u_p1", pick("coop", 0, { round: 2 }));
await no("najin pick: risk above 5", ctx.p1.doc(NP("u_p1")).set(pick("risk", 6)));
await ok("najin pick: risk of 5", ctx.p1.doc(NP("u_p1")).set(pick("risk", 5)));
await ok("najin pick: new round overwrites last round's pick", ctx.p2.doc(NP("u_p2")).set(pick("solo", 0)));
await seed("najinPicks/u_p2", pick("solo", 0, { round: 2 }));
await no("najin pick: risk with zero bet", ctx.p2.doc(NP("u_p2")).set(pick("risk", 0)));
await no("najin pick: solo with a bet", ctx.p2.doc(NP("u_p2")).set(pick("solo", 3)));
await no("najin pick: unknown choice", ctx.p2.doc(NP("u_p2")).set(pick("steal", 0)));
await no("najin pick: bet as a fraction", ctx.p2.doc(NP("u_p2")).set(pick("risk", 1.5)));
await no("najin pick: wrong round", ctx.p2.doc(NP("u_p2")).set(pick("solo", 0, { round: 4 })));
await no("najin pick: other game", ctx.p2.doc(NP("u_p2")).set(pick("solo", 0, { gid: "nzzz9999" })));
await no("najin pick: extra field", ctx.p2.doc(NP("u_p2")).set(pick("solo", 0, { pts: 50 })));
await no("najin pick: in someone else's name", ctx.p1.doc(NP("u_p2")).set(pick("solo", 0)));
await no("najin pick: player who's out", ctx.fan.doc(NP("u_fan")).set(pick("coop", 0)));
await no("najin pick: not at the table", p3.doc(NP("u_p3")).set(pick("coop", 0)));
await ok("najin pick: owner reads his pick", ctx.p1.doc(NP("u_p1")).get());
await no("najin pick: another player reads it (secret)", ctx.p2.doc(NP("u_p1")).get());
await no("najin pick: guest reads it", ctx.guest.doc(NP("u_p1")).get());
await no("najin pick: player lists all picks", ctx.p2.collection("najinPicks").get());
await ok("najin pick: admin lists all picks", ctx.admin.collection("najinPicks").where("gid", "==", "nabc12345").get());
await no("najin pick: player deletes his pick", ctx.p1.doc(NP("u_p1")).delete());
await seed(NAJ, ngame({ phase: "result" }));
await seed("najinPicks/u_p2", pick("solo", 0, { round: 2 }));
await no("najin pick: after the reveal", ctx.p2.doc(NP("u_p2")).set(pick("coop", 0)));

/* ===== الجبهات الثلاث والشفرة (19 ديسمبر 2026): الردهة بالفريق، التوزيع للقائد، والتلميح والاختيار بالدور ===== */
const JAB = "room/main/games/jabha";
const tp = (name, t) => ({ name, av: "", t });
const jab = extra => Object.assign({ active: true, gid: "jabc12345", phase: "lobby", hostUid: "u_admin", hostName: "محمد", pids: ["u_p1", "u_p2"],
    players: { u_p1: tp("سعد", "b"), u_p2: tp("فهد", "r") }, lead: { b: "", r: "" }, base: { b: 100, r: 100 }, round: 0, maxRounds: 10, ready: [], res: null, win: "", log: [], v: 1, at: 1 }, extra || {});
await seed(JAB, jab());
await ok("jabha: fan joins blue", ctx.fan.doc(JAB).set(withP(jab(), "u_fan", tp("مشاهد", "b"))));
await ok("jabha: fan switches to red", ctx.fan.doc(JAB).update({ "players.u_fan.t": "r" }));
await no("jabha: fan picks a third team", ctx.fan.doc(JAB).update({ "players.u_fan.t": "g" }));
await no("jabha: fan moves someone else", ctx.fan.doc(JAB).update({ "players.u_p1.t": "r" }));
await no("jabha: fan makes himself leader", ctx.fan.doc(JAB).update({ "lead.r": "u_fan" }));
await seed(JAB, jab());
await no("jabha: join without a team", ctx.fan.doc(JAB).set(withP(jab(), "u_fan", { name: "مشاهد", av: "" })));
await no("jabha: guest joins", ctx.guest.doc(JAB).set(withP(jab(), "u_fan", tp("مشاهد", "b"))));
await ok("jabha: player leaves", ctx.p2.doc(JAB).set(jab({ pids: ["u_p1"], players: { u_p1: tp("سعد", "b") } })));
const jgame = extra => jab(Object.assign({ phase: "plan", round: 2, pids: ["u_p1", "u_p2", "u_fan"],
    players: { u_p1: tp("سعد", "b"), u_p2: tp("فهد", "r"), u_fan: tp("مشاهد", "b") }, lead: { b: "u_p1", r: "u_p2" } }, extra || {}));
await seed(JAB, jgame());
await no("jabha: player switches team mid-game", ctx.fan.doc(JAB).update({ "players.u_fan.t": "r" }));
await no("jabha: player cuts the enemy base", ctx.p1.doc(JAB).update({ "base.r": 0 }));
await ok("jabha: admin writes ready", ctx.admin.doc(JAB).update({ ready: ["b"] }));
const JP = uid => "jabhaPicks/" + uid;
const jp = (a, extra) => Object.assign({ gid: "jabc12345", round: 2, t: "b", a }, extra || {});
await ok("jabha pick: leader splits 10", ctx.p1.doc(JP("u_p1")).set(jp([5, 3, 2])));
await no("jabha pick: changes it", ctx.p1.doc(JP("u_p1")).set(jp([10, 0, 0])));
await ok("jabha pick: red leader all on one front", ctx.p2.doc(JP("u_p2")).set(jp([0, 10, 0], { t: "r" })));
await seed(JP("u_p1"), jp([4, 3, 3], { round: 1 }));
await no("jabha pick: sum 11", ctx.p1.doc(JP("u_p1")).set(jp([5, 3, 3])));
await no("jabha pick: sum 9", ctx.p1.doc(JP("u_p1")).set(jp([5, 3, 1])));
await no("jabha pick: negative", ctx.p1.doc(JP("u_p1")).set(jp([12, -1, -1])));
await no("jabha pick: fraction", ctx.p1.doc(JP("u_p1")).set(jp([4.5, 3.5, 2])));
await no("jabha pick: 4 fronts", ctx.p1.doc(JP("u_p1")).set(jp([4, 3, 2, 1])));
await no("jabha pick: for the other team", ctx.p1.doc(JP("u_p1")).set(jp([4, 3, 3], { t: "r" })));
await no("jabha pick: wrong round", ctx.p1.doc(JP("u_p1")).set(jp([4, 3, 3], { round: 3 })));
await no("jabha pick: extra field", ctx.p1.doc(JP("u_p1")).set(jp([4, 3, 3], { win: 1 })));
await no("jabha pick: non-leader teammate", ctx.fan.doc(JP("u_fan")).set(jp([4, 3, 3])));
await no("jabha pick: in someone else's name", ctx.fan.doc(JP("u_p1")).set(jp([4, 3, 3])));
await ok("jabha pick: leader reads his split", ctx.p1.doc(JP("u_p1")).get());
await no("jabha pick: enemy leader reads it", ctx.p2.doc(JP("u_p1")).get());
await no("jabha pick: teammate reads it", ctx.fan.doc(JP("u_p1")).get());
await no("jabha pick: list all", ctx.p2.collection("jabhaPicks").get());
await ok("jabha pick: admin lists", ctx.admin.collection("jabhaPicks").where("gid", "==", "jabc12345").get());
await seed(JAB, jgame({ phase: "result" }));
await no("jabha pick: after the reveal", ctx.p1.doc(JP("u_p1")).set(jp([4, 3, 3])));

const SHF = "room/main/games/shifra";
const shf = extra => jab(Object.assign({ gid: "fabc12345", words: [], open: [], first: "b", turn: "b", need: { b: 6, r: 5 }, clue: null, left: 0, g: null, last: null, n: 0, key: null, why: "" }, extra || {}));
await seed(SHF, shf());
await ok("shifra: fan joins red", ctx.fan.doc(SHF).set(withP(shf(), "u_fan", tp("مشاهد", "r"))));
await no("shifra: guest joins", ctx.guest.doc(SHF).set(withP(shf(), "u_p3", tp("ضيف", "r"))));
const W16 = Array.from({ length: 16 }, (_, i) => "w" + i);
const sgame = extra => shf(Object.assign({ phase: "clue", pids: ["u_p1", "u_fan", "u_p2", "u_p3"], words: W16, open: Array(16).fill(""),
    players: { u_p1: tp("سعد", "b"), u_fan: tp("مشاهد", "b"), u_p2: tp("فهد", "r"), u_p3: tp("ثالث", "r") }, lead: { b: "u_p1", r: "u_p2" } }, extra || {}));
await seed(SHF, sgame());
await no("shifra clue: teammate gives the clue", ctx.fan.doc(SHF).update({ clue: { w: "بحر", n: 2 }, left: 3, phase: "guess" }));
await no("shifra clue: other leader gives it", ctx.p2.doc(SHF).update({ clue: { w: "بحر", n: 2 }, left: 3, phase: "guess" }));
await no("shifra clue: left doesn't match", ctx.p1.doc(SHF).update({ clue: { w: "بحر", n: 2 }, left: 9, phase: "guess" }));
await no("shifra clue: number 7", ctx.p1.doc(SHF).update({ clue: { w: "بحر", n: 7 }, left: 8, phase: "guess" }));
await no("shifra clue: also changes the turn", ctx.p1.doc(SHF).update({ clue: { w: "بحر", n: 2 }, left: 3, phase: "guess", turn: "r" }));
await ok("shifra clue: leader gives the clue", ctx.p1.doc(SHF).update({ clue: { w: "بحر", n: 2 }, left: 3, phase: "guess" }));
await no("shifra guess: leader guesses", ctx.p1.doc(SHF).update({ g: { by: "u_p1", i: 4 } }));
await no("shifra guess: other team guesses", p3.doc(SHF).update({ g: { by: "u_p3", i: 4 } }));
await no("shifra guess: in someone else's name", ctx.fan.doc(SHF).update({ g: { by: "u_p1", i: 4 } }));
await no("shifra guess: out of the board", ctx.fan.doc(SHF).update({ g: { by: "u_fan", i: 16 } }));
await no("shifra guess: opens the word himself", ctx.fan.doc(SHF).update({ g: { by: "u_fan", i: 4 }, "open": Object.assign(Array(16).fill(""), { 4: "b" }) }));
await ok("shifra guess: teammate picks a word", ctx.fan.doc(SHF).update({ g: { by: "u_fan", i: 4 } }));
await no("shifra guess: second pick while pending", ctx.fan.doc(SHF).update({ g: { by: "u_fan", i: 5 } }));
await seed(SHF, sgame({ phase: "guess", clue: { w: "بحر", n: 2 }, left: 3, open: Object.assign(Array(16).fill(""), { 4: "b" }) }));
await no("shifra guess: already open word", ctx.fan.doc(SHF).update({ g: { by: "u_fan", i: 4 } }));
await ok("shifra guess: stop (-1)", ctx.fan.doc(SHF).update({ g: { by: "u_fan", i: -1 } }));
await ok("shifra: admin judges", ctx.admin.doc(SHF).update({ g: null, turn: "r", phase: "clue", v: 2 }));
const SK = "shifraKeys/fabc12345";
await seed(SK, { gid: "fabc12345", k: Array(16).fill("n") });
await ok("shifra key: blue leader reads", ctx.p1.doc(SK).get());
await ok("shifra key: red leader reads", ctx.p2.doc(SK).get());
await no("shifra key: teammate reads", ctx.fan.doc(SK).get());
await no("shifra key: guest reads", ctx.guest.doc(SK).get());
await no("shifra key: leader writes it", ctx.p1.doc(SK).set({ gid: "fabc12345", k: Array(16).fill("b") }));
await ok("shifra key: admin writes it", ctx.admin.doc(SK).set({ gid: "fabc12345", k: Array(16).fill("b") }));
await no("shifra key: leader reads another game's key", ctx.p1.doc("shifraKeys/fother999").get());

/* ===== الفقرة الرابعة "ضد وند": اللي في بال المتسابق (10 نوفمبر 2026) ===== */
const DP = u => "duelPicks/" + u;
const pk = extra => Object.assign({ bid: "round_2", cur: 0, cat: "دول", pick: "اليابان", at: Date.now() }, extra || {});
await ok("duel: player saves own pick", ctx.p1.doc(DP("u_p1")).set(pk()));
await ok("duel: player changes own pick", ctx.p1.doc(DP("u_p1")).set(pk({ pick: "مصر" })));
await ok("duel: player reads own pick", ctx.p1.doc(DP("u_p1")).get());
await ok("duel: admin reads a pick", ctx.admin.doc(DP("u_p1")).get());
await no("duel: opponent reads the pick", ctx.p2.doc(DP("u_p1")).get());
await no("duel: fan reads the pick", ctx.fan.doc(DP("u_p1")).get());
await no("duel: guest reads the pick", ctx.guest.doc(DP("u_p1")).get());
await no("duel: player writes someone else's pick", ctx.p2.doc(DP("u_p1")).set(pk()));
await no("duel: guest writes a pick", ctx.guest.doc(DP("u_guest")).set(pk()));
await no("duel: empty pick", ctx.p1.doc(DP("u_p1")).set(pk({ pick: "" })));
await no("duel: pick too long", ctx.p1.doc(DP("u_p1")).set(pk({ pick: "x".repeat(41) })));
await no("duel: extra field", ctx.p1.doc(DP("u_p1")).set(pk({ win: true })));
await no("duel: cur not a number", ctx.p1.doc(DP("u_p1")).set(pk({ cur: "0" })));
await no("duel: player lists all picks", ctx.p1.collection("duelPicks").get());

/* ===== تفاعلات الجمهور (10 نوفمبر 2026) ===== */
const RXU = u => "room/main/liveRx/round_2/u/" + u;
await ok("rx: viewer writes own reactions", ctx.fan.doc(RXU("u_fan")).set({ c: { "👏": 3, "🔥": 1 }, n: 1, at: Date.now() }));
await ok("rx: viewer updates own reactions", ctx.fan.doc(RXU("u_fan")).set({ c: { "👏": 5 }, n: 2, at: Date.now() }));
await no("rx: writes someone else's reactions", ctx.fan.doc(RXU("u_p1")).set({ c: { "👏": 1 }, n: 1, at: Date.now() }));
await no("rx: guest writes reactions", ctx.guest.doc(RXU("u_guest")).set({ c: { "👏": 1 }, n: 1, at: Date.now() }));
await no("rx: extra field", ctx.fan.doc(RXU("u_fan")).set({ c: { "👏": 1 }, n: 3, at: Date.now(), x: 1 }));
await no("rx: too many emoji kinds", ctx.fan.doc(RXU("u_fan")).set({ c: { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, g: 1 }, n: 3, at: Date.now() }));
await no("rx: viewer writes the summary", ctx.fan.doc("room/main/liveRx/round_2").set({ b: {}, n: 1, at: Date.now() }));
await ok("rx: admin writes the summary", ctx.admin.doc("room/main/liveRx/round_2").set({ b: { u_fan: { "👏": 2 } }, n: 1, at: Date.now() }));
await ok("rx: guest reads the summary", ctx.guest.doc("room/main/liveRx/round_2").get());
await no("rx: viewer writes a recording", ctx.fan.doc("liveSecrets/rec_1").set({ x: 1 }));
await no("rx: viewer reads recordings list", ctx.fan.doc("liveSecrets/_recs").get());

/* ===== «وش قالوا؟» (19 ديسمبر 2026) ===== */
const QAL = "room/main/games/qalu";
const qal = extra => jab(Object.assign({ gid: "qabc12345", q: "", n: 0, shown: {}, score: { b: 0, r: 0 }, bank: 0, face: { b: "", r: "" }, bz: "", ctrl: "", strikes: 0 }, extra || {}));
await seed(QAL, qal());
await ok("qalu: fan joins blue", ctx.fan.doc(QAL).set(withP(qal(), "u_fan", tp("مشاهد", "b"))));
await no("qalu: guest joins", ctx.guest.doc(QAL).set(withP(qal(), "u_p3", tp("ضيف", "r"))));
const qface = extra => qal(Object.assign({ phase: "face", q: "اذكر شي", n: 5, pids: ["u_p1", "u_fan", "u_p2"], players: { u_p1: tp("سعد", "b"), u_fan: tp("مشاهد", "b"), u_p2: tp("فهد", "r") }, face: { b: "u_p1", r: "u_p2" } }, extra || {}));
await seed(QAL, qface());
await no("qalu buzz: not a face player", ctx.fan.doc(QAL).update({ bz: "u_fan" }));
await no("qalu buzz: in someone else's name", ctx.p1.doc(QAL).update({ bz: "u_p2" }));
await no("qalu buzz: also adds points", ctx.p1.doc(QAL).update({ bz: "u_p1", score: { b: 50, r: 0 } }));
await no("qalu buzz: reveals an answer", ctx.p1.doc(QAL).update({ bz: "u_p1", shown: { 0: { t: "x", n: 40 } } }));
await ok("qalu buzz: face player buzzes", ctx.p1.doc(QAL).update({ bz: "u_p1" }));
await no("qalu buzz: second buzz after first", ctx.p2.doc(QAL).update({ bz: "u_p2" }));
await seed(QAL, qface({ phase: "play" }));
await no("qalu buzz: not in face phase", ctx.p1.doc(QAL).update({ bz: "u_p1" }));
await no("qalu: player changes the score", ctx.p1.doc(QAL).update({ score: { b: 99, r: 0 } }));
await ok("qalu: admin reveals", ctx.admin.doc(QAL).update({ shown: { 0: { t: "x", n: 40 } }, bank: 40 }));
await no("qalu: player reads the answers", ctx.p1.doc("liveSecrets/qalu_qabc12345").get());
await ok("qalu: admin saves the answers", ctx.admin.doc("liveSecrets/qalu_qabc12345").set({ qs: [{ q: "x", a: [{ t: "y", n: 3 }] }], at: 1 }));

/* ===== أجهزة الإشعارات Web Push (19 ديسمبر 2026) ===== */
const PS = u => "pushSubs/" + u;
const dev = extra => Object.assign({ e: "https://fcm.googleapis.com/fcm/send/abc", k: "BKey", a: "auth1", at: Date.now() }, extra || {});
await ok("push: user saves own device", ctx.fan.doc(PS("u_fan")).set({ subs: [dev()], off: ["res"], at: Date.now() }));
await ok("push: user reads own devices", ctx.fan.doc(PS("u_fan")).get());
await ok("push: user saves 5 devices", ctx.fan.doc(PS("u_fan")).set({ subs: [dev(), dev({ a: "2" }), dev({ a: "3" }), dev({ a: "4" }), dev({ a: "5" })], off: [], at: Date.now() }));
await no("push: 6 devices", ctx.fan.doc(PS("u_fan")).set({ subs: [dev(), dev(), dev(), dev(), dev(), dev()], off: [], at: Date.now() }));
await no("push: device with extra field", ctx.fan.doc(PS("u_fan")).set({ subs: [dev({ x: 1 })], off: [], at: Date.now() }));
await no("push: endpoint not https", ctx.fan.doc(PS("u_fan")).set({ subs: [dev({ e: "http://evil.test/x" })], off: [], at: Date.now() }));
await no("push: extra top field", ctx.fan.doc(PS("u_fan")).set({ subs: [], off: [], at: Date.now(), admin: true }));
await no("push: writes someone else's devices", ctx.p1.doc(PS("u_fan")).set({ subs: [dev()], off: [], at: Date.now() }));
await no("push: reads someone else's devices", ctx.p1.doc(PS("u_fan")).get());
await no("push: guest writes", ctx.guest.doc(PS("u_guest")).set({ subs: [dev()], off: [], at: Date.now() }));
await no("push: user lists all devices", ctx.fan.collection("pushSubs").get());
await ok("push: admin lists all devices", ctx.admin.collection("pushSubs").get());
await ok("push: admin removes a dead device", ctx.admin.doc(PS("u_fan")).update({ subs: [] }));
await ok("push: user deletes own doc", ctx.fan.doc(PS("u_fan")).delete());
await ok("push: guest reads public key", ctx.guest.doc("room/main/pushKey/vapid").get());
await no("push: user writes public key", ctx.fan.doc("room/main/pushKey/vapid").set({ pub: "x" }));
await no("push: user reads private key", ctx.fan.doc("liveSecrets/_vapid").get());
await ok("push: admin writes private key", ctx.admin.doc("liveSecrets/_vapid").set({ jwk: "{}", pub: "x", at: 1 }));

await env.cleanup();
if (failed) { console.log(failed + " failed"); process.exit(1); }
console.log("all passed");
