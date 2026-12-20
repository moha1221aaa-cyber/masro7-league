/* لعبة "الشفرة" في الغرفة الصوتية (19 ديسمبر 2026، طلب محمد: لعبة فرق بالتلميحات باسمنا وشكلنا):
   - فريقين (الأزرق b والأحمر r)، كل لاعب يختار فريقه، ولكل فريق "صاحب الشفرة" (القائد، أول واحد انضم، والمنظم يغيّره).
   - 16 كلمة: الفريق اللي يبدأ له 6، والثاني 5، و4 محايدة، و1 "لغم". الخريطة في shifraKeys/<gid>
     (المنظم والقائدين بس يقرونها، firestore.rules)، والباقين يشوفون الكلمات بس.
   - دور الفريق: القائد يكتب تلميح كلمة وحدة ورقم (كم كلمة يقصد) ← الفريق يتشاور (يسمعون فريقهم بس، والقائد مكتوم عنهم،
     والحضور يسمعون الكل: ROOM_GATES في js/voice.js) ويختارون كلمة كلمة، لين الرقم +1، أو يوقفون.
   - كلمة فريقك: كمّل. محايدة أو للخصم: الدور ينتقل. اللغم: خسرتوا. أول فريق يكشف كل كلماته يفوز.
   - جهاز المنظم يحكم كل اختيار من الخريطة على طول (مثل من سبق لبق)، والباقي بزر المنظم. */

const SHIFRA = { MIN_T: 2, MAX_P: 12, N: 16, FIRST: 6, SECOND: 5, NEUTRAL: 4, MAX_N: 6, CLUE_MAX: 24 };
const SHIFRA_T = { b: "الأزرق", r: "الأحمر" };
const SHIFRA_WORDS = "قمر شمس نجمة بحر نهر جبل صحراء رمل مطر غيمة برق ريح ثلج نار ماء شجرة نخلة وردة زيتون تمر قهوة شاي حليب عسل خبز ملح سكر بيض رز كبسة سمك دجاج لحم برتقال تفاح موز عنب بطيخ ليمون فلفل أسد نمر ذئب ثعلب جمل حصان غزال صقر نسر حمامة بومة غراب ببغاء دلفين حوت قرش أخطبوط سلحفاة ثعبان عقرب نحلة نملة فراشة عنكبوت قطة كلب أرنب فأر فيل زرافة قرد دب بطريق سيارة طيارة قطار سفينة دراجة صاروخ قارب باص شاحنة مظلة خيمة بيت قصر برج جسر مسجد سوق مدرسة مستشفى مطار ملعب حديقة مكتبة متحف سجن بنك مطبخ باب نافذة درج سقف جدار كرسي طاولة سرير مرآة ساعة مفتاح قفل شمعة مصباح كتاب قلم دفتر حقيبة نظارة خاتم تاج سيف درع قوس سهم مدفع رمح خنجر كرة مضرب صافرة كأس ميدالية علم خريطة بوصلة جوال كمبيوتر كاميرا تلفزيون راديو سماعة شاشة بطارية سلك روبوت ليزر مغناطيس عجلة محرك مروحة مكيف ثلاجة فرن إبريق فنجان صحن ملعقة سكين شوكة قدر طبيب معلم شرطي طيار بحار جندي ملك أمير وزير قاضي محامي مهندس رسام شاعر مغني لاعب حارس حكم مدرب طباخ نجار حداد خياط فلاح صياد راعي تاجر لص جاسوس ساحر عين قلب يد رأس أذن أنف سن شعر ظل صوت حلم ذاكرة سر كنز لغز جائزة هدية رسالة طابع عملة ذهب فضة ألماس لؤلؤ حديد خشب زجاج ورق قطن حرير جلد عيد رمضان صيف شتاء ربيع خريف ليل فجر ظهر غروب مدينة قرية جزيرة غابة كهف واحة بئر سد ميناء نفق".split(" ");

