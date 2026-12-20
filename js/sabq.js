/* لعبة "من سبق لبق" في الغرفة الصوتية (طلب محمد، 19 ديسمبر 2026). نفس طريقة برا السالفة (js/bara.js):
   - 3 لين 10 لاعبين. كل لاعب يكتب كلمة سرية (السيرفر functions/sabq.js يختمها باسمه، وجهازه يحطها في subs.<uid>).
   - لما يكتبون كلهم المنظم يضغط "اعرض الكلمات": السيرفر يضيف 3 كلمات وهمية مرتبطة فيها ويخلطها، ومين صاحب كل كلمة مختوم في plan.
   - التخمين بالدور (order): اللاعب يختار كلمة واسم لاعب ويأكد (g في الوثيقة)، وجهاز المنظم يسأل السيرفر (judge) ويكتب النتيجة:
     صح ← صاحب الكلمة ينكشف ويطلع من المنافسة، واللي خمّن يكمل دوره. غلط (أو كلمة وهمية) ← الدور للي بعده.
   - الكلمات الوهمية تبقى لين النهاية وما تنكشف إلا بعد ما تخلص اللعبة. آخر واحد ما انكشف هو الفايز.
   - الحالة في room/main/games/sabq، وكل تغيير بـ transaction عبر sabqReduce (دالة صافية، tests/functions/sabq-rules.test.mjs).
   - ما فيه انتقال تلقائي غير حكم السيرفر: البداية وعرض الكلمات بزر المنظم، ولو أحد علّق "تخطّى". */

const SABQ = { MIN_P: 3, MAX_P: 10, FAKE: 3, MAXW: 30 };

/* ===== القوانين (بدون أي واجهة) ===== */
function sabqName(s, uid) { const p = ((s && s.players) || {})[uid]; return p ? p.name : "لاعب"; }
function sabqNew(gid, uid, name, now) {
    return { active: true, gid, phase: "lobby", hostUid: uid, hostName: name, pids: [], players: {}, subs: {}, words: [], plan: "",
        order: [], turn: 0, out: [], found: {}, g: null, last: null, owners: null, log: [], v: 1, at: now };
}
function sabqLog(s, t) { s.log = (s.log || []).concat(t).slice(-8); }
function sabqAlive(s) { return (s.order && s.order.length ? s.order : s.pids || []).filter(u => (s.out || []).indexOf(u) === -1); }
/* الدور للي بعده من الباقين (اللي انكشف يتخطاه) */
function sabqNextTurn(s) {
    const n = (s.order || []).length;
    for (let k = 1; k <= n; k++) { const t = (s.turn + k) % n; if ((s.out || []).indexOf(s.order[t]) === -1) return t; }
    return s.turn;
}
function sabqTurnUid(s) { return s && s.order ? s.order[s.turn] : ""; }
/* الترتيب: الفايز (الباقي)، وبعده اللي انكشف آخر ثم اللي قبله */
function sabqRanking(s) { return sabqAlive(s).concat((s.out || []).slice().reverse()); }

