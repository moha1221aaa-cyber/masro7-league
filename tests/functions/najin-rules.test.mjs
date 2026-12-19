/* قوانين "آخر الناجين" (js/najin.js najinScore و najinReduce): الحساب، الخروج، والمراحل. */
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { check, done } from "./helpers.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ctx = vm.createContext({ console, Math, JSON, Date });
vm.runInContext(fs.readFileSync(path.join(ROOT, "js/najin.js"), "utf8") + "\n;globalThis.__n = { NAJIN, najinScore, najinReduce, najinAlive, najinWinners };", ctx);
const { NAJIN, najinScore, najinReduce, najinAlive, najinWinners } = ctx.__n;

const A = ["a", "f", "k", "m", "s"], P = { a: 10, f: 10, k: 10, m: 10, s: 10 };
/* مثال الشرح: أحمد وفهد تعاون، خالد وسعد انفراد، محمد مخاطرة بـ 3 */
let r = najinScore(A, P, { a: { c: "coop" }, f: { c: "coop" }, k: { c: "solo" }, s: { c: "solo" }, m: { c: "risk", b: 3 } });
check("مثال الشرح: المتعاونين +4 (5 ناقص الدخول)", r.delta.a === 4 && r.delta.f === 4);
check("مثال الشرح: المنفردين −3 (تصادم 2 + الدخول)", r.delta.k === -3 && r.delta.s === -3 && r.kind === "clash");
check("مثال الشرح: المخاطر −4 (رهانه 3 + الدخول)", r.delta.m === -4);
r = najinScore(A, P, { a: { c: "coop" }, f: { c: "coop" }, k: { c: "solo" }, s: { c: "coop" }, m: { c: "coop" } });
check("واحد بس انفرد: ياخذ 10 (صافي +9) والمتعاونين −1", r.delta.k === 9 && r.delta.a === -1 && r.kind === "one");
r = najinScore(A, P, { a: { c: "coop" }, f: { c: "coop" }, k: { c: "coop" }, s: { c: "coop" }, m: { c: "risk", b: 5 } });
check("محد انفرد: 4 متعاونين ياخذون 2 (صافي +1)، والمخاطر +2×5−1", r.delta.a === 1 && r.delta.m === 9 && r.kind === "none");
r = najinScore(A, P, { a: { c: "solo" }, f: { c: "solo" }, k: { c: "solo" }, s: { c: "solo" }, m: { c: "solo" } });
check("الكل انفرد: كل واحد −3 والجائزة ما تروح لأحد", A.every(u => r.delta[u] === -3));
r = najinScore(A, P, { a: { c: "coop" } });
check("اللي ما اختار يدفع الدخول بس، والمتعاون لحاله ياخذ 10", r.delta.f === -1 && r.delta.a === 9);
r = najinScore(["a", "b"], { a: 2, b: 1 }, { a: { c: "risk", b: 5 }, b: { c: "solo" } });
check("الرهان ما يتعدى النقاط، والرصيد ما ينزل تحت صفر", r.picks.a.b === 2 && r.pts.a === 0 && r.delta.a === -2);
r = najinScore(["a", "b"], { a: 0, b: 5 }, { a: { c: "risk", b: 1 }, b: { c: "coop" } });
check("بدون نقاط ما يقدر يخاطر (ينحسب ما اختار)", !r.picks.a && r.pts.a === 0);

/* المراحل */
let S = null, now = 1000;
const H = { uid: "h", host: true }, PL = u => ({ uid: u, host: false });
const act = (who, a) => { const x = najinReduce(S, a, Object.assign({ now }, who)); if (x.err) return x.err; S = x.s; return null; };
check("غير المنظم ما يفتح طاولة", !!act(PL("a"), { t: "create", gid: "n1" }));
act(H, { t: "create", gid: "n1", name: "محمد" });
["a", "b", "c"].forEach(u => act(PL(u), { t: "join", name: u }));
check("3 لاعبين ما يكفون", !!act(H, { t: "start" }));
act(PL("d"), { t: "join", name: "d" });
check("لاعب ما يبدأ", !!act(PL("a"), { t: "start" }));
check("4 يبدأون، والكل 10 نقاط", !act(H, { t: "start" }) && S.phase === "pick" && S.round === 1 && ["a", "b", "c", "d"].every(u => S.players[u].pts === 10));
check("ما أحد ينضم بعد البداية", !!act(PL("e"), { t: "join", name: "e" }));
check("لاعب ما يكشف", !!act(PL("a"), { t: "reveal", picks: {} }));
act(H, { t: "picked", list: ["a", "zz"] });
check("picked بالباقين بس", JSON.stringify(S.picked) === '["a"]');
act(H, { t: "reveal", picks: { a: { c: "solo" }, b: { c: "coop" }, c: { c: "coop" }, d: { c: "coop" } } });
check("الكشف: المنفرد 19 والباقين 9", S.phase === "result" && S.players.a.pts === 19 && S.players.b.pts === 9 && S.res.kind === "one" && S.res.round === 1);
check("ما فيه كشف ثاني قبل الجولة الجاية", !!act(H, { t: "reveal", picks: {} }));
act(H, { t: "next" });
check("الجولة 2 والاختيارات تتصفر", S.phase === "pick" && S.round === 2 && S.picked.length === 0);
/* نصفّر لاعب: يطلع */
S.players.b.pts = 1;
act(H, { t: "reveal", picks: { a: { c: "coop" }, c: { c: "coop" }, d: { c: "coop" } } });
check("اللي يوصل صفر يطلع", S.out.indexOf("b") !== -1 && S.res.gone[0] === "b" && najinAlive(S).length === 3);
act(H, { t: "next" });
const left = najinScore(najinAlive(S), {}, {});
check("اللي طلع ما ينحسب بالجولة", !("b" in left.delta));
S.players.c.pts = 1; S.players.d.pts = 1;
act(H, { t: "reveal", picks: {} });
check("يبقى واحد ← انتهت والفايز a", S.phase === "over" && najinWinners(S).join() === "a");
/* آخر جولة */
S = null; act(H, { t: "create", gid: "n2" }); ["a", "b", "c", "d"].forEach(u => act(PL(u), { t: "join", name: u })); act(H, { t: "start" });
for (let i = 1; i < NAJIN.ROUNDS; i++) { act(H, { t: "reveal", picks: { a: { c: "coop" }, b: { c: "coop" }, c: { c: "coop" }, d: { c: "coop" } } }); act(H, { t: "next" }); }
check("قبل آخر جولة الكل باقي", S.round === NAJIN.ROUNDS && S.phase === "pick");
act(H, { t: "reveal", picks: { a: { c: "solo" }, b: { c: "coop" }, c: { c: "coop" }, d: { c: "coop" } } });
check("بعد الجولة العاشرة تنتهي، والفايز أعلى رصيد", S.phase === "over" && najinWinners(S).join() === "a");
check("الحالة بدون مصفوفة داخل مصفوفة", !JSON.stringify(S).includes("[["));
done();
