/* ===== الإشعارات اللي توصل والجوال مقفول (Web Push، 19 ديسمبر 2026، طلب محمد) =====
   كل جوال وافق على الإشعارات (وهو مسجّل دخول) يسجّل نفسه في pushSubs/<uid> (لين 5 أجهزة لكل حساب)،
   والأنواع اللي قفلها من الإعدادات في off (res و live و turn و room).
   جهاز المنظم بس يرسل عن طريق /push (functions/push.js): لما يفتح الغرفة، ولما يبدأ البث أو ينجدول،
   ولما تجي مواجهة متسابق (دورك)، ومن زر «ادعُ الحضور» في الغرفة وشريط البث.
   الآيفون: لازم iOS 16.4 وأحدث، والموقع مضاف للشاشة الرئيسية ومفتوح من أيقونته (pushIOSGuide يشرح الخطوات). */
const PUSH_MAX_DEV = 5;
const PUSH_TYPES = ["res", "live", "turn", "room"];
let PUSH_PUB = null;
let PUSH_INV_AT = 0;

function pushSupported() { return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window; }
function pushIsIOS() {
    const ua = navigator.userAgent || "";
    return /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}
function pushStandalone() {
    try { return (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true; } catch (e) { return false; }
}
function pushB64(s) {
    s = String(s).replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    return Uint8Array.from(atob(s), c => c.charCodeAt(0));
}
function pushOff() { return PUSH_TYPES.filter(k => typeof prefGet === "function" && !prefGet("n_" + k)); }

/* المفتاح العام: من room/main/pushKey/vapid، ولو ما انسوى والجهاز للمنظم يجهّزه السيرفر */
async function pushPubKey() {
    if (PUSH_PUB) return PUSH_PUB;
    try {
        const d = await firebaseDB.collection("room").doc("main").collection("pushKey").doc("vapid").get();
        if (d.exists && d.data().pub) return (PUSH_PUB = d.data().pub);
    } catch (e) {}
    if (typeof isAdmin !== "undefined" && isAdmin) {
        try {
            const r = await fetch("/push", { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, await authHeaders()), body: JSON.stringify({ a: "init" }) });
            const j = await r.json();
            if (j && j.pub) return (PUSH_PUB = j.pub);
        } catch (e) {}
    }
    return null;
}

/* يسجّل هالجهاز في pushSubs حق الحساب (أو يحدّثه). force: بدون انتظار (بعد ما يوافق أو يغيّر الأنواع) */
async function pushSync(force) {
    try {
        if (!pushSupported() || !currentUser || typeof notifOn !== "function" || !notifOn()) return false;
        const pub = await pushPubKey();
        if (!pub) return false;
        const reg = await navigator.serviceWorker.ready;
        let sub = await reg.pushManager.getSubscription();
        if (sub && sub.options && sub.options.applicationServerKey) {
            const cur = btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey))).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
            if (cur !== pub) { try { await sub.unsubscribe(); } catch (e) {} sub = null; }
        }
        if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: pushB64(pub) });
        const j = sub.toJSON();
        if (!j || !j.endpoint || !j.keys) return false;
        const dev = { e: j.endpoint, k: j.keys.p256dh, a: j.keys.auth, at: Date.now() };
        const off = pushOff();
        const sig = [currentUser.uid, dev.e, off.join(",")].join("|");
        let last = {};
        try { last = JSON.parse(localStorage.getItem("m7:push") || "{}") || {}; } catch (e) {}
        if (!force && last.s === sig && Date.now() - (last.t || 0) < 3 * 86400000) return true;
        const ref = firebaseDB.collection("pushSubs").doc(currentUser.uid);
        await firebaseDB.runTransaction(async tx => {
            const s = await tx.get(ref);
            let list = (s.exists && Array.isArray(s.data().subs)) ? s.data().subs : [];
            list = list.filter(x => x && x.e && x.e !== dev.e).concat([dev]).slice(-PUSH_MAX_DEV);
            tx.set(ref, { subs: list, off, at: Date.now() });
        });
        try { localStorage.setItem("m7:push", JSON.stringify({ s: sig, t: Date.now() })); } catch (e) {}
        return true;
    } catch (e) { console.log("pushSync", e); return false; }
}

/* يشيل هالجهاز (لما يوقف الإشعارات أو يسجّل خروج) */
async function pushDrop() {
    try {
        if (!pushSupported()) return;
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = reg && await reg.pushManager.getSubscription();
        if (!sub) return;
        const e = sub.endpoint;
        if (currentUser) {
            const ref = firebaseDB.collection("pushSubs").doc(currentUser.uid);
            await firebaseDB.runTransaction(async tx => {
                const s = await tx.get(ref);
                if (!s.exists) return;
                const list = (s.data().subs || []).filter(x => x && x.e !== e);
                tx.set(ref, { subs: list, off: pushOff(), at: Date.now() });
            });
        }
        await sub.unsubscribe();
        try { localStorage.removeItem("m7:push"); } catch (e2) {}
    } catch (e) { console.log("pushDrop", e); }
}