function sabqReduce(s0, a, ctx) {
    const now = ctx.now, me = ctx.uid, E = m => ({ err: m });
    if (!a || !a.t) return E("حركة غلط");
    if (a.t === "create") {
        if (!ctx.host) return E("المنظم بس يفتح الطاولة");
        if (s0 && s0.active && s0.phase !== "over") return E("فيه طاولة شغالة");
        return { s: sabqNew(String(a.gid), me, String(a.name || "المنظم").slice(0, 30), now) };
    }
    if (!s0 || !s0.active) return E("ما فيه طاولة");
    const s = JSON.parse(JSON.stringify(s0));
    s.pids = s.pids || []; s.players = s.players || {}; s.subs = s.subs || {}; s.out = s.out || []; s.found = s.found || {};
    if (a.t === "join") {
        if (s.phase !== "lobby") return E("اللعبة بدأت، انتظر الطاولة الجاية");
        if (s.pids.indexOf(me) !== -1) return E("أنت داخل الطاولة");
        if (s.pids.length >= SABQ.MAX_P) return E("الطاولة مليانة (" + SABQ.MAX_P + " لاعبين)");
        s.pids.push(me);
        s.players[me] = { name: String(a.name || "لاعب").slice(0, 30), av: String(a.av || "").slice(0, 500), score: 0 };
        return { s };
    }
    if (a.t === "leave") {
        if (s.phase !== "lobby" && !(ctx.host && s.phase === "write")) return E("اللعبة بدأت");
        const who = a.uid && ctx.host ? String(a.uid) : me;
        if (s.pids.indexOf(who) === -1) return E("مو في الطاولة");
        s.pids = s.pids.filter(u => u !== who);
        delete s.players[who]; delete s.subs[who];
        return { s };
    }
    /* كلمتي المختومة (اللاعب يغيّر subs.<uid> حقه بس) */
    if (a.t === "sub") {
        if (s.phase !== "write") return E("مو وقت الكتابة");
        if (s.pids.indexOf(me) === -1) return E("ما أنت في الطاولة");
        if (typeof a.seal !== "string" || !a.seal || a.seal.length > 4000) return E("الكلمة ما وصلت");
        s.subs[me] = a.seal;
        return { s };
    }
    /* تخميني: كلمة واسم لاعب، وقت دوري بس */
    if (a.t === "guess") {
        if (s.phase !== "guess") return E("مو وقت التخمين");
        if (s.g) return E("فيه تخمين ينتظر الحكم");
        if (sabqTurnUid(s) !== me || s.out.indexOf(me) !== -1) return E("مو دورك");
        const i = Number(a.i), t = String(a.t2 || "");
        if (!Number.isInteger(i) || i < 0 || i >= s.words.length || s.found[String(i)]) return E("اختار كلمة");
        if (t === me || s.pids.indexOf(t) === -1 || s.out.indexOf(t) !== -1) return E("اختار لاعب");
        s.g = { by: me, i, t };
        return { s };
    }
    if (!ctx.host) return E("للمنظم بس");
    s.v = (s.v || 0) + 1; s.at = now;
    switch (a.t) {
        case "start": {
            if (s.phase !== "lobby") return E("اللعبة بدأت");
            if (s.pids.length < SABQ.MIN_P) return E("لازم " + SABQ.MIN_P + " لاعبين على الأقل");
            Object.assign(s, { phase: "write", subs: {} });
            sabqLog(s, "كل واحد يكتب كلمته السرية");
            return { s };
        }
        case "deal": {
            if (s.phase !== "write") return E("مو وقت عرض الكلمات");
            if (s.pids.length < SABQ.MIN_P) return E("لازم " + SABQ.MIN_P + " لاعبين على الأقل");
            if (!s.pids.every(u => s.subs[u])) return E("فيه لاعب ما كتب كلمته");
            if (!Array.isArray(a.words) || a.words.length !== s.pids.length + SABQ.FAKE || !a.words.every(w => typeof w === "string" && w) || typeof a.plan !== "string" || !a.plan) return E("الكلمات مو جاهزة");
            if (!Array.isArray(a.order) || a.order.length !== s.pids.length || !s.pids.every(u => a.order.indexOf(u) !== -1)) return E("ترتيب الأدوار غلط");
            Object.assign(s, { phase: "guess", words: a.words.slice(), plan: a.plan, order: a.order.slice(), turn: 0, out: [], found: {}, g: null, last: null, subs: {} });
            sabqLog(s, "الكلمات انعرضت، الدور على " + sabqName(s, s.order[0]));
            return { s };
        }
        case "judge": {
            if (s.phase !== "guess" || !s.g) return E("ما فيه تخمين");
            const g = s.g, ok = !!a.ok;
            s.last = { by: g.by, i: g.i, t: g.t, ok, n: (s.last && s.last.n || 0) + 1 };
            s.g = null;
            if (ok) {
                s.found[String(g.i)] = g.t;
                s.out.push(g.t);
                if (s.players[g.by]) s.players[g.by].score = (s.players[g.by].score || 0) + 1;
                sabqLog(s, sabqName(s, g.by) + " كشف " + sabqName(s, g.t) + ": " + s.words[g.i]);
                if (sabqAlive(s).length <= 1) { s.phase = "over"; sabqLog(s, "الفايز: " + sabqName(s, sabqAlive(s)[0])); }
            } else {
                s.turn = sabqNextTurn(s);
                sabqLog(s, sabqName(s, g.by) + " خمّن غلط");
            }
            return { s };
        }
        case "skip": {
            if (s.phase !== "guess") return E("مو وقت التخمين");
            s.g = null; s.turn = sabqNextTurn(s);
            sabqLog(s, "تخطّى، الدور على " + sabqName(s, sabqTurnUid(s)));
            return { s };
        }
        case "end": {
            if (s.phase === "lobby" || s.phase === "write") { s.active = false; return { s }; }
            s.phase = "over"; s.g = null;
            sabqLog(s, "انتهت اللعبة");
            return { s };
        }
        case "owners": {
            if (s.phase !== "over" || !Array.isArray(a.owners) || a.owners.length !== s.words.length) return E("ما تخلص");
            s.owners = a.owners.map(x => String(x || ""));
            return { s };
        }
        case "close": { s.active = false; return { s }; }
    }
    return E("حركة غلط");
}

/* ===== الاتصال: الوثيقة والسيرفر ===== */
let sabqState = null, sabqUnsub = null, sabqIsOpen = false, sabqRulesOpen = false;
let sabqHostBusy = false, sabqJudgeKey = "", sabqWordBusy = false;
let sabqPickI = -1, sabqPickT = "", sabqMineI = { gid: "", i: -1 }, sabqMineBusy = false, sabqDraft = "";
let sabqLastHTML = "";
let sabqMyWord = { gid: "", w: "" };
try { const x = JSON.parse(sessionStorage.getItem("sabqWord") || "null"); if (x && x.gid) sabqMyWord = x; } catch (e) {}

