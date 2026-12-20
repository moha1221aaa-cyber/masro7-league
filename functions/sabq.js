/* لعبة "من سبق لبق" في الغرفة الصوتية (js/sabq.js، طلب محمد 19 ديسمبر 2026).
   كل لاعب يكتب كلمة سرية، والسيرفر يضيف 3 كلمات وهمية مرتبطة فيها (Workers AI) ويخلطها، واللاعبين بالدور يخمّنون صاحب كل كلمة.
   مين صاحب كل كلمة (ومين الوهمية) مختوم في plan داخل الوثيقة العامة room/main/games/sabq، فمحد يعرفه من أدوات المطور.
   POST /sabq بجسم JSON فيه action:
   - word:  لاعب في الطاولة وقت الكتابة. يختم كلمته باسمه ويرجّعها، وجهازه يحطها في subs.<uid>   { gid, word } ← { seal }
   - deal:  المنظم بس، وقت الكتابة وكل اللاعبين كتبوا. يفتح الكلمات ويضيف 3 وهمية ويخلطها ويختم مين صاحب كل وحدة
            { gid } ← { words, plan }
   - mine:  لاعب. رقم كلمته في القائمة (عشان جهازه ما يخليه يخمّن كلمته)   { gid } ← { i }
   - judge: المنظم بس. يحكم على التخمين المعلّق في الوثيقة (g: { by, i, t }) بعد ما يتأكد إنه دور اللي خمّن   { gid } ← { ok }
   - reveal: المنظم بس، بعد نهاية اللعبة. صاحب كل كلمة ("" = وهمية)   { gid } ← { owners }
   الختم مربوط برقم اللعبة (AAD)، فختم لعبة ما ينفع لثانية. */

import { verifyFirebaseToken, bearer } from "../lib/firebase-auth.js";
import { sealKey, seal, unseal } from "../lib/seal.js";
import { readPublicDoc } from "../lib/firestore-public.js";
import { run, pickJSON } from "../lib/grading.js";

const ADMIN_EMAIL = "moha1221aaa@gmail.com"; /* نفسه في js/app.js و firestore.rules */
const DOC = "room/main/games/sabq";
const LIMIT = { word: 20, deal: 10, mine: 30, judge: 60, reveal: 10 };
const GID_RE = /^s[a-z0-9]{6,24}$/;
export const SABQ = { MIN_P: 3, MAX_P: 10, FAKE: 3, MAXW: 30 };
/* احتياط لو الذكاء الاصطناعي ما رد: كلمات عامة يختار منها 3 مو موجودة */
const SPARE = ["بحر", "قهوة", "سفر", "مطر", "ذهب", "صحراء", "نخلة", "قمر", "سيارة", "جوال", "كتاب", "ملعب", "شتاء", "صقر", "خيمة", "عيد",
    "مدرسة", "طيارة", "ساعة", "نار", "جبل", "شاي", "حلم", "بيت", "كورة", "سوق", "ورد", "نجمة", "رمل", "مفتاح"];

const json = (status, obj) => new Response(JSON.stringify(obj), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
});
const isAdmin = u => !!u && String(u.email || "").toLowerCase() === ADMIN_EMAIL;
/* اللاعبين الوهميين (js/gamebots.js): المنظم بس يتصرف باسم bot_<رقم>، عشان يجرّب اللعبة بروحه */
const BOT_RE = /^bot_\d{1,2}$/;
const actor = (b, user) => isAdmin(user) && BOT_RE.test(String((b && b.as) || "")) ? String(b.as) : user.uid;

async function overLimit(url, action, who) {
  const slot = Math.floor(Date.now() / 60000);
  const key = new Request(url.origin + "/sabq-rl/" + action + "/" + encodeURIComponent(who) + "/" + slot);
  const hit = await caches.default.match(key);
  const n = hit ? Number(await hit.text()) || 0 : 0;
  if (n >= (LIMIT[action] || 10)) return true;
  await caches.default.put(key, new Response(String(n + 1), { headers: { "Cache-Control": "max-age=70" } }));
  return false;
}

