/* لعبة "الجبهات الثلاث" في الغرفة الصوتية (19 ديسمبر 2026، طلب محمد، تصميمنا بدون أسئلة ولا جرس):
   - فريقين (الأزرق b والأحمر r)، كل لاعب يختار فريقه في الردهة. لكل فريق قائد (أول واحد انضم، والمنظم يغيّره قبل البداية).
   - كل فريق قاعدته 100. كل جولة: "الشورة" (كل فريق يسمع نفسه بس، والحضور يسمعون الكل: ROOM_GATES في js/voice.js)،
     والقائد يوزّع 10 جنود بالسر على 3 جبهات (يمين، وسط، يسار) في jabhaPicks/<uid> (صاحبه والمنظم بس يقرون، firestore.rules).
   - المنظم يكشف: كل جبهة للأكثر جنود (التساوي محد ياخذها). فريق ياخذ جبهتين ← قاعدة الثاني −20، ثلاث ← −40.
   - الكلام مفتوح بعد الكشف، والمنظم يضغط الجولة الجاية. تنتهي لما قاعدة توصل صفر أو بعد 10 جولات (الأعلى يفوز، والتساوي تعادل).
   - ما فيه انتقال تلقائي: كل مرحلة بزر المنظم. */

const JABHA = { MIN_P: 2, MAX_P: 12, BASE: 100, TROOPS: 10, ROUNDS: 10, HIT2: 20, HIT3: 40 };
const JABHA_T = { b: "الأزرق", r: "الأحمر" };
const JABHA_F = ["اليمين", "الوسط", "اليسار"];

/* ===== القوانين ===== */
function jabhaOther(t) { return t === "b" ? "r" : "b"; }
function jabhaName(s, uid) { const p = ((s && s.players) || {})[uid]; return p ? p.name : "لاعب"; }
function jabhaTeam(s, t) { return (s.pids || []).filter(u => ((s.players || {})[u] || {}).t === t); }
function jabhaNew(gid, uid, name, now) {
    return { active: true, gid, phase: "lobby", hostUid: uid, hostName: name, pids: [], players: {}, lead: { b: "", r: "" },
        base: { b: JABHA.BASE, r: JABHA.BASE }, round: 0, maxRounds: JABHA.ROUNDS, ready: [], res: null, win: "", log: [], v: 1, at: now };
}
function jabhaLog(s, t) { s.log = (s.log || []).concat(t).slice(-8); }
/* توزيع صالح: 3 أرقام صحيحة غير سالبة مجموعها 10، وإلا أصفار (اللي ما وزّع ما له جنود) */
function jabhaSplit(a) {
    if (!Array.isArray(a) || a.length !== 3) return [0, 0, 0];
    const x = a.map(n => Number(n));
    if (x.some(n => !Number.isInteger(n) || n < 0 || n > JABHA.TROOPS)) return [0, 0, 0];
    return x[0] + x[1] + x[2] === JABHA.TROOPS ? x : [0, 0, 0];
}
/* الحساب: a = {b: [..], r: [..]} ← {a, w (فائز كل جبهة "b"|"r"|""), dmg {b, r} (اللي انخصم من قاعدة كل فريق)} */
function jabhaScore(a) {
    const A = { b: jabhaSplit(a && a.b), r: jabhaSplit(a && a.r) };
    const w = [0, 1, 2].map(i => A.b[i] > A.r[i] ? "b" : A.r[i] > A.b[i] ? "r" : "");
    const nb = w.filter(x => x === "b").length, nr = w.filter(x => x === "r").length;
    const hit = n => n >= 3 ? JABHA.HIT3 : n >= 2 ? JABHA.HIT2 : 0;
    return { a: A, w, dmg: { r: hit(nb), b: hit(nr) } };
}
/* القائد: اللي اختاره المنظم لو للحين في الفريق، وإلا أول واحد انضم */
function jabhaLeadOf(s, t) { const team = jabhaTeam(s, t), l = (s.lead || {})[t]; return team.indexOf(l) !== -1 ? l : (team[0] || ""); }
function jabhaFixLeads(s) {
    ["b", "r"].forEach(t => {
        const team = jabhaTeam(s, t);
        if (team.indexOf(s.lead[t]) === -1) s.lead[t] = team[0] || "";
    });
}