function sabqRef() { return firebaseDB.collection("room").doc("main").collection("games").doc("sabq"); }
function sabqNow() { return typeof bcNow === "function" ? bcNow() : Date.now(); }
function sabqMe() { const v = typeof gbViewMe === "function" ? gbViewMe("sabq") : null; return v !== null ? v : currentUser ? currentUser.uid : ""; }
function sabqMyName() {
    return (currentUserDocData && currentUserDocData.name) || (currentUser && (currentUser.displayName || String(currentUser.email || "").split("@")[0])) || "لاعب";
}
function sabqActiveGame() { return !!(sabqState && sabqState.active); }

async function sabqApi(body) {
    const r = await fetch("/sabq", { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, await authHeaders()), body: JSON.stringify(body) });
    let j = {};
    try { j = await r.json(); } catch (e) {}
    if (!r.ok) throw new Error(j.error || "sabq " + r.status);
    return j;
}
async function sabqDo(a, quiet, as) {
    if (!firebaseDB || !currentUser) { roomToast("سجّل دخولك أول", "lock"); return null; }
    const ref = sabqRef();
    try {
        const out = await firebaseDB.runTransaction(async tx => {
            const snap = await tx.get(ref);
            const r = sabqReduce(snap.exists ? snap.data() : null, a, { uid: as || currentUser.uid, now: sabqNow(), host: !!isAdmin });
            if (!r.err) tx.set(ref, JSON.parse(JSON.stringify(r.s)));
            return r;
        });
        if (out && out.err && !quiet) roomToast(out.err, "alert");
        return out;
    } catch (e) {
        if (!quiet) roomToast("ما وصل، جرّب مرة ثانية", "alert");
        return null;
    }
}

/* الأصوات: نفس ملفات برا السالفة (baraSfx يحترم كتم الغرفة) */
function sabqSfx(id, v, delay) { if (typeof baraSfx === "function" && (sabqIsOpen || roomScreenOpen)) { if (typeof baraLoadSfx === "function") baraLoadSfx(); baraSfx(id, v, delay); } }
function sabqSoundFor(prev, s) {
    const me = sabqMe();
    if (!prev || !prev.active || !s || !s.active || prev.gid !== s.gid) return;
    if (s.phase === "lobby" && (s.pids || []).length > (prev.pids || []).length) sabqSfx("tick", 0.6);
    if (s.phase === "write" && prev.phase !== "write") sabqSfx("start_q");
    if (s.phase === "write" && Object.keys(s.subs || {}).length > Object.keys(prev.subs || {}).length) sabqSfx("tick", 0.6);
    if (s.phase === "guess" && prev.phase !== "guess") { sabqSfx("whoosh"); sabqSfx("reveal", 1, 0.15); }
    if (s.g && !prev.g) sabqSfx("riser", 0.8);
    const L = s.last, pL = prev.last;
    if (L && (!pL || L.n !== pL.n)) {
        if (L.ok) { sabqSfx("slam"); sabqSfx(L.t === me ? "wrong" : "correct", 1, 0.25); }
        else sabqSfx("wrong", 0.8);
    }
    if (s.phase === "guess" && sabqTurnUid(s) === me && (prev.phase !== "guess" || sabqTurnUid(prev) !== me)) { sabqSfx("start_q", 1, 0.5); try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) {} }
    if (s.phase === "over" && prev.phase !== "over") { sabqSfx("match_end"); sabqSfx("applause", 0.8, 0.4); }
}

function sabqWatch(on) {
    if (on && !sabqUnsub && firebaseDB) {
        sabqUnsub = sabqRef().onSnapshot(doc => sabqOnSnap(doc.exists ? doc.data() : null), () => {});
    } else if (!on) {
        if (sabqUnsub) { sabqUnsub(); sabqUnsub = null; }
        sabqClose(true);
    }
}

function sabqOnSnap(s) {
    const prev = sabqState;
    sabqState = s;
    const me = sabqMe(), act = !!(s && s.active);
    const pPhase = prev && prev.active ? prev.phase : "", nPhase = act ? s.phase : "";
    if (act && !(prev && prev.active) && s.phase === "lobby" && me !== s.hostUid && roomScreenOpen) roomToast("طاولة من سبق لبق فتحت، ادخل وانضم", "users");
    if (act && pPhase === "lobby" && nPhase === "write" && (s.pids || []).indexOf(me) !== -1 && roomScreenOpen && !sabqIsOpen) sabqOpen();
    sabqSoundFor(prev, s);
    if (act && prev && prev.gid !== s.gid) { sabqPickI = -1; sabqPickT = ""; sabqDraft = ""; }
    if (act && s.last && (!prev || !prev.last || prev.last.n !== s.last.n)) { sabqPickI = -1; sabqPickT = ""; }
    if (!act && sabqIsOpen) sabqClose(true);
    if (pPhase !== nPhase || (prev && s && (prev.pids || []).length !== (s.pids || []).length)) {
        if (typeof renderRoomUI === "function") renderRoomUI();
    }
    sabqHostJudge();
    sabqHostOwners();
    sabqFetchMine();
    sabqRender();
}

