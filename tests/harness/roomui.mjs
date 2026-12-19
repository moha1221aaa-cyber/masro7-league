/* شكل الغرفة الصوتية: المقاعد بأيقونات مايك مليانة وأرقام، بطاقة الغرفة فوق، الإعلان، الشات، والشريط تحت.
   يتأكد إن ما فيه شي يطلع برا الشاشة على 360×740 و 360×640، والأزرار الأساسية شغالة.
   node tests/harness/roomui.mjs [مجلد الصور] */
import fs from "node:fs";
import { serve, FakeDB, seed, launch, device, until, sleep } from "./harness.mjs";

const out = process.argv[2] || "/tmp/harness-roomui";
fs.mkdirSync(out, { recursive: true });
let ok = true;
const check = (name, v, extra) => { console.log((v ? "PASS " : "FAIL ") + name + (extra !== undefined && !v ? " " + JSON.stringify(extra).slice(0, 400) : "")); if (!v) ok = false; };

const db = new FakeDB(40);
seed(db, "intro");
const now = Date.now();
db.docs.set("room/main", { ver: 1, data: { isLive: true, hostUid: "u_host", hostName: "محمد", accessId: "123456", qbank: [],
    pinnedMsg: "يا هلا فيكم، احترموا بعض والمايك بالدور",
    mics: [null, { uid: "u_p1", name: "سعد", muted: false }, { uid: "u_host", name: "محمد", muted: false }, null, { uid: "u_x", name: "عبدالرحمن الطويل", muted: true }, null, null, null, null, null, null, null, null, null, null],
    chat: [{ senderName: "سعد", text: "السلام عليكم", time: "9:41" }, { senderName: "محمد", text: "وعليكم السلام، حياكم الله في الغرفة", time: "9:42" }],
    game: { active: false } } });
