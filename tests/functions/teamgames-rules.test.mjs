/* قوانين "الجبهات الثلاث" (js/jabha.js) و"الشفرة" (js/shifra.js) و"مين الإمبوستر" (js/bara.js mode imp): الحساب والمراحل والكتم بالفريق. */
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { check, done } from "./helpers.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ctx = vm.createContext({ console, Math, JSON, Date, crypto: globalThis.crypto });
vm.runInContext(fs.readFileSync(path.join(ROOT, "js/jabha.js"), "utf8") + "\n;" + fs.readFileSync(path.join(ROOT, "js/shifra.js"), "utf8")
    + "\n;globalThis.__t = { JABHA, jabhaScore, jabhaSplit, jabhaReduce, jabhaGateFor, SHIFRA, SHIFRA_WORDS, shifraDeal, shifraReduce, shifraGateFor, shifraClueOk };", ctx);
const T = ctx.__t;
const H = { uid: "h", now: 1, host: true }, U = u => ({ uid: u, now: 1, host: false });

/* ===== الجبهات ===== */
let r = T.jabhaScore({ b: [4, 3, 3], r: [10, 0, 0] });
check("الجبهات: 4-3-3 ضد 10-0-0 ← الأزرق ياخذ جبهتين، قاعدة الأحمر −20", r.w.join() === "r,b,b" && r.dmg.r === 20 && r.dmg.b === 0);
r = T.jabhaScore({ b: [4, 4, 2], r: [3, 3, 4] });
check("الجبهات: جبهتين ← −20", r.dmg.r === 20 && r.dmg.b === 0);
r = T.jabhaScore({ b: [4, 3, 3], r: [3, 2, 5] });
check("الجبهات: 2 للأزرق و1 للأحمر ← −20 للأحمر بس", r.dmg.r === 20 && r.dmg.b === 0);
r = T.jabhaScore({ b: [4, 3, 3], r: [4, 3, 3] });
check("الجبهات: تعادل كامل ← ولا شي", r.w.join() === ",," && !r.dmg.b && !r.dmg.r);
r = T.jabhaScore({ b: [4, 3, 3], r: [3, 3, 4] });
check("الجبهات: جبهة لكل واحد وتعادل ← ولا شي", !r.dmg.b && !r.dmg.r);
r = T.jabhaScore({ b: [4, 3, 3] });
check("الجبهات: قائد ما وزّع ← أصفار والثاني ياخذ الثلاث (−40)", r.dmg.r === 40 && r.a.r.join() === "0,0,0");
check("الجبهات: توزيع مجموعه غلط ينحسب أصفار", T.jabhaSplit([5, 5, 5]).join() === "0,0,0" && T.jabhaSplit([1.5, 4.5, 4]).join() === "0,0,0" && T.jabhaSplit([10, 0, 0]).join() === "10,0,0");