/* رقم كلمتي في القائمة (عشان ما أخمّنها) */
async function sabqFetchMine() {
    const s = sabqState, me = sabqMe();
    if (!s || !s.active || (s.phase !== "guess" && s.phase !== "over") || (s.pids || []).indexOf(me) === -1) return;
    if (sabqMineI.gid === s.gid || sabqMineBusy) return;
    sabqMineBusy = true;
    try { const r = await sabqApi({ action: "mine", gid: s.gid }); sabqMineI = { gid: s.gid, i: r.i }; sabqRender(); }
    catch (e) {} finally { sabqMineBusy = false; }
}
function sabqMyIndex(s) {
    if (sabqMineI.gid === s.gid) return sabqMineI.i;
    if (sabqMyWord.gid === s.gid) return (s.words || []).indexOf(sabqMyWord.w);
    return -1;
}

/* المنظم: أي تخمين ينتظر ← السيرفر يحكم ← النتيجة في الوثيقة */
async function sabqHostJudge() {
    const s = sabqState;
    if (!isAdmin || !s || !s.active || s.phase !== "guess" || !s.g) return;
    const key = s.gid + ":" + ((s.last && s.last.n) || 0) + ":" + s.g.by + ":" + s.g.i + ":" + s.g.t;
    if (sabqJudgeKey === key) return;
    sabqJudgeKey = key;
    try {
        const r = await sabqApi({ action: "judge", gid: s.gid });
        const cur = sabqState;
        if (!cur || !cur.g || cur.g.by !== s.g.by || cur.g.i !== s.g.i || cur.g.t !== s.g.t) return;
        await sabqDo({ t: "judge", ok: !!r.ok }, true);
    } catch (e) {
        roomToast("ما قدرت أحكم على التخمين: " + e.message, "alert");
        setTimeout(() => { sabqJudgeKey = ""; sabqHostJudge(); }, 3000);
    }
}
/* بعد النهاية: الكل يشوف صاحب كل كلمة والوهمية */
let sabqOwnersKey = "";
async function sabqHostOwners() {
    const s = sabqState;
    if (!isAdmin || !s || !s.active || s.phase !== "over" || s.owners || !(s.words || []).length || sabqOwnersKey === s.gid) return;
    sabqOwnersKey = s.gid;
    try { const r = await sabqApi({ action: "reveal", gid: s.gid }); await sabqDo({ t: "owners", owners: r.owners }, true); }
    catch (e) { setTimeout(() => { sabqOwnersKey = ""; sabqHostOwners(); }, 4000); }
}

/* ===== حركات المنظم ===== */
async function sabqCreate() {
    if (!isAdmin || !currentUser) return roomToast("المنظم بس يفتح الطاولة", "lock");
    if (sabqActiveGame() && sabqState.phase !== "over") return sabqOpen();
    const gid = "s" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    const r = await sabqDo({ t: "create", gid, name: sabqMyName() });
    if (r && r.s) { sabqState = r.s; sabqOpen(); }
}
function sabqHostStart() { sabqDo({ t: "start" }); }
async function sabqHostDeal() {
    const s = sabqState;
    if (!isAdmin || !s || s.phase !== "write" || sabqHostBusy) return;
    if (!s.pids.every(u => (s.subs || {})[u])) return roomToast("فيه لاعب ما كتب كلمته", "alert");
    sabqHostBusy = true; sabqRender();
    try {
        const r = await sabqApi({ action: "deal", gid: s.gid });
        const order = s.pids.slice();
        for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = order[i]; order[i] = order[j]; order[j] = t; }
        await sabqDo({ t: "deal", words: r.words, plan: r.plan, order });
    } catch (e) { roomToast("ما قدرت أعرض الكلمات: " + e.message, "alert"); }
    finally { sabqHostBusy = false; sabqRender(); }
}
async function sabqHostSkip() {
    const s = sabqState;
    if (s && s.phase === "guess" && await uiConfirm("تتخطى دور " + sabqName(s, sabqTurnUid(s)) + "؟")) sabqDo({ t: "skip" });
}
async function sabqKick(uid) { if (await uiConfirm("تطلّع " + sabqName(sabqState, uid) + " من الطاولة؟")) sabqDo({ t: "leave", uid }); }
async function sabqEnd() { if (await uiConfirm("تنهي اللعبة الحين؟")) sabqDo({ t: "end" }); }
async function sabqCloseTable() { if (await uiConfirm("تسكّر الطاولة؟")) sabqDo({ t: "close" }); }
async function sabqNewTable() { const r = await sabqDo({ t: "close" }, true); if (r && r.s) { sabqState = r.s; await sabqCreate(); } }

