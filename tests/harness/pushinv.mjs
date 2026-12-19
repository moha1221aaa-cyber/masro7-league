/* «ادعُ الحضور» والإشعارات والجوال مقفول (push.js) + قائمة الألعاب بدون كلام.
   node tests/harness/pushinv.mjs [مجلد الصور] */
import fs from "node:fs";
import { serve, FakeDB, seed, launch, device, until, sleep } from "./harness.mjs";

const out = process.argv[2] || "/tmp/harness-pushinv";
fs.mkdirSync(out, { recursive: true });
let ok = true;
const check = (name, v, extra) => { console.log((v ? "PASS " : "FAIL ") + name + (extra !== undefined && !v ? " " + JSON.stringify(extra).slice(0, 400) : "")); if (!v) ok = false; };

const db = new FakeDB(40);
seed(db, "intro");
db.docs.set("room/main", { ver: 1, data: { isLive: true, hostUid: "u_host", hostName: "محمد", accessId: "123456",
    mics: [null, null, { uid: "u_host", name: "محمد", muted: false }, null, null, null, null, null, null, null, null, null, null, null, null],
    chat: [], game: { active: false } } });
db.docs.set("room/main/pushKey/vapid", { ver: 1, data: { pub: "BOr3P5_kRnLEgmwxyqVL9RUW2cDiVxgK4rgVc7SH3dsgpHcBNO3k1yHTX7zKShIDafmP0nShvG1RM4dERfyOKeU" } });
const sends = [];
const api = { push: (b) => { sends.push(b); return b.a === "init" ? { pub: "x" } : { sent: Array.isArray(b.to) ? b.to.length : 3, tried: 3, total: 3, next: null }; } };
const srv = await serve(Number(process.env.HARNESS_PORT || 8787));
const browser = await launch({});
const fakePush = () => {
    const subObj = { endpoint: "https://fcm.googleapis.com/fcm/send/dev1", options: {}, toJSON() { return { endpoint: this.endpoint, keys: { p256dh: "BKEY", auth: "AUTH" } }; }, unsubscribe: async () => { window.__unsub = (window.__unsub || 0) + 1; return true; } };
    let cur = null;
    const reg = { pushManager: { getSubscription: async () => cur, subscribe: async () => (cur = subObj) }, showNotification: async () => {} };
    Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { ready: Promise.resolve(reg), getRegistration: async () => reg, register: async () => reg } });
    window.PushManager = window.PushManager || function () {};
};
try {
    const host = await device(browser, db, "host", { live: "none", viewport: { width: 360, height: 740 }, api });
    const p1 = await device(browser, db, "p1", { live: "none", viewport: { width: 360, height: 740 }, api });
    for (const pg of [host, p1]) {
        await until(() => pg.evaluate(() => !!currentUser && roomStateLoaded && roomState.isLive), 10000);
        await pg.evaluate(() => { try { localStorage.setItem("masro7RoomAccess", "123456"); } catch (e) {} openRoomScreen(); });
    }
    /* قائمة الألعاب بدون كلام */
    await p1.evaluate(() => openRoomGamesModal());
    check("قائمة الألعاب: بدون وصف ولا جملة المضيف (الحاضر)", await p1.evaluate(() => !document.querySelector("#roomGamesBody .game-row-desc") && !/يختار المضيف/.test(document.getElementById("roomGamesBody").textContent) && document.querySelectorAll("#roomGamesBody .game-row").length >= 5));
    await p1.screenshot({ path: out + "/1-games.png" });
    await p1.evaluate(() => closeAllModalsDirectly());

    /* تسجيل جهاز سعد */
    await p1.evaluate(fakePush);
    await p1.evaluate(() => { Object.defineProperty(Notification, "permission", { configurable: true, get: () => "granted" }); localStorage.removeItem("notifOff"); });
    check("pushSync سجّل الجهاز", await p1.evaluate(() => pushSync(true)));
    const P = () => db.data("pushSubs/u_p1");
    check("الجهاز في pushSubs/u_p1", !!await until(() => P() && P().subs && P().subs.length === 1 && P().subs[0].e.endsWith("dev1") && P().subs[0].k === "BKEY", 3000), P());
    await p1.evaluate(() => prefSet("n_room", false));
    check("قفل إشعارات الغرفة يوصل للسيرفر (off)", !!await until(() => P() && (P().off || []).indexOf("room") !== -1, 3000), P());
    await p1.evaluate(() => prefSet("n_room", true));
    await until(() => P() && (P().off || []).indexOf("room") === -1, 3000);
    await p1.evaluate(() => pushSync(true));
    check("نفس الجهاز ما يتكرر", P().subs.length === 1);

    /* المنظم يدعو الحضور */
    let alertMsg = "";
    host.removeAllListeners("dialog");
    host.on("dialog", d => { if (d.type() === "alert") alertMsg = d.message(); return d.type() === "prompt" ? d.accept("تعالوا الحين نلعب الشفرة") : d.accept(); });
    await host.evaluate(() => openAdminToolsModal());
    check("ادعُ الحضور في أدوات المسؤول", await host.evaluate(() => /ادعُ الحضور/.test(document.getElementById("roomAdminToolsBody").textContent)));
    await host.screenshot({ path: out + "/2-tools.png" });
    await host.evaluate(() => adminToolsAction("invite"));
    const inv = await until(() => sends.find(s => s.a === "send" && /^room_inv_/.test(s.tag || "")), 4000);
    check("الدعوة انرسلت للكل بالنص", !!inv && inv.to === "all" && inv.body === "تعالوا الحين نلعب الشفرة" && inv.url === "/", inv);
    check("رسالة كم جهاز وصله", !!await until(() => /3 أجهزة/.test(alertMsg), 3000), alertMsg);
    const n = sends.length;
    await host.evaluate(() => pushInvite("room"));
    await sleep(400);
    check("دعوة ثانية خلال دقيقة ما تنرسل", sends.length === n);

    /* البث: بدأ للكل، ودورك لأصحاب المواجهة بس، ومرة وحدة */
    await host.evaluate(() => {
        const x = { status: "live", round: 2, startedAt: 111, scene: "intro", cur: 0, hostUid: currentUser.uid, order: [{ p1: "سعد", p2: "فهد", uid1: "u_p1", uid2: "u_p2" }] };
        bcPushChanges("round_2", x, { status: "scheduled", cur: 0, scene: "opening" }, "/?live=round_2");
        bcPushChanges("round_2", x, { status: "scheduled", cur: 0, scene: "opening" }, "/?live=round_2");
    });
    await sleep(800);
    const live = sends.filter(s => /^live_round_2/.test(s.tag || "")), turn = sends.filter(s => /^turn_round_2/.test(s.tag || ""));
    check("البث بدأ للكل مرة وحدة", live.length === 1 && live[0].to === "all" && live[0].url === "/?live=round_2", live);
    check("دورك لسعد وفهد بس مرة وحدة", turn.length === 1 && JSON.stringify(turn[0].to) === JSON.stringify(["u_p1", "u_p2"]), turn);

    /* زر ادعُ في شريط البث للمنظم بس */
    await host.evaluate(() => { liveMatchesCache.round_9 = { status: "live", round: 9, scene: "talk", order: [], startedAt: Date.now(), hostSeen: Date.now(), sceneAt: Date.now() }; renderLiveBars(); });
    check("زر ادعُ في شريط البث للمنظم", await host.evaluate(() => !!document.querySelector(".live-bar .lb-inv")));
    await p1.evaluate(() => { liveMatchesCache.round_9 = { status: "live", round: 9, scene: "talk", order: [], startedAt: Date.now(), hostSeen: Date.now(), sceneAt: Date.now() }; renderLiveBars(); });
    check("الحاضر ما عنده زر ادعُ", await p1.evaluate(() => !document.querySelector(".live-bar .lb-inv")));

    /* إيقاف الإشعارات يشيل الجهاز */
    await p1.evaluate(() => pushDrop());
    check("pushDrop شال الجهاز وألغى الاشتراك", !!await until(() => P() && P().subs.length === 0, 3000) && await p1.evaluate(() => window.__unsub === 1));

    /* الآيفون من سفاري: الشرح */
    const ios = await device(browser, db, "p2", { live: "none", viewport: { width: 390, height: 844 }, api });
    await until(() => ios.evaluate(() => !!currentUser), 10000);
    let iosMsg = "";
    ios.removeAllListeners("dialog");
    ios.on("dialog", d => { iosMsg = d.message(); d.accept(); });
    await ios.evaluate(() => { Object.defineProperty(navigator, "userAgent", { configurable: true, get: () => "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1" }); enableNotifications(); });
    check("الآيفون من سفاري يشوف خطوات الشاشة الرئيسية", !!await until(() => /إضافة إلى الشاشة الرئيسية/.test(iosMsg), 3000), iosMsg);
} catch (e) {
    console.error(e); ok = false;
} finally {
    await browser.close(); srv.close();
}
console.log(ok ? "ALL PASS" : "SOME FAILED");
process.exit(ok ? 0 : 1);