let s = T.jabhaReduce(null, { t: "create", gid: "j1", name: "محمد" }, H).s;
check("الجبهات: غير المنظم ما يفتح", !!T.jabhaReduce(null, { t: "create", gid: "x" }, U("a")).err);
s = T.jabhaReduce(s, { t: "join", team: "b", name: "سعد" }, U("a")).s;
s = T.jabhaReduce(s, { t: "join", team: "b", name: "خالد" }, U("c")).s;
check("الجبهات: ما تبدأ وفريق فاضي", !!T.jabhaReduce(s, { t: "start" }, H).err);
s = T.jabhaReduce(s, { t: "team", team: "r" }, U("c")).s;
check("الجبهات: اللاعب يبدّل فريقه", s.players.c.t === "r");
s = T.jabhaReduce(s, { t: "join", team: "r", name: "فهد" }, U("d")).s;
s = T.jabhaReduce(s, { t: "lead", uid: "d" }, H).s;
s = T.jabhaReduce(s, { t: "start" }, H).s;
check("الجبهات: البداية تثبّت القادة (أول واحد، والمنظم غيّر الأحمر)", s.phase === "plan" && s.lead.b === "a" && s.lead.r === "d");
check("الجبهات: الكتم وقت الشورة: الأزرق ما يسمع الأحمر، والمشاهد يسمع الكل", T.jabhaGateFor(s, "a").sort().join() === "c,d" && T.jabhaGateFor(s, "zz").length === 0);
check("الجبهات: بعد الكشف ما فيه كتم", T.jabhaGateFor(Object.assign({}, s, { phase: "result" }), "a").length === 0);
check("الجبهات: لاعب ما يبدّل فريقه بعد البداية", !!T.jabhaReduce(s, { t: "team", team: "r" }, U("a")).err);
s = T.jabhaReduce(s, { t: "reveal", a: { b: [4, 3, 3], r: [10, 0, 0] } }, H).s;
check("الجبهات: الكشف يخصم من القاعدة", s.phase === "result" && s.base.r === 80 && s.base.b === 100);
for (let i = 0; i < 2; i++) { s = T.jabhaReduce(s, { t: "next" }, H).s; s = T.jabhaReduce(s, { t: "reveal", a: { b: [4, 3, 3], r: [0, 0, 10] } }, H).s; }
check("الجبهات: 80 ثم −20 مرتين = 40", s.base.r === 40 && s.phase === "result");
s = T.jabhaReduce(s, { t: "next" }, H).s; s = T.jabhaReduce(s, { t: "reveal", a: { b: [4, 3, 3] } }, H).s;
check("الجبهات: القاعدة توصل صفر ← فاز الأزرق", s.phase === "over" && s.base.r === 0 && s.win === "b");
s = T.jabhaReduce(null, { t: "create", gid: "j2" }, H).s;
s = T.jabhaReduce(s, { t: "join", team: "b" }, U("a")).s; s = T.jabhaReduce(s, { t: "join", team: "r" }, U("b")).s;
s = T.jabhaReduce(s, { t: "start" }, H).s;
for (let i = 0; i < 10; i++) { s = T.jabhaReduce(s, { t: "reveal", a: { b: [4, 3, 3], r: [4, 3, 3] } }, H).s; if (s.phase === "result") s = T.jabhaReduce(s, { t: "next" }, H).s; }
check("الجبهات: بعد 10 جولات بدون ضرب ← تعادل", s.phase === "over" && s.win === "tie" && s.round === 10);

/* ===== الشفرة ===== */
check("الشفرة: بنك الكلمات 200+ بدون تكرار", T.SHIFRA_WORDS.length >= 200 && new Set(T.SHIFRA_WORDS).size === T.SHIFRA_WORDS.length);
let d = T.shifraDeal("r");
check("الشفرة: اللوحة 16 كلمة مختلفة، 6 للبادئ و5 للثاني و4 محايدة ولغم", d.words.length === 16 && new Set(d.words).size === 16
    && d.key.filter(c => c === "r").length === 6 && d.key.filter(c => c === "b").length === 5 && d.key.filter(c => c === "n").length === 4 && d.key.filter(c => c === "x").length === 1);
