/* لعبة "آخر الناجين" في الغرفة الصوتية (طلب محمد، 19 ديسمبر 2026). نفس طريقة برا السالفة (js/bara.js):
   - 4 لين 12 لاعب (أحلى من 5). كل لاعب يبدأ بـ 10 نقاط، و 10 جولات.
   - كل جولة: كل لاعب يختار من جواله بالسر: تعاون أو انفراد أو مخاطرة (يراهن من 1 لين 5 من نقاطه).
     الاختيار في najinPicks/<uid> (يقراه صاحبه والمنظم بس، firestore.rules)، وما يتغيّر بعد التأكيد.
   - المنظم يضغط "اكشف": جهازه يقرا الاختيارات ويحسب (najinScore، دالة صافية) ويكتب النتيجة للكل:
     كل واحد يدفع نقطة دخول. محد انفرد ← المتعاونين يتقاسمون الجائزة (10). واحد بس انفرد ← ياخذها كلها.
     أكثر من واحد ← يتصادمون (كل واحد −2) والجائزة للمتعاونين. المخاطرة: رهان إن محد بينفرد (صح ← +ضعف الرهان، غلط ← يخسره).
   - اللي يوصل صفر يطلع. بعد كل جولتين وقت تفاوض بالمايك (دقيقتين، للعرض بس).
   - الفايز آخر واحد باقي، أو أعلى رصيد بعد آخر جولة.
   - ما فيه انتقال تلقائي: البداية والكشف والجولة الجاية بزر المنظم. */

const NAJIN = { MIN_P: 4, MAX_P: 12, START: 10, POT: 10, ENTRY: 1, CLASH: 2, MAX_BET: 5, ROUNDS: 10, TALK_EVERY: 2, TALK_MS: 120000 };
const NAJIN_CH = { coop: "تعاون", solo: "انفراد", risk: "مخاطرة" };

/* ===== القوانين (بدون أي واجهة) ===== */
function najinName(s, uid) { const p = ((s && s.players) || {})[uid]; return p ? p.name : "لاعب"; }
function najinNew(gid, uid, name, now) {
    return { active: true, gid, phase: "lobby", hostUid: uid, hostName: name, pids: [], players: {}, round: 0, maxRounds: NAJIN.ROUNDS,
        picked: [], out: [], res: null, log: [], v: 1, at: now };
}
function najinLog(s, t) { s.log = (s.log || []).concat(t).slice(-8); }
function najinAlive(s) { return (s.pids || []).filter(u => (s.out || []).indexOf(u) === -1); }
function najinBetMax(pts) { return Math.max(0, Math.min(NAJIN.MAX_BET, Math.floor(Number(pts) || 0))); }

/* الحساب: alive (قائمة الباقين) و pts ({uid: نقاط}) و picks ({uid: {c, b}}، اللي ما اختار ما يكون فيها)
   يرجّع {delta: {uid: الفرق}, pts: {uid: الجديد}, picks (المعتمدة), solo, coop, kind} */
function najinScore(alive, pts, picks) {
    const P = {};
    alive.forEach(u => {
        const x = picks && picks[u];
        if (!x || !NAJIN_CH[x.c]) return;
        const b = x.c === "risk" ? Math.max(1, Math.min(najinBetMax(pts[u]), Math.floor(Number(x.b) || 0))) : 0;
        if (x.c === "risk" && najinBetMax(pts[u]) < 1) return;
        P[u] = { c: x.c, b };
    });
    const solos = alive.filter(u => P[u] && P[u].c === "solo"), coops = alive.filter(u => P[u] && P[u].c === "coop");
    const delta = {};
    alive.forEach(u => { delta[u] = -NAJIN.ENTRY; });
    let kind;
    if (solos.length === 1) { kind = "one"; delta[solos[0]] += NAJIN.POT; }
    else {
        kind = solos.length ? "clash" : "none";
        solos.forEach(u => { delta[u] -= NAJIN.CLASH; });
        if (coops.length) { const share = Math.floor(NAJIN.POT / coops.length); coops.forEach(u => { delta[u] += share; }); }
    }
    alive.forEach(u => { if (P[u] && P[u].c === "risk") delta[u] += solos.length ? -P[u].b : 2 * P[u].b; });
    const np = {};
    alive.forEach(u => { np[u] = Math.max(0, (Number(pts[u]) || 0) + delta[u]); delta[u] = np[u] - (Number(pts[u]) || 0); });
    return { delta, pts: np, picks: P, solo: solos.length, coop: coops.length, kind };
}

