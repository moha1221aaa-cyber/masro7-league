/* صور الموقع (بدون البث): كل التبويبات والقائمة والإعدادات ونافذة، على 360×740، للمقارنة قبل وبعد.
   ويتأكد إن أزرار الرجوع في النوافذ سهم بدون كتابة، والأيقونات المليانة مستخدمة.
   node tests/harness/siteshots.mjs [مجلد] */
import fs from "node:fs";
import { serve, FakeDB, seed, launch, device, until, sleep } from "./harness.mjs";
const out = process.argv[2] || "/tmp/harness-siteshots";
fs.mkdirSync(out, { recursive: true });
let ok = true;
const check = (name, v, extra) => { console.log((v ? "PASS " : "FAIL ") + name + (extra !== undefined && !v ? " " + JSON.stringify(extra).slice(0, 400) : "")); if (!v) ok = false; };
const db = new FakeDB(30);
seed(db, "intro", { status: "scheduled", startAt: Date.now() + 3600000 });
const srv = await serve(Number(process.env.HARNESS_PORT) || 8811);
const browser = await launch({});
try {
    for (const who of ["host", "p1"]) {
        const pg = await device(browser, db, who, { live: "none", viewport: { width: 360, height: 740 } });
        await until(() => pg.evaluate(() => !!currentUser), 10000);
        await sleep(800);
        for (const t of ["home", "table", "matches", "predictions", "accountTab", "room"]) {
            await pg.evaluate(t => { showTab(null, t); scrollTo(0, 0); }, t); await sleep(600);
            await pg.screenshot({ path: `${out}/${who}-${t}.png` });
        }
        await pg.evaluate(() => { showTab(null, "home"); openSideMenu(); }); await sleep(600);
        await pg.screenshot({ path: `${out}/${who}-menu.png` });
        await pg.evaluate(() => { closeAllModalsDirectly(); openSettingsModal(); }); await sleep(700);
        await pg.screenshot({ path: `${out}/${who}-settings.png` });
        await pg.evaluate(() => { closeAllModalsDirectly(); openUserProfile ? openUserProfile("u_p2", "فهد") : 0; }); await sleep(700);
        await pg.screenshot({ path: `${out}/${who}-profile.png` });
        const r = await pg.evaluate(() => ({
            backText: [...document.querySelectorAll(".modal-back-btn")].map(e => e.textContent.trim()).filter(Boolean),
            line: [...document.querySelectorAll(".bottom-nav svg.ic:not(.icx)")].length,
            filled: [...document.querySelectorAll(".bottom-nav svg.icx")].length,
            raw: document.body.innerHTML.includes("${ic("),
            menuLine: [...document.querySelectorAll(".side-menu-item svg.ic:not(.icx)")].length
        }));
        check(who + ": ما فيه ${ic( مكتوب كنص", !r.raw);
        check(who + ": أيقونات القائمة الجانبية مليانة", r.menuLine === 0, r.menuLine);
        check(who + ": أزرار الرجوع سهم بدون كتابة", r.backText.length === 0, r.backText);
        check(who + ": الشريط تحت بأيقونات مليانة", r.filled >= 5 && r.line === 0, r);
        const errs = pg.__logs.filter(l => /PAGEERROR/.test(l)); check(who + ": no page errors", !errs.length, errs.slice(0, 3));
    }
} catch (e) { ok = false; console.log(e.stack || e); }
await browser.close(); srv.close();
process.exit(ok ? 0 : 1);
