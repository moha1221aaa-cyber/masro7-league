/* الحساب: الصفحة، الإعدادات، الصورة، الدخول والتسجيل، ربط المتسابق بحساب */

/* الإيميل (المرحلة 2، 26 أكتوبر 2026): كان في users/<uid> و predictions، وأي زائر يقدر يقرا إيميلات الكل من القاعدة.
   الحين في contacts/<uid> (صاحبه والمنظم بس يقرون)، وصاحبه يكتبه أول ما يدخل */
let contactsCache = null, contactsLoading = null, contactSaved = "";
function saveMyContact() {
    if (!firebaseDB || !currentUser || !currentUser.email || contactSaved === currentUser.uid) return;
    contactSaved = currentUser.uid;
    firebaseDB.collection("contacts").doc(currentUser.uid).set({ email: currentUser.email }, { merge: true }).catch(() => { contactSaved = ""; });
}
/* المنظم بس: إيميلات الكل (لربط المتسابقين وملفاتهم) */
function ensureContacts(onReady) {
    if (!isAdmin || !firebaseDB) return null;
    if (contactsCache) return contactsCache;
    if (!contactsLoading) contactsLoading = firebaseDB.collection("contacts").get().then(snap => {
        const m = {}; snap.forEach(d => { m[d.id] = (d.data() || {}).email || ""; });
        contactsCache = m;
    }).catch(() => { contactsLoading = null; });
    if (onReady) contactsLoading.then(() => { if (contactsCache) onReady(); });
    return null;
}
function emailOf(uid) {
    if (currentUser && uid === currentUser.uid) return currentUser.email || "";
    return (contactsCache && contactsCache[uid]) || "";
}

function listenToUserProfileDoc(uid) {
if(!firebaseDB) return;
if(userProfileDocListener) userProfileDocListener();
saveMyContact();

userProfileDocListener = firebaseDB.collection("users").doc(uid).onSnapshot(doc => {
if(doc.exists) {
currentUserDocData = thumbUser(doc.data());
} else {
currentUserDocData = { name: currentUser.displayName || "مستخدم جديد" };
}
renderFullAccountPage();
if (activeModalId === "settingsModal") acPaintSettings();
});
}


/* ===== تبويب الحساب (17 ديسمبر 2026، من سجال النخبة، طلب محمد: "طبق التصميم والإضافات اللي صارت للمنصة على مسروح") =====
   ملف مثل التطبيقات: رأس (الصورة و3 أرقام والاسم والنبذة)، زرين (تعديل الملف ومشاركة)، وتبويبين داخليين: نظرة عامة والأوسمة.
   الأرقام من الدوري (لو حسابك مربوط بمتسابق) ومن توقعات الموسم (league/predBoard). الضيف: دخول وحساب جديد بتبويبين.
   والإعدادات (openSettingsModal) صفحات متداخلة (js/spages.js). */
const AC_FAV_CATS = ["جغرافيا", "تاريخ", "علوم", "رياضة", "دين", "لغة عربية", "أدب", "فن وإعلام", "تقنية", "ثقافة عامة"];
const AC_BIO_MAX = 160;
let acAuthMode = "login";
let acRefreshT = 0;
function acRefreshSoon() {
    if (acRefreshT) return;
    acRefreshT = setTimeout(() => {
        acRefreshT = 0;
        const sec = document.getElementById("accountTab");
        if (sec && sec.classList.contains("active")) renderFullAccountPage();
        if (activeModalId === "settingsModal") acPaintSettings();
    }, 120);
}

function acName() { return (currentUserDocData && currentUserDocData.name) || (currentUser && currentUser.displayName) || "مستخدم"; }
function acAvatar(name, photo) {
    return photo || `https://ui-avatars.com/api/?name=${encodeURIComponent(String(name || "م").charAt(0))}&background=2563eb&color=fff&bold=true`;
}
function acJoinedText() {
    let t = 0;
    const c = currentUserDocData && currentUserDocData.createdAt;
    if (c && c.toMillis) t = c.toMillis();
    if (!t && currentUser && currentUser.metadata && currentUser.metadata.creationTime) t = Date.parse(currentUser.metadata.creationTime) || 0;
    if (!t) return "";
    try { return new Date(t).toLocaleDateString("ar-SA-u-ca-gregory-nu-latn", { year: "numeric", month: "long" }); } catch (e) { return ""; }
}
const acDone = m => m.s1 !== "" && m.s2 !== "" && m.s1 != null && m.s2 != null;
/* المتسابق المربوط بحسابي في الدوري */
function acLinkedPlayer() {
    if (!currentUser || typeof playerLinks === "undefined") return null;
    const name = Object.keys(playerLinks || {}).find(n => playerLinks[n] === currentUser.uid);
    if (!name) return null;
    try { tableStats(); } catch (e) {}
    const i = players.findIndex(p => p.name === name);
    if (i === -1) return null;
    const p = players[i];
    const mine = matches.filter(m => m.p1.name === name || m.p2.name === name);
    const done = mine.filter(acDone);
    const next = mine.filter(m => !acDone(m)).sort((a, b) => a.round - b.round)[0] || null;
    return { name, p, rank: i + 1, total: players.length, played: done.length, left: mine.length - done.length, next };
}
/* توقعاتي في الموسم (predict.js) */
function acPred() {
    if (!currentUser || typeof prMyRow !== "function") return { rank: 0, p: 0, c: 0, a: 0, n: 0, total: 0 };
    if (typeof prEnsure === "function") prEnsure();
    const r = prMyRow(currentUser.uid);
    const total = typeof prRank === "function" && typeof PR !== "undefined" ? prRank(PR.board).length : 0;
    const n = typeof PR !== "undefined" && PR.mine ? Object.keys(PR.mine).length : 0;
    return Object.assign({ n: n, total: total }, r);
}