function jabhaReduce(s0, a, ctx) {
    const now = ctx.now, me = ctx.uid, E = m => ({ err: m });
    if (!a || !a.t) return E("حركة غلط");
    if (a.t === "create") {
        if (!ctx.host) return E("المنظم بس يفتح الطاولة");
        if (s0 && s0.active && s0.phase !== "over") return E("فيه طاولة شغالة");
        return { s: jabhaNew(String(a.gid), me, String(a.name || "المنظم").slice(0, 30), now) };
    }
    if (!s0 || !s0.active) return E("ما فيه طاولة");
    const s = JSON.parse(JSON.stringify(s0));
    s.pids = s.pids || []; s.players = s.players || {}; s.lead = s.lead || { b: "", r: "" }; s.ready = s.ready || [];
    if (a.t === "join" || a.t === "team") {
        if (s.phase !== "lobby") return E("اللعبة بدأت، انتظر الطاولة الجاية");
        const t = a.team === "r" ? "r" : "b";
        if (a.t === "join") {
            if (s.pids.indexOf(me) !== -1) return E("أنت داخل الطاولة");
            if (s.pids.length >= JABHA.MAX_P) return E("الطاولة مليانة (" + JABHA.MAX_P + " لاعب)");
            s.pids.push(me);
            s.players[me] = { name: String(a.name || "لاعب").slice(0, 30), av: String(a.av || "").slice(0, 500), t };
        } else {
            if (s.pids.indexOf(me) === -1) return E("مو في الطاولة");
            s.players[me].t = t;
        }
        if (ctx.host) jabhaFixLeads(s);
        return { s };
    }
    if (a.t === "leave") {
        if (s.phase !== "lobby") return E("اللعبة بدأت");
        const who = a.uid && ctx.host ? String(a.uid) : me;
        if (s.pids.indexOf(who) === -1) return E("مو في الطاولة");
        s.pids = s.pids.filter(u => u !== who);
        delete s.players[who];
        if (ctx.host) jabhaFixLeads(s);
        return { s };
    }
    if (!ctx.host) return E("للمنظم بس");
    s.v = (s.v || 0) + 1; s.at = now;
    switch (a.t) {
        case "lead": {
            if (s.phase !== "lobby") return E("اللعبة بدأت");
            const u = String(a.uid || ""), p = s.players[u];
            if (!p) return E("مو في الطاولة");
            s.lead[p.t] = u;
            return { s };
        }
        case "start": {
            if (s.phase !== "lobby") return E("اللعبة بدأت");
            jabhaFixLeads(s);
            if (!jabhaTeam(s, "b").length || !jabhaTeam(s, "r").length) return E("لازم كل فريق فيه لاعب على الأقل");
            Object.assign(s, { phase: "plan", round: 1, ready: [], res: null, win: "", base: { b: JABHA.BASE, r: JABHA.BASE } });
            jabhaLog(s, "الجولة 1: الشورة، والقادة يوزّعون الجنود");
            return { s };
        }
        /* مين وزّع (بدون التوزيع)، جهاز المنظم يكتبه من jabhaPicks */
        case "ready": {
            if (s.phase !== "plan" || !Array.isArray(a.list)) return E("مو وقت التوزيع");
            s.ready = ["b", "r"].filter(t => a.list.indexOf(t) !== -1);
            s.v--; s.at = s0.at;
            return { s };
        }
        case "reveal": {
            if (s.phase !== "plan") return E("مو وقت الكشف");
            const r = jabhaScore(a.a || {});
            s.base = { b: Math.max(0, (s.base.b || 0) - r.dmg.b), r: Math.max(0, (s.base.r || 0) - r.dmg.r) };
            s.res = { round: s.round, a: r.a, w: r.w, dmg: r.dmg, n: ((s0.res && s0.res.n) || 0) + 1 };
            s.ready = [];
            const hitT = r.dmg.r ? "r" : r.dmg.b ? "b" : "";
            jabhaLog(s, "الجولة " + s.round + ": " + (hitT ? "قاعدة " + JABHA_T[hitT] + " −" + r.dmg[hitT] : "ما أحد أخذ جبهتين"));
            if (s.base.b <= 0 || s.base.r <= 0 || s.round >= (s.maxRounds || JABHA.ROUNDS)) {
                s.phase = "over";
                s.win = s.base.b > s.base.r ? "b" : s.base.r > s.base.b ? "r" : "tie";
                jabhaLog(s, s.win === "tie" ? "انتهت تعادل" : "فاز " + JABHA_T[s.win]);
            } else s.phase = "result";
            return { s };
        }
        case "next": {
            if (s.phase !== "result") return E("مو وقت الجولة الجاية");
            s.round += 1; s.phase = "plan"; s.ready = [];
            jabhaLog(s, "الجولة " + s.round + ": الشورة");
            return { s };
        }
        case "end": {
            if (s.phase === "lobby") { s.active = false; return { s }; }
            s.phase = "over"; s.ready = [];
            s.win = s.base.b > s.base.r ? "b" : s.base.r > s.base.b ? "r" : "tie";
            jabhaLog(s, "انتهت اللعبة");
            return { s };
        }
        case "close": { s.active = false; return { s }; }
    }
    return E("حركة غلط");
}

