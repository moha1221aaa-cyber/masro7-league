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
        if (name === "guest-740") {
            await pg.click(".mic-slot:nth-child(1) .mic-slot-empty");
            check("الضيف ضغط مقعد 1 وجلس", !!await until(() => (db.data("room/main").mics || [])[0], 4000));
            await sleep(400);
            await pg.screenshot({ path: out + "/guest-seated.png" });
        }
        await pg.context().close();
    }
} finally {
    await browser.close(); srv.close();
}
console.log(ok ? "ALL PASS" : "SOME FAIL");
process.exit(ok ? 0 : 1);