/* الأوسمة: تنحسب من بياناتك (ما تنحفظ)، ولكل وسام تقدّم (كم وصلت من الهدف) */
function acBadges(lp, pr) {
    const u = currentUserDocData || {};
    const w = lp ? lp.p.w : 0;
    return [
        { ic: "camera", t: "وجه معروف", d: "حط صورة شخصية", cur: u.photoURL ? 1 : 0, goal: 1 },
        { ic: "pencil", t: "عرّف بنفسك", d: "اكتب نبذة في ملفك", cur: u.bio && u.bio.trim() ? 1 : 0, goal: 1 },
        { ic: "target", t: "أول توقع", d: "توقّع فائز مواجهة", cur: Math.min(pr.n, 1), goal: 1 },
        { ic: "users", t: "متفرج دائم", d: "توقّع 10 مواجهات", cur: Math.min(pr.n, 10), goal: 10 },
        { ic: "check-circle", t: "عين خبيرة", d: "10 توقعات صحيحة", cur: Math.min(pr.c, 10), goal: 10 },
        { ic: "chart", t: "أفضل المتفرجين", d: "ادخل أفضل 3 في ترتيب التوقعات", cur: pr.rank >= 1 && pr.rank <= 3 ? 1 : 0, goal: 1 },
        { ic: "crown", t: "ملك التوقعات", d: "تصدّر ترتيب التوقعات", cur: pr.rank === 1 ? 1 : 0, goal: 1 },
        { ic: "verified", t: "متسابق رسمي", d: "ارتبط بمتسابق في الدوري", cur: lp ? 1 : 0, goal: 1 },
        { ic: "zap", t: "أول فوز", d: "اكسب مواجهة في الدوري", cur: Math.min(w, 1), goal: 1 },
        { ic: "medal", t: "لا يُقهر", d: "5 انتصارات في الدوري", cur: Math.min(w, 5), goal: 5 },
        { ic: "trophy", t: "متصدر الدوري", d: "كن الأول في الترتيب", cur: lp && lp.rank === 1 && lp.played ? 1 : 0, goal: 1 }
    ].map(b => Object.assign(b, { on: b.cur >= b.goal }));
}

function acGuestHTML() {
    const reg = acAuthMode === "register";
    return `
<div class="ac-guest">
<div class="ac-guest-hero">
<img src="logo.png" alt="" class="ac-guest-logo">
<h2>${reg ? "أنشئ حسابك" : "سجّل دخولك"}</h2>
<p>${reg ? "حساب واحد لكل شي في دوري مسروح" : "كمّل من وين وقفت"}</p>
</div>
<div class="tn-seg ac-auth-seg" role="tablist">
<button type="button" class="${reg ? "" : "active"}" onclick="acSetAuth('login')">تسجيل الدخول</button>
<button type="button" class="${reg ? "active" : ""}" onclick="acSetAuth('register')">حساب جديد</button>
</div>
<div class="account-box ac-auth">
${reg ? `<label class="ac-lbl">الاسم<input type="text" id="registerName" maxlength="40" autocomplete="name" placeholder="اسمك اللي يطلع للناس"></label>` : ""}
<label class="ac-lbl">البريد الإلكتروني<input type="email" id="loginEmail" dir="ltr" autocomplete="email" placeholder="name@example.com"></label>
<label class="ac-lbl">كلمة المرور<span class="ac-pass"><input type="password" id="loginPassword" dir="ltr" autocomplete="${reg ? "new-password" : "current-password"}" placeholder="${reg ? "6 أحرف أو أكثر" : "••••••••"}" onkeydown="if(event.key==='Enter')${reg ? "handleRegister" : "handleLogin"}()"><button type="button" onclick="acTogglePass(this)" aria-label="إظهار كلمة المرور">${ic("eye")}</button></span></label>
<button type="button" class="ac-primary" onclick="${reg ? "handleRegister" : "handleLogin"}()">${reg ? "إنشاء الحساب" : "دخول"}</button>
${reg ? `<p class="ac-terms">بإنشاء الحساب توافق على <a href="#" onclick="event.preventDefault();openInfoPage('privacy')">سياسة الخصوصية</a></p>` : `<button type="button" id="forgotPassBtn" class="forgot-pass-btn" onclick="handleForgotPassword()">نسيت كلمة المرور؟</button>`}
</div>
<div class="ac-perks">
<div>${ic("target")}<span><b>توقعات الموسم</b><small>توقّع فائز كل مواجهة ونافس على ترتيب المتفرجين</small></span></div>
<div>${ic("mic")}<span><b>البث المباشر</b><small>شارك بالمايك والجرس لو أنت متسابق</small></span></div>
<div>${ic("user")}<span><b>ملفك</b><small>صورتك ونبذتك وأوسمتك</small></span></div>
</div>
<button type="button" class="ac-ghost" onclick="openSettingsModal()">${ic("settings")} الإعدادات</button>
</div>`;
}
function acSetAuth(m) { acAuthMode = m === "register" ? "register" : "login"; renderFullAccountPage(); }
function acTogglePass(btn) {
    const inp = btn.parentNode.querySelector("input");
    if (!inp) return;
    inp.type = inp.type === "password" ? "text" : "password";
    btn.classList.toggle("on", inp.type === "text");
}

let acTab = "overview";
function acSetTab(t) { acTab = t; renderFullAccountPage(); }
function acCount(v, l, on) { return `<button type="button" class="pf-count" ${on ? `onclick="${on}"` : "disabled"}><b>${v}</b><span>${l}</span></button>`; }