let f = T.shifraReduce(null, { t: "create", gid: "f1" }, H).s;
["a", "b"].forEach(u => { f = T.shifraReduce(f, { t: "join", team: "b", name: u }, U(u)).s; });
f = T.shifraReduce(f, { t: "join", team: "r", name: "c" }, U("c")).s;
check("الشفرة: لازم لاعبين على الأقل بكل فريق", !!T.shifraReduce(f, { t: "start", words: d.words, first: "b" }, H).err);
f = T.shifraReduce(f, { t: "join", team: "r", name: "e" }, U("e")).s;
const W = Array.from({ length: 16 }, (_, i) => "ك" + i);
const K = ["b", "b", "b", "b", "b", "b", "r", "r", "r", "r", "r", "n", "n", "n", "n", "x"];
f = T.shifraReduce(f, { t: "start", words: W, first: "b" }, H).s;
check("الشفرة: البداية: دور الأزرق، والقادة a و c", f.phase === "clue" && f.turn === "b" && f.lead.b === "a" && f.lead.r === "c" && f.need.b === 6 && f.need.r === 5);
check("الشفرة: غير القائد ما يلمّح", !!T.shifraReduce(f, { t: "clue", w: "بحر", n: 2 }, U("b")).err);
check("الشفرة: التلميح ما يكون كلمة من اللوحة", !!T.shifraReduce(f, { t: "clue", w: "ك3", n: 1 }, U("a")).err && T.shifraClueOk(f, "بحر الأزرق") !== "");
f = T.shifraReduce(f, { t: "clue", w: "بحر", n: 2 }, U("a")).s;
check("الشفرة: التلميح ← مرحلة الاختيار وباقي 3", f.phase === "guess" && f.left === 3);
check("الشفرة: الكتم وقت التشاور: b ما يسمع الأحمر ولا قائده a", T.shifraGateFor(f, "b").sort().join() === "a,c,e");
check("الشفرة: القائد a يسمع فريقه بس، والأحمر ما يسمع الأزرق، والمشاهد يسمع الكل", T.shifraGateFor(f, "a").sort().join() === "c,e" && T.shifraGateFor(f, "c").sort().join() === "a,b" && T.shifraGateFor(f, "zz").length === 0);
check("الشفرة: القائد ما يختار", !!T.shifraReduce(f, { t: "guess", i: 0 }, U("a")).err);
check("الشفرة: الفريق الثاني ما يختار", !!T.shifraReduce(f, { t: "guess", i: 0 }, U("e")).err);
f = T.shifraReduce(f, { t: "guess", i: 0 }, U("b")).s;
check("الشفرة: ما فيه اختيارين بنفس الوقت", !!T.shifraReduce(f, { t: "guess", i: 1 }, U("b")).err);
f = T.shifraReduce(f, { t: "judge", key: K }, H).s;
check("الشفرة: كلمة الفريق ← يكمّل وباقي 2", f.open[0] === "b" && f.turn === "b" && f.phase === "guess" && f.left === 2);
f = T.shifraReduce(f, { t: "guess", i: 11 }, U("b")).s; f = T.shifraReduce(f, { t: "judge", key: K }, H).s;
check("الشفرة: محايدة ← الدور للأحمر", f.open[11] === "n" && f.turn === "r" && f.phase === "clue" && !f.clue);
f = T.shifraReduce(f, { t: "clue", w: "جبل", n: 1 }, U("c")).s;
f = T.shifraReduce(f, { t: "guess", i: -1 }, U("e")).s; f = T.shifraReduce(f, { t: "judge", key: K }, H).s;
check("الشفرة: نوقف ← الدور للأزرق", f.turn === "b" && f.phase === "clue");
f = T.shifraReduce(f, { t: "clue", w: "سماء", n: 1 }, U("a")).s;
f = T.shifraReduce(f, { t: "guess", i: 15 }, U("b")).s; f = T.shifraReduce(f, { t: "judge", key: K }, H).s;
check("الشفرة: اللغم ← خسر الأزرق والخريطة تنكشف", f.phase === "over" && f.win === "r" && f.why === "mine" && f.key.length === 16);
/* الفوز بكشف كل الكلمات (حتى لو كشفها الخصم بالغلط) */
let g = T.shifraReduce(null, { t: "create", gid: "f2" }, H).s;
[["a", "b"], ["b", "b"], ["c", "r"], ["e", "r"]].forEach(([u, t]) => { g = T.shifraReduce(g, { t: "join", team: t }, U(u)).s; });
g = T.shifraReduce(g, { t: "start", words: W, first: "b" }, H).s;
g = T.shifraReduce(g, { t: "clue", w: "كل", n: 6 }, U("a")).s;
for (let i = 0; i < 6; i++) { g = T.shifraReduce(g, { t: "guess", i }, U("b")).s; g = T.shifraReduce(g, { t: "judge", key: K }, H).s; }
check("الشفرة: الأزرق كشف كلماته الست ← فاز", g.phase === "over" && g.win === "b" && g.why === "all");

/* ===== مين الإمبوستر ===== */
const bctx = vm.createContext({ console, Math, JSON, Date });
vm.runInContext(fs.readFileSync(path.join(ROOT, "js/bara.js"), "utf8") + "\n;globalThis.__b = { baraReduce, baraIsImp, baraTitle, baraOutT };", bctx);
const B = bctx.__b;
const bi = B.baraReduce(null, { t: "create", gid: "b1", name: "محمد", mode: "imp" }, H).s;
const bb = B.baraReduce(null, { t: "create", gid: "b2", name: "محمد" }, H).s;
check("الإمبوستر: الطاولة بوضع imp وعنوانها", bi.mode === "imp" && B.baraIsImp(bi) && B.baraTitle(bi) === "مين الإمبوستر" && B.baraOutT(bi) === "الإمبوستر");
check("برا السالفة: الوضع العادي باقي", bb.mode === "bara" && !B.baraIsImp(bb) && B.baraTitle(bb) === "برا السالفة");

done();