/* مين ما أسمعه الحين: وقت الشورة اللاعب يسمع فريقه بس، والحضور يسمعون الكل */
function jabhaGateFor(s, me) {
    if (!s || !s.active || s.phase !== "plan" || !me) return [];
    const p = (s.players || {})[me];
    if (!p) return [];
    return jabhaTeam(s, jabhaOther(p.t));
}

/* ===== الاتصال ===== */
let jabhaState = null, jabhaUnsub = null, jabhaIsOpen = false, jabhaRulesOpen = false, jabhaLastHTML = "";
let jabhaMyPick = null, jabhaMyUnsub = null, jabhaPicksUnsub = null, jabhaPickDocs = {};
let jabhaDraft = [4, 3, 3], jabhaBusy = false;

function jabhaRef() { return firebaseDB.collection("room").doc("main").collection("games").doc("jabha"); }
function jabhaPickRef(uid) { return firebaseDB.collection("jabhaPicks").doc(uid); }
function jabhaNow() { return typeof bcNow === "function" ? bcNow() : Date.now(); }
function jabhaMe() { const v = typeof gbViewMe === "function" ? gbViewMe("jabha") : null; return v !== null ? v : currentUser ? currentUser.uid : ""; }
function jabhaMyName() {
    return (currentUserDocData && currentUserDocData.name) || (currentUser && (currentUser.displayName || String(currentUser.email || "").split("@")[0])) || "لاعب";
}
function jabhaActiveGame() { return !!(jabhaState && jabhaState.active); }
if (typeof ROOM_GATES !== "undefined") ROOM_GATES.push(() => jabhaGateFor(jabhaState, jabhaMe()));