function randBelow(n) {
  const lim = Math.floor(0x100000000 / n) * n, b = new Uint32Array(1);
  for (;;) { crypto.getRandomValues(b); if (b[0] < lim) return b[0] % n; }
}
export function shuffle(a) {
  const d = a.slice();
  for (let i = d.length - 1; i > 0; i--) { const j = randBelow(i + 1); const t = d[i]; d[i] = d[j]; d[j] = t; }
  return d;
}
/* الكلمة: سطر واحد، بدون رموز تحكم، من 1 لين 30 حرف */
export function cleanWord(w) {
  const s = String(w == null ? "" : w).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim();
  return s && s.length <= SABQ.MAXW ? s : "";
}
const norm = w => cleanWord(w).replace(/[إأآ]/g, "ا").replace(/ة$/g, "ه").replace(/ى/g, "ي").replace(/^ال/, "").toLowerCase();

/* 3 كلمات وهمية مرتبطة بكلمات اللاعبين، ما تتكرر معها. ai(words) ← نص رد الموديل (للاختبار) */
export async function fakeWords(env, words, ai) {
  const have = new Set(words.map(norm));
  const out = [];
  const take = list => { for (const x of list) { const w = cleanWord(x); if (w && w.split(" ").length <= 3 && !have.has(norm(w))) { have.add(norm(w)); out.push(w); if (out.length >= SABQ.FAKE) break; } } };
  try {
    const system = "أنت تساعد في لعبة كلمات عربية. تعطيك قائمة كلمات كتبها لاعبين، وترجع 6 كلمات عربية جديدة مرتبطة بمعانيها " +
      "(نفس المجال أو قريبة منها)، بنفس طول وأسلوب كلماتهم، عشان تختلط معها وما تنعرف إنها مضافة. كلمة أو كلمتين لكل وحدة، بدون تكرار ولا كلمة من القائمة. " +
      "رد بـ JSON بس: {\"w\":[\"...\"]}";
    const text = ai ? await ai(words) : await Promise.race([
      run(env, system, "الكلمات: " + words.join("، "), 200, 0.8),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 12000))
    ]);
    const j = pickJSON(text, "{");
    if (Array.isArray(j.w)) take(shuffle(j.w.map(String)));
  } catch (e) {}
  if (out.length < SABQ.FAKE) take(shuffle(SPARE));
  return out;
}

const sealId = gid => "sabq_" + gid;
async function openSealed(env, gid, text, sealed) {
  const key = await sealKey(env);
  if (!key) return null;
  const raw = await unseal(key, sealId(gid), text, sealed);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch (e) { return null; }
}
async function gameDoc(gid, phase) {
  const d = await readPublicDoc(DOC);
  if (!d || d.active !== true || d.gid !== gid) return null;
  if (phase && (Array.isArray(phase) ? phase.indexOf(d.phase) === -1 : d.phase !== phase)) return null;
  return d;
}
async function planOf(env, d) {
  const p = typeof d.plan === "string" ? await openSealed(env, d.gid, "p", d.plan) : null;
  return p && Array.isArray(p.o) ? p : null;
}

async function doWord(env, b, user) {
  const gid = String(b.gid || "");
  const word = cleanWord(b.word);
  if (!word) return json(400, { error: "اكتب كلمة (لين " + SABQ.MAXW + " حرف)" });
  const d = await gameDoc(gid, "write");
  if (!d) return json(409, { error: "مو وقت كتابة الكلمات" });
  const who = actor(b, user);
  if ((d.pids || []).indexOf(who) === -1) return json(403, { error: "ما أنت في الطاولة" });
  const key = await sealKey(env);
  if (!key) return json(503, { error: "الختم مو مضبوط في السيرفر" });
  return json(200, { seal: await seal(key, sealId(gid), "w", JSON.stringify({ u: who, w: word })) });
}

async function doDeal(env, b, user, ai) {
  if (!isAdmin(user)) return json(403, { error: "للمنظم بس" });
  const gid = String(b.gid || "");
  const d = await gameDoc(gid, "write");
  if (!d) return json(409, { error: "مو وقت التوزيع" });
  const pids = d.pids || [], subs = d.subs || {};
  if (pids.length < SABQ.MIN_P) return json(400, { error: "لازم " + SABQ.MIN_P + " لاعبين على الأقل" });
  const mine = [];
  for (const u of pids) {
    const x = subs[u] ? await openSealed(env, gid, "w", subs[u]) : null;
    if (!x || x.u !== u || !cleanWord(x.w)) return json(409, { error: "فيه لاعب ما كتب كلمته" });
    mine.push({ w: cleanWord(x.w), o: u });
  }
  const fakes = await fakeWords(env, mine.map(x => x.w), ai);
  const all = shuffle(mine.concat(fakes.map(w => ({ w, o: "" }))));
  const key = await sealKey(env);
  const plan = await seal(key, sealId(gid), "p", JSON.stringify({ o: all.map(x => x.o), ids: pids }));
  return json(200, { words: all.map(x => x.w), plan });
}

