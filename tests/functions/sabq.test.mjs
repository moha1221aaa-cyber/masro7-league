/* functions/sabq.js: ختم الكلمات، الكلمات الوهمية، والحكم على التخمين. وثيقة اللعبة من Firestore وهمية (fetch محلي)،
   والذكاء الاصطناعي وهمي (env.AI).  node tests/functions/sabq.test.mjs */
import { setupAuth, fakeCaches, runFn, check, done } from "./helpers.mjs";
import { onRequestPost, fakeWords, cleanWord } from "../../functions/sabq.js";

/* الكلمات الوهمية */
const aiOf = list => ({ run: async () => ({ response: JSON.stringify({ w: list }) }) });
let f = await fakeWords({ AI: aiOf(["فهد", "أسد", "مفترس", "محمية", "الغابة", "صيد"]) }, ["أسد", "نمر", "غابة", "صيد", "قفص"]);
check("3 كلمات وهمية", f.length === 3, f);
check("ما تكرر كلمات اللاعبين (حتى بـ ال)", !f.some(w => ["أسد", "غابة", "الغابة", "صيد"].includes(w)), f);
check("من رد الذكاء الاصطناعي", f.every(w => ["فهد", "مفترس", "محمية"].includes(w)), f);
f = await fakeWords({ AI: { run: async () => ({ response: "ما أدري" }) } }, ["قهوة", "شاي", "بحر"]);
check("لو الرد خربان: 3 من الاحتياط بدون تكرار", f.length === 3 && !f.some(w => ["قهوة", "شاي", "بحر"].includes(w)) && new Set(f).size === 3, f);
f = await fakeWords({}, ["قهوة"]);
check("بدون ذكاء اصطناعي: 3 من الاحتياط", f.length === 3, f);
check("cleanWord: يشيل رموز التحكم والمسافات", cleanWord("  أسد\u202e\n ") === "أسد" && cleanWord("x".repeat(31)) === "" && cleanWord("") === "");

const auth = await setupAuth(); fakeCaches();
const env = { AGORA_APP_CERTIFICATE: "0123456789abcdef0123456789abcdef", AI: aiOf(["فهد", "مفترس", "محمية"]) };
let DOC = null;
const enc = v => v === null || v === undefined ? { nullValue: null } : typeof v === "string" ? { stringValue: v } : typeof v === "boolean" ? { booleanValue: v }
    : typeof v === "number" ? { integerValue: String(v) } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } }
    : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
auth.routes.push({ match: u => u.startsWith("https://firestore.googleapis.com/"), handle: async u => {
    if (!DOC || !u.includes("/room/main/games/sabq?")) return new Response("{}", { status: 404 });
    return new Response(JSON.stringify({ fields: enc(DOC).mapValue.fields }));
} });
const post = async (body, tok, e) => runFn(onRequestPost, new Request("https://masro7-league.pages.dev/sabq", { method: "POST",
    headers: Object.assign({ Origin: "https://masro7-league.pages.dev", "Content-Type": "application/json" }, tok ? { Authorization: "Bearer " + tok } : {}), body: JSON.stringify(body) }), e || env);
const J = async r => ({ status: r.status, j: await r.json() });
const admin = await auth.token("u_admin", "moha1221aaa@gmail.com"), a = await auth.token("u_a"), b = await auth.token("u_b"), x = await auth.token("u_x");
const T = { u_admin: admin, u_a: a, u_b: b };
const GID = "sabc12345", PIDS = ["u_a", "u_b", "u_admin"], W = { u_a: "أسد", u_b: "نمر", u_admin: "غابة" };

/* word */
check("بدون دخول 401", (await post({ action: "word", gid: GID, word: "أسد" })).status === 401);
check("رقم لعبة غلط 400", (await post({ action: "word", gid: "../x", word: "أسد" }, a)).status === 400);
DOC = { active: true, gid: GID, phase: "lobby", pids: PIDS };
check("word: قبل وقت الكتابة 409", (await post({ action: "word", gid: GID, word: "أسد" }, a)).status === 409);
DOC.phase = "write";
check("word: مو في الطاولة 403", (await post({ action: "word", gid: GID, word: "أسد" }, x)).status === 403);
check("word: فاضية 400", (await post({ action: "word", gid: GID, word: "   " }, a)).status === 400);
check("word: بدون سر 503", (await post({ action: "word", gid: GID, word: "أسد" }, a, {})).status === 503);
const subs = {};
for (const u of PIDS) { const r = await J(await post({ action: "word", gid: GID, word: W[u] }, T[u])); subs[u] = r.j.seal; }
check("word: كل واحد ياخذ ختم", PIDS.every(u => /^v1\./.test(subs[u])), subs);
check("word: الختم ما يفضح الكلمة", !PIDS.some(u => subs[u].includes(W[u])));