/* ===== حركات اللاعبين ===== */
function sabqJoin() { sabqDo({ t: "join", name: sabqMyName(), av: (currentUserDocData && currentUserDocData.photoURL) || "" }); }
function sabqLeave() { sabqDo({ t: "leave" }); }
function sabqDraftIn(el) { sabqDraft = el.value; }
async function sabqSendWord() {
    const s = sabqState, inp = document.getElementById("sabqWordIn");
    const w = String((inp && inp.value) || sabqDraft || "").replace(/\s+/g, " ").trim();
    if (!s || s.phase !== "write" || sabqWordBusy) return;
    if (!w || w.length > SABQ.MAXW) return roomToast("اكتب كلمة (لين " + SABQ.MAXW + " حرف)", "alert");
    sabqWordBusy = true; sabqRender();
    try {
        const r = await sabqApi({ action: "word", gid: s.gid, word: w });
        const out = await sabqDo({ t: "sub", seal: r.seal });
        if (out && out.s) {
            sabqMyWord = { gid: s.gid, w }; sabqDraft = "";
            try { sessionStorage.setItem("sabqWord", JSON.stringify(sabqMyWord)); } catch (e) {}
        }
    } catch (e) { roomToast("ما وصلت كلمتك: " + e.message, "alert"); }
    finally { sabqWordBusy = false; sabqRender(); }
}
function sabqEditWord() { sabqDraft = sabqMyWord.gid === (sabqState && sabqState.gid) ? sabqMyWord.w : ""; sabqMyWord = { gid: "", w: "" }; sabqRender(); }
function sabqPickWord(i) { sabqPickI = sabqPickI === i ? -1 : i; sabqRender(); }
function sabqPickPlayer(u) { sabqPickT = sabqPickT === u ? "" : u; sabqRender(); }
async function sabqSendGuess() {
    const s = sabqState;
    if (!s || sabqPickI < 0 || !sabqPickT) return;
    const r = await sabqDo({ t: "guess", i: sabqPickI, t2: sabqPickT });
    if (r && r.s) sabqSfx("tick");
}
function sabqMic() { if (typeof baraMic === "function") baraMic(); }

/* ===== الواجهة (نفس شكل برا السالفة: css/bara.css و css/sabq.css) ===== */
function sabqOpen() {
    if (!sabqActiveGame()) return;
    let el = document.getElementById("sabqScreen");
    if (!el) {
        el = document.createElement("div");
        el.id = "sabqScreen";
        el.className = "bara-screen sabq-screen";
        el.setAttribute("role", "dialog");
        el.setAttribute("aria-label", "من سبق لبق");
        document.body.appendChild(el);
    }
    if (!sabqIsOpen) { try { window.history.pushState({ roomOpen: true, sabqOpen: true }, ""); } catch (e) {} }
    sabqIsOpen = true; sabqLastHTML = "";
    el.classList.add("open");
    document.body.classList.add("bara-open");
    if (typeof baraUnlockAudio === "function") baraUnlockAudio();
    if (typeof baraLoadSfx === "function") baraLoadSfx();
    sabqRender();
}
function sabqClose(fromPop) {
    if (!fromPop && sabqIsOpen && window.history.state && window.history.state.sabqOpen) { window.history.back(); return; }
    sabqIsOpen = false; sabqRulesOpen = false; sabqLastHTML = "";
    const el = document.getElementById("sabqScreen");
    if (el) { el.classList.remove("open"); el.innerHTML = ""; }
    if (!(typeof baraIsOpen !== "undefined" && baraIsOpen)) document.body.classList.remove("bara-open");
}
function sabqToggleRules() { sabqRulesOpen = !sabqRulesOpen; sabqRender(); }

function sabqRoomPill() {
    const s = sabqState;
    if (!s || !s.active || !roomState.isLive) return "";
    const t = s.phase === "lobby" ? "مفتوحة للانضمام (" + s.pids.length + "/" + SABQ.MAX_P + ")" : s.phase === "write" ? "يكتبون كلماتهم" : s.phase === "over" ? "انتهت، شوف الفايز" : "باقي " + sabqAlive(s).length + " لاعبين";
    return `<button class="som-pill bara-pill sabq-pill" onclick="sabqOpen()"><span class="som-pill-dot"></span><span class="som-pill-t"><b>من سبق لبق</b> · ${escapeHTML(t)}</span><span class="som-pill-go">افتح ${ic("chevron-right")}</span></button>`;
}

function sabqAv(s, uid, cls) {
    const p = s.players[uid] || {};
    const url = p.av || getPlayerAvatar(p.name || "?").url;
    return `<img class="${cls || "bara-av"}" src="${safeSrc(cdnThumb(url))}" alt="" loading="lazy">`;
}