/* الترتيب: الباقين بالنقاط، وبعدهم اللي طلعوا (آخر واحد طلع أول) */
function najinRanking(s) {
    const alive = najinAlive(s).slice().sort((a, b) => ((s.players[b] || {}).pts || 0) - ((s.players[a] || {}).pts || 0));
    return alive.concat((s.out || []).slice().reverse());
}
function najinWinners(s) {
    const alive = najinAlive(s);
    if (alive.length <= 1) return alive;
    const top = Math.max.apply(null, alive.map(u => (s.players[u] || {}).pts || 0));
    return alive.filter(u => ((s.players[u] || {}).pts || 0) === top);
}

function najinReduce(s0, a, ctx) {
    const now = ctx.now, me = ctx.uid, E = m => ({ err: m });
    if (!a || !a.t) return E("حركة غلط");
    if (a.t === "create") {
        if (!ctx.host) return E("المنظم بس يفتح الطاولة");
        if (s0 && s0.active && s0.phase !== "over") return E("فيه طاولة شغالة");
        return { s: najinNew(String(a.gid), me, String(a.name || "المنظم").slice(0, 30), now) };
    }
    if (!s0 || !s0.active) return E("ما فيه طاولة");
    const s = JSON.parse(JSON.stringify(s0));
    s.pids = s.pids || []; s.players = s.players || {}; s.out = s.out || []; s.picked = s.picked || [];
    if (a.t === "join") {
        if (s.phase !== "lobby") return E("اللعبة بدأت، انتظر الطاولة الجاية");
        if (s.pids.indexOf(me) !== -1) return E("أنت داخل الطاولة");
        if (s.pids.length >= NAJIN.MAX_P) return E("الطاولة مليانة (" + NAJIN.MAX_P + " لاعب)");
        s.pids.push(me);
        s.players[me] = { name: String(a.name || "لاعب").slice(0, 30), av: String(a.av || "").slice(0, 500) };
        return { s };
    }
    if (a.t === "leave") {
        if (s.phase !== "lobby") return E("اللعبة بدأت");
        const who = a.uid && ctx.host ? String(a.uid) : me;
        if (s.pids.indexOf(who) === -1) return E("مو في الطاولة");
        s.pids = s.pids.filter(u => u !== who);
        delete s.players[who];
        return { s };
    }
    if (!ctx.host) return E("للمنظم بس");
    s.v = (s.v || 0) + 1; s.at = now;
    switch (a.t) {
        case "start": {
            if (s.phase !== "lobby") return E("اللعبة بدأت");
            if (s.pids.length < NAJIN.MIN_P) return E("لازم " + NAJIN.MIN_P + " لاعبين على الأقل");
            s.pids.forEach(u => { s.players[u].pts = NAJIN.START; });
            Object.assign(s, { phase: "pick", round: 1, picked: [], out: [], res: null });
            najinLog(s, "الجولة 1: كل واحد يختار بالسر");
            return { s };
        }
        /* مين اختار (بدون وش اختار)، جهاز المنظم يكتبه من najinPicks */
        case "picked": {
            if (s.phase !== "pick" || !Array.isArray(a.list)) return E("مو وقت الاختيار");
            s.picked = najinAlive(s).filter(u => a.list.indexOf(u) !== -1);
            s.v--; s.at = s0.at;
            return { s };
        }
        case "reveal": {
            if (s.phase !== "pick") return E("مو وقت الكشف");
            const alive = najinAlive(s), pts = {};
            alive.forEach(u => { pts[u] = (s.players[u] || {}).pts || 0; });
            const r = najinScore(alive, pts, a.picks || {});
            alive.forEach(u => { s.players[u].pts = r.pts[u]; });
            const gone = alive.filter(u => r.pts[u] <= 0);
            s.out = s.out.concat(gone);
            s.res = { round: s.round, picks: r.picks, delta: r.delta, solo: r.solo, coop: r.coop, kind: r.kind, gone, n: ((s0.res && s0.res.n) || 0) + 1 };
            s.picked = [];
            najinLog(s, "الجولة " + s.round + ": " + (r.kind === "one" ? najinName(s, Object.keys(r.picks).find(u => r.picks[u].c === "solo")) + " انفرد وأخذ الجائزة" : r.kind === "clash" ? r.solo + " انفردوا وتصادموا" : "محد انفرد"));
            if (gone.length) najinLog(s, gone.map(u => najinName(s, u)).join(" و") + " طلع");
            s.phase = najinAlive(s).length <= 1 || s.round >= (s.maxRounds || NAJIN.ROUNDS) ? "over" : "result";
            if (s.phase === "over") najinLog(s, "انتهت اللعبة");
            return { s };
        }
        case "next": {
            if (s.phase !== "result") return E("مو وقت الجولة الجاية");
            s.round += 1; s.phase = "pick"; s.picked = [];
            najinLog(s, "الجولة " + s.round);
            return { s };
        }
        case "end": {
            if (s.phase === "lobby") { s.active = false; return { s }; }
            s.phase = "over"; s.picked = [];
            najinLog(s, "انتهت اللعبة");
            return { s };
        }
        case "close": { s.active = false; return { s }; }
    }
    return E("حركة غلط");
}

