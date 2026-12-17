import { serve, FakeDB, seed, launch, device, sleep } from "./harness.mjs";
const out = process.argv[2];
const srv = await serve(); const db = new FakeDB(10); seed(db, "intro");
db.set && 0;
const browser = await launch({});
for (const who of (process.argv[3] || "p1").split(",")) {
  const pg = await device(browser, db, who, {});
  await pg.evaluate(() => { const s = document.getElementById("liveScreen"); if (s) s.remove(); document.body.classList.remove("live-open"); });
  await pg.evaluate(() => { if (typeof closeLiveScreen === "function") try { closeLiveScreen(); } catch (e) {} });
  await sleep(1200);
  for (const t of (process.argv[4] || "home,table,matches,predictions,accountTab").split(",")) {
    await pg.evaluate(t => showTab(null, t), t); await sleep(900);
    await pg.screenshot({ path: `${out}/${who}-${t}.png` });
  }
}
await browser.close(); srv.close(); process.exit(0);