async function doMine(env, b, user) {
  const d = await gameDoc(String(b.gid || ""), ["guess", "over"]);
  if (!d) return json(409, { error: "مو وقت اللعب" });
  const p = await planOf(env, d);
  if (!p) return json(500, { error: "ما قدرت أفتح اللعبة" });
  /* رقم كلمة أي لاعب للمنظم (الوهميين، وعرض "شوفها مثل اللاعبين") */
  const who = isAdmin(user) && /^[A-Za-z0-9_-]{1,128}$/.test(String(b.as || "")) ? String(b.as) : user.uid;
  return json(200, { i: p.o.indexOf(who) });
}

async function doJudge(env, b, user) {
  if (!isAdmin(user)) return json(403, { error: "للمنظم بس" });
  const d = await gameDoc(String(b.gid || ""), "guess");
  if (!d) return json(409, { error: "مو وقت التخمين" });
  const g = d.g, out = d.out || [], order = d.order || [], found = d.found || {};
  if (!g || typeof g !== "object") return json(409, { error: "ما فيه تخمين" });
  const i = Number(g.i);
  if (g.by !== order[d.turn] || out.indexOf(g.by) !== -1 || out.indexOf(g.t) !== -1 || g.t === g.by || (d.pids || []).indexOf(g.t) === -1
    || !Number.isInteger(i) || i < 0 || i >= (d.words || []).length || found[String(i)]) return json(409, { error: "التخمين مو صحيح" });
  const p = await planOf(env, d);
  if (!p || p.o.length !== d.words.length) return json(500, { error: "ما قدرت أفتح اللعبة" });
  return json(200, { ok: p.o[i] === g.t, own: p.o[i] === g.by });
}

async function doReveal(env, b, user) {
  if (!isAdmin(user)) return json(403, { error: "للمنظم بس" });
  const d = await gameDoc(String(b.gid || ""), ["guess", "over"]);
  if (!d) return json(409, { error: "ما فيه لعبة" });
  const left = (d.pids || []).filter(u => (d.out || []).indexOf(u) === -1);
  if (d.phase !== "over" && left.length > 1) return json(409, { error: "اللعبة ما خلصت" });
  const p = await planOf(env, d);
  if (!p) return json(500, { error: "ما قدرت أفتح اللعبة" });
  return json(200, { owners: p.o });
}

export async function onRequestPost(context, ai) {
  const { request, env } = context;
  const url = new URL(request.url);
  const from = request.headers.get("Origin") || request.headers.get("Referer") || "";
  try { if (!from || new URL(from).host !== url.host) return json(403, { error: "forbidden" }); } catch (e) { return json(403, { error: "forbidden" }); }
  let b;
  try { b = await request.json(); } catch (e) { return json(400, { error: "bad body" }); }
  const action = b && b.action;
  if (["word", "deal", "mine", "judge", "reveal"].indexOf(action) === -1) return json(400, { error: "unknown action" });
  if (!GID_RE.test(String(b.gid || ""))) return json(400, { error: "bad id" });
  const user = await verifyFirebaseToken(bearer(request));
  if (!user) return json(401, { error: "سجّل دخول" });
  if (await overLimit(url, action, user.uid)) return json(429, { error: "كثرت الطلبات، جرّب بعد دقيقة" });
  try {
    if (action === "word") return await doWord(env, b, user);
    if (action === "deal") return await doDeal(env, b, user, typeof ai === "function" ? ai : null);
    if (action === "mine") return await doMine(env, b, user);
    if (action === "judge") return await doJudge(env, b, user);
    return await doReveal(env, b, user);
  } catch (e) {
    return json(502, { error: String((e && e.message) || e).slice(0, 200) });
  }
}
