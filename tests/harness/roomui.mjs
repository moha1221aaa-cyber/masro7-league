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
            /* خيارات الرسالة: يرسل رسالة ويضغطها: عدّل واحذف وانسخ، بدون تثبيت */
            await pg.fill("#roomChatInput", "السلام عليكم يا جماعه"); await pg.evaluate(() => sendRoomChat());
            check("رسالته وصلت ومعها id", !!await until(() => (db.data("room/main").chat || []).some(m => m.senderUid === "u_p2" && m.id), 4000));
            await sleep(300);
            const myBody = async () => (await pg.$$(".room-chat-msg.mine .room-chat-msg-body")).pop();
            await (await myBody()).click();
            const btns = () => pg.evaluate(() => [...document.querySelectorAll("#roomSeatSheet.open .rsm-btn")].map(b => b.textContent.trim()));
            const b1 = await until(async () => { const b = await btns(); return b.length ? b : null; }, 3000);
            check("رسالتي: عدّل وانسخ واحذف بدون تثبيت", b1 && b1.includes("عدّل الرسالة") && b1.includes("احذف الرسالة") && b1.includes("انسخ النص") && !b1.some(x => x.includes("ثبّت")), b1);
            await sleep(250); await pg.screenshot({ path: out + "/msg-menu-mine.png" });
            await pg.evaluate(() => { window.uiPrompt = async () => "السلام عليكم يا جماعة"; });
            await pg.click("#roomSeatSheet .rsm-btn:first-child");
            check("التعديل انحفظ ومعه معدّلة", !!await until(() => (db.data("room/main").chat || []).some(m => m.senderUid === "u_p2" && m.text === "السلام عليكم يا جماعة" && m.ed === true), 4000), db.data("room/main").chat);
            check("كلمة معدّلة تطلع", !!await until(() => pg.evaluate(() => !!document.querySelector(".room-chat-msg.mine .room-chat-ed")), 3000));
            await sleep(250); await pg.screenshot({ path: out + "/msg-edited.png" });
            const before = (db.data("room/main").chat || []).length;
            await (await myBody()).click(); await sleep(300);
            await pg.click("#roomSeatSheet .rsm-btn.danger");
            check("حذف رسالته بس", !!await until(() => { const c = db.data("room/main").chat || []; return c.length === before - 1 && !c.some(m => m.senderUid === "u_p2" && m.id); }, 4000));
            await sleep(500); await pg.evaluate(() => document.querySelector(".room-chat-msg:not(.mine) .room-chat-msg-body").click());
            const b2 = await until(async () => { const b = await btns(); return b.length ? b : null; }, 3000);
            check("رسالة غيري: انسخ بس", b2 && b2.length === 1 && b2[0] === "انسخ النص", b2);
            await pg.evaluate(() => roomSeatClose()); await sleep(200);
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
            /* المنظم يضغط رسالة سعد: ثبّت واحذف */
            await (await pg.$$(".room-chat-msg-body"))[0].click();
            const hb = await until(() => pg.evaluate(() => { const b = [...document.querySelectorAll("#roomSeatSheet.open .rsm-btn")].map(x => x.textContent.trim()); return b.length ? b : null; }), 3000);
            check("المنظم على رسالة غيره: ثبّت وانسخ واحذف بدون تعديل", hb && hb.includes("ثبّت الرسالة") && hb.includes("احذف الرسالة") && !hb.includes("عدّل الرسالة"), hb);
            await sleep(250); await pg.screenshot({ path: out + "/msg-menu-admin.png" });
            const n0 = (db.data("room/main").chat || []).length;
            await pg.click("#roomSeatSheet .rsm-btn.danger");
            check("المنظم حذف رسالة سعد والباقي ما تغيّر", !!await until(() => { const c = db.data("room/main").chat || []; return c.length === n0 - 1 && c[0].senderName === "محمد"; }, 4000), db.data("room/main").chat);
        }
        await pg.context().close();
    }
    /* «فلان انضم للغرفة»: المنظم فاتح الغرفة، ويدخل سعد من جهاز ثاني */
    {
        for (const k of [...db.docs.keys()]) if (k.startsWith("room/main/presence/")) db.docs.delete(k);   /* الأجهزة اللي قبل انقفلت */
        const h = await device(browser, db, "host", { live: "none", viewport: { width: 360, height: 740 } });
        await until(() => h.evaluate(() => !!currentUser && roomStateLoaded && roomState.isLive), 10000);
        await h.evaluate(() => { try { localStorage.setItem("masro7RoomAccess", "123456"); } catch (e) {} openRoomScreen(); });
        await sleep(1500);
        check("اللي كانوا موجودين قبل ما ينعلنون", await h.evaluate(() => document.querySelectorAll(".room-chat-join").length === 0));
        const g = await device(browser, db, "p1", { live: "none", viewport: { width: 360, height: 740 } });
        await until(() => g.evaluate(() => !!currentUser && roomStateLoaded && roomState.isLive), 10000);
        const gname = await g.evaluate(() => { try { localStorage.setItem("masro7RoomAccess", "123456"); } catch (e) {} openRoomScreen(); return (currentUserDocData && currentUserDocData.name) || ""; });
        const line = await until(() => h.evaluate(() => { const e = document.querySelector(".room-chat-join"); return e ? e.textContent.trim() : null; }), 6000);
        check("المنظم يشوف «فلان انضم للغرفة»", !!line && line.includes("انضم للغرفة") && (!gname || line.includes(gname)), line);
        check("سطر الانضمام آخر الشات", await h.evaluate(() => { const b = document.getElementById("roomChatMessagesBox"); return !!b && b.lastElementChild.classList.contains("room-chat-join"); }));
        await sleep(1000);
        check("اللي دخل ما ينعلن عنده نفسه", await g.evaluate(() => ![...document.querySelectorAll(".room-chat-join")].some(e => e.textContent.includes((currentUserDocData && currentUserDocData.name) || "@@"))));
        await h.screenshot({ path: out + "/join.png" });
        await g.context().close(); await h.context().close();
    }
} finally {
    await browser.close(); srv.close();
}
console.log(ok ? "ALL PASS" : "SOME FAIL");
process.exit(ok ? 0 : 1);
