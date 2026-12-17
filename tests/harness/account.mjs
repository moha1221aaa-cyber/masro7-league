/* الحساب والإعدادات (17 ديسمبر 2026، من سجال النخبة): ملفك وأرقامه، الأوسمة، صفحات الإعدادات، النبذة، اللون، والضيف.
   HARNESS_PORT=8850 node tests/harness/account.mjs */
import { serve, FakeDB, seed, launch, device, sleep, until } from "./harness.mjs";

const srv = await serve();
const db = new FakeDB(10);
seed(db, "intro");
const browser = await launch({});
let failed = 0;
const step = (n, v, x) => { if (!v) failed++; console.log((v ? "PASS " : "FAIL ") + n + (x !== undefined ? " " + JSON.stringify(x) : "")); };
const errs = [];
const noLive = pg => pg.evaluate(() => { const s = document.getElementById("liveScreen"); if (s) s.remove(); document.body.classList.remove("live-open"); });
try {
    const pg = await device(browser, db, "p1", {});
    pg.on("pageerror", e => errs.push(String(e)));
    await sleep(800);
    await noLive(pg);
    await pg.evaluate(() => showTab(null, "accountTab"));
    step("profile header", await until(() => pg.$(".pf-head"), 8000));
    step("league rank count", (await pg.textContent(".pf-counts")).includes("الدوري"));
    step("career card (linked player)", (await pg.textContent(".pf-body")).includes("مسيرتي في الدوري"));
    step("tab title in header", (await pg.textContent("#adminTitle")) === "الحساب");
    await pg.evaluate(() => acSetTab("badges")); await sleep(300);
    const nb = (await pg.$$(".pf-badge")).length;
    step("badges tab", nb === 11, nb);
    await pg.evaluate(() => openSettingsModal()); await sleep(600);
    step("settings root rows", (await pg.$$("#settingsModalBody .sp-row")).length >= 6);
    for (const p of ["profile", "look", "sound", "notif", "security", "data", "about", "accent", "font", "start"]) {
        await pg.evaluate(p => stGo(p), p); await sleep(250);
        const t = await pg.textContent("#settingsModal .sp-bar");
        step("settings page " + p, !!t && t.trim().length > 0, t && t.trim());
        await pg.evaluate(() => spBack("settingsModal")); await sleep(250);
    }
    await pg.evaluate(() => stGo("bio")); await sleep(300);
    await pg.fill("#stBio", "أحب التاريخ والجغرافيا");
    await pg.evaluate(() => acSaveBio());
    step("bio saved", await until(() => (db.data("users/u_p1") || {}).bio === "أحب التاريخ والجغرافيا", 5000));
    await pg.evaluate(() => stSet("accent", "gold"));
    const brand = await pg.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--brand").trim());
    step("accent applied", brand === "#f59e0b", brand);
    step("prefs saved under m7:prefs", await pg.evaluate(() => { prefSet("compact", true); return JSON.parse(localStorage.getItem("m7:prefs")).compact === true; }));
    await pg.evaluate(() => prefsReset());

    const g = await device(browser, db, "guest", {});
    g.on("pageerror", e => errs.push(String(e)));
    await sleep(800);
    await noLive(g);
    await g.evaluate(() => showTab(null, "accountTab"));
    step("guest login form", await until(() => g.$(".ac-guest #loginEmail"), 9000));
    step("guest forgot button", !!(await g.$("#forgotPassBtn")));
    await g.evaluate(() => acSetAuth("register"));
    step("guest register form", !!(await g.$("#registerName")));
    await g.evaluate(() => openSettingsModal("look")); await sleep(500);
    step("guest can open look settings", (await g.textContent("#settingsModal .sp-bar")).includes("المظهر"));
    step("no page errors", errs.length === 0, errs);
} catch (e) { failed++; console.log("FAIL exception " + e.message); }
await browser.close();
srv.close();
console.log(failed ? failed + " failed" : "all passed");
process.exit(failed ? 1 : 0);
