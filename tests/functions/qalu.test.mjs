/* «وش قالوا؟»: قوانين اللعبة (js/qalu.js qaluReduce) وتنظيف أسئلة الذكاء الاصطناعي (functions/ai.js surveyClean) */
import { createRequire } from "node:module";
import { surveyClean } from "../../functions/ai.js";
import { QALU_BANK } from "../../lib/qalu-bank.js";
const require = createRequire(import.meta.url);
const { qaluReduce, qaluGateFor, QALU } = require("../../js/qalu.js");
let failed = 0;
const t = (name, cond, extra) => { if (cond) console.log("PASS " + name); else { failed++; console.log("FAIL " + name + (extra !== undefined ? " " + JSON.stringify(extra).slice(0, 300) : "")); } };
const H = { uid: "host", host: true, now: 1000 }, U = uid => ({ uid, host: false, now: 1000 });
let s = qaluReduce(null, { t: "create", gid: "g1", name: "محمد" }, H).s;
const go = (a, c) => { const r = qaluReduce(s, a, c || H); if (r.err) return r.err; s = r.s; return ""; };
go({ t: "join", team: "b", name: "سعد" }, U("a1")); go({ t: "join", team: "b", name: "فيصل" }, U("a2")); go({ t: "join", team: "r", name: "فهد" }, U("r1"));
t("non-host can't start", qaluReduce(s, { t: "start", q: "x", n: 5 }, U("a1")).err);
t("start needs a question", !!go({ t: "start" }));
go({ t: "rounds", n: 2 });
t("start", go({ t: "start", q: "اذكر شي تاخذه للبر", n: 5, qi: 0 }) === "" && s.phase === "face" && s.face.b === "a1" && s.face.r === "r1");
t("teammate can't buzz", !!qaluReduce(s, { t: "buzz" }, U("a2")).err);
go({ t: "buzz" }, U("r1"));
t("red buzzed first", s.bz === "r1");
t("blue can't buzz after", !!qaluReduce(s, { t: "buzz" }, U("a1")).err);
go({ t: "reveal", i: 1, text: "خيمة", n: 20 });
t("face reveal adds to bank", s.bank === 20 && s.shown[1].t === "خيمة");
go({ t: "ctrl", team: "b" });
t("blue plays", s.phase === "play" && s.ctrl === "b");
go({ t: "reveal", i: 0, text: "حطب", n: 30 });
t("turn moves to next player", s.bank === 50 && s.turn === 1);
go({ t: "strike" }); go({ t: "strike" });
t("2 strikes still playing", s.phase === "play" && s.strikes === 2);
t("gate: nobody muted while playing", qaluGateFor(s, "r1").length === 0);
go({ t: "strike" });
t("3 strikes → steal", s.phase === "steal");
t("gate: stealing team hears only itself", JSON.stringify(qaluGateFor(s, "r1")) === JSON.stringify(["a1", "a2"]) && qaluGateFor(s, "a1").length === 0 && qaluGateFor(s, "viewer").length === 0);
go({ t: "reveal", i: 2, text: "دلة", n: 15 });
t("steal success: red takes bank incl. steal answer", s.phase === "done" && s.score.r === 65 && s.score.b === 0 && s.res.why === "steal");
go({ t: "rest", all: [{ t: "حطب", n: 30 }, { t: "خيمة", n: 20 }, { t: "دلة", n: 15 }, { t: "فحم", n: 10 }, { t: "سجاد", n: 8 }] });
t("rest reveals without points", Object.keys(s.shown).length === 5 && s.shown[4].late && s.score.r === 65);
go({ t: "next", q: "اذكر فاكهة", n: 4, qi: 1 });
t("last round ×2 and face rotates", s.round === 2 && s.mult === 2 && s.face.b === "a2" && s.face.r === "r1" && s.bank === 0 && Object.keys(s.shown).length === 0);
go({ t: "ctrl", team: "r" });
go({ t: "strike" }); go({ t: "strike" }); go({ t: "strike" });
go({ t: "strike" });
t("steal fail: bank (0) to playing team", s.phase === "done" && s.res.t === "r" && s.res.why === "kept");
const s2 = JSON.parse(JSON.stringify(s));
go({ t: "next" });
t("after last round → over, red wins", s.phase === "over" && s.win === "r");
/* كشف الكل */
s = s2; s.phase = "face"; s.shown = {}; s.bank = 0; s.n = 2; s.mult = 1;
go({ t: "ctrl", team: "b" }); go({ t: "reveal", i: 0, text: "x", n: 40 }); go({ t: "reveal", i: 1, text: "y", n: 30 });
t("all answers found → team takes bank", s.phase === "done" && s.res.why === "all" && s.res.pts === 70);
t("can't reveal twice", !!qaluReduce(Object.assign({}, s, { phase: "play" }), { t: "reveal", i: 0, text: "x", n: 1 }, H).err);

/* surveyClean */
const c = surveyClean([
  { q: "اذكر شي في البر؟", a: [{ t: "حطب", n: 20 }, { t: "خيمة", n: 60 }, { t: "دلة", n: 30 }, { t: "فحم", n: 10 }, { t: "حطب", n: 5 }] },
  { q: "قصير", a: [{ t: "x", n: 1 }] },
  { q: "اذكر شي ثاني", a: [{ t: "a", n: 1 }, { t: "b", n: 2 }] }
], []);
t("clean: keeps valid, sorts, scales to ≤100, drops dupes", c.length === 1 && c[0].q === "اذكر شي في البر" && c[0].a[0].t === "خيمة" && c[0].a.length === 4 && c[0].a.reduce((m, y) => m + y.n, 0) <= 100, c);
t("clean: avoid list", surveyClean([{ q: "اذكر شي في البر", a: [{ t: "a", n: 9 }, { t: "b", n: 8 }, { t: "c", n: 7 }, { t: "d", n: 6 }] }], ["اذكر شي في البر"]).length === 0);
t("bank: every fallback question valid", QALU_BANK.length >= 25 && surveyClean(QALU_BANK, []).length === QALU_BANK.length);

if (failed) { console.log(failed + " failed"); process.exit(1); }
console.log("all passed");