/* المنظم يرسل (to: "all" أو قائمة uids). يرجّع كم جهاز وصله، أو -1 لو فشل */
async function pushSend(msg, to) {
    if (typeof isAdmin === "undefined" || !isAdmin) return -1;
    if (window.BC_REPLAY) return 0;
    let from = 0, sent = 0;
    try {
        for (let i = 0; i < 12 && from !== null; i++) {
            const r = await fetch("/push", { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, await authHeaders()),
                body: JSON.stringify(Object.assign({ a: "send", to: to || "all", from }, msg)) });
            if (!r.ok) return sent || -1;
            const j = await r.json();
            sent += j.sent || 0;
            from = j.next;
        }
    } catch (e) { return sent || -1; }
    return sent;
}
/* نفس الإشعار ما ينرسل مرتين من نفس الجهاز (لو المنظم حدّث الصفحة) */
function pushSendOnce(msg, to) {
    try {
        const k = "m7:pushSent";
        const seen = JSON.parse(localStorage.getItem(k) || "[]");
        if (seen.indexOf(msg.tag) !== -1) return;
        seen.push(msg.tag);
        localStorage.setItem(k, JSON.stringify(seen.slice(-60)));
    } catch (e) {}
    pushSend(msg, to);
}

/* زر «ادعُ الحضور»: kind "room" (الغرفة) أو "live" (البث، liveId) */
async function pushInvite(kind, liveId) {
    if (typeof isAdmin === "undefined" || !isAdmin) return;
    if (Date.now() - PUSH_INV_AT < 60000) return uiAlert("أرسلت دعوة قبل شوي، انتظر دقيقة وأرسل مرة ثانية.");
    const room = kind === "room";
    const def = room ? "الغرفة الصوتية مفتوحة الحين، تعالوا 🎙️" : "البث مباشر الحين، تعالوا 🔴";
    const msg = await uiPrompt("الدعوة توصل لكل اللي فعّلوا الإشعارات، حتى لو جوالهم مقفول. وش تبي تكتب فيها؟", def, { title: "ادعُ الحضور", ok: "أرسل الدعوة" });
    if (msg == null) return;
    const text = String(msg).trim().slice(0, 150) || def;
    PUSH_INV_AT = Date.now();
    const title = room ? (typeof roomName === "function" ? roomName() : "الغرفة الصوتية") : "دوري بنو مسروح للنخبة";
    const n = await pushSend({ title, body: text, url: room ? "/" : "/?live=" + encodeURIComponent(liveId || ""), tag: (room ? "room_inv_" : "live_inv_") + Date.now() }, "all");
    if (n < 0) { PUSH_INV_AT = 0; return uiAlert("ما قدرنا نرسل الدعوة، جرّب بعد شوي."); }
    uiAlert(n ? `وصلت الدعوة لـ ${n} ${n === 1 ? "جهاز" : n === 2 ? "جهازين" : n <= 10 ? "أجهزة" : "جهاز"}.` : "ما فيه أحد فعّل الإشعارات للحين. اطلب منهم يفعّلونها من القائمة ← الإشعارات.");
}

/* شرح الآيفون: الإشعارات تشتغل بس لو الموقع مضاف للشاشة الرئيسية ومفتوح من أيقونته */
function pushIOSGuide() {
    return uiAlert("عشان توصلك الإشعارات على الآيفون (iOS 16.4 وأحدث):\n\n1. افتح الموقع من سفاري\n2. اضغط زر المشاركة (المربع اللي فيه سهم لفوق) تحت\n3. اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة»\n4. افتح الدوري من الأيقونة الجديدة وسجّل دخول\n5. القائمة ← الإشعارات ← اسمح\n\nبعدها توصلك الدعوات والبث ودورك حتى لو جوالك مقفول.", { title: "الإشعارات على الآيفون" });
}

/* بعد الدخول: يسجّل الجهاز، والآيفون من سفاري يشوف الشرح مرة وحدة، والآيفون من الأيقونة ينسأل يفعّلها مرة وحدة */
function pushAfterLogin() {
    setTimeout(async () => {
        if (!currentUser) return;
        if (typeof isAdmin !== "undefined" && isAdmin) pushPubKey();
        if (typeof notifOn === "function" && notifOn()) { pushSync(); return; }
        let asked = "";
        try { asked = localStorage.getItem("m7:pushAsk") || ""; } catch (e) {}
        if (asked) return;
        if (pushIsIOS() && !pushStandalone()) {
            try { localStorage.setItem("m7:pushAsk", "1"); } catch (e) {}
            pushIOSGuide();
        } else if (pushSupported() && Notification.permission === "default" && pushIsIOS()) {
            try { localStorage.setItem("m7:pushAsk", "1"); } catch (e) {}
            if (await uiConfirm("تبي توصلك الدعوات والبث ودورك حتى لو جوالك مقفول؟", { title: "الإشعارات", ok: "فعّلها", cancel: "بعدين", danger: false })) enableNotifications();
        }
    }, 5000);
}