function renderFullAccountPage() {
    const container = document.getElementById("fullAccountView");
    if (!container) return;
    /* المسجّل قبل: لين يرجع تسجيل دخوله نعرض انتظار بدل نموذج الدخول (كان يطلع لحظة كأنه طالع من حسابه) */
    if (!currentUser && typeof authPending === "function" && authPending()) {
        if (container.dataset.mode !== "wait") { container.dataset.mode = "wait"; container.innerHTML = `<div class="auth-wait" aria-busy="true"><span></span><span></span><span></span></div>`; }
        return;
    }
    /* الضيف: ما نعيد الرسم لو نفس النموذج معروض (عشان اللي يكتبه ما ينمسح) */
    if (!currentUser) {
        const mode = "guest-" + acAuthMode;
        if (container.dataset.mode === mode && container.querySelector(".ac-guest")) return;
        container.dataset.mode = mode;
        container.innerHTML = acGuestHTML();
        return;
    }
    container.dataset.mode = "user";

    const u = currentUserDocData || {};
    const name = acName();
    const lp = acLinkedPlayer(), pr = acPred();
    const badges = acBadges(lp, pr), got = badges.filter(b => b.on).length;
    const joined = acJoinedText();
    const role = isAdmin ? `<span class="pf-role gold">${ic("crown")}منظم الدوري</span>` : lp ? `<span class="pf-role">${ic("verified")}متسابق</span>` : "";
    const tabs = [["overview", "نظرة عامة"], ["badges", "الأوسمة"]];
    if (!tabs.some(t => t[0] === acTab)) acTab = "overview";

    container.innerHTML = `
<div class="pf">
<div class="pf-head">
<div class="pf-cover"></div>
<button type="button" class="pf-gear" onclick="openSettingsModal()" aria-label="الإعدادات">${ic("settings")}</button>
<div class="pf-id">
<button type="button" class="pf-av" onclick="openSettingsModal('profile')" aria-label="ملفك"><img loading="lazy" decoding="async" src="${safeSrc(acAvatar(name, u.photoURL))}" alt=""></button>
<div class="pf-counts">
${acCount(pr.rank ? "#" + pr.rank : "—", "التوقعات", "showTab(null,'predictions')")}
${acCount(pr.p, "نقطة", "showTab(null,'predictions')")}
${acCount(lp ? "#" + lp.rank : "—", "الدوري", lp ? "showTab(null,'table')" : "")}
</div>
</div>
<div class="pf-name"><h2>${escapeHTML(name)}</h2>${role}</div>
${u.bio && u.bio.trim() ? `<p class="pf-bio">${escapeHTML(u.bio)}</p>` : ""}
<div class="pf-meta">${u.fav ? `<span>${ic("book")}${escapeHTML(u.fav)}</span>` : ""}${joined ? `<span>${ic("calendar")}انضم ${escapeHTML(joined)}</span>` : ""}</div>
<div class="pf-actions">
<button type="button" onclick="openSettingsModal('profile')">تعديل الملف</button>
<button type="button" onclick="acShareProfile()">مشاركة الملف</button>
</div>
</div>
<nav class="pf-tabs" role="tablist">${tabs.map(t => `<button type="button" role="tab" class="${acTab === t[0] ? "on" : ""}" aria-selected="${acTab === t[0]}" onclick="acSetTab('${t[0]}')">${t[1]}${t[0] === "badges" ? ` <small><bdi dir="ltr">${got}/${badges.length}</bdi></small>` : ""}</button>`).join("")}</nav>
<div class="pf-body">${acTab === "badges" ? acTabBadges(badges, got) : acTabOverview(lp, pr)}</div>
</div>`;
}

function acTabOverview(lp, pr) {
    const acc = pr.a ? Math.round(pr.c / pr.a * 100) : 0;
    const preds = pr.n || pr.a ? `
<article class="pf-card">
<div class="pf-card-h"><h4>توقعات الموسم</h4><button type="button" onclick="showTab(null,'predictions')">الترتيب</button></div>
<div class="pf-rank"><b>${pr.rank ? "#" + pr.rank : "—"}</b><span>${pr.total ? "من " + pr.total + " متفرج" : "بين المتفرجين"}<br><em>${pr.p} نقطة · ${pr.c} صح من ${pr.a} محسوب</em></span></div>
${pr.a ? `<div class="pf-bar" aria-label="دقة التوقعات ${acc}%"><i style="width:${acc}%"></i></div><p class="pf-note">الدقة <bdi dir="ltr">${acc}%</bdi> · توقعت ${pr.n} مواجهة</p>` : `<p class="pf-note">توقعت ${pr.n} مواجهة، وتنحسب أول ما تنتهي</p>`}
</article>` : `
<article class="pf-card pf-empty">
${ic("target")}<b>توقعاتك تنتظرك</b><span>توقّع فائز كل مواجهة قبل ما تبدأ، وادخل ترتيب أفضل المتفرجين</span>
<button type="button" onclick="showTab(null,'predictions')">توقّع الحين</button>
</article>`;
    const career = lp ? `
<article class="pf-card">
<div class="pf-card-h"><h4>مسيرتي في الدوري</h4><button type="button" onclick="openUserProfile(${jsArg(currentUser.uid)}, ${jsArg(lp.name)})">التفاصيل</button></div>
<div class="pf-rank"><b>#${lp.rank}</b><span>من ${lp.total} متسابق<br><em>${lp.p.pts} نقطة · ${lp.played} مواجهة${lp.left ? " · باقي " + lp.left : ""}</em></span></div>
<div class="pf-wdl"><span class="w"><b>${lp.p.w}</b>فوز</span><span class="d"><b>${lp.p.d}</b>تعادل</span><span class="l"><b>${lp.p.l}</b>خسارة</span></div>
${lp.next ? `<div class="pf-next">${ic("alarm")}<span>مواجهتك الجاية<b>ضد ${escapeHTML(lp.next.p1.name === lp.name ? lp.next.p2.name : lp.next.p1.name)} · الجولة ${lp.next.round}</b></span></div>` : ""}
</article>` : "";
    return career + preds;
}

function acTabBadges(badges, got) {
    return `
<div class="pf-bsum"><b>${got}</b><span>من ${badges.length} وسام</span><div class="pf-bar"><i style="width:${Math.round(got / badges.length * 100)}%"></i></div></div>
<div class="pf-badges">${badges.map(b => `<div class="pf-badge ${b.on ? "on" : ""}">
<span class="pf-badge-ic">${ic(b.ic)}</span><b>${escapeHTML(b.t)}</b><small>${escapeHTML(b.d)}</small>
${b.goal > 1 && !b.on ? `<div class="pf-bar sm"><i style="width:${Math.round(b.cur / b.goal * 100)}%"></i></div><em><bdi dir="ltr">${b.cur} / ${b.goal}</bdi></em>` : b.on ? `<em class="ok">${ic("check")}حصلته</em>` : ""}
</div>`).join("")}</div>`;
}

