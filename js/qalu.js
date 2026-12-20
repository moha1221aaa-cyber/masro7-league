/* لعبة «وش قالوا؟» في الغرفة الصوتية (19 ديسمبر 2026، طلب محمد: لعبة تخمين أشهر الأجوبة، باسمنا وشكلنا، والأجوبة من الذكاء الاصطناعي):
   - فريقين (الأزرق b والأحمر r) يختارهم اللاعب في الردهة. 5 جولات (المنظم يغيّرها)، والأخيرة نقاطها ×2.
   - الأسئلة «اذكر...» وأجوبتها بنسب (كم واحد من 100 قالها) من /ai task survey (المنظم بس، واحتياط lib/qalu-bank.js)،
     وتنحفظ في liveSecrets/qalu_<gid> (المنظم بس يقراها). في وثيقة اللعبة: السؤال وعدد الأجوبة واللي انكشف بس.
   - المواجهة (face): لاعب من كل فريق بالدور، يضغطون الجرس (bz، القواعد qaluBuzz)، ويقولون الجواب بالمايك،
     والمنظم يكشف الجواب اللي قالوه أو ❌، وبعدها يختار الفريق اللي يلعب.
   - اللعب (play): الفريق يجاوب بالدور، كل جواب موجود ينكشف ونقاطه تنضاف للصندوق، و3 ❌ ← السرقة.
   - السرقة (steal): الفريق الثاني يتشاور (يسمع نفسه بس) ويعطي جواب واحد: موجود ← ياخذ الصندوق، مو موجود ← الصندوق للأول.
   - ما فيه وقت ولا انتقال تلقائي: كل خطوة بزر المنظم. */

const QALU = { MAX_P: 12, ROUNDS: 5, STRIKES: 3 };
const QALU_T = { b: "الأزرق", r: "الأحمر" };

/* ===== القوانين ===== */
function qaluOther(t) { return t === "b" ? "r" : "b"; }
function qaluName(s, uid) { const p = ((s && s.players) || {})[uid]; return p ? p.name : "لاعب"; }
function qaluTeam(s, t) { return (s.pids || []).filter(u => ((s.players || {})[u] || {}).t === t); }
function qaluNew(gid, uid, name, now) {
    return { active: true, gid, phase: "lobby", hostUid: uid, hostName: name, pids: [], players: {}, round: 0, maxRounds: QALU.ROUNDS,
        score: { b: 0, r: 0 }, q: "", n: 0, qi: 0, qok: 0, shown: {}, bank: 0, mult: 1, ctrl: "", strikes: 0, fx: 0, xAt: 0,
        face: { b: "", r: "" }, bz: "", turn: 0, res: null, win: "", log: [], v: 1, at: now };
}
function qaluLog(s, t) { s.log = (s.log || []).concat(t).slice(-8); }
function qaluShownN(s) { return Object.keys(s.shown || {}).length; }
/* لاعب المواجهة من كل فريق بالدور حسب رقم الجولة */
function qaluFaceOf(s, t) { const list = qaluTeam(s, t); return list.length ? list[(Math.max(1, s.round) - 1) % list.length] : ""; }
/* اللي عليه الدور في فريق اللعب */
function qaluTurnOf(s) { const list = qaluTeam(s, s.ctrl); return list.length ? list[(s.turn || 0) % list.length] : ""; }
function qaluRoundStart(s, q, n) {
    Object.assign(s, { q: String(q || "").slice(0, 120), n: Math.max(1, Math.min(8, Number(n) || 0)), shown: {}, bank: 0, ctrl: "", strikes: 0, fx: 0, xAt: 0, bz: "", turn: 0, res: null,
        mult: s.round >= (s.maxRounds || QALU.ROUNDS) ? 2 : 1, phase: "face" });
    s.face = { b: qaluFaceOf(s, "b"), r: qaluFaceOf(s, "r") };
}
function qaluAward(s, t, why) {
    const pts = s.bank || 0;
    s.score[t] = (s.score[t] || 0) + pts;
    s.res = { t, pts, why, round: s.round, n: ((s.res && s.res.n) || 0) + 1 };
    s.phase = "done";
    qaluLog(s, "الجولة " + s.round + ": " + QALU_T[t] + " \u2066+" + pts + "\u2069");
}

