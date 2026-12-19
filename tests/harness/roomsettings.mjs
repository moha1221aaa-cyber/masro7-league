/* إعدادات الغرفة: الاسم والوصف وقفل المايكات والشات، ورفع واحد من الحاضرين للمايك.
   node tests/harness/roomsettings.mjs [مجلد الصور] */
import fs from "node:fs";
import { serve, FakeDB, seed, launch, device, until, sleep } from "./harness.mjs";

const out = process.argv[2] || "/tmp/harness-roomsettings";
fs.mkdirSync(out, { recursive: true });
let ok = true;
const check = (name, v, extra) => { console.log((v ? "PASS " : "FAIL ") + name + (extra !== undefined && !v ? " " + JSON.stringify(extra).slice(0, 400) : "")); if (!v) ok = false; };

const db = new FakeDB(40);
seed(db, "intro");
db.docs.set("room/main", { ver: 1, data: { isLive: true, hostUid: "u_host", hostName: "محمد", accessId: "123456",
    mics: [null, null, { uid: "u_host", name: "محمد", muted: false }, null, null, null, null, null, null, null, null, null, null, null, null],
    chat: [], game: { active: false } } });
const R = () => db.data("room/main");
const srv = await serve(Number(process.env.HARNESS_PORT || 8787));
const browser = await launch({});
try {
    const host = await device(browser, db, "host", { live: "none", viewport: { width: 360, height: 740 } });
    const p1 = await device(browser, db, "p1", { live: "none", viewport: { width: 360, height: 740 } });
    for (const pg of [host, p1]) {
        await until(() => pg.evaluate(() => !!currentUser && roomStateLoaded && roomState.isLive), 10000);
        await pg.evaluate(() => { try { localStorage.setItem("masro7RoomAccess", "123456"); } catch (e) {} openRoomScreen(); });
    }
    check("الاسم الافتراضي غرفة مسروح", await p1.evaluate(() => document.getElementById("roomScreenTitle").textContent === "غرفة مسروح"));
    await host.evaluate(() => openAdminToolsModal());
    check("إعدادات الغرفة في أدوات المسؤول", await host.evaluate(() => /إعدادات الغرفة/.test(document.getElementById("roomAdminToolsBody").textContent)));
    await host.evaluate(() => adminToolsAction("settings"));
    await until(() => host.evaluate(() => !!document.getElementById("rsetName")), 3000);
    await host.fill("#rsetName", "مجلس بنو مسروح");
    await host.fill("#rsetDesc", "سوالف ومسابقات كل خميس");
    await host.screenshot({ path: out + "/1-settings.png" });
    await host.click(".rset-save");
    check("الاسم والوصف انحفظوا", !!await until(() => R().cfg && R().cfg.name === "مجلس بنو مسروح" && R().cfg.desc === "سوالف ومسابقات كل خميس", 4000), R().cfg);
    check("الاسم الجديد عند الحضور", !!await until(() => p1.evaluate(() => document.getElementById("roomScreenTitle").textContent === "مجلس بنو مسروح"), 4000));
    check("بطاقة الغرفة فيها الاسم والوصف", await p1.evaluate(() => /مجلس بنو مسروح/.test(document.getElementById("roomCardBox").textContent) && /كل خميس/.test(document.querySelector(".rcd-desc").textContent)));

    await host.click(".rset-sw:nth-of-type(1)");
    check("قفل المايكات", !!await until(() => R().cfg.micLock === true, 3000));
    await until(() => p1.evaluate(() => !!document.querySelector(".mic-slot.locked")), 3000);
    await p1.evaluate(() => takeMicSlot(5));
    await sleep(600);
    check("المايكات مقفلة: سعد ما يطلع", !R().mics.some(m => m && m.uid === "u_p1"));
    await p1.screenshot({ path: out + "/2-locked.png" });
    await host.evaluate(() => closeAllModalsDirectly());
    await host.evaluate(() => { cachedPresence.u_p1 = cachedPresence.u_p1 || { name: "سعد", lastSeen: { toMillis: () => Date.now() } }; openParticipantsModal(); });
    await until(() => host.evaluate(() => !!document.querySelector(".rm-raise")), 4000);
    await host.screenshot({ path: out + "/3-raise.png" });
    await host.click(".rm-raise");
    check("المنظم رفع سعد للمايك والقفل شغال", !!await until(() => R().mics.some(m => m && m.uid === "u_p1"), 4000));
    await host.evaluate(() => { closeAllModalsDirectly(); openRoomSettings(); });
    await until(() => host.evaluate(() => !!document.querySelector(".rset-sw")), 3000);
    await host.click(".rset-sw:nth-of-type(2)");
    check("قفل الشات", !!await until(() => R().cfg.chatLock === true, 3000));
    check("الشات مقفل عند سعد", !!await until(() => p1.evaluate(() => document.getElementById("roomChatInput").disabled && /مقفل/.test(document.getElementById("roomChatInput").placeholder)), 3000));
    await p1.evaluate(() => { const i = document.getElementById("roomChatInput"); i.disabled = false; i.value = "هلا"; sendRoomChat(); });
    await sleep(500);
    check("رسالة سعد ما انرسلت", !(R().chat || []).some(m => m.senderUid === "u_p1"));
    await host.click(".rset-sw:nth-of-type(2)");
    check("فك قفل الشات", !!await until(() => p1.evaluate(() => !document.getElementById("roomChatInput").disabled), 3000));
    await p1.screenshot({ path: out + "/4-p1.png" });
} catch (e) {
    console.error(e); ok = false;
} finally {
    await browser.close(); srv.close();
}
console.log(ok ? "ALL PASS" : "SOME FAILED");
process.exit(ok ? 0 : 1);