async function acShareProfile() {
    const name = acName(), lp = acLinkedPlayer(), pr = acPred();
    const lines = [`${name} في دوري بنو مسروح للنخبة`];
    if (lp) lines.push(`المركز ${lp.rank} في الدوري (${lp.p.pts} نقطة)`);
    if (pr.rank) lines.push(`المركز ${pr.rank} في توقعات الموسم (${pr.p} نقطة)`);
    lines.push("https://masro7-league.pages.dev/");
    const text = lines.join("\n");
    if (navigator.share) { try { await navigator.share({ title: name, text: text }); } catch (e) {} return; }
    try { await navigator.clipboard.writeText(text); roomToast("انتسخ ملفك", "check-circle"); } catch (e) { window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank"); }
}

function acSaveUser(fields, msg) {
    if (!currentUser || !firebaseDB) return Promise.resolve(false);
    return firebaseDB.collection("users").doc(currentUser.uid).set(Object.assign({}, fields, { updatedAt: firebase.firestore.FieldValue.serverTimestamp() }), { merge: true })
        .then(() => { if (msg) roomToast(msg, "check-circle"); return true; })
        .catch(err => { alert("ما انحفظ: " + authErrAr(err)); return false; });
}

/* ===== الإعدادات: قائمة رئيسية وكل صف يفتح صفحته ===== */
const ST_M = "settingsModal";
function openSettingsModal(start) {
    if (start === "notif" || start === "look" || start === "sound" || start === "profile" || start === "security" || start === "data" || start === "about") {
        if (start !== "look" && start !== "sound" && start !== "notif" && start !== "about" && !currentUser) start = "";
    } else start = "";
    spOpen(ST_M, "settingsModalBody", acSettingsPage, start);
}
function acPaintSettings(force) {
    const c = spCur(ST_M);
    if (!force && c && ["name", "bio", "password", "delete"].indexOf(c.id) !== -1) return;
    spRefresh(ST_M);
}
function stGo(p, a) { spGo(ST_M, p, a); }
function stFlip(k) { prefSet(k, !prefGet(k)); acPaintSettings(); }
function stSet(k, v) { prefSet(k, v); acPaintSettings(); }

function acSettingsPage(p, arg) {
    const signed = !!currentUser;
    const u = currentUserDocData || {};
    const voice = typeof bcVoiceOn !== "undefined" ? bcVoiceOn : true;
    const notif = typeof notifOn === "function" && notifOn();
    const ver = (typeof APP_VERSION !== "undefined" && APP_VERSION) || "";
    const acc = PREF_ACCENTS[prefGet("accent")] || PREF_ACCENTS.blue;
    const sw = (c, c2) => `<span class="sp-swatch" style="--c:${c};--c2:${c2 || c}"></span>`;
    const needSign = ["profile", "name", "bio", "fav", "security", "password", "delete"];
    if (!signed && needSign.indexOf(p) !== -1) return { redirect: true };

    if (p === "root") return { title: "الإعدادات", html: `
${signed ? `<button type="button" class="sp-me" onclick="stGo('profile')">
<img src="${safeSrc(acAvatar(acName(), u.photoURL))}" alt="">
<span><b>${escapeHTML(acName())}</b><small>الاسم والصورة والنبذة</small></span><span class="sp-chev">${ic("chevron-right")}</span></button>`
: `<div class="sp-signin">${ic("user")}<span><b>سجّل دخولك</b><small>عشان تعدّل ملفك وتتوقع وتشارك في البث</small></span><button type="button" onclick="spClose('${ST_M}');setTimeout(()=>showTab(null,'accountTab'),250)">دخول</button></div>`}
${spSec(
    spRow({ ic: "palette", tone: "purple", t: "المظهر", val: escapeHTML(acc.n), on: "stGo('look')" }) +
    spRow({ ic: "volume-2", tone: "orange", t: "البث والصوت", val: voice ? "المذيع شغال" : "المذيع مقفل", on: "stGo('sound')" }) +
    spRow({ ic: "bell", tone: "red", t: "الإشعارات", val: notif ? "مفعّلة" : "مقفلة", on: "stGo('notif')" }))}
${signed ? spSec(
    spRow({ ic: "shield", tone: "green", t: "الحساب والأمان", val: "", on: "stGo('security')" }) +
    spRow({ ic: "lock", tone: "blue", t: "الخصوصية والبيانات", on: "stGo('data')" })) : spSec(spRow({ ic: "lock", tone: "blue", t: "الخصوصية والبيانات", on: "stGo('data')" }))}
${spSec(
    spRow({ ic: "info", tone: "gray", t: "عن الدوري", on: "stGo('about')" }) +
    spRow({ ic: "share", tone: "teal", t: "ادعُ ربعك", on: "shareSite()" }))}
${signed ? spSec(spRow({ t: "تسجيل الخروج", danger: true, center: true, on: "spClose('" + ST_M + "');setTimeout(handleLogout,250)" })) : ""}
<p class="sp-ver">MASRO7 LEAGUE${ver ? " · " + escapeHTML(ver) : ""}</p>` };

    if (p === "profile") return { title: "الملف الشخصي", html: `
<div class="sp-avatar">
<button type="button" onclick="triggerProfilePhotoUpload()" aria-label="غيّر الصورة"><img src="${safeSrc(acAvatar(acName(), u.photoURL))}" alt=""><span>${ic("camera")}</span></button>
<div><button type="button" class="sp-link" onclick="triggerProfilePhotoUpload()">${u.photoURL ? "غيّر الصورة" : "أضف صورة"}</button>${u.photoURL ? `<button type="button" class="sp-link danger" onclick="removeProfilePhoto()">احذفها</button>` : ""}</div>
</div>
${spSec(
    spRow({ t: "الاسم", val: escapeHTML(acName()), on: "stGo('name')" }) +
    spRow({ t: "النبذة", val: u.bio ? escapeHTML(u.bio) : "أضف نبذة", on: "stGo('bio')", cls: "wide" }) +
    spRow({ t: "التصنيف المفضل", val: u.fav ? escapeHTML(u.fav) : "اختر", on: "stGo('fav')" }), "", "اسمك وصورتك ونبذتك تطلع للناس في ملفك والترتيب والبث.")}` };

    if (p === "name") return { title: "الاسم", act: { t: "حفظ", on: "acSaveName()" }, html: `
${spField({ id: "stName", label: "اسمك", value: acName(), max: 40, ph: "اسمك اللي يطلع للناس", ac: "name" })}
<p class="sp-foot">يطلع في التوقعات والترتيب والبث.</p>` };

    if (p === "bio") return { title: "النبذة", act: { t: "حفظ", on: "acSaveBio()" }, html: `
${spField({ id: "stBio", label: "نبذة عنك", value: u.bio || "", max: AC_BIO_MAX, area: true, rows: 4, ph: "مثلاً: أحب التاريخ والجغرافيا" })}` };

    if (p === "fav") return { title: "التصنيف المفضل", html: spSec(
        spPick("بدون", !u.fav, "acSetFav('')") + AC_FAV_CATS.map(c => spPick(escapeHTML(c), u.fav === c, `acSetFav(${jsArg(c)})`)).join(""), "", "يطلع في ملفك.") };

    if (p === "look") return { title: "المظهر", html: `
${spSec(
    spRow({ t: "لون الدوري", lead: sw(acc.a, acc.b), val: escapeHTML(acc.n), on: "stGo('accent')" }) +
    spRow({ t: "حجم الخط", lead: `<span class="sp-ic t-gray">${ic("type")}</span>`, val: escapeHTML(PREF_FONTS[prefGet("font")][0]), on: "stGo('font')" }) +
    spRow({ t: "الصفحة الافتتاحية", lead: `<span class="sp-ic t-gray">${ic("home")}</span>`, val: escapeHTML(PREF_TABS[prefGet("startTab")]), on: "stGo('start')" }))}
${spSec(
    spRow({ t: "تقليل الحركة", right: spSwitch(prefGet("motion"), "stFlip('motion')", "تقليل الحركة") }) +
    spRow({ t: "جداول مضغوطة", right: spSwitch(prefGet("compact"), "stFlip('compact')", "جداول مضغوطة") }), "", "تقليل الحركة يوقف الانتقالات ويريّح الجوال. البث ما يتأثر.")}` };

    if (p === "accent") return { title: "لون الدوري", html: `
<div class="sp-preview"><span class="sp-prev-chip">دوري مسروح</span><span class="sp-prev-btn">زر أساسي</span><span class="sp-prev-bar"><i></i></span></div>
${spSec(Object.keys(PREF_ACCENTS).map(k => spPick(escapeHTML(PREF_ACCENTS[k].n), prefGet("accent") === k, `stSet('accent','${k}')`, sw(PREF_ACCENTS[k].a, PREF_ACCENTS[k].b))).join(""))}` };

    if (p === "font") return { title: "حجم الخط", html: `
<div class="sp-preview sp-font" style="--z:${PREF_FONTS[prefGet("font")][1]}"><b>أبطال النخبة الثقافي</b><span>الجولة الثالثة · المواجهة الأولى</span></div>
${spSec(Object.keys(PREF_FONTS).map(k => spPick(escapeHTML(PREF_FONTS[k][0]), prefGet("font") === k, `stSet('font','${k}')`)).join(""), "", "يكبّر صفحات الموقع. شاشة البث بحجمها.")}` };

    if (p === "start") return { title: "الصفحة الافتتاحية", html: spSec(
        Object.keys(PREF_TABS).map(k => spPick(escapeHTML(PREF_TABS[k]), prefGet("startTab") === k, `stSet('startTab','${k}')`)).join(""), "", "الصفحة اللي تنفتح أول ما تفتح الموقع.") };

    if (p === "sound") return { title: "البث والصوت", html: `
${spSec(spRow({ ic: "megaphone", tone: "orange", t: "صوت المذيع", right: spSwitch(voice, "acToggleVoice()", "صوت المذيع") }), "", "المذيع يقرا الأسئلة والنتائج وقت البث.")}
${spSec(`<div class="sp-row sp-slider"><span class="sp-ic t-orange">${ic("volume-2")}</span><span class="sp-b"><b>المؤثرات</b>
<input type="range" min="0" max="100" step="5" value="${prefGet("sfx")}" style="--v:${prefGet("sfx")}%" oninput="this.style.setProperty('--v',this.value+'%');this.closest('.sp-row').querySelector('.sp-val').textContent=this.value+'%'" onchange="stSet('sfx', Number(this.value))" aria-label="مستوى المؤثرات"></span><span class="sp-val">${prefGet("sfx")}%</span></div>`, "مستوى الصوت")}
${spSec(
    spRow({ ic: "smartphone", tone: "gray", t: "الاهتزاز", right: spSwitch(prefGet("vib"), "stFlip('vib')", "الاهتزاز") }) +
    spRow({ ic: "message", tone: "pink", t: "إيموجيات الجمهور", right: spSwitch(prefGet("rx"), "stFlip('rx')", "إيموجيات الجمهور") }), "", "الاهتزاز مع الجرس والتنبيهات. الإيموجيات اللي تطير في شاشة البث.")}` };

    if (p === "notif") {
        const denied = typeof Notification !== "undefined" && Notification.permission === "denied";
        return { title: "الإشعارات", html: `
${spSec(spRow({ ic: "bell", tone: "red", t: "الإشعارات", right: spSwitch(notif, "acNotifMaster()", "الإشعارات") }), "",
    denied ? "المتصفح حاجب الإشعارات. افتح إعدادات المتصفح ← إعدادات الموقع ← الإشعارات، واسمح لـ masro7-league.pages.dev." : notif ? "مفعّلة في هالجهاز." : "فعّلها عشان يوصلك الجديد والموقع مفتوح أو بالخلفية.")}
${spSec(
    spRow({ t: "النتائج الجديدة", off: !notif, right: spSwitch(prefGet("n_res"), "stFlip('n_res')", "النتائج الجديدة", !notif) }) +
    spRow({ t: "البث وموعده", off: !notif, right: spSwitch(prefGet("n_live"), "stFlip('n_live')", "البث", !notif) }) +
    spRow({ t: "دورك في البث", off: !notif, right: spSwitch(prefGet("n_turn"), "stFlip('n_turn')", "دورك في البث", !notif) }) +
    spRow({ t: "الغرفة الصوتية", off: !notif, right: spSwitch(prefGet("n_room"), "stFlip('n_room')", "الغرفة الصوتية", !notif) }), "وش يوصلك")}` };
    }

    if (p === "security") return { title: "الحساب والأمان", html: `
${spSec(
    spRow({ ic: "mail", tone: "blue", t: "البريد الإلكتروني", val: `<span dir="ltr">${escapeHTML(currentUser.email || "")}</span>` }) +
    spRow({ ic: "key", tone: "gray", t: "كلمة المرور", on: "stGo('password')" }))}
${spSec(spRow({ t: "حذف الحساب", danger: true, on: "stGo('delete')" }), "", "يحذف حسابك وكل بياناتك نهائياً.")}` };

    if (p === "password") return { title: "كلمة المرور", act: { t: "حفظ", on: "acChangePassword()" }, html: `
${spField({ id: "stPassOld", label: "كلمة المرور الحالية", type: "password", dir: "ltr", ac: "current-password" })}
${spField({ id: "stPassNew", label: "الجديدة", type: "password", dir: "ltr", ph: "6 أحرف أو أكثر", ac: "new-password" })}
${spField({ id: "stPassNew2", label: "أكّد الجديدة", type: "password", dir: "ltr", ac: "new-password" })}
${spButton("غيّر كلمة المرور", "acChangePassword()", "primary")}
<button type="button" class="sp-link center" onclick="spClose('${ST_M}');setTimeout(()=>{showTab(null,'accountTab')},250)">نسيتها؟ سجّل خروج واطلب رابط من صفحة الدخول</button>` };

    if (p === "delete") return { title: "حذف الحساب", html: `
<div class="sp-warn">${ic("alert")}<b>الحذف نهائي وما يرجع</b>
<ul><li>ملفك وصورتك ونبذتك</li><li>توقعاتك</li><li>إيميلك</li></ul>
<small>ربطك بمتسابق في الدوري ونتائجه تبقى.</small></div>
${spField({ id: "stDelWord", label: "اكتب كلمة: حذف", ph: "حذف" })}
${spField({ id: "stDelPass", label: "كلمة المرور", type: "password", dir: "ltr", ac: "current-password" })}
${spButton("احذف حسابي", "acDeleteAccount()", "danger")}` };

    if (p === "data") return { title: "الخصوصية والبيانات", html: `
${signed ? spSec(spRow({ ic: "download", tone: "blue", t: "نزّل نسخة من بياناتك", sub: "ملفك وتوقعاتك", on: "acDownloadData()" })) : ""}
${spSec(
    spRow({ ic: "refresh", tone: "teal", t: "حدّث الموقع", sub: "يمسح الملفات المحفوظة ويعيد التحميل", on: "acClearCache()" }) +
    spRow({ ic: "undo", tone: "gray", t: "رجّع الإعدادات الأصلية", sub: "المظهر والصوت والإشعارات", on: "acResetPrefs()" }), "هالجهاز")}
${spSec(spRow({ ic: "shield", tone: "green", t: "سياسة الخصوصية", on: "stGo('info','privacy')" }))}` };

    if (p === "about") return { title: "عن الدوري", html: `
<div class="sp-about"><img src="logo.png" alt=""><b>دوري بنو مسروح للنخبة</b>${ver ? `<small dir="ltr">${escapeHTML(ver)}</small>` : ""}</div>
${spSec(
    spRow({ ic: "rocket", tone: "purple", t: "ما الجديد", on: "stGo('info','whatsNew')" }) +
    spRow({ ic: "book", tone: "blue", t: "طريقة اللعب", on: "stGo('info','howToPlay')" }) +
    spRow({ ic: "info", tone: "gray", t: "عن الدوري", on: "stGo('info','about')" }))}
${spSec(
    spRow({ ic: "share", tone: "teal", t: "شارك الدوري", on: "shareSite()" }) +
    spRow({ ic: "download", tone: "green", t: "ثبّت التطبيق", on: "installPwa()" }))}` };

    if (p === "info" && typeof MENU_INFO !== "undefined" && MENU_INFO[arg]) return { title: MENU_INFO[arg].title, html: `<div class="sp-info info-page-body">${MENU_INFO[arg].html()}</div>` };

    return { redirect: true };
}

async function acSaveName() {
    const v = String(spVal("stName")).replace(/\s+/g, " ").trim().slice(0, 40);
    if (!v) return alert("اكتب اسمك");
    if (await acSetName(v)) spBack(ST_M);
}
async function acSaveBio() {
    const v = String(spVal("stBio")).replace(/\s+/g, " ").trim().slice(0, AC_BIO_MAX);
    if (await acSaveUser({ bio: v || firebase.firestore.FieldValue.delete() }, "انحفظت النبذة")) spBack(ST_M);
}
async function acEditBio() { openSettingsModal("profile"); stGo("bio"); }
function acSetFav(cat) {
    acSaveUser({ fav: cat ? cat : firebase.firestore.FieldValue.delete() }).then(ok => { if (ok) { if (currentUserDocData) { if (cat) currentUserDocData.fav = cat; else delete currentUserDocData.fav; } spBack(ST_M); } });
}

function acToggleVoice() {
    if (typeof bcVoiceOn === "undefined") return;
    bcVoiceOn = !bcVoiceOn;
    try { localStorage.setItem("bcVoiceOn", bcVoiceOn ? "1" : "0"); } catch (e) {}
    if (!bcVoiceOn && typeof bcStopSpeech === "function") { try { bcStopSpeech(); } catch (e) {} }
    acPaintSettings();
}
async function acNotifMaster() {
    await enableNotifications();
    setTimeout(acPaintSettings, 600);
}
async function acResetPrefs() {
    if (!await uiConfirm("نرجّع المظهر والصوت والإشعارات للإعدادات الأصلية؟", { ok: "رجّعها", danger: false })) return;
    prefsReset();
    acPaintSettings();
    roomToast("رجعت الإعدادات الأصلية", "check-circle");
}
async function acClearCache() {
    if (!await uiConfirm("نمسح الملفات المحفوظة في الجهاز ونعيد تحميل الموقع؟ حسابك وإعداداتك ما تتأثر.", { ok: "حدّث", danger: false })) return;
    try {
        if (window.caches) {
            const keys = await caches.keys();
            /* الأصوات (masro7/thaqafah-audio) نخليها عشان البث ما يعيد تحميلها */
            await Promise.all(keys.filter(k => !/audio/.test(k)).map(k => caches.delete(k)));
        }
        if (navigator.serviceWorker) { const regs = await navigator.serviceWorker.getRegistrations(); await Promise.all(regs.map(r => r.update().catch(() => {}))); }
    } catch (e) {}
    location.reload();
}

/* كلمة المرور: Firebase يطلب دخول حديث قبل التغيير أو الحذف */
async function acReauthWith(pass) {
    try {
        const cred = firebase.auth.EmailAuthProvider.credential(currentUser.email, pass);
        await currentUser.reauthenticateWithCredential(cred);
        return true;
    } catch (err) { alert("كلمة المرور غلط: " + authErrAr(err)); return false; }
}
async function acChangePassword() {
    if (!currentUser) return;
    const old = spVal("stPassOld"), p1 = spVal("stPassNew"), p2 = spVal("stPassNew2");
    if (!old) return alert("اكتب كلمة المرور الحالية");
    if (p1.length < 6) return alert("كلمة المرور الجديدة لازم 6 أحرف أو أكثر");
    if (p1 !== p2) return alert("التأكيد ما يطابق الجديدة");
    if (!await acReauthWith(old)) return;
    try { await currentUser.updatePassword(p1); roomToast("تغيّرت كلمة المرور", "check-circle"); spBack(ST_M); }
    catch (err) { alert("ما تغيّرت: " + authErrAr(err)); }
}

/* نسخة من بياناتك: ملفك وإيميلك وتوقعاتك وإعدادات الجهاز */
async function acDownloadData() {
    if (!currentUser || !firebaseDB) return;
    roomToast("نجهّز ملفك...", "download");
    const uid = currentUser.uid, out = { platform: "MASRO7 LEAGUE", exportedAt: new Date().toISOString(), uid: uid, email: currentUser.email || "" };
    const plain = v => JSON.parse(JSON.stringify(v, (k, x) => (x && typeof x.toMillis === "function") ? new Date(x.toMillis()).toISOString() : x));
    try {
        const u = await firebaseDB.collection("users").doc(uid).get();
        out.profile = u.exists ? plain(u.data()) : null;
        const pr = await firebaseDB.collection("predictions").where("userId", "==", uid).get();
        out.predictions = pr.docs.map(d => Object.assign({ id: d.id }, plain(d.data())));
    } catch (e) { out.error = String(e && e.message || e); }
    out.devicePrefs = PREFS;
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "masro7-league-my-data.json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* حذف الحساب: يحذف توقعاتك وإيميلك وملفك، وبعدها الحساب نفسه.
   ربطك بمتسابق في الدوري ونتائجه يبقون (المنظم يشيل الربط) */
async function acDeleteAccount() {
    if (!currentUser || !firebaseDB) return;
    if (String(spVal("stDelWord")).trim() !== "حذف") return alert("اكتب كلمة «حذف» للتأكيد");
    const pass = spVal("stDelPass");
    if (!pass) return alert("اكتب كلمة المرور");
    if (!await uiConfirm("آخر تأكيد: نحذف حسابك وكل بياناتك نهائياً؟", { title: "حذف الحساب", ok: "احذف", danger: true })) return;
    if (!await acReauthWith(pass)) return;
    const uid = currentUser.uid, db = firebaseDB;
    try {
        const pr = await db.collection("predictions").where("userId", "==", uid).get();
        await Promise.all(pr.docs.map(d => d.ref.delete().catch(() => {})));
        await db.collection("contacts").doc(uid).delete().catch(() => {});
        await db.collection("pushSubs").doc(uid).delete().catch(() => {});   /* أجهزة الإشعارات (push.js) */
        await db.collection("users").doc(uid).delete();
        await currentUser.delete();
        closeAllModalsDirectly();
        alert("انحذف حسابك. شكراً إنك كنت معنا.");
    } catch (err) { alert("ما اكتمل الحذف: " + authErrAr(err)); }
}

async function promptChangeName() { if (currentUser) { openSettingsModal("profile"); stGo("name"); } }
function acSetName(newName) {
    if (!currentUser) return Promise.resolve(false);
    if (newName === acName()) return Promise.resolve(true);
    return acSaveUser({ name: newName }, "تغيّر اسمك").then(ok => { if (ok && currentUserDocData) currentUserDocData.name = newName; return ok; });
}

function triggerProfilePhotoUpload() {
let input = document.getElementById("userAvatarFileInput");
if(input) input.click();
}

function handleProfilePhotoUpload(event) {
let file = event.target.files[0];
if(!file || !currentUser) return;

document.getElementById("firebaseStatus").style.display = "block";
document.getElementById("firebaseStatus").textContent = "جاري رفع الصورة الشخصية...";

cldUpload(file, "avatar")
.then(data => {
document.getElementById("firebaseStatus").style.display = "none";
if(data.secure_url) {
return firebaseDB.collection("users").doc(currentUser.uid).set({
photoURL: data.secure_url,
updatedAt: firebase.firestore.FieldValue.serverTimestamp()
}, { merge: true });
} else {
throw new Error("فشل رفع الصورة إلى Cloudinary");
}
})
.then(() => {
roomToast("تغيّرت صورتك", "check-circle");
})
.catch(err => {
document.getElementById("firebaseStatus").style.display = "none";
alert("خطأ أثناء رفع الصورة: " + err.message);
});
}

async function removeProfilePhoto() {
if(!currentUser) return;
if(!await uiConfirm("هل أنت متأكد من حذف صورتك الشخصية؟")) return;

firebaseDB.collection("users").doc(currentUser.uid).update({
photoURL: firebase.firestore.FieldValue.delete()
})
.then(() => {
roomToast("انحذفت صورتك", "check-circle");
})
.catch(err => alert("خطأ أثناء الحذف: " + err.message));
}

function handleLogin() {
let email = document.getElementById("loginEmail").value.trim();
let pass = document.getElementById("loginPassword").value;

if(!email || !pass) return alert("يرجى ملء البريد وكلمة المرور");

firebaseAuth.signInWithEmailAndPassword(email, pass)
.then(() => roomToast("أهلاً فيك من جديد", "check-circle"))
.catch(err => alert("خطأ في تسجيل الدخول: " + authErrAr(err)));
}

function handleRegister() {
let email = document.getElementById("loginEmail").value.trim();
let pass = document.getElementById("loginPassword").value;
let name = document.getElementById("registerName").value.trim();

if(!email || !pass || !name) return alert("اكتب اسمك وبريدك وكلمة المرور");
if(pass.length < 6) return alert("كلمة المرور لازم 6 أحرف أو أكثر");

firebaseAuth.createUserWithEmailAndPassword(email, pass)
.then(res => {
return firebaseDB.collection("users").doc(res.user.uid).set({
name: name.replace(/\s+/g, " ").slice(0, 40),
createdAt: firebase.firestore.FieldValue.serverTimestamp()
});
})
.then(() => roomToast("انسوى حسابك، أهلاً فيك", "check-circle"))
.catch(err => alert("خطأ في إنشاء الحساب: " + authErrAr(err)));
}

/* نسيت كلمة المرور: Firebase يرسل إيميل بالعربي فيه رابط (فيه رمز تغيير كلمة المرور)،
   يفتح صفحة Firebase يكتب فيها كلمة مرور جديدة، وبعدها زر يرجّعه للموقع */
async function handleForgotPassword() {
let input = document.getElementById("loginEmail");
let email = (input && input.value.trim()) || "";
if(!email) email = (await uiPrompt("اكتب بريدك الإلكتروني المسجّل في الدوري:") || "").trim();
if(!email) return;
if(input) input.value = email;
firebaseAuth.languageCode = "ar";
let btn = document.getElementById("forgotPassBtn");
if(btn) btn.disabled = true;
/* بعد التغيير يرجع للموقع. لو الدومين مو مسموح في Firebase نرسل بدون رابط الرجوع */
firebaseAuth.sendPasswordResetEmail(email, { url: location.origin + "/" })
.catch(err => /continue-uri|unauthorized-domain/.test((err && err.code) || "") ? firebaseAuth.sendPasswordResetEmail(email) : Promise.reject(err))
.then(() => alert("أرسلنا رابط تغيير كلمة المرور إلى:\n" + email + "\n\nافتح الإيميل واضغط الرابط واكتب كلمة مرور جديدة، وبعدها سجّل دخول فيها.\nلو ما لقيته خلال دقايق شيك على البريد المزعج (Spam)."))
.catch(err => alert("ما قدرنا نرسل الرابط: " + authErrAr(err)))
.finally(() => { if(btn) btn.disabled = false; });
}

async function handleLogout() {
if (typeof pushDrop === "function") await Promise.race([pushDrop(), new Promise(r => setTimeout(r, 2000))]);   /* إشعارات الحساب ما توصل هالجهاز بعد الخروج */
firebaseAuth.signOut().then(() => {
alert("تم تسجيل الخروج بنجاح");
closeAllModalsDirectly();
});
}

function openLinkPlayerModal(playerName) {
let body = document.getElementById("linkPlayerModalBody");
if(!body) return;

let usersList = Object.keys(cachedUsersData).map(uid => ({
uid: uid,
name: cachedUsersData[uid].name || cachedUsersData[uid].displayName || "مستخدم",
email: emailOf(uid)
}));
/* الإيميلات من contacts (المنظم بس): لو ما تحمّلت للحين نعيد الرسم أول ما توصل */
if (!contactsCache) ensureContacts(() => { if (activeModalId === "linkPlayerModal") openLinkPlayerModal(playerName); });

let optionsHTML = `<option value="">-- إزالة الربط / بدون ربط --</option>`;
let currentLinkedUid = playerLinks[playerName] || "";

usersList.forEach(u => {
let selected = (u.uid === currentLinkedUid) ? "selected" : "";
optionsHTML += `<option value="${u.uid}" ${selected}>${escapeHTML(u.name)}${u.email ? ` (${escapeHTML(u.email)})` : ""}</option>`;
});

body.innerHTML = `
<div style="text-align:right;">
<p style="font-size:13px; color:#94a3b8;">ربط المتسابق <strong>${escapeHTML(playerName)}</strong> بحساب مستخدم مسجل:</p>
<select id="linkUserSelect" style="width:100%; padding:10px; background:#334155; border:1px solid #475569; color:white; border-radius:8px; margin-bottom:12px;">
${optionsHTML}
</select>
<button onclick="savePlayerLink(${jsArg(playerName)})" style="width:100%;">${ic("save")} حفظ الربط</button>
</div>
`;

openModal("linkPlayerModal");
}

function savePlayerLink(playerName) {
let select = document.getElementById("linkUserSelect");
if(!select) return;
let uid = select.value;

if(uid) {
playerLinks[playerName] = uid;
} else {
delete playerLinks[playerName];
}

save();
table();
renderMatches();
alert("تم تحديث ربط المتسابق بنجاح!");
closeAllModalsDirectly();
}