function sabqPlayersHTML(s, opts) {
    opts = opts || {};
    if (!s.pids.length) return `<div class="bara-empty">${ic("users")} ما أحد انضم للحين</div>`;
    const me = sabqMe(), list = opts.rank ? sabqRanking(s) : (s.order && s.order.length ? s.order : s.pids);
    return `<div class="bara-grid${opts.small ? " small" : ""}">${list.map((u, i) => {
        const p = s.players[u] || {}, cls = ["bara-tile"], isOut = (s.out || []).indexOf(u) !== -1;
        if (u === me) cls.push("me");
        if (opts.rank && i === 0) cls.push("win");
        if (isOut && !opts.rank) cls.push("sabq-out");
        if (opts.turn && u === sabqTurnUid(s)) cls.push("sabq-turn");
        const kick = isAdmin && (s.phase === "lobby" || s.phase === "write") && u !== me ? `<button class="bara-x" onclick="sabqKick(${jsArg(u)})" aria-label="طلّع ${escapeHTML(p.name || "")}">${ic("x")}</button>` : "";
        let sub = "";
        if (s.phase === "write") sub = (s.subs || {})[u] ? `<span class="bara-done" aria-label="كتب">${ic("check")}</span>` : `<span class="bara-tag">يكتب...</span>`;
        else if (opts.rank) sub = `<span class="bara-pts">${p.score || 0} ${ic("check")}</span>`;
        else if (isOut) sub = `<span class="bara-tag">انكشف</span>`;
        else if (u === s.hostUid && s.phase === "lobby") sub = `<span class="bara-tag">المنظم</span>`;
        return `<div class="${cls.join(" ")}">${opts.rank ? `<span class="bara-rank">${i + 1}</span>` : ""}${sabqAv(s, u)}${kick}<span class="bara-nm">${escapeHTML(p.name || "لاعب")}</span>${sub}</div>`;
    }).join("")}</div>`;
}

function sabqWriteHTML(s) {
    const me = sabqMe(), playing = s.pids.indexOf(me) !== -1, n = Object.keys(s.subs || {}).length;
    let h = `<div class="bara-panel"><div class="bara-p-t">${playing ? "اكتب كلمتك السرية" : "يكتبون كلماتهم"}</div><div class="bara-p-s">كتب ${n} من ${s.pids.length} · محد يشوف كلمة الثاني</div></div>`;
    if (playing) {
        const done = !!(s.subs || {})[me];
        if (done && sabqMyWord.gid === s.gid) h += `<div class="bara-panel word"><div class="bara-p-k">كلمتك</div><div class="bara-word">${escapeHTML(sabqMyWord.w)}</div><div class="bara-p-s">خلّها في بالك ولا تقولها لأحد</div><button class="som-b ghost" onclick="sabqEditWord()">${ic("pencil")} غيّرها</button></div>`;
        else if (done) h += `<div class="bara-panel"><div class="bara-p-t">${ic("check")} كلمتك وصلت</div><button class="som-b ghost" onclick="sabqEditWord()">${ic("pencil")} غيّرها</button></div>`;
        else h += `<div class="sabq-write"><input id="sabqWordIn" class="sabq-in" maxlength="${SABQ.MAXW}" placeholder="كلمة وحدة أو كلمتين" value="${escapeHTML(sabqDraft)}" oninput="sabqDraftIn(this)" onkeydown="if(event.key==='Enter')sabqSendWord()" autocomplete="off">
<button class="som-b gold" onclick="sabqSendWord()" ${sabqWordBusy ? "disabled" : ""}>${ic("send")} ثبّت كلمتي</button></div>`;
    }
    return h + sabqPlayersHTML(s, { small: true });
}

function sabqWordsHTML(s, canPick) {
    const mine = sabqMyIndex(s);
    return `<div class="sabq-words">${s.words.map((w, i) => {
        const who = (s.found || {})[String(i)];
        const own = s.owners ? s.owners[i] : null;
        const cls = ["sabq-w"];
        if (who) cls.push("found");
        if (s.phase === "over" && s.owners && own === "") cls.push("fake");
        if (i === mine) cls.push("mine");
        if (sabqPickI === i) cls.push("on");
        if (s.last && s.last.i === i && !s.last.ok) cls.push("miss");
        const tag = who ? `<small>${escapeHTML(sabqName(s, who))}</small>` : s.phase === "over" && s.owners ? `<small>${own ? escapeHTML(sabqName(s, own)) : "وهمية"}</small>` : i === mine ? `<small>كلمتك</small>` : "";
        const can = canPick && !who && i !== mine;
        return can ? `<button class="${cls.join(" ")}" onclick="sabqPickWord(${i})"><b>${escapeHTML(w)}</b>${tag}</button>` : `<div class="${cls.join(" ")}"><b>${escapeHTML(w)}</b>${tag}</div>`;
    }).join("")}</div>`;
}

