/* الجبهات الثلاث والشفرة ومين الإمبوستر: 4 أجهزة (المنظم وسعد وفهد ومشاهد) بالكود الحقيقي + قاعدة وهمية.
   يتأكد: اختيار الفريق، القائد، التوزيع السري، الكشف والقاعدة، الكتم بالفريق (ROOM_GATES)، لوحة الشفرة والخريطة للقادة بس،
   التلميح والاختيار والحكم من جهاز المنظم، اللغم، والإمبوستر.  node tests/harness/teamgames.mjs [مجلد الصور] */
import fs from "node:fs";
import { serve, FakeDB, seed, launch, device, until, sleep } from "./harness.mjs";

const out = process.argv[2] || "/tmp/harness-teamgames";
fs.mkdirSync(out, { recursive: true });
let ok = true;
const check = (name, v, extra) => { console.log((v ? "PASS " : "FAIL ") + name + (extra !== undefined && !v ? " " + JSON.stringify(extra).slice(0, 400) : "")); if (!v) ok = false; };

const db = new FakeDB(40);
seed(db, "intro");
db.docs.set("room/main", { ver: 1, data: { isLive: true, hostUid: "u_host", hostName: "محمد", accessId: "123456", mics: [], chat: [], game: { active: false } } });
const J = () => db.data("room/main/games/jabha"), F = () => db.data("room/main/games/shifra"), B = () => db.data("room/main/games/bara");
const srv = await serve(Number(process.env.HARNESS_PORT || 8787));
const browser = await launch({});
const shot = (pg, name) => pg.screenshot({ path: out + "/" + name + ".png" });
const gates = pg => pg.evaluate(() => ROOM_GATES.flatMap(f => f() || []).sort().join());
try {
    const devs = {};
    for (const who of ["host", "p1", "p2", "fan"]) devs[who] = await device(browser, db, who, { live: "none", viewport: who === "p2" ? { width: 360, height: 640 } : { width: 360, height: 740 } });
    const { host, p1, p2, fan } = devs;
    for (const pg of Object.values(devs)) {
        await until(() => pg.evaluate(() => typeof jabhaCreate === "function" && !!currentUser && roomStateLoaded && roomState.isLive), 10000);
        await pg.evaluate(() => { try { localStorage.setItem("masro7RoomAccess", "123456"); } catch (e) {} openRoomScreen(); });
    }
    await host.evaluate(() => openRoomGamesModal());
    const names = await host.evaluate(() => [...document.querySelectorAll("#roomGamesBody .game-row-name")].map(e => e.textContent));
    check("الألعاب الثلاث في القائمة", ["الجبهات الثلاث", "الشفرة", "مين الإمبوستر"].every(n => names.indexOf(n) !== -1), names);
    await host.evaluate(() => closeAllModalsDirectly());

    /* ===== الجبهات ===== */
    await host.evaluate(() => startRoomGame(ROOM_GAMES.findIndex(g => g.id === "jabha")));
    check("الجبهات: الطاولة انفتحت", !!await until(() => J() && J().phase === "lobby", 5000));
    const joinT = async (pg, t) => { await until(() => pg.evaluate(() => !!document.querySelector(".jabha-pill")), 4000); await pg.click(".jabha-pill"); await pg.click("#jabhaScreen .som-b.jabha-j" + t); await sleep(250); };
    await joinT(p1, "b"); await joinT(fan, "r"); await joinT(p2, "r");
    check("الجبهات: 3 انضموا بفرقهم", !!await until(() => (J().pids || []).length === 3, 4000) && J().players.u_fan.t === "r");
    await fan.click("#jabhaScreen .bara-act .som-b.ghost");
    check("الجبهات: المشاهد بدّل للأزرق", !!await until(() => J().players.u_fan.t === "b", 3000));
    await shot(p1, "j1-lobby");
    await host.click("#jabhaScreen .bara-act .som-b.brand");
    check("الجبهات: بدأت، والقادة سعد وفهد", !!await until(() => J().phase === "plan", 4000) && J().lead.b === "u_p1" && J().lead.r === "u_p2", J().lead);
    check("الكتم: سعد ما يسمع فهد وقت الشورة، والمنظم (مو لاعب) يسمع الكل", !!await until(async () => await gates(p1) === "u_p2" && await gates(fan) === "u_p2" && await gates(p2) === "u_fan,u_p1" && await gates(host) === "", 4000));
    check("المشاهد (عضو الأزرق) ما يشوف أزرار التوزيع", !!await until(() => fan.evaluate(() => !document.querySelector(".jabha-plan") && /قائدكم/.test(document.querySelector("#jabhaScreen .bara-body").textContent)), 3000));
    /* سعد: 4-3-3 جاهز، يزيد اليمين؟ ما يقدر لأنه وزّع الكل. ينقص الوسط ويزيد اليمين ← 5-2-3 */
    await until(() => p1.evaluate(() => !!document.querySelector(".jabha-plan")), 3000);
    await p1.click(".jabha-slot:nth-child(2) button[aria-label^='نقّص']");
    await p1.click(".jabha-slot:nth-child(1) button[aria-label^='زيد']");
    await p1.evaluate(() => { window.uiConfirm = async () => true; });
    await p1.click("#jabhaScreen .bara-act .som-b.gold");
    await p2.evaluate(() => { window.uiConfirm = async () => true; });
    await until(() => p2.evaluate(() => !!document.querySelector(".jabha-plan")), 3000);
    for (let i = 0; i < 3; i++) await p2.click(".jabha-slot:nth-child(3) button[aria-label^='نقّص']");
    for (let i = 0; i < 3; i++) await p2.click(".jabha-slot:nth-child(1) button[aria-label^='زيد']");
    await shot(p2, "j2-plan-640");
    await p2.click("#jabhaScreen .bara-act .som-b.gold");
    check("الجبهات: المنظم يشوف الفريقين وزّعوا", !!await until(() => (J().ready || []).length === 2, 5000), J().ready);
    check("الجبهات: التوزيع ما يطلع في الوثيقة العامة", J().res === null && !/\[5,2,3\]|"a":/.test(JSON.stringify(J())));
    await host.evaluate(() => { window.uiConfirm = async () => true; });
    await host.click("#jabhaScreen .bara-act .som-b.brand");
    /* سعد 5-2-3، فهد 7-3-0 ← فهد اليمين والوسط، سعد اليسار ← الأزرق −20 */
    check("الجبهات: الكشف: الأحمر أخذ جبهتين ← الأزرق 80", !!await until(() => J().phase === "result", 5000) && J().base.b === 80 && J().base.r === 100, J().res);
    check("الكتم انتهى بعد الكشف", !!await until(async () => await gates(p1) === "", 4000));
    check("الجبهات: كل الأجهزة تشوف الجبهات", !!await until(() => fan.evaluate(() => document.querySelectorAll(".jabha-front").length === 3), 3000));
    await shot(fan, "j3-result");
    await host.evaluate(() => jabhaDo({ t: "end" }));
    check("الجبهات: إنهاء ← فاز الأحمر", !!await until(() => J().phase === "over" && J().win === "r", 3000));
    await shot(p1, "j4-over");
    await host.evaluate(() => jabhaDo({ t: "close" }));
    await until(() => !J().active, 3000);

    /* ===== الشفرة ===== */
    for (const pg of Object.values(devs)) await pg.evaluate(() => { if (typeof jabhaClose === "function") jabhaClose(true); window.uiConfirm = async () => true; });
    await host.evaluate(() => startRoomGame(ROOM_GAMES.findIndex(g => g.id === "shifra")));
    check("الشفرة: الطاولة انفتحت", !!await until(() => F() && F().phase === "lobby", 5000));
    const joinS = async (pg, t) => { await until(() => pg.evaluate(() => !!document.querySelector(".shifra-pill") || !!document.querySelector("#shifraScreen.open")), 4000); if (!await pg.evaluate(() => !!document.querySelector("#shifraScreen.open"))) await pg.click(".shifra-pill"); await pg.click("#shifraScreen .som-b.jabha-j" + t); await sleep(250); };
    await joinS(p1, "b"); await joinS(p2, "r"); await joinS(fan, "b"); await joinS(host, "r");
    check("الشفرة: 4 لاعبين", !!await until(() => (F().pids || []).length === 4, 4000));
    await host.click("#shifraScreen .bara-act .som-b.brand");
    check("الشفرة: بدأت باللوحة، والخريطة برا الوثيقة", !!await until(() => F().phase === "clue" && F().words.length === 16, 5000) && !F().key && !!db.data("shifraKeys/" + F().gid));
    const key = db.data("shifraKeys/" + F().gid).k;
    const lead = F().lead[F().turn], leadPg = lead === "u_p1" ? p1 : p2, mate = lead === "u_p1" ? fan : host, other = lead === "u_p1" ? p2 : p1;
    check("الشفرة: القائد يشوف الخريطة، والباقين لا", !!await until(() => leadPg.evaluate(() => document.querySelectorAll(".shifra-w[class*='k-']").length === 16), 4000)
        && await mate.evaluate(() => document.querySelectorAll(".shifra-w[class*='k-']").length === 0));
    await shot(leadPg, "f1-lead-map");
    await leadPg.fill("#shifraClueIn", "اختبار");
    await leadPg.click("#shifraScreen .bara-act .som-b.gold");
    check("الشفرة: التلميح وصل", !!await until(() => F().phase === "guess" && F().clue.w === "اختبار", 4000));
    const leadNum = lead;
    check("الكتم: زميل القائد ما يسمعه ولا الخصم وقت التشاور", !!await until(async () => (await gates(mate)).split(",").length === 3 && (await gates(mate)).split(",").indexOf(leadNum) !== -1, 4000));
    const t = F().turn, mine = key.indexOf(t), mineX = key.indexOf("x");
    await until(() => mate.evaluate(() => !!document.querySelector(".shifra-w:not([disabled])")), 3000);
    await mate.click(".shifra-grid .shifra-w:nth-child(" + (mine + 1) + ")");
    await shot(mate, "f2-pick");
    await mate.click("#shifraScreen .bara-act .som-b.gold");
    check("الشفرة: المنظم حكم: كلمة الفريق ← يكمّل", !!await until(() => F().open[mine] === t && !F().g, 5000) && F().turn === t && F().phase === "guess", F());
    await mate.click(".shifra-grid .shifra-w:nth-child(" + (mineX + 1) + ")");
    await mate.click("#shifraScreen .bara-act .som-b.gold");
    check("الشفرة: اللغم ← فاز الثاني والخريطة للكل", !!await until(() => F().phase === "over", 5000) && F().win !== t && Array.isArray(F().key));
    check("الشفرة: الكل يشوف اللون الحقيقي", !!await until(() => other.evaluate(() => document.querySelectorAll(".shifra-w.open,.shifra-w[class*='k-']").length === 16), 3000));
    await shot(other, "f3-over");
    await host.evaluate(() => shifraDo({ t: "close" }));
    await until(() => !F().active, 3000);
    for (const pg of Object.values(devs)) await pg.evaluate(() => { if (typeof shifraClose === "function") shifraClose(true); });

    /* ===== مين الإمبوستر ===== */
    await host.evaluate(() => startRoomGame(ROOM_GAMES.findIndex(g => g.id === "imp")));
    check("الإمبوستر: الطاولة بوضع imp", !!await until(() => B() && B().active && B().mode === "imp", 5000));
    check("الإمبوستر: العنوان والزر", !!await until(() => p1.evaluate(() => /مين الإمبوستر/.test((document.querySelector(".bara-pill") || {}).textContent || "")), 4000)
        && await host.evaluate(() => /مين الإمبوستر/.test(document.querySelector("#baraScreen .som-title b").textContent)));
    await shot(host, "i1-lobby");
} catch (e) {
    console.error(e); ok = false;
} finally {
    await browser.close(); srv.close();
}
console.log(ok ? "ALL PASS" : "SOME FAILED");
process.exit(ok ? 0 : 1);