/* ===== الاتصال ===== */
let najinState = null, najinUnsub = null, najinIsOpen = false, najinRulesOpen = false, najinLastHTML = "";
let najinMyPick = null, najinMyUnsub = null, najinPicksUnsub = null, najinPickDocs = {};
let najinSel = "", najinBet = 1, najinBusy = false, najinTalkTimer = null;

function najinRef() { return firebaseDB.collection("room").doc("main").collection("games").doc("najin"); }
function najinPickRef(uid) { return firebaseDB.collection("najinPicks").doc(uid); }
function najinNow() { return typeof bcNow === "function" ? bcNow() : Date.now(); }
function najinMe() { const v = typeof gbViewMe === "function" ? gbViewMe("najin") : null; return v !== null ? v : currentUser ? currentUser.uid : ""; }
function najinMyName() {
    return (currentUserDocData && currentUserDocData.name) || (currentUser && (currentUser.displayName || String(currentUser.email || "").split("@")[0])) || "لاعب";
}
function najinActiveGame() { return !!(najinState && najinState.active); }

async function najinDo(a, quiet, as) {
    if (!firebaseDB || !currentUser) { roomToast("سجّل دخولك أول", "lock"); return null; }
    const ref = najinRef();
    try {
        const out = await firebaseDB.runTransaction(async tx => {
            const snap = await tx.get(ref);
            const r = najinReduce(snap.exists ? snap.data() : null, a, { uid: as || currentUser.uid, now: najinNow(), host: !!isAdmin });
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

function najinSfx(id, v, delay) { if (typeof baraSfx === "function" && (najinIsOpen || roomScreenOpen)) { if (typeof baraLoadSfx === "function") baraLoadSfx(); baraSfx(id, v, delay); } }
function najinSoundFor(prev, s) {
    const me = najinMe();
    if (!prev || !prev.active || !s || !s.active || prev.gid !== s.gid) return;
    if (s.phase === "lobby" && (s.pids || []).length > (prev.pids || []).length) najinSfx("tick", 0.6);
    if (s.phase === "pick" && prev.phase !== "pick") najinSfx("start_q");
    if (s.phase === "pick" && (s.picked || []).length > (prev.picked || []).length) najinSfx("tick", 0.6);
    if (s.res && (!prev.res || prev.res.n !== s.res.n)) {
        najinSfx("whoosh"); najinSfx("reveal", 1, 0.15);
        const d = (s.res.delta || {})[me];
        if (typeof d === "number") najinSfx(d > 0 ? "correct" : "wrong", 0.9, 0.6);
        if ((s.res.gone || []).length) najinSfx("slam", 1, 0.9);
    }
    if (s.phase === "over" && prev.phase !== "over") { najinSfx("match_end", 1, 1.2); najinSfx("applause", 0.8, 1.6); }
}

function najinWatch(on) {
    if (on && !najinUnsub && firebaseDB) {
        najinUnsub = najinRef().onSnapshot(doc => najinOnSnap(doc.exists ? doc.data() : null), () => {});
    } else if (!on) {
        if (najinUnsub) { najinUnsub(); najinUnsub = null; }
        najinListenMine(false); najinListenAll(false);
        najinClose(true);
    }
}

function najinOnSnap(s) {
    const prev = najinState;
    najinState = s;
    const me = najinMe(), act = !!(s && s.active);
    const pPhase = prev && prev.active ? prev.phase : "", nPhase = act ? s.phase : "";
    if (act && !(prev && prev.active) && s.phase === "lobby" && me !== s.hostUid && roomScreenOpen) roomToast("طاولة آخر الناجين فتحت، ادخل وانضم", "users");
    if (act && pPhase === "lobby" && nPhase === "pick" && (s.pids || []).indexOf(me) !== -1 && roomScreenOpen && !najinIsOpen) najinOpen();
    najinSoundFor(prev, s);
    if (act && (!prev || prev.round !== s.round || prev.gid !== s.gid)) { najinSel = ""; najinBet = 1; }
    if (!act && najinIsOpen) najinClose(true);
    if (pPhase !== nPhase || (prev && s && (prev.pids || []).length !== (s.pids || []).length)) {
        if (typeof renderRoomUI === "function") renderRoomUI();
    }
    najinListenMine(act && (s.pids || []).indexOf(me) !== -1 && s.phase !== "lobby");
    najinListenAll(act && isAdmin && s.phase === "pick");
    najinTalkTick();
    najinRender();
}

/* اختياري أنا (القواعد: أنا والمنظم بس نقراه) */
function najinListenMine(on) {
    if (on && !najinMyUnsub && firebaseDB && currentUser) {
        najinMyUnsub = najinPickRef(currentUser.uid).onSnapshot(d => { najinMyPick = d.exists ? d.data() : null; najinRender(); }, () => {});
    } else if (!on && najinMyUnsub) { najinMyUnsub(); najinMyUnsub = null; najinMyPick = null; }
}
function najinMyCur(s) {
    const p = najinMyPick;
    return p && s && p.gid === s.gid && p.round === s.round ? p : null;
}
/* المنظم: اختيارات الكل، ومنها "مين اختار" (بدون وش اختار) في الوثيقة العامة */
function najinListenAll(on) {
    if (on && !najinPicksUnsub && firebaseDB) {
        const gid = najinState.gid;
        najinPicksUnsub = firebaseDB.collection("najinPicks").where("gid", "==", gid).onSnapshot(snap => {
            najinPickDocs = {};
            snap.forEach(d => { najinPickDocs[d.id] = d.data(); });
            najinSyncPicked();
        }, () => {});
    } else if (!on && najinPicksUnsub) { najinPicksUnsub(); najinPicksUnsub = null; najinPickDocs = {}; }
    if (on) najinSyncPicked();
}
function najinSyncPicked() {
    const cur = najinState;
    if (!isAdmin || !cur || !cur.active || cur.phase !== "pick") return;
    const list = najinAlive(cur).filter(u => { const d = najinPickDocs[u]; return d && d.gid === cur.gid && d.round === cur.round; });
    if (JSON.stringify(list) !== JSON.stringify(cur.picked || [])) najinDo({ t: "picked", list }, true);
}

/* ===== حركات المنظم ===== */
async function najinCreate() {
    if (!isAdmin || !currentUser) return roomToast("المنظم بس يفتح الطاولة", "lock");
    if (najinActiveGame() && najinState.phase !== "over") return najinOpen();
    const gid = "n" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    const r = await najinDo({ t: "create", gid, name: najinMyName() });
    if (r && r.s) { najinState = r.s; najinOpen(); }
}
function najinHostStart() { najinDo({ t: "start" }); }
async function najinHostReveal() {
    const s = najinState;
    if (!isAdmin || !s || s.phase !== "pick" || najinBusy) return;
    const alive = najinAlive(s), missing = alive.filter(u => (s.picked || []).indexOf(u) === -1);
    if (missing.length && !await uiConfirm(missing.map(u => najinName(s, u)).join(" و") + " ما اختار. تكشف الحين؟ (يدفع نقطة الدخول بس)", { ok: "اكشف", danger: false })) return;
    najinBusy = true; najinRender();
    try {
        /* الاختيارات من القاعدة نفسها لحظة الكشف */
        const snap = await firebaseDB.collection("najinPicks").where("gid", "==", s.gid).get();
        const picks = {};
        snap.forEach(d => { const v = d.data(); if (v.gid === s.gid && v.round === s.round && alive.indexOf(d.id) !== -1) picks[d.id] = { c: v.c, b: v.b || 0 }; });
        await najinDo({ t: "reveal", picks });
    } catch (e) { roomToast("ما قدرت أكشف: " + e.message, "alert"); }
    finally { najinBusy = false; najinRender(); }
}
function najinHostNext() { najinDo({ t: "next" }); }
async function najinKick(uid) { if (await uiConfirm("تطلّع " + najinName(najinState, uid) + " من الطاولة؟")) najinDo({ t: "leave", uid }); }
async function najinEnd() { if (await uiConfirm("تنهي اللعبة الحين؟ الفايز أعلى رصيد")) najinDo({ t: "end" }); }
async function najinCloseTable() { if (await uiConfirm("تسكّر الطاولة؟")) najinDo({ t: "close" }); }
async function najinNewTable() { const r = await najinDo({ t: "close" }, true); if (r && r.s) { najinState = r.s; await najinCreate(); } }

/* ===== حركات اللاعبين ===== */
function najinJoin() { najinDo({ t: "join", name: najinMyName(), av: (currentUserDocData && currentUserDocData.photoURL) || "" }); }
function najinLeave() { najinDo({ t: "leave" }); }
function najinChoose(c) { najinSel = najinSel === c ? "" : c; najinRender(); }
function najinBetStep(d) {
    const s = najinState, me = najinMe(), mx = najinBetMax(((s && s.players[me]) || {}).pts);
    najinBet = Math.max(1, Math.min(mx, najinBet + d)); najinRender();
}
async function najinConfirm() {
    const s = najinState, me = najinMe();
    if (!s || s.phase !== "pick" || !najinSel || najinBusy || najinMyCur(s)) return;
    if (najinAlive(s).indexOf(me) === -1) return;
    const pts = (s.players[me] || {}).pts || 0;
    const b = najinSel === "risk" ? Math.max(1, Math.min(najinBetMax(pts), najinBet)) : 0;
    if (najinSel === "risk" && najinBetMax(pts) < 1) return roomToast("ما عندك نقاط تراهن فيها", "alert");
    najinBusy = true; najinRender();
    try {
        await najinPickRef(me).set({ gid: s.gid, round: s.round, c: najinSel, b });
        najinMyPick = { gid: s.gid, round: s.round, c: najinSel, b };
        najinSfx("tick");
    } catch (e) { roomToast("ما وصل اختيارك، جرّب مرة ثانية", "alert"); }
    finally { najinBusy = false; najinRender(); }
}
function najinMic() { if (typeof baraMic === "function") baraMic(); }

/* ===== الواجهة (نفس شكل برا السالفة: css/bara.css و css/najin.css) ===== */
function najinOpen() {
    if (!najinActiveGame()) return;
    let el = document.getElementById("najinScreen");
    if (!el) {
        el = document.createElement("div");
        el.id = "najinScreen";
        el.className = "bara-screen najin-screen";
        el.setAttribute("role", "dialog");
        el.setAttribute("aria-label", "آخر الناجين");
        document.body.appendChild(el);
    }
    if (!najinIsOpen) { try { window.history.pushState({ roomOpen: true, najinOpen: true }, ""); } catch (e) {} }
    najinIsOpen = true; najinLastHTML = "";
    el.classList.add("open");
    document.body.classList.add("bara-open");
    if (typeof baraUnlockAudio === "function") baraUnlockAudio();
    if (typeof baraLoadSfx === "function") baraLoadSfx();
    najinTalkTick();
    najinRender();
}
function najinClose(fromPop) {
    if (!fromPop && najinIsOpen && window.history.state && window.history.state.najinOpen) { window.history.back(); return; }
    najinIsOpen = false; najinRulesOpen = false; najinLastHTML = "";
    const el = document.getElementById("najinScreen");
    if (el) { el.classList.remove("open"); el.innerHTML = ""; }
    if (!(typeof baraIsOpen !== "undefined" && baraIsOpen) && !(typeof sabqIsOpen !== "undefined" && sabqIsOpen)) document.body.classList.remove("bara-open");
}
function najinToggleRules() { najinRulesOpen = !najinRulesOpen; najinRender(); }

/* وقت التفاوض بعد كل جولتين: عدّاد للعرض بس، والمنظم يضغط الجولة الجاية متى ما بغى */
function najinTalkLeft(s) {
    if (!s || s.phase !== "result" || !s.res || s.res.round % NAJIN.TALK_EVERY !== 0) return -1;
    return Math.max(0, NAJIN.TALK_MS - (najinNow() - (s.at || 0)));
}
function najinTalkTick() {
    const left = najinTalkLeft(najinState);
    if (left > 0 && najinIsOpen && !najinTalkTimer) najinTalkTimer = setInterval(() => {
        if (najinTalkLeft(najinState) <= 0 || !najinIsOpen) { clearInterval(najinTalkTimer); najinTalkTimer = null; }
        najinRender();
    }, 1000);
}

function najinRoomPill() {
    const s = najinState;
    if (!s || !s.active || !roomState.isLive) return "";
    const t = s.phase === "lobby" ? "مفتوحة للانضمام (" + s.pids.length + "/" + NAJIN.MAX_P + ")" : s.phase === "over" ? "انتهت، شوف الفايز" : "الجولة " + s.round + " · باقي " + najinAlive(s).length;
    return `<button class="som-pill bara-pill najin-pill" onclick="najinOpen()"><span class="som-pill-dot"></span><span class="som-pill-t"><b>آخر الناجين</b> · ${escapeHTML(t)}</span><span class="som-pill-go">افتح ${ic("chevron-right")}</span></button>`;
}

function najinAv(s, uid) {
    const p = s.players[uid] || {};
    const url = p.av || getPlayerAvatar(p.name || "?").url;
    return `<img class="bara-av" src="${safeSrc(cdnThumb(url))}" alt="" loading="lazy">`;
}
function najinChipHTML(c) { return `<span class="najin-chip ${c}">${NAJIN_CH[c] || "ما اختار"}</span>`; }
function najinDeltaHTML(d) { return `<span class="najin-d ${d > 0 ? "up" : d < 0 ? "down" : ""}">\u2066${d > 0 ? "+" : ""}${d}\u2069</span>`; }

/* لوحة المنافسة */
function najinBoardHTML(s, opts) {
    opts = opts || {};
    const me = najinMe(), list = s.phase === "lobby" ? s.pids : najinRanking(s);
    if (!list.length) return `<div class="bara-empty">${ic("users")} ما أحد انضم للحين</div>`;
    const res = s.res, wins = s.phase === "over" ? najinWinners(s) : [];
    return `<div class="najin-board">${list.map((u, i) => {
        const p = s.players[u] || {}, out = (s.out || []).indexOf(u) !== -1, cls = ["najin-row"];
        if (u === me) cls.push("me");
        if (out) cls.push("out");
        if (wins.indexOf(u) !== -1) cls.push("win");
        let tail = "";
        if (s.phase === "lobby") {
            tail = u === s.hostUid ? `<span class="bara-tag">المنظم</span>` : "";
            if (isAdmin && u !== me) tail += `<button class="bara-x" onclick="najinKick(${jsArg(u)})" aria-label="طلّع ${escapeHTML(p.name || "")}">${ic("x")}</button>`;
        } else {
            if (opts.reveal && res && (u in (res.delta || {}))) {
                const pk = (res.picks || {})[u];
                tail += najinChipHTML(pk ? pk.c : "") + (pk && pk.c === "risk" ? `<small class="najin-bet">رهان ${pk.b}</small>` : "") + najinDeltaHTML(res.delta[u]);
            } else if (s.phase === "pick" && !out) {
                tail += (s.picked || []).indexOf(u) !== -1 ? `<span class="bara-done" aria-label="اختار">${ic("check")}</span>` : `<span class="bara-tag">يفكّر...</span>`;
            } else if (out) tail += `<span class="bara-tag">طلع</span>`;
            tail += `<b class="najin-pts">${p.pts || 0}</b>`;
        }
        const rank = s.phase === "lobby" ? "" : `<span class="najin-rank">${out ? "—" : i + 1}</span>`;
        return `<div class="${cls.join(" ")}">${rank}${najinAv(s, u)}<span class="najin-nm">${escapeHTML(p.name || "لاعب")}</span>${tail}</div>`;
    }).join("")}</div>`;
}

function najinPickHTML(s) {
    const me = najinMe(), alive = najinAlive(s), playing = alive.indexOf(me) !== -1, mine = najinMyCur(s);
    const pts = ((s.players[me] || {}).pts) || 0, mx = najinBetMax(pts);
    let h = `<div class="bara-panel"><div class="bara-p-t">الجولة ${s.round} من ${s.maxRounds || NAJIN.ROUNDS}</div>
<div class="bara-p-s">الجائزة ${NAJIN.POT} · الدخول ${NAJIN.ENTRY} · اختار ${(s.picked || []).length} من ${alive.length}</div></div>`;
    if (playing && mine) {
        h += `<div class="bara-panel word"><div class="bara-p-k">اختيارك (ما يتغيّر)</div><div class="bara-word">${NAJIN_CH[mine.c]}${mine.c === "risk" ? " · " + mine.b : ""}</div><div class="bara-p-s">ننتظر الباقين... ولا تقول لأحد</div></div>`;
    } else if (playing) {
        const card = (c, icn, t, d) => `<button class="najin-opt ${c}${najinSel === c ? " on" : ""}" onclick="najinChoose('${c}')" ${c === "risk" && mx < 1 ? "disabled" : ""}>${icf(icn)}<b>${t}</b><small>${d}</small></button>`;
        h += `<div class="najin-opts">
${card("coop", "users", "تعاون", "نتقاسم الجائزة")}
${card("solo", "crown", "انفراد", "أبيها لي بروحي")}
${card("risk", "dice", "مخاطرة", "أراهن إن محد بينفرد")}
</div>`;
        if (najinSel === "risk") h += `<div class="najin-betbox"><span>رهانك</span><button class="som-ic" onclick="najinBetStep(-1)" aria-label="أقل" ${najinBet <= 1 ? "disabled" : ""}>−</button><b>${Math.min(najinBet, mx)}</b><button class="som-ic" onclick="najinBetStep(1)" aria-label="أكثر" ${najinBet >= mx ? "disabled" : ""}>+</button><small>تكسب \u2066+${2 * Math.min(najinBet, mx)}\u2069 أو تخسر ${Math.min(najinBet, mx)}</small></div>`;
    } else if ((s.pids || []).indexOf(me) !== -1) h += `<div class="som-note">طلعت من المنافسة، تابع الباقين</div>`;
    return h + `<div class="bara-sec">لوحة المنافسة</div>` + najinBoardHTML(s);
}

function najinSummary(s) {
    const r = s.res;
    if (!r) return "";
    const solo = Object.keys(r.picks || {}).filter(u => r.picks[u].c === "solo");
    let t, cls;
    if (r.kind === "one") { t = `<b>${escapeHTML(najinName(s, solo[0]))}</b> انفرد لحاله وأخذ الجائزة كاملة`; cls = "solo"; }
    else if (r.kind === "clash") { t = `${solo.length} انفردوا وتصادموا (كل واحد −${NAJIN.CLASH})${r.coop ? "، والجائزة للمتعاونين" : ""}`; cls = "clash"; }
    else { t = r.coop ? "محد انفرد! المتعاونين تقاسموا الجائزة" : "محد انفرد، بس محد تعاون بعد"; cls = "coop"; }
    if ((r.gone || []).length) t += ` · طلع: ${r.gone.map(u => escapeHTML(najinName(s, u))).join(" و")}`;
    return `<div class="najin-sum ${cls}">${t}</div>`;
}

function najinResultHTML(s) {
    const left = najinTalkLeft(s);
    let h = `<div class="bara-panel"><div class="bara-p-t">نتيجة الجولة ${s.res ? s.res.round : s.round}</div><div class="bara-p-s">باقي ${najinAlive(s).length} لاعبين · ${(s.maxRounds || NAJIN.ROUNDS) - s.round} جولات</div></div>`;
    h += najinSummary(s);
    if (left >= 0) {
        const m = Math.floor(left / 60000), sec = Math.floor(left / 1000) % 60;
        h += `<div class="najin-talk">${icf("mic")}<span><b>وقت التفاوض</b> اتفقوا بالمايك... والوعد مو ملزم!</span><b class="najin-clock">${left > 0 ? m + ":" + String(sec).padStart(2, "0") : "خلص"}</b></div>`;
    }
    return h + najinBoardHTML(s, { reveal: true });
}

function najinOverHTML(s) {
    const w = najinWinners(s);
    return `<div class="bara-panel word"><div class="bara-p-k">انتهت اللعبة</div><div class="bara-word">${w.map(u => escapeHTML(najinName(s, u))).join(" و")}</div><div class="bara-p-s">${najinAlive(s).length <= 1 ? "آخر الناجين" : "أعلى رصيد بعد آخر جولة"}</div></div>
${najinSummary(s)}<div class="bara-sec">الترتيب النهائي</div>${najinBoardHTML(s, { reveal: !!s.res && s.res.round === s.round })}`;
}

function najinBodyHTML(s) {
    if (s.phase === "lobby") return `<div class="bara-panel"><div class="bara-p-t">طاولة جديدة</div><div class="bara-p-s">${s.pids.length} من ${NAJIN.MAX_P} · لازم ${NAJIN.MIN_P} على الأقل، وأحلى من 5</div></div>${najinBoardHTML(s)}`;
    if (s.phase === "pick") return najinPickHTML(s);
    if (s.phase === "result") return najinResultHTML(s);
    return najinOverHTML(s);
}

function najinActHTML(s) {
    const me = najinMe(), playing = s.pids.indexOf(me) !== -1;
    let h = "";
    if (s.phase === "lobby") {
        if (!currentUser) h = `<div class="som-note">سجّل دخولك عشان تلعب</div>`;
        else if (playing) h = `<button class="som-b ghost" onclick="najinLeave()">طلّعني من الطاولة</button>`;
        else h = `<button class="som-b gold" onclick="najinJoin()" ${s.pids.length >= NAJIN.MAX_P ? "disabled" : ""}>${ic("plus")} انضم للطاولة</button>`;
    }
    if (s.phase === "pick" && najinAlive(s).indexOf(me) !== -1 && !najinMyCur(s)) {
        h += `<button class="som-b gold" onclick="najinConfirm()" ${najinSel && !najinBusy ? "" : "disabled"}>${ic("check")} ${najinSel ? "أكّد: " + NAJIN_CH[najinSel] + (najinSel === "risk" ? " بـ " + najinBet : "") : "اختار قرارك"}</button>`;
    }
    if (isAdmin) {
        if (s.phase === "lobby" && typeof gbLobbyHTML === "function") h += gbLobbyHTML("najin", s);
        if (s.phase === "lobby") h += `<button class="som-b brand" onclick="najinHostStart()" ${s.pids.length >= NAJIN.MIN_P ? "" : "disabled"}>${ic("rocket")} ابدأ اللعبة (${s.pids.length} لاعبين)</button>`;
        else if (s.phase === "pick") {
            const all = najinAlive(s).every(u => (s.picked || []).indexOf(u) !== -1);
            h += `<button class="som-b brand" onclick="najinHostReveal()" ${najinBusy ? "disabled" : ""}>${ic("eye")} ${najinBusy ? "لحظة..." : all ? "اكشف القرارات" : "اكشف (فيه ناس ما اختاروا)"}</button>`;
        } else if (s.phase === "result") h += `<button class="som-b brand" onclick="najinHostNext()">${ic("chevron-right")} الجولة ${s.round + 1}</button>`;
        let b = "";
        if (s.phase === "pick" || s.phase === "result") b += `<button onclick="najinEnd()">${ic("power")} إنهاء اللعبة</button>`;
        else if (s.phase === "over") b += `<button onclick="najinNewTable()">${ic("plus")} طاولة جديدة</button><button onclick="najinCloseTable()">${ic("x")} سكّر الطاولة</button>`;
        else b += `<button onclick="najinCloseTable()">${ic("x")} إلغاء الطاولة</button>`;
        h += `<div class="som-host">${b}</div>`;
    }
    return h;
}

function najinRulesHTML() {
    return `<div class="som-rules" role="document" onclick="if(event.target===this)najinToggleRules()">
<div class="som-rules-in">
<div class="som-rules-h"><b>طريقة اللعب</b><button class="som-ic" onclick="najinToggleRules()" aria-label="سكّر">${ic("x")}</button></div>
<ol>
<li>كل لاعب يبدأ بـ <b>${NAJIN.START} نقاط</b>، وكل جولة يدفع <b>نقطة دخول</b>، والجائزة <b>${NAJIN.POT}</b>.</li>
<li>كل واحد يختار بالسر: <b>تعاون</b> أو <b>انفراد</b> أو <b>مخاطرة</b>، وما يتغيّر بعد التأكيد.</li>
<li><b>محد انفرد:</b> المتعاونين يتقاسمون الجائزة. <b>واحد بس انفرد:</b> ياخذها كلها والمتعاونين ولا شي. <b>أكثر من واحد:</b> يتصادمون، كل واحد −${NAJIN.CLASH}، والجائزة للمتعاونين.</li>
<li><b>المخاطرة:</b> تراهن (1 لين ${NAJIN.MAX_BET}) إن محد بينفرد. صح ← تكسب ضعف رهانك، غلط ← تخسره.</li>
<li>بعد كل جولتين: وقت تفاوض بالمايك. اتفقوا ووعدوا... والوعد مو ملزم!</li>
<li>اللي يوصل صفر يطلع. الفايز آخر واحد باقي، أو أعلى رصيد بعد ${NAJIN.ROUNDS} جولات.</li>
</ol>
<p>لا تثق بأحد.. الكل ينافسك!</p>
</div></div>`;
}

function najinMicBtn() {
    if (!currentUser) return "";
    const seat = (roomState.mics || []).findIndex(m => m && m.uid === currentUser.uid);
    if (seat === -1) return `<button class="som-ic dim" onclick="najinMic()" aria-label="اطلع على المايك">${ic("mic")}</button>`;
    const muted = roomState.mics[seat].muted;
    return `<button class="som-ic ${muted ? "off" : "on"}" onclick="najinMic()" aria-label="${muted ? "شغّل المايك" : "اكتم المايك"}">${ic(muted ? "mic-off" : "mic")}</button>`;
}

function najinRender() {
    if (typeof gbViewRender === "function" && gbViewRender("najin", najinRender)) return;
    const el = document.getElementById("najinScreen");
    if (!el || !najinIsOpen) return;
    const s = najinState;
    if (!s || !s.active) { najinClose(true); return; }
    const sub = { lobby: "قبل البداية", pick: "القرارات السرية", result: "الكشف", over: "النتيجة" }[s.phase] || "";
    const html = `
<div class="som-top">
<button class="som-ic" onclick="najinClose()" aria-label="رجوع للغرفة">${icf("back")}</button>
<div class="som-title"><b>آخر الناجين</b><span>${escapeHTML(sub)}</span></div>
<div class="som-top-btns">${typeof gbViewBtn === "function" ? gbViewBtn("najin") : ""}${najinMicBtn()}<button class="som-ic" onclick="najinToggleRules()" aria-label="طريقة اللعب">${icf("book")}</button></div>
</div>
<div class="bara-body">${najinBodyHTML(s)}</div>
<div class="bara-act">${najinActHTML(s)}</div>
${najinRulesOpen ? najinRulesHTML() : ""}`;
    if (html === najinLastHTML) return;
    const sc = el.querySelector(".bara-body"), keep = sc ? sc.scrollTop : 0;
    najinLastHTML = html;
    el.innerHTML = html;
    const nb = el.querySelector(".bara-body");
    if (nb) nb.scrollTop = keep;
}

if (typeof module !== "undefined") module.exports = { NAJIN, najinScore, najinReduce, najinAlive, najinWinners, najinRanking };