function sabqLastHTMLBox(s) {
    const L = s.last;
    if (!L) return "";
    const w = s.words[L.i] || "";
    return `<div class="sabq-last ${L.ok ? "ok" : "no"}">${L.ok ? ic("check") : ic("x")}<span><b>${escapeHTML(sabqName(s, L.by))}</b> قال «${escapeHTML(w)}» لـ <b>${escapeHTML(sabqName(s, L.t))}</b>: ${L.ok ? "صح! " + escapeHTML(sabqName(s, L.t)) + " انكشف" : "غلط"}</span></div>`;
}

function sabqGuessHTML(s) {
    const me = sabqMe(), turn = sabqTurnUid(s), myTurn = turn === me && (s.out || []).indexOf(me) === -1;
    let h = `<div class="bara-panel${myTurn ? " mine" : ""}"><div class="bara-p-t">${myTurn ? "دورك! اختار كلمة وصاحبها" : "الدور على " + escapeHTML(sabqName(s, turn))}</div>
<div class="bara-p-s">${s.g ? "ننتظر الحكم..." : "باقي " + sabqAlive(s).length + " لاعبين ما انكشفوا · فيه " + SABQ.FAKE + " كلمات وهمية بينها"}</div></div>`;
    h += sabqLastHTMLBox(s);
    h += sabqWordsHTML(s, myTurn && !s.g);
    if (myTurn && !s.g) {
        const cands = sabqAlive(s).filter(u => u !== me);
        h += `<div class="bara-sec">${sabqPickI >= 0 ? "«" + escapeHTML(s.words[sabqPickI]) + "» حق مين؟" : "اختار كلمة فوق، وبعدين صاحبها"}</div>
<div class="bara-grid vote">${cands.map(u => `<button class="bara-tile vote${sabqPickT === u ? " picked" : ""}" onclick="sabqPickPlayer(${jsArg(u)})">${sabqAv(s, u)}<span class="bara-nm">${escapeHTML(sabqName(s, u))}</span></button>`).join("")}</div>`;
    } else h += `<div class="bara-sec">اللاعبين</div>` + sabqPlayersHTML(s, { small: true, turn: true });
    return h;
}

function sabqOverHTML(s) {
    const win = sabqAlive(s)[0];
    return `<div class="bara-panel word"><div class="bara-p-k">انتهت اللعبة</div><div class="bara-word">${win ? escapeHTML(sabqName(s, win)) : ""}</div><div class="bara-p-s">${win ? "الفايز، ما أحد كشف كلمته" : ""}</div></div>
${sabqLastHTMLBox(s)}${sabqWordsHTML(s, false)}<div class="bara-sec">الترتيب (${ic("check")} = كم كلمة كشف)</div>${sabqPlayersHTML(s, { rank: true, small: true })}`;
}

function sabqBodyHTML(s) {
    if (s.phase === "lobby") return `<div class="bara-panel"><div class="bara-p-t">طاولة جديدة</div><div class="bara-p-s">${s.pids.length} من ${SABQ.MAX_P} لاعبين · لازم ${SABQ.MIN_P} على الأقل</div></div>${sabqPlayersHTML(s)}`;
    if (s.phase === "write") return sabqWriteHTML(s);
    if (s.phase === "guess") return sabqGuessHTML(s);
    return sabqOverHTML(s);
}

function sabqActHTML(s) {
    const me = sabqMe(), playing = s.pids.indexOf(me) !== -1;
    let h = "";
    if (s.phase === "lobby") {
        if (!currentUser) h = `<div class="som-note">سجّل دخولك عشان تلعب</div>`;
        else if (playing) h = `<button class="som-b ghost" onclick="sabqLeave()">طلّعني من الطاولة</button>`;
        else h = `<button class="som-b gold" onclick="sabqJoin()" ${s.pids.length >= SABQ.MAX_P ? "disabled" : ""}>${ic("plus")} انضم للطاولة</button>`;
    }
    if (s.phase === "guess" && sabqTurnUid(s) === me && !s.g && (s.out || []).indexOf(me) === -1) {
        h += `<button class="som-b gold" onclick="sabqSendGuess()" ${sabqPickI >= 0 && sabqPickT ? "" : "disabled"}>${ic("check")} ${sabqPickI >= 0 && sabqPickT ? "أكّد: «" + escapeHTML(s.words[sabqPickI]) + "» حق " + escapeHTML(sabqName(s, sabqPickT)) : "اختار كلمة ولاعب"}</button>`;
    }
    if (isAdmin) {
        if (s.phase === "lobby" && typeof gbLobbyHTML === "function") h += gbLobbyHTML("sabq", s);
        if (s.phase === "lobby") h += `<button class="som-b brand" onclick="sabqHostStart()" ${s.pids.length >= SABQ.MIN_P ? "" : "disabled"}>${ic("rocket")} ابدأ: كل واحد يكتب كلمته (${s.pids.length} لاعبين)</button>`;
        else if (s.phase === "write") {
            const all = s.pids.every(u => (s.subs || {})[u]);
            h += `<button class="som-b brand" onclick="sabqHostDeal()" ${all && !sabqHostBusy && s.pids.length >= SABQ.MIN_P ? "" : "disabled"}>${ic("zap")} ${sabqHostBusy ? "لحظة..." : all ? "اعرض الكلمات" : "ننتظر الكل يكتب"}</button>`;
        }
        let b = "";
        if (s.phase === "guess") b += `<button onclick="sabqHostSkip()">${ic("chevron-right")} تخطّى الدور</button><button onclick="sabqEnd()">${ic("power")} إنهاء اللعبة</button>`;
        else if (s.phase === "over") b += `<button onclick="sabqNewTable()">${ic("plus")} طاولة جديدة</button><button onclick="sabqCloseTable()">${ic("x")} سكّر الطاولة</button>`;
        else b += `<button onclick="sabqCloseTable()">${ic("x")} إلغاء الطاولة</button>`;
        h += `<div class="som-host">${b}</div>`;
    } else if (s.phase === "write" && !playing) h += `<div class="som-note">ننتظر الكل يكتب كلمته</div>`;
    return h;
}