async function jabhaDo(a, quiet, as) {
    if (!firebaseDB || !currentUser) { roomToast("سجّل دخولك أول", "lock"); return null; }
    const ref = jabhaRef();
    try {
        const out = await firebaseDB.runTransaction(async tx => {
            const snap = await tx.get(ref);
            const r = jabhaReduce(snap.exists ? snap.data() : null, a, { uid: as || currentUser.uid, now: jabhaNow(), host: !!isAdmin });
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

function jabhaSfx(id, v, delay) { if (typeof baraSfx === "function" && (jabhaIsOpen || roomScreenOpen)) { if (typeof baraLoadSfx === "function") baraLoadSfx(); baraSfx(id, v, delay); } }
function jabhaSoundFor(prev, s) {
    if (!prev || !prev.active || !s || !s.active || prev.gid !== s.gid) return;
    if (s.phase === "lobby" && (s.pids || []).length > (prev.pids || []).length) jabhaSfx("tick", 0.6);
    if (s.phase === "plan" && prev.phase !== "plan") jabhaSfx("start_q");
    if (s.phase === "plan" && (s.ready || []).length > (prev.ready || []).length) jabhaSfx("tick", 0.7);
    if (s.res && (!prev.res || prev.res.n !== s.res.n)) {
        jabhaSfx("whoosh"); jabhaSfx("reveal", 1, 0.2);
        const p = (s.players || {})[jabhaMe()];
        if (p) { const d = s.res.dmg[p.t], o = s.res.dmg[jabhaOther(p.t)]; if (d || o) jabhaSfx(o > d ? "correct" : "wrong", 0.9, 0.7); }
        if (s.res.dmg.b || s.res.dmg.r) jabhaSfx("slam", 1, 0.9);
    }
    if (s.phase === "over" && prev.phase !== "over") { jabhaSfx("match_end", 1, 1.2); jabhaSfx("applause", 0.8, 1.6); }
}

function jabhaWatch(on) {
    if (on && !jabhaUnsub && firebaseDB) {
        jabhaUnsub = jabhaRef().onSnapshot(doc => jabhaOnSnap(doc.exists ? doc.data() : null), () => {});
    } else if (!on) {
        if (jabhaUnsub) { jabhaUnsub(); jabhaUnsub = null; }
        jabhaListenMine(false); jabhaListenAll(false);
        jabhaClose(true);
    }
}

function jabhaOnSnap(s) {
    const prev = jabhaState;
    jabhaState = s;
    const me = jabhaMe(), act = !!(s && s.active);
    const pPhase = prev && prev.active ? prev.phase : "", nPhase = act ? s.phase : "";
    if (act && !(prev && prev.active) && s.phase === "lobby" && me !== s.hostUid && roomScreenOpen) roomToast("طاولة الجبهات الثلاث فتحت، اختار فريقك", "users");
    if (act && pPhase === "lobby" && nPhase === "plan" && (s.pids || []).indexOf(me) !== -1 && roomScreenOpen && !jabhaIsOpen) jabhaOpen();
    jabhaSoundFor(prev, s);
    if (act && (!prev || prev.round !== s.round || prev.gid !== s.gid)) jabhaDraft = [4, 3, 3];
    if (!act && jabhaIsOpen) jabhaClose(true);
    if (pPhase !== nPhase || (prev && s && (prev.pids || []).length !== (s.pids || []).length)) {
        if (typeof renderRoomUI === "function") renderRoomUI();
    }
    if (typeof roomGateTick === "function") roomGateTick();
    jabhaListenMine(act && s.phase !== "lobby" && ((s.lead || {}).b === me || (s.lead || {}).r === me));
    jabhaListenAll(act && isAdmin && s.phase === "plan");
    jabhaRender();
}

function jabhaListenMine(on) {
    if (on && !jabhaMyUnsub && firebaseDB && currentUser) {
        jabhaMyUnsub = jabhaPickRef(currentUser.uid).onSnapshot(d => { jabhaMyPick = d.exists ? d.data() : null; jabhaRender(); }, () => {});
    } else if (!on && jabhaMyUnsub) { jabhaMyUnsub(); jabhaMyUnsub = null; jabhaMyPick = null; }
}
function jabhaMyCur(s) {
    const p = jabhaMyPick;
    return p && s && p.gid === s.gid && p.round === s.round ? p : null;
}
function jabhaListenAll(on) {
    if (on && !jabhaPicksUnsub && firebaseDB) {
        jabhaPicksUnsub = firebaseDB.collection("jabhaPicks").where("gid", "==", jabhaState.gid).onSnapshot(snap => {
            jabhaPickDocs = {};
            snap.forEach(d => { jabhaPickDocs[d.id] = d.data(); });
            jabhaSyncReady();
        }, () => {});
    } else if (!on && jabhaPicksUnsub) { jabhaPicksUnsub(); jabhaPicksUnsub = null; jabhaPickDocs = {}; }
    if (on) jabhaSyncReady();
}
/* توزيع الفريق = توزيع قائده بس، بنفس الجولة */
function jabhaPicksOf(s, docs) {
    const out = {};
    ["b", "r"].forEach(t => {
        const u = (s.lead || {})[t], d = u && docs[u];
        if (d && d.gid === s.gid && d.round === s.round && d.t === t) out[t] = d.a;
    });
    return out;
}
function jabhaSyncReady() {
    const cur = jabhaState;
    if (!isAdmin || !cur || !cur.active || cur.phase !== "plan") return;
    const list = Object.keys(jabhaPicksOf(cur, jabhaPickDocs)).sort();
    if (JSON.stringify(list) !== JSON.stringify((cur.ready || []).slice().sort())) jabhaDo({ t: "ready", list }, true);
}

/* ===== حركات المنظم ===== */
async function jabhaCreate() {
    if (!isAdmin || !currentUser) return roomToast("المنظم بس يفتح الطاولة", "lock");
    if (jabhaActiveGame() && jabhaState.phase !== "over") return jabhaOpen();
    const gid = "j" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    const r = await jabhaDo({ t: "create", gid, name: jabhaMyName() });
    if (r && r.s) { jabhaState = r.s; jabhaOpen(); }
}
function jabhaHostStart() { jabhaDo({ t: "start" }); }
function jabhaSetLead(uid) { jabhaDo({ t: "lead", uid }); }
async function jabhaHostReveal() {
    const s = jabhaState;
    if (!isAdmin || !s || s.phase !== "plan" || jabhaBusy) return;
    const miss = ["b", "r"].filter(t => (s.ready || []).indexOf(t) === -1);
    if (miss.length && !await uiConfirm("قائد " + miss.map(t => JABHA_T[t]).join(" و") + " ما وزّع. تكشف الحين؟ (جبهاته فاضية)", { ok: "اكشف", danger: false })) return;
    jabhaBusy = true; jabhaRender();
    try {
        const snap = await firebaseDB.collection("jabhaPicks").where("gid", "==", s.gid).get();
        const docs = {};
        snap.forEach(d => { docs[d.id] = d.data(); });
        await jabhaDo({ t: "reveal", a: jabhaPicksOf(s, docs) });
    } catch (e) { roomToast("ما قدرت أكشف: " + e.message, "alert"); }
    finally { jabhaBusy = false; jabhaRender(); }
}
function jabhaHostNext() { jabhaDo({ t: "next" }); }
async function jabhaKick(uid) { if (await uiConfirm("تطلّع " + jabhaName(jabhaState, uid) + " من الطاولة؟")) jabhaDo({ t: "leave", uid }); }
async function jabhaEnd() { if (await uiConfirm("تنهي اللعبة الحين؟ الفايز صاحب القاعدة الأقوى")) jabhaDo({ t: "end" }); }
async function jabhaCloseTable() { if (await uiConfirm("تسكّر الطاولة؟")) jabhaDo({ t: "close" }); }
async function jabhaNewTable() { const r = await jabhaDo({ t: "close" }, true); if (r && r.s) { jabhaState = r.s; await jabhaCreate(); } }

/* ===== حركات اللاعبين ===== */
function jabhaJoin(team) { jabhaDo({ t: "join", team, name: jabhaMyName(), av: (currentUserDocData && currentUserDocData.photoURL) || "" }); }
function jabhaSwitch() { const p = (jabhaState.players || {})[jabhaMe()]; if (p) jabhaDo({ t: "team", team: jabhaOther(p.t) }); }
function jabhaLeave() { jabhaDo({ t: "leave" }); }
function jabhaStep(i, d) {
    const x = jabhaDraft.slice(), left = JABHA.TROOPS - (x[0] + x[1] + x[2]);
    if (d > 0 && left <= 0) return;
    x[i] = Math.max(0, Math.min(JABHA.TROOPS, x[i] + d));
    jabhaDraft = x; jabhaRender();
}
async function jabhaConfirm() {
    const s = jabhaState, me = jabhaMe(), p = s && (s.players || {})[me];
    if (!s || s.phase !== "plan" || !p || s.lead[p.t] !== me || jabhaBusy || jabhaMyCur(s)) return;
    const a = jabhaDraft.slice();
    if (a[0] + a[1] + a[2] !== JABHA.TROOPS) return roomToast("وزّع كل الجنود (" + JABHA.TROOPS + ")", "alert");
    if (!await uiConfirm("تثبّت التوزيع؟ " + JABHA_F.map((f, i) => f + " " + a[i]).join(" · ") + " (ما يتغيّر)", { ok: "ثبّت", danger: false })) return;
    jabhaBusy = true; jabhaRender();
    try {
        const doc = { gid: s.gid, round: s.round, t: p.t, a };
        await jabhaPickRef(me).set(doc);
        jabhaMyPick = doc;
        jabhaSfx("tick");
    } catch (e) { roomToast("ما وصل توزيعك، جرّب مرة ثانية", "alert"); }
    finally { jabhaBusy = false; jabhaRender(); }
}
function jabhaMic() { if (typeof baraMic === "function") baraMic(); }

/* ===== الواجهة (شكل برا السالفة: css/bara.css، والزيادات في css/jabha.css) ===== */
function jabhaOpen() {
    if (!jabhaActiveGame()) return;
    let el = document.getElementById("jabhaScreen");
    if (!el) {
        el = document.createElement("div");
        el.id = "jabhaScreen";
        el.className = "bara-screen jabha-screen";
        el.setAttribute("role", "dialog");
        el.setAttribute("aria-label", "الجبهات الثلاث");
        document.body.appendChild(el);
    }
    if (!jabhaIsOpen) { try { window.history.pushState({ roomOpen: true, jabhaOpen: true }, ""); } catch (e) {} }
    jabhaIsOpen = true; jabhaLastHTML = "";
    el.classList.add("open");
    document.body.classList.add("bara-open");
    if (typeof baraUnlockAudio === "function") baraUnlockAudio();
    if (typeof baraLoadSfx === "function") baraLoadSfx();
    jabhaRender();
}
function jabhaClose(fromPop) {
    if (!fromPop && jabhaIsOpen && window.history.state && window.history.state.jabhaOpen) { window.history.back(); return; }
    jabhaIsOpen = false; jabhaRulesOpen = false; jabhaLastHTML = "";
    const el = document.getElementById("jabhaScreen");
    if (el) { el.classList.remove("open"); el.innerHTML = ""; }
    if (!document.querySelector(".bara-screen.open")) document.body.classList.remove("bara-open");
}
function jabhaToggleRules() { jabhaRulesOpen = !jabhaRulesOpen; jabhaRender(); }

function jabhaRoomPill() {
    const s = jabhaState;
    if (!s || !s.active || !roomState.isLive) return "";
    const t = s.phase === "lobby" ? "اختار فريقك (" + s.pids.length + "/" + JABHA.MAX_P + ")" : s.phase === "over" ? "انتهت، شوف الفايز" : "الجولة " + s.round + " · " + s.base.b + " ضد " + s.base.r;
    return `<button class="som-pill bara-pill jabha-pill" onclick="jabhaOpen()"><span class="som-pill-dot"></span><span class="som-pill-t"><b>الجبهات الثلاث</b> · ${escapeHTML(t)}</span><span class="som-pill-go">افتح ${ic("chevron-right")}</span></button>`;
}

function jabhaAv(s, uid) {
    const p = s.players[uid] || {};
    const url = p.av || getPlayerAvatar(p.name || "?").url;
    return `<img class="bara-av" src="${safeSrc(cdnThumb(url))}" alt="" loading="lazy">`;
}

/* القاعدتين فوق */
function jabhaBasesHTML(s) {
    const bar = t => {
        const v = (s.base || {})[t] || 0, pct = Math.max(0, Math.min(100, v / JABHA.BASE * 100));
        return `<div class="jabha-base ${t}${s.win === t ? " win" : ""}"><div class="jabha-base-h"><b>${JABHA_T[t]}</b><span>${v}</span></div><div class="jabha-bar"><i style="width:${pct}%"></i></div></div>`;
    };
    return `<div class="jabha-bases">${bar("b")}${bar("r")}</div>`;
}

function jabhaTeamsHTML(s) {
    const me = jabhaMe();
    const col = t => {
        const list = jabhaTeam(s, t);
        return `<div class="jabha-team ${t}"><div class="jabha-team-h">${JABHA_T[t]} <small>${list.length}</small></div>${list.map(u => {
            const p = s.players[u] || {}, lead = jabhaLeadOf(s, t) === u;
            let tail = lead ? `<span class="jabha-lead" aria-label="القائد">${icf("crown")}</span>` : "";
            if (s.phase === "lobby" && isAdmin && !lead) tail += `<button class="jabha-mk" onclick="jabhaSetLead(${jsArg(u)})">قائد</button>`;
            if (s.phase === "lobby" && isAdmin && u !== me) tail += `<button class="bara-x" onclick="jabhaKick(${jsArg(u)})" aria-label="طلّع ${escapeHTML(p.name || "")}">${ic("x")}</button>`;
            return `<div class="jabha-mem${u === me ? " me" : ""}">${jabhaAv(s, u)}<span>${escapeHTML(p.name || "لاعب")}</span>${tail}</div>`;
        }).join("") || `<div class="jabha-empty">ما أحد للحين</div>`}</div>`;
    };
    return `<div class="jabha-teams">${col("b")}${col("r")}</div>`;
}

/* الجبهات الثلاث بعد الكشف */
function jabhaFrontsHTML(s) {
    const r = s.res;
    if (!r) return "";
    return `<div class="jabha-fronts">${JABHA_F.map((f, i) => `<div class="jabha-front ${r.w[i] || "tie"}"><div class="jabha-f-n">${f}</div>
<div class="jabha-f-v"><b class="b">${r.a.b[i]}</b><span>ضد</span><b class="r">${r.a.r[i]}</b></div>
<div class="jabha-f-w">${r.w[i] ? JABHA_T[r.w[i]] : "تعادل"}</div></div>`).join("")}</div>`;
}
function jabhaSumHTML(s) {
    const r = s.res;
    if (!r) return "";
    const t = r.dmg.r ? "r" : r.dmg.b ? "b" : "";
    const txt = t ? `<b>${JABHA_T[jabhaOther(t)]}</b> أخذ ${r.dmg[t] >= JABHA.HIT3 ? "الجبهات الثلاث" : "جبهتين"} · قاعدة ${JABHA_T[t]} \u2066−${r.dmg[t]}\u2069` : "ما أحد أخذ جبهتين، القواعد سليمة";
    return `<div class="najin-sum ${t ? "clash" : "coop"}">${txt}</div>`;
}

function jabhaPlanHTML(s) {
    const me = jabhaMe(), p = (s.players || {})[me];
    let h = `<div class="bara-panel"><div class="bara-p-t">الجولة ${s.round} من ${s.maxRounds || JABHA.ROUNDS} · الشورة</div>
<div class="bara-p-s">${p ? "تسمع فريقك بس، والقائد يوزّع " + JABHA.TROOPS + " جنود بالسر" : "الفريقين يتشاورون، وأنت تسمع الاثنين"}</div></div>`;
    h += `<div class="jabha-ready">${["b", "r"].map(t => `<span class="${t}${(s.ready || []).indexOf(t) !== -1 ? " on" : ""}">${JABHA_T[t]}: ${(s.ready || []).indexOf(t) !== -1 ? "وزّع" + " " + ic("check") : "يتشاورون..."}</span>`).join("")}</div>`;
    if (p && s.lead[p.t] === me) {
        const mine = jabhaMyCur(s);
        if (mine) h += `<div class="bara-panel word"><div class="bara-p-k">توزيعك (ما يتغيّر)</div><div class="jabha-mine">${JABHA_F.map((f, i) => `<span>${f}<b>${mine.a[i]}</b></span>`).join("")}</div><div class="bara-p-s">ننتظر الفريق الثاني</div></div>`;
        else {
            const left = JABHA.TROOPS - (jabhaDraft[0] + jabhaDraft[1] + jabhaDraft[2]);
            h += `<div class="bara-sec">أنت القائد: وزّع جنودك</div><div class="jabha-plan ${p.t}">${JABHA_F.map((f, i) => `<div class="jabha-slot"><span>${f}</span>
<button class="som-ic" onclick="jabhaStep(${i},1)" aria-label="زيد ${f}" ${left <= 0 ? "disabled" : ""}>+</button><b>${jabhaDraft[i]}</b>
<button class="som-ic" onclick="jabhaStep(${i},-1)" aria-label="نقّص ${f}" ${jabhaDraft[i] <= 0 ? "disabled" : ""}>−</button></div>`).join("")}</div>
<div class="jabha-left${left ? "" : " ok"}">${left ? "باقي " + left + " جنود" : "وزّعت الكل"}</div>`;
        }
    } else if (p) h += `<div class="som-note">قائدكم ${escapeHTML(jabhaName(s, s.lead[p.t]))} يوزّع، ساعدوه بالمايك</div>`;
    return h + jabhaTeamsHTML(s);
}

function jabhaBodyHTML(s) {
    if (s.phase === "lobby") return `<div class="bara-panel"><div class="bara-p-t">اختار فريقك</div><div class="bara-p-s">${s.pids.length} من ${JABHA.MAX_P} · كل فريق له قائد يوزّع الجنود</div></div>${jabhaTeamsHTML(s)}`;
    let h = jabhaBasesHTML(s);
    if (s.phase === "plan") return h + jabhaPlanHTML(s);
    if (s.phase === "result") return h + `<div class="bara-panel"><div class="bara-p-t">نتيجة الجولة ${s.res ? s.res.round : s.round}</div><div class="bara-p-s">الكلام مفتوح للكل · باقي ${(s.maxRounds || JABHA.ROUNDS) - s.round} جولات</div></div>${jabhaFrontsHTML(s)}${jabhaSumHTML(s)}${jabhaTeamsHTML(s)}`;
    return h + `<div class="bara-panel word"><div class="bara-p-k">انتهت اللعبة</div><div class="bara-word">${s.win === "tie" ? "تعادل" : "فاز " + JABHA_T[s.win]}</div><div class="bara-p-s">${(s.base.b <= 0 || s.base.r <= 0) ? "قاعدة انهارت" : "القاعدة الأقوى بعد آخر جولة"}</div></div>${jabhaFrontsHTML(s)}${jabhaSumHTML(s)}${jabhaTeamsHTML(s)}`;
}

function jabhaActHTML(s) {
    const me = jabhaMe(), p = (s.players || {})[me];
    let h = "";
    if (s.phase === "lobby") {
        if (!currentUser) h = `<div class="som-note">سجّل دخولك عشان تلعب</div>`;
        else if (p) h = `<div class="som-btns"><button class="som-b ghost" onclick="jabhaSwitch()">بدّل للفريق ${JABHA_T[jabhaOther(p.t)]}</button><button class="som-b ghost" onclick="jabhaLeave()">اطلع</button></div>`;
        else h = `<div class="som-btns"><button class="som-b jabha-jb" onclick="jabhaJoin('b')" ${s.pids.length >= JABHA.MAX_P ? "disabled" : ""}>انضم للأزرق</button><button class="som-b jabha-jr" onclick="jabhaJoin('r')" ${s.pids.length >= JABHA.MAX_P ? "disabled" : ""}>انضم للأحمر</button></div>`;
    }
    if (s.phase === "plan" && p && s.lead[p.t] === me && !jabhaMyCur(s)) {
        const ok = jabhaDraft[0] + jabhaDraft[1] + jabhaDraft[2] === JABHA.TROOPS;
        h += `<button class="som-b gold" onclick="jabhaConfirm()" ${ok && !jabhaBusy ? "" : "disabled"}>${ic("check")} ثبّت التوزيع</button>`;
    }
    if (isAdmin) {
        if (s.phase === "lobby" && typeof gbLobbyHTML === "function") h += gbLobbyHTML("jabha", s);
        const nb = jabhaTeam(s, "b").length, nr = jabhaTeam(s, "r").length;
        if (s.phase === "lobby") h += `<button class="som-b brand" onclick="jabhaHostStart()" ${nb && nr ? "" : "disabled"}>${ic("rocket")} ابدأ (${nb} ضد ${nr})</button>`;
        else if (s.phase === "plan") {
            const all = (s.ready || []).length === 2;
            h += `<button class="som-b brand" onclick="jabhaHostReveal()" ${jabhaBusy ? "disabled" : ""}>${ic("eye")} ${jabhaBusy ? "لحظة..." : all ? "اكشف الجبهات" : "اكشف (فيه قائد ما وزّع)"}</button>`;
        } else if (s.phase === "result") h += `<button class="som-b brand" onclick="jabhaHostNext()">${ic("chevron-right")} الجولة ${s.round + 1}</button>`;
        let b = "";
        if (s.phase === "plan" || s.phase === "result") b += `<button onclick="jabhaEnd()">${ic("power")} إنهاء اللعبة</button>`;
        else if (s.phase === "over") b += `<button onclick="jabhaNewTable()">${ic("plus")} طاولة جديدة</button><button onclick="jabhaCloseTable()">${ic("x")} سكّر الطاولة</button>`;
        else b += `<button onclick="jabhaCloseTable()">${ic("x")} إلغاء الطاولة</button>`;
        h += `<div class="som-host">${b}</div>`;
    }
    return h;
}

function jabhaRulesHTML() {
    return `<div class="som-rules" role="document" onclick="if(event.target===this)jabhaToggleRules()">
<div class="som-rules-in">
<div class="som-rules-h"><b>طريقة اللعب</b><button class="som-ic" onclick="jabhaToggleRules()" aria-label="سكّر">${ic("x")}</button></div>
<ol>
<li>فريقين: <b>الأزرق</b> و<b>الأحمر</b>، كل واحد يختار فريقه، ولكل فريق قائد. وقاعدة كل فريق <b>${JABHA.BASE}</b>.</li>
<li><b>الشورة:</b> كل فريق يسمع نفسه بس (الحضور يسمعون الكل)، والقائد يوزّع <b>${JABHA.TROOPS} جنود</b> بالسر على 3 جبهات: اليمين والوسط واليسار.</li>
<li><b>الكشف:</b> كل جبهة للي حط فيها جنود أكثر، والتساوي محد ياخذها.</li>
<li>جبهتين ← قاعدة الخصم <b>\u2066−${JABHA.HIT2}\u2069</b>. الثلاث ← <b>\u2066−${JABHA.HIT3}\u2069</b>.</li>
<li>بعد الكشف الكلام مفتوح للكل: احلفوا، وهوّلوا، وخدعوا.</li>
<li>تنتهي لما قاعدة توصل صفر، أو بعد ${JABHA.ROUNDS} جولات والأقوى يفوز.</li>
</ol>
<p>اللي يحط كل جنوده في جبهة وحدة يخسر الثنتين الباقية!</p>
</div></div>`;
}

function jabhaMicBtn() {
    if (!currentUser) return "";
    const seat = (roomState.mics || []).findIndex(m => m && m.uid === currentUser.uid);
    if (seat === -1) return `<button class="som-ic dim" onclick="jabhaMic()" aria-label="اطلع على المايك">${ic("mic")}</button>`;
    const muted = roomState.mics[seat].muted;
    return `<button class="som-ic ${muted ? "off" : "on"}" onclick="jabhaMic()" aria-label="${muted ? "شغّل المايك" : "اكتم المايك"}">${ic(muted ? "mic-off" : "mic")}</button>`;
}

function jabhaRender() {
    if (typeof gbViewRender === "function" && gbViewRender("jabha", jabhaRender)) return;
    const el = document.getElementById("jabhaScreen");
    if (!el || !jabhaIsOpen) return;
    const s = jabhaState;
    if (!s || !s.active) { jabhaClose(true); return; }
    const sub = { lobby: "اختار فريقك", plan: "الشورة", result: "الكشف", over: "النتيجة" }[s.phase] || "";
    const html = `
<div class="som-top">
<button class="som-ic" onclick="jabhaClose()" aria-label="رجوع للغرفة">${icf("back")}</button>
<div class="som-title"><b>الجبهات الثلاث</b><span>${escapeHTML(sub)}</span></div>
<div class="som-top-btns">${typeof gbViewBtn === "function" ? gbViewBtn("jabha") : ""}${jabhaMicBtn()}<button class="som-ic" onclick="jabhaToggleRules()" aria-label="طريقة اللعب">${icf("book")}</button></div>
</div>
<div class="bara-body">${jabhaBodyHTML(s)}</div>
<div class="bara-act">${jabhaActHTML(s)}</div>
${jabhaRulesOpen ? jabhaRulesHTML() : ""}`;
    if (html === jabhaLastHTML) return;
    const sc = el.querySelector(".bara-body"), keep = sc ? sc.scrollTop : 0;
    jabhaLastHTML = html;
    el.innerHTML = html;
    const nb = el.querySelector(".bara-body");
    if (nb) nb.scrollTop = keep;
}

if (typeof module !== "undefined") module.exports = { JABHA, jabhaScore, jabhaSplit, jabhaReduce, jabhaGateFor, jabhaTeam };