const srv = await serve(8787);
const browser = await launch({});
try {
    for (const [who, vp, name] of [["host", { width: 360, height: 740 }, "host-740"], ["p2", { width: 360, height: 740 }, "guest-740"], ["p2", { width: 360, height: 640 }, "guest-640"], ["p1", { width: 412, height: 900 }, "p1-900"]]) {
        const pg = await device(browser, db, who, { live: "none", viewport: vp });
        await until(() => pg.evaluate(() => !!currentUser && roomStateLoaded && roomState.isLive), 10000);
        await pg.evaluate(() => { try { localStorage.setItem("masro7RoomAccess", "123456"); } catch (e) {} openRoomScreen(); });
        await sleep(700);
        await pg.screenshot({ path: out + "/" + name + ".png" });
        const r = await pg.evaluate(() => {
            const W = innerWidth, H = innerHeight, bad = [];
            document.querySelectorAll("#roomScreen *").forEach(el => {
                const b = el.getBoundingClientRect();
                if (!b.width || !b.height || getComputedStyle(el).visibility === "hidden") return;
                if (el.closest(".room-chat-messages")) return;
                if (b.left < -1 || b.right > W + 1 || b.bottom > H + 1) bad.push((el.id || el.className || el.tagName) + " " + Math.round(b.left) + "," + Math.round(b.right) + "," + Math.round(b.bottom));
            });
            const seats = document.querySelectorAll(".mic-slot").length;
            const nums = [...document.querySelectorAll(".mic-slot-num")].map(e => e.textContent.trim());
            const chat = document.querySelector(".room-chat-box").getBoundingClientRect().height;
            return { bad: bad.slice(0, 8), seats, nums, chat };
        });
        check(name + ": 15 مقعد", r.seats === 15, r);
        check(name + ": أرقام المقاعد الفاضية", r.nums.length >= 11 && r.nums.includes("4"), r.nums);
        check(name + ": ما فيه شي برا الشاشة", r.bad.length === 0, r.bad);
        check(name + ": الشات له مكان", r.chat >= 70, r.chat);
        const ui = await pg.evaluate(() => {
            const vis = el => !!el && el.getBoundingClientRect().height > 0 && getComputedStyle(el).display !== "none";
            const n = document.querySelector(".room-chat-msg-name"), b = document.querySelector(".room-chat-msg-body");
            return { live: vis(document.querySelector("#roomScreen .room-live-badge")), status: vis(document.getElementById("agoraStatusBar")) && document.getElementById("agoraStatusBar").classList.contains("ok"),
                notice: [...document.querySelectorAll(".room-notice")].map(e => e.textContent.trim()),
                nameAbove: !!(n && b && n.getBoundingClientRect().bottom <= b.getBoundingClientRect().top + 1),
                backText: [...document.querySelectorAll(".room-modal .modal-back-btn")].map(e => e.textContent.trim()).filter(Boolean) };
        });
        check(name + ": بدون كلمة مباشر", !ui.live);
        check(name + ": بدون شريط متصل", !ui.status);
        check(name + ": بدون إعلان (الرسالة المثبّتة بس)", ui.notice.length === 1 && ui.notice[0].includes("رسالة مثبّتة"), ui.notice);
        check(name + ": اسم صاحب الرسالة فوقها", ui.nameAbove);
        check(name + ": أزرار الرجوع في نوافذ الغرفة سهم بدون كتابة", ui.backText.length === 0, ui.backText);
        if (name === "guest-740") {
            await pg.click(".mic-slot:nth-child(1) .mic-slot-empty");
            check("الضيف ضغط مقعد 1 وجلس", !!await until(() => ((db.data("room/main").mics || [])[0] || {}).uid === "u_p2", 4000));
            await sleep(400);
            await pg.screenshot({ path: out + "/guest-seated.png" });
            /* يتنقل بين المايكات: يضغط مقعد 8 وهو جالس على 1 */
            await pg.click(".mic-slot:nth-child(8) .mic-slot-empty");
            check("انتقل من مقعد 1 لمقعد 8", !!await until(() => { const m = db.data("room/main").mics; return !m[0] && m[7] && m[7].uid === "u_p2"; }, 4000), db.data("room/main").mics.map(x => x && x.uid));
            await sleep(300);
            /* الضغط على صورته يفتح قائمة الخيارات، ومنها النزول من المايك */
            await pg.click(".mic-slot:nth-child(8) .mic-slot-avatar-wrap");
            check("قائمة الخيارات طلعت", !!await until(() => pg.evaluate(() => !!document.querySelector("#roomSeatSheet.open .rsm-btn.danger")), 3000));
            await sleep(300);
            await pg.screenshot({ path: out + "/seat-menu.png" });
            await pg.click("#roomSeatSheet .rsm-btn.danger");
            check("نزل من المايك", !!await until(() => !db.data("room/main").mics.some(m => m && m.uid === "u_p2"), 4000));
            await pg.evaluate(() => openRoomGamesModal()); await sleep(500);
            await pg.screenshot({ path: out + "/m-games.png" });
            await pg.evaluate(() => goBackModal()); await sleep(300);
            await pg.evaluate(() => openParticipantsModal()); await sleep(500);
            await pg.screenshot({ path: out + "/m-people.png" });
            await pg.evaluate(() => goBackModal()); await sleep(300);
        }
        if (name === "host-740") {
            await pg.evaluate(() => openAdminToolsModal()); await sleep(500);
            await pg.screenshot({ path: out + "/m-admin.png" });
            await pg.evaluate(() => goBackModal()); await sleep(300);
            await pg.click(".mic-slot:nth-child(2) .mic-slot-avatar-wrap");
            check("المنظم يضغط صورة سعد: قائمة فيها إخراج", !!await until(() => pg.evaluate(() => [...document.querySelectorAll("#roomSeatSheet.open .rsm-btn")].some(b => b.textContent.includes("أخرجه"))), 3000));
            await sleep(300);
            await pg.screenshot({ path: out + "/seat-menu-admin.png" });
            await pg.evaluate(() => roomSeatClose());
        }
        await pg.context().close();
    }
} finally {
    await browser.close(); srv.close();
}
console.log(ok ? "ALL PASS" : "SOME FAIL");
process.exit(ok ? 0 : 1);