function sabqRulesHTML() {
    return `<div class="som-rules" role="document" onclick="if(event.target===this)sabqToggleRules()">
<div class="som-rules-in">
<div class="som-rules-h"><b>طريقة اللعب</b><button class="som-ic" onclick="sabqToggleRules()" aria-label="سكّر">${ic("x")}</button></div>
<ol>
<li>كل لاعب يكتب <b>كلمة سرية</b> من اختياره، ومحد يشوف كلمة الثاني.</li>
<li>الكمبيوتر يضيف <b>${SABQ.FAKE} كلمات وهمية</b> قريبة من كلماتكم، وتطلع كلها مخلوطة بدون أسماء.</li>
<li>بالدور: تختار كلمة، وتختار اللاعب اللي تظن إنه كتبها، وتأكد.</li>
<li><b>صح:</b> صاحب الكلمة ينكشف ويطلع من المنافسة، وتكمل دورك. <b>غلط</b> (أو كلمة وهمية): الدور للي بعدك.</li>
<li>الكلمات الوهمية تبقى لين النهاية، وآخر واحد ما انكشفت كلمته هو <b>الفايز</b>.</li>
</ol>
<p>اكتب كلمة تمثلك بس تموّه فيها، واقرأ تفكير الباقين!</p>
</div></div>`;
}

function sabqMicBtn() {
    if (!currentUser) return "";
    const seat = (roomState.mics || []).findIndex(m => m && m.uid === currentUser.uid);
    if (seat === -1) return `<button class="som-ic dim" onclick="sabqMic()" aria-label="اطلع على المايك">${ic("mic")}</button>`;
    const muted = roomState.mics[seat].muted;
    return `<button class="som-ic ${muted ? "off" : "on"}" onclick="sabqMic()" aria-label="${muted ? "شغّل المايك" : "اكتم المايك"}">${ic(muted ? "mic-off" : "mic")}</button>`;
}

function sabqRender() {
    if (typeof gbViewRender === "function" && gbViewRender("sabq", sabqRender)) return;
    const el = document.getElementById("sabqScreen");
    if (!el || !sabqIsOpen) return;
    const s = sabqState;
    if (!s || !s.active) { sabqClose(true); return; }
    /* لا تمسح خانة الكتابة وهو يكتب */
    const inp = document.getElementById("sabqWordIn");
    if (inp && document.activeElement === inp) { sabqDraft = inp.value; }
    const sub = { lobby: "قبل البداية", write: "كتابة الكلمات", guess: "التخمين", over: "النتيجة" }[s.phase] || "";
    const html = `
<div class="som-top">
<button class="som-ic" onclick="sabqClose()" aria-label="رجوع للغرفة">${icf("back")}</button>
<div class="som-title"><b>من سبق لبق</b><span>${escapeHTML(sub)}</span></div>
<div class="som-top-btns">${typeof gbViewBtn === "function" ? gbViewBtn("sabq") : ""}${sabqMicBtn()}<button class="som-ic" onclick="sabqToggleRules()" aria-label="طريقة اللعب">${icf("book")}</button></div>
</div>
<div class="bara-body">${sabqBodyHTML(s)}</div>
<div class="bara-act">${sabqActHTML(s)}</div>
${sabqRulesOpen ? sabqRulesHTML() : ""}`;
    if (html === sabqLastHTML) return;
    const focused = inp && document.activeElement === inp, caret = focused ? inp.selectionStart : 0;
    const sc = el.querySelector(".bara-body"), keep = sc ? sc.scrollTop : 0;
    sabqLastHTML = html;
    el.innerHTML = html;
    const nb = el.querySelector(".bara-body");
    if (nb) nb.scrollTop = keep;
    const ni = document.getElementById("sabqWordIn");
    if (ni && focused) { ni.focus(); try { ni.setSelectionRange(caret, caret); } catch (e) {} }
}