function qaluReduce(s0, a, ctx) {
    const now = ctx.now, me = ctx.uid, E = m => ({ err: m });
    if (!a || !a.t) return E("حركة غلط");
    if (a.t === "create") {
        if (!ctx.host) return E("المنظم بس يفتح الطاولة");
        if (s0 && s0.active && s0.phase !== "over") return E("فيه طاولة شغالة");
        return { s: qaluNew(String(a.gid), me, String(a.name || "المنظم").slice(0, 30), now) };
    }
    if (!s0 || !s0.active) return E("ما فيه طاولة");
    const s = JSON.parse(JSON.stringify(s0));
    s.pids = s.pids || []; s.players = s.players || {}; s.shown = s.shown || {}; s.score = s.score || { b: 0, r: 0 }; s.face = s.face || { b: "", r: "" };
    if (a.t === "join" || a.t === "team") {
        if (s.phase !== "lobby") return E("اللعبة بدأت، انتظر الطاولة الجاية");
        const t = a.team === "r" ? "r" : "b";
        if (a.t === "join") {
            if (s.pids.indexOf(me) !== -1) return E("أنت داخل الطاولة");
            if (s.pids.length >= QALU.MAX_P) return E("الطاولة مليانة (" + QALU.MAX_P + " لاعب)");
            s.pids.push(me);
            s.players[me] = { name: String(a.name || "لاعب").slice(0, 30), av: String(a.av || "").slice(0, 500), t };
        } else {
            if (s.pids.indexOf(me) === -1) return E("مو في الطاولة");
            s.players[me].t = t;
        }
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
    /* الجرس: لاعب المواجهة بس، وأول واحد ينحسب */
    if (a.t === "buzz") {
        if (s.phase !== "face") return E("مو وقت الجرس");
        if (s.face.b !== me && s.face.r !== me) return E("مو دورك في المواجهة");
        if (s.bz) return E("سبقك " + qaluName(s, s.bz));
        s.bz = me;
        return { s };
    }
    if (!ctx.host) return E("للمنظم بس");
    s.v = (s.v || 0) + 1; s.at = now;
    switch (a.t) {
        case "rounds": {
            if (s.phase !== "lobby") return E("اللعبة بدأت");
            const want = a.d ? (s.maxRounds || QALU.ROUNDS) + Math.sign(Number(a.d) || 0) : Number(a.n) || QALU.ROUNDS;
            s.maxRounds = Math.max(1, Math.min(10, Math.round(want)));
            return { s };
        }
        case "qok": { s.qok = Math.max(0, Number(a.n) || 0); s.v--; s.at = s0.at; return { s }; }
        case "start": {
            if (s.phase !== "lobby") return E("اللعبة بدأت");
            if (!qaluTeam(s, "b").length || !qaluTeam(s, "r").length) return E("لازم كل فريق فيه لاعب على الأقل");
            if (!a.q || !a.n) return E("الأسئلة ما جهزت");
            s.round = 1; s.qi = Number(a.qi) || 0; s.score = { b: 0, r: 0 }; s.win = "";
            qaluRoundStart(s, a.q, a.n);
            qaluLog(s, "الجولة 1");
            return { s };
        }
        /* سؤال غيره: قبل ما ينكشف أي جواب */
        case "swap": {
            if (s.phase !== "face" || qaluShownN(s) || !a.q || !a.n) return E("ما تقدر تغيّر السؤال الحين");
            s.qi = Number(a.qi) || 0;
            const r = s.round;
            qaluRoundStart(s, a.q, a.n);
            s.round = r;
            return { s };
        }
        case "reveal": {
            if (["face", "play", "steal"].indexOf(s.phase) === -1) return E("مو وقت الكشف");
            const i = Math.floor(Number(a.i));
            if (!(i >= 0 && i < s.n) || s.shown[i]) return E("الجواب مكشوف");
            const n = Math.max(0, Math.round(Number(a.n) || 0));
            s.shown[i] = { t: String(a.text || "").slice(0, 30), n };
            s.bank = (s.bank || 0) + n * (s.mult || 1);
            if (s.phase === "steal") { qaluAward(s, qaluOther(s.ctrl), "steal"); return { s }; }
            if (s.phase === "play") {
                s.turn = (s.turn || 0) + 1;
                if (qaluShownN(s) >= s.n) qaluAward(s, s.ctrl, "all");
            }
            return { s };
        }
        case "strike": {
            if (s.phase === "face") { s.fx = (s.fx || 0) + 1; s.xAt = now; return { s }; }
            if (s.phase === "play") {
                s.strikes = (s.strikes || 0) + 1; s.turn = (s.turn || 0) + 1; s.xAt = now;
                if (s.strikes >= QALU.STRIKES) { s.phase = "steal"; qaluLog(s, QALU_T[qaluOther(s.ctrl)] + " يحاول يسرق"); }
                return { s };
            }
            if (s.phase === "steal") { s.xAt = now; qaluAward(s, s.ctrl, "kept"); return { s }; }
            return E("مو وقته");
        }
        case "ctrl": {
            if (s.phase !== "face") return E("مو وقت المواجهة");
            const t = a.team === "r" ? "r" : "b";
            s.ctrl = t; s.turn = 0; s.strikes = 0; s.phase = "play";
            if (qaluShownN(s) >= s.n) { qaluAward(s, t, "all"); return { s }; }
            qaluLog(s, QALU_T[t] + " يلعب");
            return { s };
        }
        /* بعد النتيجة: الأجوبة الباقية تنكشف بدون نقاط */
        case "rest": {
            if (s.phase !== "done" || !Array.isArray(a.all)) return E("مو وقته");
            a.all.slice(0, s.n).forEach((x, i) => { if (!s.shown[i] && x) s.shown[i] = { t: String(x.t || "").slice(0, 30), n: Math.max(0, Math.round(Number(x.n) || 0)), late: true }; });
            return { s };
        }
        case "next": {
            if (s.phase !== "done") return E("مو وقت الجولة الجاية");
            if (s.round >= (s.maxRounds || QALU.ROUNDS)) {
                s.phase = "over";
                s.win = s.score.b > s.score.r ? "b" : s.score.r > s.score.b ? "r" : "tie";
                qaluLog(s, s.win === "tie" ? "انتهت تعادل" : "فاز " + QALU_T[s.win]);
                return { s };
            }
            if (!a.q || !a.n) return E("ما فيه سؤال جاهز");
            s.round += 1; s.qi = Number(a.qi) || 0;
            qaluRoundStart(s, a.q, a.n);
            qaluLog(s, "الجولة " + s.round + (s.mult > 1 ? " (النقاط ×" + s.mult + ")" : ""));
            return { s };
        }
        case "end": {
            if (s.phase === "lobby") { s.active = false; return { s }; }
            s.phase = "over";
            s.win = s.score.b > s.score.r ? "b" : s.score.r > s.score.b ? "r" : "tie";
            qaluLog(s, "انتهت اللعبة");
            return { s };
        }
        case "close": { s.active = false; return { s }; }
    }
    return E("حركة غلط");
}

/* مين ما أسمعه الحين: وقت السرقة الفريق اللي يسرق يتشاور ويسمع نفسه بس، والباقين يسمعون الكل */
function qaluGateFor(s, me) {
    if (!s || !s.active || s.phase !== "steal" || !me) return [];
    const p = (s.players || {})[me];
    if (!p || p.t === s.ctrl) return [];
    return qaluTeam(s, s.ctrl);
}

/* ===== الاتصال ===== */
let qaluState = null, qaluUnsub = null, qaluIsOpen = false, qaluRulesOpen = false, qaluLastHTML = "";
let QALU_QS = null, QALU_QS_GID = "", qaluBusy = false, qaluXTimer = null;

function qaluRef() { return firebaseDB.collection("room").doc("main").collection("games").doc("qalu"); }
function qaluSecretRef(gid) { return firebaseDB.collection("liveSecrets").doc("qalu_" + gid); }
function qaluNow() { return typeof bcNow === "function" ? bcNow() : Date.now(); }
function qaluMe() { const v = typeof gbViewMe === "function" ? gbViewMe("qalu") : null; return v !== null ? v : currentUser ? currentUser.uid : ""; }
function qaluMyName() {
    return (currentUserDocData && currentUserDocData.name) || (currentUser && (currentUser.displayName || String(currentUser.email || "").split("@")[0])) || "لاعب";
}
function qaluActiveGame() { return !!(qaluState && qaluState.active); }
if (typeof ROOM_GATES !== "undefined") ROOM_GATES.push(() => qaluGateFor(qaluState, qaluMe()));

async function qaluDo(a, quiet, as) {
    if (!firebaseDB || !currentUser) { roomToast("سجّل دخولك أول", "lock"); return null; }
    const ref = qaluRef();
    try {
        const out = await firebaseDB.runTransaction(async tx => {
            const snap = await tx.get(ref);
            const r = qaluReduce(snap.exists ? snap.data() : null, a, { uid: as || currentUser.uid, now: qaluNow(), host: !!isAdmin });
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

function qaluSfx(id, v, delay) { if (typeof baraSfx === "function" && (qaluIsOpen || roomScreenOpen)) { if (typeof baraLoadSfx === "function") baraLoadSfx(); baraSfx(id, v, delay); } }
function qaluSoundFor(prev, s) {
    if (!prev || !prev.active || !s || !s.active || prev.gid !== s.gid) return;
    if (s.phase === "lobby" && (s.pids || []).length > (prev.pids || []).length) qaluSfx("tick", 0.6);
    if (s.phase === "face" && (prev.phase !== "face" || prev.round !== s.round || prev.q !== s.q)) qaluSfx("start_q");
    if (s.bz && !prev.bz) qaluSfx("slam", 0.9);
    const ns = Object.keys(s.shown || {}).filter(k => !s.shown[k].late).length, ps = Object.keys(prev.shown || {}).filter(k => !prev.shown[k].late).length;
    if (ns > ps && prev.round === s.round) { qaluSfx("reveal", 0.9); qaluSfx("correct", 0.7, 0.15); }
    if ((s.xAt || 0) > (prev.xAt || 0)) qaluSfx("wrong");
    if (s.phase === "steal" && prev.phase !== "steal") qaluSfx("riser", 0.8, 0.4);
    if (s.res && (!prev.res || prev.res.n !== s.res.n)) { qaluSfx("whoosh"); qaluSfx("applause", 0.6, 0.3); }
    if (s.phase === "over" && prev.phase !== "over") { qaluSfx("match_end", 1, 0.4); qaluSfx("applause", 0.8, 1); }
}

function qaluWatch(on) {
    if (on && !qaluUnsub && firebaseDB) {
        qaluUnsub = qaluRef().onSnapshot(doc => qaluOnSnap(doc.exists ? doc.data() : null), () => {});
    } else if (!on) {
        if (qaluUnsub) { qaluUnsub(); qaluUnsub = null; }
        qaluClose(true);
    }
}

function qaluOnSnap(s) {
    const prev = qaluState;
    qaluState = s;
    const me = qaluMe(), act = !!(s && s.active);
    const pPhase = prev && prev.active ? prev.phase : "", nPhase = act ? s.phase : "";
    if (act && !(prev && prev.active) && s.phase === "lobby" && me !== s.hostUid && roomScreenOpen) roomToast("طاولة «وش قالوا؟» فتحت، اختار فريقك", "users");
    if (act && pPhase === "lobby" && nPhase === "face" && (s.pids || []).indexOf(me) !== -1 && roomScreenOpen && !qaluIsOpen) qaluOpen();
    qaluSoundFor(prev, s);
    if (!act && qaluIsOpen) qaluClose(true);
    if (pPhase !== nPhase || (prev && s && (prev.pids || []).length !== (s.pids || []).length)) {
        if (typeof renderRoomUI === "function") renderRoomUI();
    }
    if (typeof roomGateTick === "function") roomGateTick();
    if (act && isAdmin && s.phase !== "over") qaluEnsureQs(s);
    qaluRender();
}

/* ===== الأسئلة (جهاز المنظم) ===== */
function qaluUsed() { try { return JSON.parse(localStorage.getItem("m7:qaluUsed") || "[]") || []; } catch (e) { return []; } }
function qaluMarkUsed(q) {
    try { const u = qaluUsed().filter(x => x !== q); u.push(q); localStorage.setItem("m7:qaluUsed", JSON.stringify(u.slice(-200))); } catch (e) {}
}
let qaluQsLoading = false;
async function qaluEnsureQs(s) {
    if (!isAdmin || qaluQsLoading || (QALU_QS && QALU_QS_GID === s.gid)) return;
    qaluQsLoading = true;
    try {
        const d = await qaluSecretRef(s.gid).get();
        if (d.exists && Array.isArray(d.data().qs) && d.data().qs.length) { QALU_QS = d.data().qs; QALU_QS_GID = s.gid; }
        else await qaluFetchQs(s.gid, (s.maxRounds || QALU.ROUNDS) + 3);
        if (QALU_QS && QALU_QS_GID === s.gid && (s.qok || 0) !== QALU_QS.length) qaluDo({ t: "qok", n: QALU_QS.length }, true);
    } catch (e) { console.log("qalu qs", e); }
    finally { qaluQsLoading = false; qaluRender(); }
}
async function qaluFetchQs(gid, count, more) {
    const r = await fetch("/ai", { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, await authHeaders()),
        body: JSON.stringify({ task: "survey", count, avoid: qaluUsed().concat(more ? (QALU_QS || []).map(x => x.q) : []) }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !Array.isArray(j.qs) || !j.qs.length) throw new Error(j.error || ("ai " + r.status));
    const qs = (more && QALU_QS_GID === gid ? (QALU_QS || []) : []).concat(j.qs);
    await qaluSecretRef(gid).set({ qs, at: Date.now() });
    QALU_QS = qs; QALU_QS_GID = gid;
    return qs;
}
/* السؤال رقم i من القائمة السرية (ولو خلصت يطلب زيادة) */
async function qaluQ(i) {
    const s = qaluState;
    if (!QALU_QS || QALU_QS_GID !== s.gid) await qaluEnsureQs(s);
    if (!QALU_QS || QALU_QS_GID !== s.gid) throw new Error("الأسئلة ما جهزت");
    if (i >= QALU_QS.length) await qaluFetchQs(s.gid, 4, true);
    const x = QALU_QS[i];
    if (!x) throw new Error("ما فيه سؤال");
    return x;
}
function qaluCur(s) { return QALU_QS && QALU_QS_GID === s.gid ? QALU_QS[s.qi || 0] : null; }

/* ===== حركات المنظم ===== */
async function qaluCreate() {
    if (!isAdmin || !currentUser) return roomToast("المنظم بس يفتح الطاولة", "lock");
    if (qaluActiveGame() && qaluState.phase !== "over") return qaluOpen();
    const gid = "q" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    const r = await qaluDo({ t: "create", gid, name: qaluMyName() });
    if (r && r.s) { qaluState = r.s; qaluOpen(); qaluEnsureQs(r.s); }
}
async function qaluHostStep(fn) {
    if (qaluBusy) return;
    qaluBusy = true; qaluRender();
    try { await fn(); } catch (e) { roomToast(e.message || "ما زبطت", "alert"); }
    finally { qaluBusy = false; qaluRender(); }
}
function qaluHostStart() {
    qaluHostStep(async () => {
        const x = await qaluQ(0);
        const r = await qaluDo({ t: "start", q: x.q, n: x.a.length, qi: 0 });
        if (r && r.s) qaluMarkUsed(x.q);
    });
}
function qaluHostSwap() {
    qaluHostStep(async () => {
        const i = qaluNextIndex(), x = await qaluQ(i);
        const r = await qaluDo({ t: "swap", q: x.q, n: x.a.length, qi: i });
        if (r && r.s) qaluMarkUsed(x.q);
    });
}
/* السؤال الجاي في القائمة السرية (qi يزيد مع كل جولة وكل «سؤال غيره») */
function qaluNextIndex() { return (qaluState.qi || 0) + 1; }
function qaluHostReveal(i) {
    const x = qaluCur(qaluState);
    if (!x || !x.a[i]) return roomToast("الأجوبة ما وصلت", "alert");
    qaluDo({ t: "reveal", i, text: x.a[i].t, n: x.a[i].n });
}
function qaluHostStrike() { qaluDo({ t: "strike" }); }
function qaluHostCtrl(t) { qaluDo({ t: "ctrl", team: t }); }
function qaluHostRest() { const x = qaluCur(qaluState); if (x) qaluDo({ t: "rest", all: x.a }); }
function qaluHostNext() {
    const s = qaluState;
    if (s.round >= (s.maxRounds || QALU.ROUNDS)) return qaluDo({ t: "next" });
    qaluHostStep(async () => {
        const i = qaluNextIndex(), x = await qaluQ(i);
        const r = await qaluDo({ t: "next", q: x.q, n: x.a.length, qi: i });
        if (r && r.s) qaluMarkUsed(x.q);
    });
}
function qaluSetRounds(d) { qaluDo({ t: "rounds", d }); }
async function qaluKick(uid) { if (await uiConfirm("تطلّع " + qaluName(qaluState, uid) + " من الطاولة؟")) qaluDo({ t: "leave", uid }); }
async function qaluEnd() { if (await uiConfirm("تنهي اللعبة الحين؟ الفايز صاحب النقاط الأكثر")) qaluDo({ t: "end" }); }
async function qaluCloseTable() { if (await uiConfirm("تسكّر الطاولة؟")) qaluDo({ t: "close" }); }
async function qaluNewTable() { const r = await qaluDo({ t: "close" }, true); if (r && r.s) { qaluState = r.s; await qaluCreate(); } }

/* ===== حركات اللاعبين ===== */
function qaluJoin(team) { qaluDo({ t: "join", team, name: qaluMyName(), av: (currentUserDocData && currentUserDocData.photoURL) || "" }); }
function qaluSwitch() { const p = (qaluState.players || {})[qaluMe()]; if (p) qaluDo({ t: "team", team: qaluOther(p.t) }); }
function qaluLeave() { qaluDo({ t: "leave" }); }
function qaluBuzz() {
    const s = qaluState, me = qaluMe();
    if (!s || s.phase !== "face" || s.bz || (s.face.b !== me && s.face.r !== me)) return;
    if (navigator.vibrate) { try { navigator.vibrate(40); } catch (e) {} }
    qaluDo({ t: "buzz" });
}
function qaluMic() { if (typeof baraMic === "function") baraMic(); }

/* ===== الواجهة (شكل برا السالفة: css/bara.css، والزيادات في css/qalu.css) ===== */
function qaluOpen() {
    if (!qaluActiveGame()) return;
    let el = document.getElementById("qaluScreen");
    if (!el) {
        el = document.createElement("div");
        el.id = "qaluScreen";
        el.className = "bara-screen qalu-screen";
        el.setAttribute("role", "dialog");
        el.setAttribute("aria-label", "وش قالوا؟");
        document.body.appendChild(el);
    }
    if (!qaluIsOpen) { try { window.history.pushState({ roomOpen: true, qaluOpen: true }, ""); } catch (e) {} }
    qaluIsOpen = true; qaluLastHTML = "";
    el.classList.add("open");
    document.body.classList.add("bara-open");
    if (typeof baraUnlockAudio === "function") baraUnlockAudio();
    if (typeof baraLoadSfx === "function") baraLoadSfx();
    qaluRender();
}
function qaluClose(fromPop) {
    if (!fromPop && qaluIsOpen && window.history.state && window.history.state.qaluOpen) { window.history.back(); return; }
    qaluIsOpen = false; qaluRulesOpen = false; qaluLastHTML = "";
    const el = document.getElementById("qaluScreen");
    if (el) { el.classList.remove("open"); el.innerHTML = ""; }
    if (!document.querySelector(".bara-screen.open")) document.body.classList.remove("bara-open");
}
function qaluToggleRules() { qaluRulesOpen = !qaluRulesOpen; qaluRender(); }

function qaluRoomPill() {
    const s = qaluState;
    if (!s || !s.active || !roomState.isLive) return "";
    const t = s.phase === "lobby" ? "اختار فريقك (" + s.pids.length + "/" + QALU.MAX_P + ")" : s.phase === "over" ? "انتهت، شوف الفايز" : "الجولة " + s.round + " · " + s.score.b + " ضد " + s.score.r;
    return `<button class="som-pill bara-pill qalu-pill" onclick="qaluOpen()"><span class="som-pill-dot"></span><span class="som-pill-t"><b>وش قالوا؟</b> · ${escapeHTML(t)}</span><span class="som-pill-go">افتح ${ic("chevron-right")}</span></button>`;
}

function qaluAv(s, uid) {
    const p = s.players[uid] || {};
    const url = p.av || getPlayerAvatar(p.name || "?").url;
    return `<img class="bara-av" src="${safeSrc(cdnThumb(url))}" alt="" loading="lazy">`;
}

function qaluScoresHTML(s) {
    const box = t => `<div class="qalu-sc ${t}${s.ctrl === t && (s.phase === "play" || s.phase === "steal") ? " on" : ""}${s.win === t ? " win" : ""}"><b>${QALU_T[t]}</b><span>${s.score[t] || 0}</span></div>`;
    return `<div class="qalu-scores">${box("b")}<div class="qalu-bank"><small>الصندوق</small><b>${s.bank || 0}</b>${s.mult > 1 ? `<i>×${s.mult}</i>` : ""}</div>${box("r")}</div>`;
}

/* اللوحة: الأجوبة بأرقامها، المكشوف بنصه ونقاطه. المنظم يشوف المخفي بلون خافت ويضغطه */
function qaluBoardHTML(s) {
    const host = isAdmin, x = host ? qaluCur(s) : null;
    const canTap = host && ["face", "play", "steal"].indexOf(s.phase) !== -1 && !qaluBusy;
    let h = `<div class="qalu-board${s.n > 4 ? " two" : ""}">`;
    for (let i = 0; i < s.n; i++) {
        const sh = s.shown[i];
        if (sh) h += `<div class="qalu-ans on${sh.late ? " late" : ""}"><span class="qalu-i">${i + 1}</span><b>${escapeHTML(sh.t)}</b><span class="qalu-n">${sh.n}</span></div>`;
        else if (x && x.a[i]) h += `<button class="qalu-ans host" ${canTap ? `onclick="qaluHostReveal(${i})"` : "disabled"}><span class="qalu-i">${i + 1}</span><b>${escapeHTML(x.a[i].t)}</b><span class="qalu-n">${x.a[i].n}</span></button>`;
        else h += `<div class="qalu-ans"><span class="qalu-i">${i + 1}</span></div>`;
    }
    return h + `</div>`;
}
function qaluStrikesHTML(s) {
    if (s.phase !== "play" && s.phase !== "steal") return "";
    let h = `<div class="qalu-strikes">`;
    for (let i = 0; i < QALU.STRIKES; i++) h += `<span class="${i < (s.strikes || 0) ? "on" : ""}">✕</span>`;
    return h + `</div>`;
}
function qaluBigX(s) {
    const age = qaluNow() - (s.xAt || 0);
    if (!s.xAt || age > 1400 || age < -500) return "";
    clearTimeout(qaluXTimer);
    qaluXTimer = setTimeout(qaluRender, 1450 - Math.max(0, age));
    const n = s.phase === "face" ? 1 : Math.max(1, Math.min(3, s.phase === "steal" || s.phase === "done" ? 1 : s.strikes || 1));
    return `<div class="qalu-bigx" aria-hidden="true">${"✕".repeat(n)}</div>`;
}

function qaluTeamsHTML(s) {
    const me = qaluMe();
    const col = t => {
        const list = qaluTeam(s, t);
        const cur = s.phase === "play" && s.ctrl === t ? qaluTurnOf(s) : "";
        return `<div class="jabha-team ${t}"><div class="jabha-team-h">${QALU_T[t]} <small>${list.length}</small></div>${list.map(u => {
            const p = s.players[u] || {};
            const tag = s.phase === "face" && (s.face.b === u || s.face.r === u) ? `<i class="qalu-tag">المواجهة</i>` : u === cur ? `<i class="qalu-tag">دوره</i>` : "";
            let tail = tag;
            if (s.phase === "lobby" && isAdmin && u !== me) tail += `<button class="bara-x" onclick="qaluKick(${jsArg(u)})" aria-label="طلّع ${escapeHTML(p.name || "")}">${ic("x")}</button>`;
            return `<div class="jabha-mem${u === me ? " me" : ""}${u === cur ? " qalu-cur" : ""}">${qaluAv(s, u)}<span>${escapeHTML(p.name || "لاعب")}</span>${tail}</div>`;
        }).join("") || `<div class="jabha-empty">ما أحد للحين</div>`}</div>`;
    };
    return `<div class="jabha-teams">${col("b")}${col("r")}</div>`;
}

function qaluStatusHTML(s) {
    const me = qaluMe(), p = (s.players || {})[me];
    if (s.phase === "face") {
        if (s.bz) return `<div class="som-note qalu-say"><b>${escapeHTML(qaluName(s, s.bz))}</b> ضغط أول، يقول جوابه</div>`;
        return `<div class="som-note">المواجهة: <b>${escapeHTML(qaluName(s, s.face.b))}</b> ضد <b>${escapeHTML(qaluName(s, s.face.r))}</b> · أول واحد يضغط يجاوب</div>`;
    }
    if (s.phase === "play") return `<div class="som-note">${QALU_T[s.ctrl]} يلعب · الدور على <b>${escapeHTML(qaluName(s, qaluTurnOf(s)))}</b></div>`;
    if (s.phase === "steal") return `<div class="som-note qalu-say">${QALU_T[qaluOther(s.ctrl)]} يتشاور ويسرق بجواب واحد${p && p.t === qaluOther(s.ctrl) ? " (تسمع فريقك بس)" : ""}</div>`;
    if (s.phase === "done" && s.res) {
        const why = { all: "كشف كل الأجوبة", steal: "سرق الصندوق", kept: "ما قدروا يسرقون" }[s.res.why] || "";
        return `<div class="najin-sum coop"><b>${QALU_T[s.res.t]}</b> \u2066+${s.res.pts}\u2069 · ${why}</div>`;
    }
    return "";
}

function qaluBodyHTML(s) {
    if (s.phase === "lobby") {
        const ready = (s.qok || 0) > 0;
        return `<div class="bara-panel"><div class="bara-p-t">اختار فريقك</div><div class="bara-p-s">${s.pids.length} من ${QALU.MAX_P} · ${s.maxRounds || QALU.ROUNDS} جولات والأخيرة نقاطها ×2</div>${isAdmin ? `<div class="bara-p-s">${ready ? "الأسئلة جاهزة " + ic("check") : "نجهّز الأسئلة..."}</div>` : ""}</div>${qaluTeamsHTML(s)}`;
    }
    if (s.phase === "over") {
        return `${qaluScoresHTML(s)}<div class="bara-panel word"><div class="bara-p-k">انتهت اللعبة</div><div class="bara-word">${s.win === "tie" ? "تعادل" : "فاز " + QALU_T[s.win]}</div><div class="bara-p-s">${s.score.b} ضد ${s.score.r}</div></div>${qaluTeamsHTML(s)}`;
    }
    return `${qaluScoresHTML(s)}
<div class="bara-panel qalu-q"><div class="bara-p-k">الجولة ${s.round} من ${s.maxRounds || QALU.ROUNDS}${s.mult > 1 ? " · النقاط ×" + s.mult : ""} · سألنا 100 شخص</div><div class="qalu-qt">${escapeHTML(s.q)}؟</div></div>
${qaluBoardHTML(s)}${qaluStrikesHTML(s)}${qaluStatusHTML(s)}${qaluTeamsHTML(s)}${qaluBigX(s)}`;
}

function qaluActHTML(s) {
    const me = qaluMe(), p = (s.players || {})[me];
    let h = "";
    if (s.phase === "lobby") {
        if (!currentUser) h = `<div class="som-note">سجّل دخولك عشان تلعب</div>`;
        else if (p) h = `<div class="som-btns"><button class="som-b ghost" onclick="qaluSwitch()">بدّل للفريق ${QALU_T[qaluOther(p.t)]}</button><button class="som-b ghost" onclick="qaluLeave()">اطلع</button></div>`;
        else h = `<div class="som-btns"><button class="som-b jabha-jb" onclick="qaluJoin('b')" ${s.pids.length >= QALU.MAX_P ? "disabled" : ""}>انضم للأزرق</button><button class="som-b jabha-jr" onclick="qaluJoin('r')" ${s.pids.length >= QALU.MAX_P ? "disabled" : ""}>انضم للأحمر</button></div>`;
    }
    if (s.phase === "face" && (s.face.b === me || s.face.r === me)) {
        h += `<button class="qalu-buzz${s.bz ? " used" : ""}${s.bz === me ? " mine" : ""}" onclick="qaluBuzz()" ${s.bz ? "disabled" : ""}>${s.bz === me ? "قل جوابك!" : s.bz ? "سبقك " + escapeHTML(qaluName(s, s.bz)) : "الجرس"}</button>`;
    }
    if (isAdmin) {
        if (s.phase === "lobby" && typeof gbLobbyHTML === "function") h += gbLobbyHTML("qalu", s);
        const nb = qaluTeam(s, "b").length, nr = qaluTeam(s, "r").length;
        if (s.phase === "lobby") {
            h += `<div class="qalu-rounds"><button class="som-ic" onclick="qaluSetRounds(-1)" aria-label="جولات أقل" ${(s.maxRounds || QALU.ROUNDS) <= 1 ? "disabled" : ""}>−</button><span>${s.maxRounds || QALU.ROUNDS} جولات</span><button class="som-ic" onclick="qaluSetRounds(1)" aria-label="جولات أكثر" ${(s.maxRounds || QALU.ROUNDS) >= 10 ? "disabled" : ""}>+</button></div>`;
            h += `<button class="som-b brand" onclick="qaluHostStart()" ${nb && nr && !qaluBusy ? "" : "disabled"}>${ic("rocket")} ${qaluBusy ? "لحظة..." : "ابدأ (" + nb + " ضد " + nr + ")"}</button>`;
        } else if (s.phase === "face") {
            h += `<div class="som-btns"><button class="som-b jabha-jb" onclick="qaluHostCtrl('b')">الأزرق يلعب</button><button class="som-b jabha-jr" onclick="qaluHostCtrl('r')">الأحمر يلعب</button></div>`;
            h += `<div class="som-btns"><button class="som-b ghost" onclick="qaluHostStrike()">✕ مو موجود</button>${qaluShownN(s) ? "" : `<button class="som-b ghost" onclick="qaluHostSwap()" ${qaluBusy ? "disabled" : ""}>${ic("refresh")} سؤال غيره</button>`}</div>`;
        } else if (s.phase === "play") h += `<button class="som-b qalu-xb" onclick="qaluHostStrike()">✕ مو موجود (${(s.strikes || 0) + 1} من ${QALU.STRIKES})</button>`;
        else if (s.phase === "steal") h += `<button class="som-b qalu-xb" onclick="qaluHostStrike()">✕ ما سرقوا، الصندوق لـ${QALU_T[s.ctrl]}</button>`;
        else if (s.phase === "done") {
            const left = s.n - qaluShownN(s);
            h += `<div class="som-btns">${left ? `<button class="som-b ghost" onclick="qaluHostRest()">${ic("eye")} اكشف الباقي (${left})</button>` : ""}<button class="som-b brand" onclick="qaluHostNext()" ${qaluBusy ? "disabled" : ""}>${ic("chevron-right")} ${s.round >= (s.maxRounds || QALU.ROUNDS) ? "النتيجة" : "الجولة " + (s.round + 1)}</button></div>`;
        }
        if (s.phase === "play" || s.phase === "steal") h += `<div class="som-note">اضغط الجواب اللي قالوه من اللوحة فوق</div>`;
        if (s.phase === "face") h += `<div class="som-note">اضغط الجواب اللي قالوه، وبعدها اختار مين يلعب</div>`;
        let b = "";
        if (s.phase === "over") b += `<button onclick="qaluNewTable()">${ic("plus")} طاولة جديدة</button><button onclick="qaluCloseTable()">${ic("x")} سكّر الطاولة</button>`;
        else if (s.phase === "lobby") b += `<button onclick="qaluCloseTable()">${ic("x")} إلغاء الطاولة</button>`;
        else b += `<button onclick="qaluEnd()">${ic("power")} إنهاء اللعبة</button>`;
        h += `<div class="som-host">${b}</div>`;
    }
    return h;
}

function qaluRulesHTML() {
    return `<div class="som-rules" role="document" onclick="if(event.target===this)qaluToggleRules()">
<div class="som-rules-in">
<div class="som-rules-h"><b>طريقة اللعب</b><button class="som-ic" onclick="qaluToggleRules()" aria-label="سكّر">${ic("x")}</button></div>
<ol>
<li>سألنا <b>100 شخص</b> سؤال «اذكر...»، والمطلوب تخمّن <b>أكثر الأجوبة اللي قالوها</b>، مو الجواب الصح.</li>
<li>فريقين: <b>الأزرق</b> و<b>الأحمر</b>. كل جواب نقاطه = كم شخص قاله.</li>
<li><b>المواجهة:</b> لاعب من كل فريق يضغط الجرس، وأسرع واحد يقول جوابه بالمايك.</li>
<li><b>اللعب:</b> الفريق اللي يفوز بالمواجهة يجاوب بالدور، وكل جواب موجود ينكشف ونقاطه تنضاف للصندوق.</li>
<li>كل جواب مو موجود ✕، و<b>3 ✕</b> تنقل الفرصة للفريق الثاني.</li>
<li><b>السرقة:</b> الفريق الثاني يتشاور (يسمع نفسه بس) ويعطي جواب واحد: موجود ← ياخذ الصندوق كله، مو موجود ← الصندوق للأول.</li>
<li>${QALU.ROUNDS} جولات، والأخيرة نقاطها <b>×2</b>.</li>
</ol>
</div></div>`;
}

function qaluMicBtn() {
    if (!currentUser) return "";
    const seat = (roomState.mics || []).findIndex(m => m && m.uid === currentUser.uid);
    if (seat === -1) return `<button class="som-ic dim" onclick="qaluMic()" aria-label="اطلع على المايك">${ic("mic")}</button>`;
    const muted = roomState.mics[seat].muted;
    return `<button class="som-ic ${muted ? "off" : "on"}" onclick="qaluMic()" aria-label="${muted ? "شغّل المايك" : "اكتم المايك"}">${ic(muted ? "mic-off" : "mic")}</button>`;
}

function qaluRender() {
    if (typeof gbViewRender === "function" && gbViewRender("qalu", qaluRender)) return;
    const el = document.getElementById("qaluScreen");
    if (!el || !qaluIsOpen) return;
    const s = qaluState;
    if (!s || !s.active) { qaluClose(true); return; }
    const sub = { lobby: "اختار فريقك", face: "المواجهة", play: "اللعب", steal: "السرقة", done: "نتيجة الجولة", over: "النتيجة" }[s.phase] || "";
    const html = `
<div class="som-top">
<button class="som-ic" onclick="qaluClose()" aria-label="رجوع للغرفة">${icf("back")}</button>
<div class="som-title"><b>وش قالوا؟</b><span>${escapeHTML(sub)}</span></div>
<div class="som-top-btns">${typeof gbViewBtn === "function" ? gbViewBtn("qalu") : ""}${qaluMicBtn()}<button class="som-ic" onclick="qaluToggleRules()" aria-label="طريقة اللعب">${icf("book")}</button></div>
</div>
<div class="bara-body">${qaluBodyHTML(s)}</div>
<div class="bara-act">${qaluActHTML(s)}</div>
${qaluRulesOpen ? qaluRulesHTML() : ""}`;
    if (html === qaluLastHTML) return;
    const sc = el.querySelector(".bara-body"), keep = sc ? sc.scrollTop : 0;
    qaluLastHTML = html;
    el.innerHTML = html;
    const nb = el.querySelector(".bara-body");
    if (nb) nb.scrollTop = keep;
}

if (typeof module !== "undefined") module.exports = { QALU, qaluReduce, qaluGateFor, qaluTeam, qaluFaceOf, qaluTurnOf };