/* deal */
DOC.subs = { u_a: subs.u_a, u_b: subs.u_b };
check("deal: لاعب 403", (await post({ action: "deal", gid: GID }, a)).status === 403);
check("deal: واحد ما كتب 409", (await post({ action: "deal", gid: GID }, admin)).status === 409);
DOC.subs = { u_a: subs.u_a, u_b: subs.u_a, u_admin: subs.u_admin };
check("deal: ختم لاعب في خانة ثاني 409", (await post({ action: "deal", gid: GID }, admin)).status === 409);
DOC.subs = subs;
const d = await J(await post({ action: "deal", gid: GID }, admin));
check("deal: 6 كلمات (3 لاعبين + 3 وهمية)", d.status === 200 && d.j.words.length === 6, d.j);
check("deal: فيها كلمات اللاعبين والوهمية", Object.values(W).every(w => d.j.words.includes(w)) && ["فهد", "مفترس", "محمية"].every(w => d.j.words.includes(w)), d.j.words);
check("deal: الخطة مختومة بدون أسماء", /^v1\./.test(d.j.plan) && !/u_a|u_b|u_admin/.test(d.j.plan));

/* mine و judge */
DOC = { active: true, gid: GID, phase: "guess", pids: PIDS, words: d.j.words, plan: d.j.plan, order: ["u_a", "u_b", "u_admin"], turn: 0, out: [], found: {}, g: null };
const iOf = w => d.j.words.indexOf(w);
for (const u of PIDS) check("mine: " + u + " ياخذ رقم كلمته", (await J(await post({ action: "mine", gid: GID }, T[u]))).j.i === iOf(W[u]));
check("mine: اللي مو لاعب -1", (await J(await post({ action: "mine", gid: GID }, x))).j.i === -1);
check("judge: ما فيه تخمين 409", (await post({ action: "judge", gid: GID }, admin)).status === 409);
DOC.g = { by: "u_a", i: iOf("نمر"), t: "u_b" };
check("judge: لاعب 403", (await post({ action: "judge", gid: GID }, a)).status === 403);
let jr = await J(await post({ action: "judge", gid: GID }, admin));
check("judge: صح", jr.status === 200 && jr.j.ok === true, jr.j);
DOC.g = { by: "u_a", i: iOf("نمر"), t: "u_admin" };
check("judge: صاحب ثاني غلط", (await J(await post({ action: "judge", gid: GID }, admin))).j.ok === false);
DOC.g = { by: "u_a", i: iOf("فهد"), t: "u_b" };
check("judge: كلمة وهمية دايماً غلط", (await J(await post({ action: "judge", gid: GID }, admin))).j.ok === false);
DOC.g = { by: "u_b", i: iOf("نمر"), t: "u_a" };
check("judge: مو دوره 409", (await post({ action: "judge", gid: GID }, admin)).status === 409);
DOC.g = { by: "u_a", i: iOf("نمر"), t: "u_b" }; DOC.found = { [String(iOf("نمر"))]: "u_b" };
check("judge: كلمة انكشفت 409", (await post({ action: "judge", gid: GID }, admin)).status === 409);
DOC.found = {}; DOC.out = ["u_b"];
check("judge: على لاعب انكشف 409", (await post({ action: "judge", gid: GID }, admin)).status === 409);
DOC.out = [];

/* reveal */
check("reveal: قبل النهاية 409", (await post({ action: "reveal", gid: GID }, admin)).status === 409);
DOC.phase = "over";
const rv = await J(await post({ action: "reveal", gid: GID }, admin));
check("reveal: بعد النهاية صاحب كل كلمة والوهمية فاضية", rv.status === 200 && rv.j.owners[iOf("أسد")] === "u_a" && rv.j.owners[iOf("فهد")] === "", rv.j);
check("reveal: لاعب 403", (await post({ action: "reveal", gid: GID }, a)).status === 403);
DOC = Object.assign({}, DOC, { gid: "szzz99999" });
check("ختم لعبة ما ينفتح للعبة ثانية", (await post({ action: "reveal", gid: "szzz99999" }, admin)).status === 500);
done();