/* ===== القوانين ===== */
function shifraOther(t) { return t === "b" ? "r" : "b"; }
function shifraName(s, uid) { const p = ((s && s.players) || {})[uid]; return p ? p.name : "لاعب"; }
function shifraTeam(s, t) { return (s.pids || []).filter(u => ((s.players || {})[u] || {}).t === t); }
function shifraLeadOf(s, t) { const team = shifraTeam(s, t), l = (s.lead || {})[t]; return team.indexOf(l) !== -1 ? l : (team[0] || ""); }
function shifraNew(gid, uid, name, now) {
    return { active: true, gid, phase: "lobby", hostUid: uid, hostName: name, pids: [], players: {}, lead: { b: "", r: "" },
        words: [], open: [], first: "b", turn: "b", need: { b: 0, r: 0 }, clue: null, left: 0, g: null, last: null, n: 0,
        win: "", why: "", key: null, log: [], v: 1, at: now };
}
function shifraLog(s, t) { s.log = (s.log || []).concat(t).slice(-8); }
function shifraRand(n) {
    try { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; } catch (e) { return Math.floor(Math.random() * n); }
}
function shifraShuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = shifraRand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
/* لوحة جديدة: 16 كلمة مختلفة والخريطة (b و r و n و x) */
function shifraDeal(first, bank) {
    const words = shifraShuffle(bank || SHIFRA_WORDS).slice(0, SHIFRA.N);
    const other = shifraOther(first);
    const key = shifraShuffle([].concat(Array(SHIFRA.FIRST).fill(first), Array(SHIFRA.SECOND).fill(other), Array(SHIFRA.NEUTRAL).fill("n"), ["x"]));
    return { words, key };
}
function shifraFound(s, t) { return (s.open || []).filter(c => c === t).length; }
function shifraNorm(w) { return String(w || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").trim(); }
function shifraClueOk(s, w) {
    const x = String(w || "").trim();
    if (!x || x.length > SHIFRA.CLUE_MAX) return "اكتب تلميح (كلمة وحدة)";
    if (/\s/.test(x)) return "التلميح كلمة وحدة بس";
    const nx = shifraNorm(x);
    if ((s.words || []).some((wd, i) => !(s.open || [])[i] && (shifraNorm(wd) === nx || nx.indexOf(shifraNorm(wd)) !== -1))) return "التلميح ما يكون كلمة من اللوحة";
    return "";
}

function shifraReduce(s0, a, ctx) {
    const now = ctx.now, me = ctx.uid, E = m => ({ err: m });
    if (!a || !a.t) return E("حركة غلط");
    if (a.t === "create") {
        if (!ctx.host) return E("المنظم بس يفتح الطاولة");
        if (s0 && s0.active && s0.phase !== "over") return E("فيه طاولة شغالة");
        return { s: shifraNew(String(a.gid), me, String(a.name || "المنظم").slice(0, 30), now) };
    }
    if (!s0 || !s0.active) return E("ما فيه طاولة");
    const s = JSON.parse(JSON.stringify(s0));
    s.pids = s.pids || []; s.players = s.players || {}; s.lead = s.lead || { b: "", r: "" }; s.open = s.open || [];
    if (a.t === "join" || a.t === "team") {
        if (s.phase !== "lobby") return E("اللعبة بدأت، انتظر الطاولة الجاية");
        const t = a.team === "r" ? "r" : "b";
        if (a.t === "join") {
            if (s.pids.indexOf(me) !== -1) return E("أنت داخل الطاولة");
            if (s.pids.length >= SHIFRA.MAX_P) return E("الطاولة مليانة (" + SHIFRA.MAX_P + " لاعب)");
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
    /* التلميح: قائد الفريق اللي عليه الدور (يغيّر clue و left و phase بس) */
    if (a.t === "clue") {
        if (s.phase !== "clue") return E("مو وقت التلميح");
        if (me !== s.lead[s.turn]) return E("التلميح لقائد " + SHIFRA_T[s.turn]);
        const bad = shifraClueOk(s, a.w);
        if (bad) return E(bad);
        const n = Math.floor(Number(a.n));
        if (!(n >= 1 && n <= SHIFRA.MAX_N)) return E("الرقم من 1 لين " + SHIFRA.MAX_N);
        s.clue = { w: String(a.w).trim(), n }; s.left = n + 1; s.phase = "guess";
        return { s };
    }
    /* الاختيار: عضو من الفريق اللي عليه الدور (مو القائد)، ويكتب g بس، وجهاز المنظم يحكم */
    if (a.t === "guess") {
        if (s.phase !== "guess") return E("مو وقت الاختيار");
        const p = s.players[me];
        if (!p || p.t !== s.turn || me === s.lead[s.turn]) return E("الاختيار لفريق " + SHIFRA_T[s.turn]);
        if (s.g) return E("لحظة، فيه اختيار ينحكم");
        const i = Math.floor(Number(a.i));
        if (!(i === -1 || (i >= 0 && i < SHIFRA.N && !s.open[i]))) return E("اختيار غلط");
        s.g = { by: me, i };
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
            if (shifraTeam(s, "b").length < SHIFRA.MIN_T || shifraTeam(s, "r").length < SHIFRA.MIN_T) return E("لازم كل فريق فيه " + SHIFRA.MIN_T + " على الأقل");
            if (!Array.isArray(a.words) || a.words.length !== SHIFRA.N) return E("اللوحة ناقصة");
            const first = a.first === "r" ? "r" : "b";
            s.lead = { b: shifraLeadOf(s, "b"), r: shifraLeadOf(s, "r") };
            Object.assign(s, { phase: "clue", words: a.words.map(w => String(w).slice(0, 20)), open: Array(SHIFRA.N).fill(""), first, turn: first,
                need: { [first]: SHIFRA.FIRST, [shifraOther(first)]: SHIFRA.SECOND }, clue: null, left: 0, g: null, last: null, n: 0, win: "", why: "", key: null });
            shifraLog(s, "يبدأ " + SHIFRA_T[first]);
            return { s };
        }
        /* الحكم: الخريطة من جهاز المنظم */
        case "judge": {
            if (s.phase !== "guess" || !s.g) return E("ما فيه اختيار");
            const key = a.key, g = s.g, t = s.turn;
            if (!Array.isArray(key) || key.length !== SHIFRA.N) return E("الخريطة ناقصة");
            s.g = null; s.n = (s.n || 0) + 1;
            if (g.i === -1) {
                s.last = { i: -1, by: g.by, t, c: "" };
                shifraLog(s, SHIFRA_T[t] + " وقفوا");
                s.turn = shifraOther(t); s.phase = "clue"; s.clue = null; s.left = 0;
                return { s };
            }
            const c = key[g.i];
            s.open[g.i] = c;
            s.last = { i: g.i, by: g.by, t, c };
            const end = (win, why) => { s.phase = "over"; s.win = win; s.why = why; s.key = key; s.clue = null; shifraLog(s, "فاز " + SHIFRA_T[win]); };
            if (c === "x") { end(shifraOther(t), "mine"); return { s }; }
            if (shifraFound(s, "b") >= s.need.b) { end("b", "all"); return { s }; }
            if (shifraFound(s, "r") >= s.need.r) { end("r", "all"); return { s }; }
            if (c === t) {
                s.left = Math.max(0, (s.left || 0) - 1);
                if (s.left > 0) return { s };
            }
            s.turn = shifraOther(t); s.phase = "clue"; s.clue = null; s.left = 0;
            return { s };
        }
        /* تخطّى: لو أحد علّق، الدور للفريق الثاني */
        case "skip": {
            if (s.phase !== "clue" && s.phase !== "guess") return E("مو وقته");
            s.turn = shifraOther(s.turn); s.phase = "clue"; s.clue = null; s.left = 0; s.g = null;
            shifraLog(s, "الدور لـ" + SHIFRA_T[s.turn]);
            return { s };
        }
        case "end": {
            if (s.phase === "lobby") { s.active = false; return { s }; }
            const nb = shifraFound(s, "b") / (s.need.b || 1), nr = shifraFound(s, "r") / (s.need.r || 1);
            s.phase = "over"; s.g = null; s.clue = null; s.why = "end"; s.win = nb > nr ? "b" : nr > nb ? "r" : "tie";
            if (Array.isArray(a.key)) s.key = a.key;
            shifraLog(s, "انتهت اللعبة");
            return { s };
        }
        case "close": { s.active = false; return { s }; }
    }
    return E("حركة غلط");
}

/* مين ما أسمعه: وقت التشاور (guess) كل لاعب يسمع فريقه بس، وفريق الدور ما يسمع قائده (القائد ما يلمّح بالكلام) */
function shifraGateFor(s, me) {
    if (!s || !s.active || s.phase !== "guess" || !me) return [];
    const p = (s.players || {})[me];
    if (!p) return [];
    const out = shifraTeam(s, shifraOther(p.t));
    const ld = (s.lead || {})[s.turn];
    if (p.t === s.turn && ld && ld !== me) out.push(ld);
    return out;
}

/* ===== الاتصال ===== */
let shifraState = null, shifraUnsub = null, shifraIsOpen = false, shifraRulesOpen = false, shifraLastHTML = "";
let shifraKey = null, shifraKeyUnsub = null, shifraKeyGid = "", shifraBusy = false, shifraJudging = false;
let shifraPick = -1, shifraClueW = "", shifraClueN = 1;

function shifraRef() { return firebaseDB.collection("room").doc("main").collection("games").doc("shifra"); }
function shifraKeyRef(gid) { return firebaseDB.collection("shifraKeys").doc(gid); }
function shifraNow() { return typeof bcNow === "function" ? bcNow() : Date.now(); }
function shifraMe() { const v = typeof gbViewMe === "function" ? gbViewMe("shifra") : null; return v !== null ? v : currentUser ? currentUser.uid : ""; }
function shifraMyName() {
    return (currentUserDocData && currentUserDocData.name) || (currentUser && (currentUser.displayName || String(currentUser.email || "").split("@")[0])) || "لاعب";
}
function shifraActiveGame() { return !!(shifraState && shifraState.active); }
if (typeof ROOM_GATES !== "undefined") ROOM_GATES.push(() => shifraGateFor(shifraState, shifraMe()));

async function shifraDo(a, quiet, as) {
    if (!firebaseDB || !currentUser) { roomToast("سجّل دخولك أول", "lock"); return null; }
    const ref = shifraRef();
    try {
        const out = await firebaseDB.runTransaction(async tx => {
            const snap = await tx.get(ref);
            const r = shifraReduce(snap.exists ? snap.data() : null, a, { uid: as || currentUser.uid, now: shifraNow(), host: !!isAdmin });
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

function shifraSfx(id, v, delay) { if (typeof baraSfx === "function" && (shifraIsOpen || roomScreenOpen)) { if (typeof baraLoadSfx === "function") baraLoadSfx(); baraSfx(id, v, delay); } }
function shifraSoundFor(prev, s) {
    if (!prev || !prev.active || !s || !s.active || prev.gid !== s.gid) return;
    if (s.phase === "lobby" && (s.pids || []).length > (prev.pids || []).length) shifraSfx("tick", 0.6);
    if (s.phase === "clue" && prev.phase === "lobby") shifraSfx("start_q");
    if (s.phase === "guess" && prev.phase === "clue") shifraSfx("whoosh");
    if ((s.n || 0) > (prev.n || 0) && s.last) {
        const p = (s.players || {})[shifraMe()], c = s.last.c;
        if (c === "x") shifraSfx("slam");
        else if (c && p) shifraSfx(c === p.t ? "correct" : "wrong", 0.9);
        else if (c) shifraSfx("reveal", 0.8);
        else shifraSfx("tick");
    }
    if (s.phase === "over" && prev.phase !== "over") { shifraSfx("match_end", 1, 0.8); shifraSfx("applause", 0.8, 1.2); }
}

function shifraWatch(on) {
    if (on && !shifraUnsub && firebaseDB) {
        shifraUnsub = shifraRef().onSnapshot(doc => shifraOnSnap(doc.exists ? doc.data() : null), () => {});
    } else if (!on) {
        if (shifraUnsub) { shifraUnsub(); shifraUnsub = null; }
        shifraListenKey(null);
        shifraClose(true);
    }
}

function shifraOnSnap(s) {
    const prev = shifraState;
    shifraState = s;
    const me = shifraMe(), act = !!(s && s.active);
    const pPhase = prev && prev.active ? prev.phase : "", nPhase = act ? s.phase : "";
    if (act && !(prev && prev.active) && s.phase === "lobby" && me !== s.hostUid && roomScreenOpen) roomToast("طاولة الشفرة فتحت، اختار فريقك", "users");
    if (act && pPhase === "lobby" && nPhase === "clue" && (s.pids || []).indexOf(me) !== -1 && roomScreenOpen && !shifraIsOpen) shifraOpen();
    shifraSoundFor(prev, s);
    if (act && (!prev || prev.turn !== s.turn || prev.phase !== s.phase || (prev.open || []).join() !== (s.open || []).join())) shifraPick = -1;
    if (act && prev && prev.phase !== "clue" && s.phase === "clue") { shifraClueW = ""; shifraClueN = 1; }
    if (!act && shifraIsOpen) shifraClose(true);
    if (pPhase !== nPhase || (prev && s && (prev.pids || []).length !== (s.pids || []).length)) {
        if (typeof renderRoomUI === "function") renderRoomUI();
    }
    if (typeof roomGateTick === "function") roomGateTick();
    const lead = act && s.phase !== "lobby" && ((s.lead || {}).b === me || (s.lead || {}).r === me);
    shifraListenKey(act && s.phase !== "lobby" && s.phase !== "over" && (isAdmin || lead) ? s.gid : null);
    shifraHostJudge();
    shifraRender();
}

/* الخريطة: المنظم والقائدين بس */
function shifraListenKey(gid) {
    if (gid && gid === shifraKeyGid) return;
    if (shifraKeyUnsub) { shifraKeyUnsub(); shifraKeyUnsub = null; }
    shifraKeyGid = gid || "";
    if (!gid) { shifraKey = null; return; }
    if (!firebaseDB) return;
    shifraKeyUnsub = shifraKeyRef(gid).onSnapshot(d => {
        const v = d.exists ? d.data() : null;
        shifraKey = v && v.gid === gid && Array.isArray(v.k) ? v.k : null;
        shifraHostJudge(); shifraRender();
    }, () => {});
}
/* الخريطة تطلع على الشاشة للقائدين، وللمنظم لو مو لاعب (لو يلعب عضو عادي ما يشوفها، وجهازه يحكم فيها بس) */
function shifraKeyOf(s) {
    if (s && s.key) return s.key;
    const me = shifraMe(), lead = s && ((s.lead || {}).b === me || (s.lead || {}).r === me);
    return lead || (isAdmin && s && (s.pids || []).indexOf(me) === -1) ? shifraKey : null;
}

/* جهاز المنظم يحكم الاختيار أول ما يوصل */
async function shifraHostJudge() {
    const s = shifraState;
    if (!isAdmin || !s || !s.active || s.phase !== "guess" || !s.g || shifraJudging) return;
    if (!shifraKey) return;
    shifraJudging = true;
    try { await shifraDo({ t: "judge", key: shifraKey }, true); }
    finally { shifraJudging = false; }
    const n = shifraState;
    if (n && n.phase === "guess" && n.g) setTimeout(shifraHostJudge, 300);
}

/* ===== حركات المنظم ===== */
async function shifraCreate() {
    if (!isAdmin || !currentUser) return roomToast("المنظم بس يفتح الطاولة", "lock");
    if (shifraActiveGame() && shifraState.phase !== "over") return shifraOpen();
    const gid = "f" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    const r = await shifraDo({ t: "create", gid, name: shifraMyName() });
    if (r && r.s) { shifraState = r.s; shifraOpen(); }
}
async function shifraHostStart() {
    const s = shifraState;
    if (!isAdmin || !s || s.phase !== "lobby" || shifraBusy) return;
    shifraBusy = true; shifraRender();
    try {
        const first = shifraRand(2) ? "r" : "b", d = shifraDeal(first);
        /* الخريطة أول (المنظم بس يكتبها)، وبعدها اللوحة للكل */
        await shifraKeyRef(s.gid).set({ gid: s.gid, k: d.key });
        shifraKey = d.key;
        await shifraDo({ t: "start", words: d.words, first });
    } catch (e) { roomToast("ما قدرت أبدأ: " + e.message, "alert"); }
    finally { shifraBusy = false; shifraRender(); }
}
function shifraSetLead(uid) { shifraDo({ t: "lead", uid }); }
async function shifraSkip() { if (await uiConfirm("تنقل الدور للفريق الثاني؟", { ok: "انقل", danger: false })) shifraDo({ t: "skip" }); }
async function shifraKick(uid) { if (await uiConfirm("تطلّع " + shifraName(shifraState, uid) + " من الطاولة؟")) shifraDo({ t: "leave", uid }); }
async function shifraEnd() { if (await uiConfirm("تنهي اللعبة الحين؟ الفايز اللي كشف نسبة أكثر من كلماته")) shifraDo({ t: "end", key: shifraKey }); }
async function shifraCloseTable() { if (await uiConfirm("تسكّر الطاولة؟")) shifraDo({ t: "close" }); }
async function shifraNewTable() { const r = await shifraDo({ t: "close" }, true); if (r && r.s) { shifraState = r.s; await shifraCreate(); } }

/* ===== حركات اللاعبين ===== */
function shifraJoin(team) { shifraDo({ t: "join", team, name: shifraMyName(), av: (currentUserDocData && currentUserDocData.photoURL) || "" }); }
function shifraSwitch() { const p = (shifraState.players || {})[shifraMe()]; if (p) shifraDo({ t: "team", team: shifraOther(p.t) }); }
function shifraLeave() { shifraDo({ t: "leave" }); }
function shifraCanGuess(s) {
    const me = shifraMe(), p = s && (s.players || {})[me];
    return !!(s && s.phase === "guess" && p && p.t === s.turn && s.lead[s.turn] !== me && !s.g);
}
function shifraTap(i) {
    const s = shifraState;
    if (!shifraCanGuess(s) || (s.open || [])[i]) return;
    shifraPick = shifraPick === i ? -1 : i; shifraRender();
}
async function shifraGuess(i) {
    const s = shifraState;
    if (!shifraCanGuess(s) || shifraBusy) return;
    if (i === -1 && !await uiConfirm("توقفون وتعطون الدور للفريق الثاني؟", { ok: "نوقف", danger: false })) return;
    shifraBusy = true; shifraRender();
    try { await shifraDo({ t: "guess", i }); shifraPick = -1; }
    finally { shifraBusy = false; shifraRender(); }
}
function shifraClueIn(v) { shifraClueW = String(v || "").slice(0, SHIFRA.CLUE_MAX); }
function shifraClueStep(d) { shifraClueN = Math.max(1, Math.min(SHIFRA.MAX_N, shifraClueN + d)); shifraRender(); }
async function shifraSendClue() {
    const s = shifraState;
    if (!s || s.phase !== "clue" || s.lead[s.turn] !== shifraMe() || shifraBusy) return;
    const bad = shifraClueOk(s, shifraClueW);
    if (bad) return roomToast(bad, "alert");
    shifraBusy = true; shifraRender();
    try { await shifraDo({ t: "clue", w: shifraClueW.trim(), n: shifraClueN }); }
    finally { shifraBusy = false; shifraRender(); }
}
function shifraMic() { if (typeof baraMic === "function") baraMic(); }

/* ===== الواجهة (شكل برا السالفة: css/bara.css، والزيادات في css/shifra.css) ===== */
function shifraOpen() {
    if (!shifraActiveGame()) return;
    let el = document.getElementById("shifraScreen");
    if (!el) {
        el = document.createElement("div");
        el.id = "shifraScreen";
        el.className = "bara-screen shifra-screen";
        el.setAttribute("role", "dialog");
        el.setAttribute("aria-label", "الشفرة");
        document.body.appendChild(el);
    }
    if (!shifraIsOpen) { try { window.history.pushState({ roomOpen: true, shifraOpen: true }, ""); } catch (e) {} }
    shifraIsOpen = true; shifraLastHTML = "";
    el.classList.add("open");
    document.body.classList.add("bara-open");
    if (typeof baraUnlockAudio === "function") baraUnlockAudio();
    if (typeof baraLoadSfx === "function") baraLoadSfx();
    shifraRender();
}
function shifraClose(fromPop) {
    if (!fromPop && shifraIsOpen && window.history.state && window.history.state.shifraOpen) { window.history.back(); return; }
    shifraIsOpen = false; shifraRulesOpen = false; shifraLastHTML = "";
    const el = document.getElementById("shifraScreen");
    if (el) { el.classList.remove("open"); el.innerHTML = ""; }
    if (!document.querySelector(".bara-screen.open")) document.body.classList.remove("bara-open");
}
function shifraToggleRules() { shifraRulesOpen = !shifraRulesOpen; shifraRender(); }

function shifraRoomPill() {
    const s = shifraState;
    if (!s || !s.active || !roomState.isLive) return "";
    const t = s.phase === "lobby" ? "اختار فريقك (" + s.pids.length + "/" + SHIFRA.MAX_P + ")" : s.phase === "over" ? "انتهت، شوف الفايز" : "دور " + SHIFRA_T[s.turn];
    return `<button class="som-pill bara-pill shifra-pill" onclick="shifraOpen()"><span class="som-pill-dot"></span><span class="som-pill-t"><b>الشفرة</b> · ${escapeHTML(t)}</span><span class="som-pill-go">افتح ${ic("chevron-right")}</span></button>`;
}

function shifraAv(s, uid) {
    const p = s.players[uid] || {};
    const url = p.av || getPlayerAvatar(p.name || "?").url;
    return `<img class="bara-av" src="${safeSrc(cdnThumb(url))}" alt="" loading="lazy">`;
}

function shifraTeamsHTML(s) {
    const me = shifraMe();
    const col = t => {
        const list = shifraTeam(s, t), ld = s.phase === "lobby" ? shifraLeadOf(s, t) : s.lead[t];
        const score = s.phase === "lobby" ? "" : ` <small>${shifraFound(s, t)}/${(s.need || {})[t] || 0}</small>`;
        return `<div class="jabha-team ${t}${s.phase !== "lobby" && s.phase !== "over" && s.turn === t ? " turn" : ""}"><div class="jabha-team-h">${SHIFRA_T[t]}${score}</div>${list.map(u => {
            const p = s.players[u] || {}, lead = ld === u;
            let tail = lead ? `<span class="jabha-lead" aria-label="صاحب الشفرة">${icf("key")}</span>` : "";
            if (s.phase === "lobby" && isAdmin && !lead) tail += `<button class="jabha-mk" onclick="shifraSetLead(${jsArg(u)})">قائد</button>`;
            if (s.phase === "lobby" && isAdmin && u !== me) tail += `<button class="bara-x" onclick="shifraKick(${jsArg(u)})" aria-label="طلّع ${escapeHTML(p.name || "")}">${ic("x")}</button>`;
            return `<div class="jabha-mem${u === me ? " me" : ""}">${shifraAv(s, u)}<span>${escapeHTML(p.name || "لاعب")}</span>${tail}</div>`;
        }).join("") || `<div class="jabha-empty">ما أحد للحين</div>`}</div>`;
    };
    return `<div class="jabha-teams">${col("b")}${col("r")}</div>`;
}

function shifraGridHTML(s) {
    const key = shifraKeyOf(s), can = shifraCanGuess(s), last = s.last && s.last.i >= 0 ? s.last.i : -1;
    return `<div class="shifra-grid">${(s.words || []).map((w, i) => {
        const o = (s.open || [])[i], k = key ? key[i] : "", cls = ["shifra-w"];
        if (o) cls.push("open", "c-" + o);
        else if (k) cls.push("k-" + k);
        if (i === shifraPick) cls.push("pick");
        if (i === last) cls.push("last");
        const tap = can && !o ? ` onclick="shifraTap(${i})"` : " disabled";
        return `<button class="${cls.join(" ")}"${tap} aria-label="${escapeHTML(w)}">${o === "x" || (!o && k === "x") ? `<i class="shifra-mine">${icf("alert")}</i>` : ""}<span>${escapeHTML(w)}</span></button>`;
    }).join("")}</div>`;
}

function shifraStatusHTML(s) {
    const me = shifraMe(), p = (s.players || {})[me], t = s.turn, ld = s.lead[t];
    if (s.phase === "clue") {
        if (ld === me) return `<div class="bara-panel"><div class="bara-p-t">دورك تلمّح لفريقك</div><div class="bara-p-s">كلمة وحدة ورقم: كم كلمة من كلماتكم تقصد. الملوّن عندك خريطة اللوحة، ولا تقولها بالمايك</div></div>
<div class="shifra-cluebox"><input id="shifraClueIn" type="text" maxlength="${SHIFRA.CLUE_MAX}" placeholder="التلميح" value="${escapeHTML(shifraClueW)}" oninput="shifraClueIn(this.value)" autocomplete="off">
<div class="najin-betbox"><button class="som-ic" onclick="shifraClueStep(-1)" aria-label="أقل" ${shifraClueN <= 1 ? "disabled" : ""}>−</button><b>${shifraClueN}</b><button class="som-ic" onclick="shifraClueStep(1)" aria-label="أكثر" ${shifraClueN >= SHIFRA.MAX_N ? "disabled" : ""}>+</button></div></div>`;
        return `<div class="bara-panel"><div class="bara-p-t">${escapeHTML(shifraName(s, ld))} يفكّر بالتلميح</div><div class="bara-p-s">دور ${SHIFRA_T[t]}</div></div>`;
    }
    if (s.phase === "guess") {
        const c = s.clue || {};
        let sub;
        if (shifraCanGuess(s)) sub = "تشاوروا (تسمعون فريقكم بس) واختاروا كلمة · باقي " + s.left + " اختيار";
        else if (s.g) sub = "لحظة...";
        else if (p && p.t === t && ld === me) sub = "فريقك يختار، وأنت مكتوم عنهم";
        else if (p) sub = "الفريق الثاني يتشاور، ما تسمعونهم";
        else sub = SHIFRA_T[t] + " يتشاورون · باقي " + s.left;
        return `<div class="bara-panel shifra-clue ${t}"><div class="bara-p-k">تلميح ${SHIFRA_T[t]}</div><div class="bara-word">${escapeHTML(c.w || "")} · ${c.n || 0}</div><div class="bara-p-s">${sub}</div></div>`;
    }
    return "";
}

function shifraBodyHTML(s) {
    if (s.phase === "lobby") return `<div class="bara-panel"><div class="bara-p-t">اختار فريقك</div><div class="bara-p-s">${s.pids.length} من ${SHIFRA.MAX_P} · كل فريق ${SHIFRA.MIN_T} على الأقل، وصاحب الشفرة يلمّح</div></div>${shifraTeamsHTML(s)}`;
    let h = "";
    if (s.phase === "over") {
        const why = s.why === "mine" ? "الفريق الثاني فتح اللغم" : s.why === "all" ? "كشفوا كل كلماتهم" : "انتهت بزر المنظم";
        h += `<div class="bara-panel word"><div class="bara-p-k">انتهت اللعبة</div><div class="bara-word">${s.win === "tie" ? "تعادل" : "فاز " + SHIFRA_T[s.win]}</div><div class="bara-p-s">${why}</div></div>`;
    } else h += shifraStatusHTML(s);
    return h + shifraGridHTML(s) + shifraTeamsHTML(s);
}

function shifraActHTML(s) {
    const me = shifraMe(), p = (s.players || {})[me];
    let h = "";
    if (s.phase === "lobby") {
        if (!currentUser) h = `<div class="som-note">سجّل دخولك عشان تلعب</div>`;
        else if (p) h = `<div class="som-btns"><button class="som-b ghost" onclick="shifraSwitch()">بدّل للفريق ${SHIFRA_T[shifraOther(p.t)]}</button><button class="som-b ghost" onclick="shifraLeave()">اطلع</button></div>`;
        else h = `<div class="som-btns"><button class="som-b jabha-jb" onclick="shifraJoin('b')" ${s.pids.length >= SHIFRA.MAX_P ? "disabled" : ""}>انضم للأزرق</button><button class="som-b jabha-jr" onclick="shifraJoin('r')" ${s.pids.length >= SHIFRA.MAX_P ? "disabled" : ""}>انضم للأحمر</button></div>`;
    }
    if (s.phase === "clue" && s.lead[s.turn] === me) h += `<button class="som-b gold" onclick="shifraSendClue()" ${shifraBusy ? "disabled" : ""}>${ic("check")} أرسل التلميح</button>`;
    if (shifraCanGuess(s)) h += `<div class="som-btns"><button class="som-b gold" onclick="shifraGuess(shifraPick)" ${shifraPick >= 0 && !shifraBusy ? "" : "disabled"}>${ic("check")} ${shifraPick >= 0 ? "اختر: " + escapeHTML(s.words[shifraPick]) : "اضغط كلمة"}</button><button class="som-b ghost" onclick="shifraGuess(-1)" ${shifraBusy ? "disabled" : ""}>نوقف</button></div>`;
    if (isAdmin) {
        if (s.phase === "lobby" && typeof gbLobbyHTML === "function") h += gbLobbyHTML("shifra", s);
        const nb = shifraTeam(s, "b").length, nr = shifraTeam(s, "r").length;
        if (s.phase === "lobby") h += `<button class="som-b brand" onclick="shifraHostStart()" ${nb >= SHIFRA.MIN_T && nr >= SHIFRA.MIN_T && !shifraBusy ? "" : "disabled"}>${ic("rocket")} ابدأ (${nb} ضد ${nr})</button>`;
        let b = "";
        if (s.phase === "clue" || s.phase === "guess") b += `<button onclick="shifraSkip()">${ic("chevron-right")} تخطّى الدور</button><button onclick="shifraEnd()">${ic("power")} إنهاء اللعبة</button>`;
        else if (s.phase === "over") b += `<button onclick="shifraNewTable()">${ic("plus")} طاولة جديدة</button><button onclick="shifraCloseTable()">${ic("x")} سكّر الطاولة</button>`;
        else b += `<button onclick="shifraCloseTable()">${ic("x")} إلغاء الطاولة</button>`;
        h += `<div class="som-host">${b}</div>`;
    }
    return h;
}

function shifraRulesHTML() {
    return `<div class="som-rules" role="document" onclick="if(event.target===this)shifraToggleRules()">
<div class="som-rules-in">
<div class="som-rules-h"><b>طريقة اللعب</b><button class="som-ic" onclick="shifraToggleRules()" aria-label="سكّر">${ic("x")}</button></div>
<ol>
<li>فريقين: <b>الأزرق</b> و<b>الأحمر</b>، كل واحد يختار فريقه، ولكل فريق <b>صاحب الشفرة</b> (القائد).</li>
<li>على اللوحة ${SHIFRA.N} كلمة: الفريق اللي يبدأ له ${SHIFRA.FIRST}، والثاني ${SHIFRA.SECOND}، و${SHIFRA.NEUTRAL} محايدة، وكلمة وحدة <b>لغم</b>. القائدين بس يشوفون الخريطة.</li>
<li>القائد يكتب <b>تلميح كلمة وحدة ورقم</b> (كم كلمة يقصد)، وما يتكلم وقت الاختيار.</li>
<li>الفريق يتشاور بالمايك (يسمعون فريقهم بس، والحضور يسمعون الكل) ويختارون كلمة كلمة، لين الرقم +1، أو يوقفون.</li>
<li>كلمة فريقكم: كمّلوا. محايدة أو للخصم: الدور ينتقل. <b>اللغم: خسرتوا</b>.</li>
<li>أول فريق يكشف كل كلماته يفوز.</li>
</ol>
</div></div>`;
}

function shifraMicBtn() {
    if (!currentUser) return "";
    const seat = (roomState.mics || []).findIndex(m => m && m.uid === currentUser.uid);
    if (seat === -1) return `<button class="som-ic dim" onclick="shifraMic()" aria-label="اطلع على المايك">${ic("mic")}</button>`;
    const muted = roomState.mics[seat].muted;
    return `<button class="som-ic ${muted ? "off" : "on"}" onclick="shifraMic()" aria-label="${muted ? "شغّل المايك" : "اكتم المايك"}">${ic(muted ? "mic-off" : "mic")}</button>`;
}

function shifraRender() {
    if (typeof gbViewRender === "function" && gbViewRender("shifra", shifraRender)) return;
    const el = document.getElementById("shifraScreen");
    if (!el || !shifraIsOpen) return;
    const s = shifraState;
    if (!s || !s.active) { shifraClose(true); return; }
    const sub = s.phase === "lobby" ? "اختار فريقك" : s.phase === "over" ? "النتيجة" : "دور " + SHIFRA_T[s.turn];
    const html = `
<div class="som-top">
<button class="som-ic" onclick="shifraClose()" aria-label="رجوع للغرفة">${icf("back")}</button>
<div class="som-title"><b>الشفرة</b><span>${escapeHTML(sub)}</span></div>
<div class="som-top-btns">${typeof gbViewBtn === "function" ? gbViewBtn("shifra") : ""}${shifraMicBtn()}<button class="som-ic" onclick="shifraToggleRules()" aria-label="طريقة اللعب">${icf("book")}</button></div>
</div>
<div class="bara-body">${shifraBodyHTML(s)}</div>
<div class="bara-act">${shifraActHTML(s)}</div>
${shifraRulesOpen ? shifraRulesHTML() : ""}`;
    if (html === shifraLastHTML) return;
    const sc = el.querySelector(".bara-body"), keep = sc ? sc.scrollTop : 0;
    const typing = document.activeElement && document.activeElement.id === "shifraClueIn";
    shifraLastHTML = html;
    el.innerHTML = html;
    const nb = el.querySelector(".bara-body");
    if (nb) nb.scrollTop = keep;
    if (typing) { const inp = document.getElementById("shifraClueIn"); if (inp) { inp.value = shifraClueW; inp.focus(); try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (e) {} } }
}

if (typeof module !== "undefined") module.exports = { SHIFRA, SHIFRA_WORDS, shifraDeal, shifraReduce, shifraGateFor, shifraClueOk, shifraTeam, shifraFound };
