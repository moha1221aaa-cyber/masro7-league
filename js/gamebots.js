/* لاعبين وهميين لألعاب الغرفة الصوتية (19 ديسمبر 2026، طلب محمد: "سو للألعاب أشخاص وهميين يلعبون للتجربة").
   - للمنظم بس: في ردهة أي لعبة زر "أضف لاعب وهمي" (والفرق يتوزعون بالتساوي)، و"شيل الوهميين".
   - الوهمي معرّفه bot_<رقم> واسمه "... 🤖"، وكل حركاته تنكتب من جهاز المنظم (القواعد تسمح للمنظم بكل شي)،
     فلو المنظم سكّر الموقع الوهميين يوقفون.
   - يضغطون الجرس، ويصوّتون، ويكتبون كلماتهم، ويخمّنون، ويوزّعون، ويختارون بالسر. واللي يقولونه بالمايك
     (سؤال، تلميح، جواب) يطلع فقاعة على شاشة المنظم بس، والمنظم يحكم مثل ما يحكم على أي لاعب.
   - كل لعبة تسجّل نفسها في GB_GAMES (state، و act(حركة، معرّف الوهمي)، و tick). */

const GB = { NAMES: ["سعد", "نورة", "فهد", "ريم", "خالد", "سارة", "تركي", "هيا", "ماجد", "لمى", "بندر", "جود"], TICK: 700, SPEED: 1 };   /* SPEED للاختبارات بس (أقل = أسرع) */
const GB_GAMES = {};
const GB_T = {};          /* مواعيد الحركات: مفتاح ← وقت (0 = انعملت) */
const GB_MEM = {};        /* ذاكرة صغيرة لكل لعبة (تخمين برا السالفة، رقم كلمة الوهمي في من سبق لبق...) */
let gbTimer = null, gbBusy = {};

function gbIsBot(u) { return /^bot_\d{1,2}$/.test(String(u || "")); }
function gbBots(s) { return ((s && s.pids) || []).filter(gbIsBot); }
function gbPick(arr) { return arr.length ? arr[Math.floor(Math.random() * arr.length)] : undefined; }
function gbName(s, u) { const p = ((s && s.players) || {})[u]; return p ? p.name : "لاعب"; }
/* يرجع true مرة وحدة بس، بعد وقت عشوائي بين min و max من أول مرة ينسأل فيها عن المفتاح */
function gbWait(key, min, max) {
    const now = Date.now();
    if (!(key in GB_T)) GB_T[key] = now + (min + Math.random() * (max - min)) * GB.SPEED;
    if (GB_T[key] === 0 || now < GB_T[key]) return false;
    GB_T[key] = 0;
    return true;
}
/* حركة وحدة بنفس الوقت لكل لعبة (عشان المعاملات ما تتزاحم) */
async function gbRun(id, fn) {
    if (gbBusy[id]) return;
    gbBusy[id] = true;
    try { await fn(); } catch (e) {} finally { gbBusy[id] = false; }
}

/* فقاعة كلام الوهمي: على شاشة المنظم بس (فوق شاشات الألعاب، وتحت نوافذ التأكيد) */
function gbSay(s, u, text) {
    let el = document.getElementById("gbSay");
    if (!el) { el = document.createElement("div"); el.id = "gbSay"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    const g = (s && s.gid) || "";
    [...el.children].forEach(c => { if (c.dataset.g !== g) c.remove(); });   /* فقاعات لعبة ثانية تنشال */
    const b = document.createElement("div");
    b.className = "gb-bub";
    b.dataset.g = g;
    b.innerHTML = `<b>${escapeHTML(gbName(s, u))}</b> ${escapeHTML(text)}`;
    el.appendChild(b);
    while (el.children.length > 2) el.firstChild.remove();
    setTimeout(() => { if (b.parentNode) b.remove(); }, 4500);
}
function gbSayClear() { const el = document.getElementById("gbSay"); if (el) el.innerHTML = ""; }

/* ===== الردهة: الأزرار ===== */
function gbReg(id, o) { GB_GAMES[id] = o; gbStart(); }
function gbLobbyHTML(id, s) {
    if (!isAdmin || !GB_GAMES[id]) return "";
    const n = gbBots(s).length, max = GB_GAMES[id].max || 10;
    return `<div class="gb-row"><span class="gb-lbl">${ic("users")} للتجربة</span>
<button class="gb-b" onclick="gbAdd(${jsArg(id)}, 1)" ${(s.pids || []).length >= max ? "disabled" : ""}>${ic("plus")} لاعب وهمي</button>
<button class="gb-b" onclick="gbAdd(${jsArg(id)}, 3)" ${(s.pids || []).length + 3 > max ? "disabled" : ""}>${ic("plus")} 3</button>
${n ? `<button class="gb-b off" onclick="gbClear(${jsArg(id)})">${ic("x")} شيل الوهميين (${n})</button>` : ""}</div>`;
}
async function gbAdd(id, count) {
    const g = GB_GAMES[id];
    if (!isAdmin || !g) return;
    let s = g.state();
    try { const d = await g.ref().get(); if (d.exists) s = d.data(); } catch (e) {}   /* آخر نسخة من القاعدة (توزيع الفرق) */
    const used = new Set((s && s.pids) || []);
    for (let k = 0; k < (count || 1); k++) {
        if (!s || !s.active || s.phase !== "lobby") return;
        (s.pids || []).forEach(u => used.add(u));
        let r = null;
        /* نسخة الجهاز ممكن تتأخر: لو الرقم مأخوذ نجرب اللي بعده */
        for (let tries = 0; tries < 6; tries++) {
            let n = 1;
            while (used.has("bot_" + n) && n < 60) n++;
            used.add("bot_" + n);
            const a = { t: "join", name: GB.NAMES[(n - 1) % GB.NAMES.length] + " 🤖", av: "" };
            if (g.team) {
                const cnt = t => (s.pids || []).filter(u => ((s.players || {})[u] || {}).t === t).length;
                a.team = cnt("b") <= cnt("r") ? "b" : "r";
            }
            r = await g.act(a, "bot_" + n);
            if (!r || !r.err || !/داخل/.test(r.err)) break;
        }
        if (!r || r.err) { if (r && r.err) roomToast(r.err, "alert"); return; }
        s = r.s;   /* الحالة الجديدة على طول (السنابشوت ممكن يتأخر) */
    }
}
async function gbClear(id) {
    const g = GB_GAMES[id];
    if (!isAdmin || !g) return;
    let s = g.state();
    try { const d = await g.ref().get(); if (d.exists) s = d.data(); } catch (e) {}
    for (const u of gbBots(s)) await g.act({ t: "leave", uid: u });
}

/* ===== الحلقة: جهاز المنظم بس ===== */
function gbStart() {
    if (gbTimer) return;
    gbTimer = setInterval(() => {
        if (!isAdmin || !currentUser || !firebaseDB) return;
        const live = Object.keys(GB_GAMES).some(id => { const x = GB_GAMES[id].state(); return x && x.active && gbBots(x).length; });
        if (!live) gbSayClear();
        Object.keys(GB_GAMES).forEach(id => {
            const g = GB_GAMES[id], s = g.state();
            if (!s || !s.active || !gbBots(s).length || gbBusy[id]) return;
            try { g.tick(s); } catch (e) {}
        });
    }, GB.TICK);
}

/* ===== برا السالفة ومين الإمبوستر ===== */
const GB_ASK = ["تستخدمها كل يوم؟", "لها لون معيّن؟", "تنلقى في البيت؟", "غالية ولا رخيصة؟", "تحبها؟", "الصغار يعرفونها؟", "تنشاف برا ولا جوا؟", "لها ريحة؟", "تشتريها من السوق؟", "كبيرة ولا صغيرة؟"];
const GB_ANS = ["ايه أكيد", "أحياناً", "لا مو كثير", "تقريباً", "على حسب", "ايه بس مو دايم", "لا أبداً", "يمكن"];
const GB_WORD = ["مشهورة", "حلوة", "عادية", "قديمة", "كبيرة", "ممتعة", "غالية", "مفيدة"];
function gbBaraChoice(s) {
    if (!s || !s.res || !gbIsBot(s.res.out)) return null;
    const k = "bara:" + s.gid + ":" + s.round;
    if (!GB_MEM[k]) GB_MEM[k] = gbPick(s.res.opts || []);
    return GB_MEM[k] || null;
}
gbReg("bara", {
    max: typeof BARA !== "undefined" ? BARA.MAX_P : 10,
    state: () => baraState,
    ref: () => baraRef(),
    act: (a, u) => baraDo(a, true, u),
    tick(s) {
        const k = "bara:" + s.gid + ":" + s.round;
        if (s.phase === "ask" && s.turn < (s.asks || []).length) {
            const p = s.asks[s.turn];
            if (gbIsBot(p.a) && gbWait(k + ":q" + s.turn, 700, 1600)) gbSay(s, p.a, baraIsImp(s) ? gbPick(GB_WORD) : (gbName(s, p.b) + "، " + gbPick(GB_ASK)));
            if (!baraIsImp(s) && gbIsBot(p.b) && gbWait(k + ":a" + s.turn, 2600, 3800)) gbSay(s, p.b, gbPick(GB_ANS));
        } else if (s.phase === "vote") {
            const u = gbBots(s).find(b => (s.voted || []).indexOf(b) === -1 && gbWait(k + ":v:" + b, 1500, 6000));
            if (u) gbRun("bara", () => baraVoteRef(u).set({ gid: s.gid, round: s.round, target: gbPick(s.pids.filter(x => x !== u)) }));
        } else if (s.phase === "guess" && s.res && gbIsBot(s.res.out) && gbWait(k + ":g", 1500, 3000)) {
            gbSay(s, s.res.out, "أظنها: " + gbBaraChoice(s));
        }
    }
});

/* ===== من سبق لبق ===== */
const GB_SABQ_W = ["قهوة", "بحر", "سفر", "مطر", "صقر", "نخلة", "قمر", "كورة", "خيمة", "شتاء", "عود", "بر", "سيارة", "جوال", "كبسة", "ورد"];
gbReg("sabq", {
    max: typeof SABQ !== "undefined" ? SABQ.MAX_P : 10,
    state: () => sabqState,
    ref: () => sabqRef(),
    act: (a, u) => sabqDo(a, true, u),
    tick(s) {
        const k = "sabq:" + s.gid;
        if (s.phase === "write") {
            const u = gbBots(s).find(b => !(s.subs || {})[b] && gbWait(k + ":w:" + b, 1000, 4000));
            if (!u) return;
            gbRun("sabq", async () => {
                const taken = GB_MEM[k + ":words"] = GB_MEM[k + ":words"] || [];
                const w = gbPick(GB_SABQ_W.filter(x => taken.indexOf(x) === -1)) || ("كلمة " + u.slice(4));
                taken.push(w);
                const r = await sabqApi({ action: "word", gid: s.gid, word: w, as: u });
                const out = await sabqDo({ t: "sub", seal: r.seal }, true, u);
                if (!out || out.err) delete GB_T[k + ":w:" + u];   /* يحاول مرة ثانية */
            });
        } else if (s.phase === "guess" && !s.g) {
            const u = sabqTurnUid(s);
            if (!gbIsBot(u) || !gbWait(k + ":g:" + ((s.last && s.last.n) || 0) + ":" + s.turn, 2000, 4000)) return;
            gbRun("sabq", async () => {
                const mk = k + ":mine:" + u;
                if (GB_MEM[mk] == null) GB_MEM[mk] = (await sabqApi({ action: "mine", gid: s.gid, as: u })).i;
                const words = (s.words || []).map((w, i) => i).filter(i => i !== GB_MEM[mk] && !(s.found || {})[String(i)]);
                const who = sabqAlive(s).filter(x => x !== u);
                const i = gbPick(words), t = gbPick(who);
                if (i == null || !t) return;
                gbSay(s, u, "«" + s.words[i] + "» حقت " + gbName(s, t));
                await sabqDo({ t: "guess", i, t2: t }, true, u);
            });
        }
    }
});

/* ===== آخر الناجين ===== */
gbReg("najin", {
    max: typeof NAJIN !== "undefined" ? NAJIN.MAX_P : 12,
    state: () => najinState,
    ref: () => najinRef(),
    act: (a, u) => najinDo(a, true, u),
    tick(s) {
        if (s.phase !== "pick") return;
        const k = "najin:" + s.gid + ":" + s.round;
        const u = gbBots(s).find(b => najinAlive(s).indexOf(b) !== -1 && (s.picked || []).indexOf(b) === -1 && gbWait(k + ":" + b, 1500, 6000));
        if (!u) return;
        const pts = ((s.players || {})[u] || {}).pts || 0, r = Math.random();
        const c = r < 0.5 ? "coop" : r < 0.75 || najinBetMax(pts) < 1 ? "solo" : "risk";
        const b = c === "risk" ? 1 + Math.floor(Math.random() * najinBetMax(pts)) : 0;
        gbRun("najin", () => najinPickRef(u).set({ gid: s.gid, round: s.round, c, b }));
    }
});

/* ===== الجبهات الثلاث: القائد الوهمي يوزّع الجنود ===== */
gbReg("jabha", {
    team: true,
    max: typeof JABHA !== "undefined" ? JABHA.MAX_P : 12,
    state: () => jabhaState,
    ref: () => jabhaRef(),
    act: (a, u) => jabhaDo(a, true, u),
    tick(s) {
        if (s.phase !== "plan") return;
        const k = "jabha:" + s.gid + ":" + s.round;
        /* فريق واحد بكل دورة (الثاني بالدورة الجاية) عشان ما تضيع حركته */
        const t = ["b", "r"].find(x => gbIsBot((s.lead || {})[x]) && (s.ready || []).indexOf(x) === -1 && gbWait(k + ":" + x, 2000, 6000));
        if (!t) return;
        const u = s.lead[t], a = [0, 0, 0];
        for (let i = 0; i < JABHA.TROOPS; i++) a[Math.floor(Math.random() * 3)]++;
        gbRun("jabha", () => jabhaPickRef(u).set({ gid: s.gid, round: s.round, t, a }));
    }
});

/* ===== الشفرة: القائد الوهمي يلمّح، والأعضاء الوهميين يختارون لو فريقهم كله وهميين ===== */
gbReg("shifra", {
    team: true,
    max: typeof SHIFRA !== "undefined" ? SHIFRA.MAX_P : 12,
    state: () => shifraState,
    ref: () => shifraRef(),
    act: (a, u) => shifraDo(a, true, u),
    tick(s) {
        const k = "shifra:" + s.gid + ":" + (s.n || 0) + ":" + s.turn;
        if (s.phase === "clue") {
            const u = (s.lead || {})[s.turn];
            if (!gbIsBot(u) || !gbWait(k + ":c", 2500, 5000)) return;
            const w = gbPick(SHIFRA_WORDS.filter(x => !shifraClueOk(s, x)));
            const n = 1 + Math.floor(Math.random() * 2);
            if (!w) return;
            gbSay(s, u, "تلميحي: " + w + " " + n);
            gbRun("shifra", () => shifraDo({ t: "clue", w, n }, true, u));
        } else if (s.phase === "guess" && !s.g) {
            const mem = shifraTeam(s, s.turn).filter(u => u !== s.lead[s.turn]);
            if (!mem.length || !mem.every(gbIsBot) || !gbWait(k + ":g" + (s.left || 0), 2500, 4500)) return;
            const u = mem[0], made = ((s.clue && s.clue.n) || 1) + 1 - (s.left || 0);
            const closed = (s.words || []).map((w, i) => i).filter(i => !(s.open || [])[i]);
            /* يعرف الخريطة من جهاز المنظم، بس يغلط أحياناً عشان تبان اللعبة */
            const mine = shifraKey ? closed.filter(i => shifraKey[i] === s.turn) : [];
            let i = made > (s.clue ? s.clue.n : 1) && Math.random() < 0.6 ? -1 : (mine.length && Math.random() < 0.65 ? gbPick(mine) : gbPick(closed));
            if (i == null) i = -1;
            gbSay(s, u, i === -1 ? "نوقف هنا" : "نختار: " + s.words[i]);
            gbRun("shifra", () => shifraDo({ t: "guess", i }, true, u));
        }
    }
});

/* ===== وش قالوا؟: يضغطون الجرس، ويقولون جواب (صح أحياناً) والمنظم يكشف أو يضغط ✕ ===== */
const GB_QALU_X = ["ما أدري", "الشاي", "السيارة", "البحر", "الجوال", "المدرسة", "الأكل", "النوم", "الرياض", "القهوة"];
function gbQaluSay(s, u, k) {
    if (!gbWait(k, 900, 1800)) return;
    const cur = qaluCur(s), left = cur ? (cur.a || []).map((x, i) => i).filter(i => !(s.shown || {})[i]) : [];
    const real = left.length && Math.random() < 0.6 ? cur.a[gbPick(left)].t : gbPick(GB_QALU_X);
    gbSay(s, u, real);
}
gbReg("qalu", {
    team: true,
    max: typeof QALU !== "undefined" ? QALU.MAX_P : 12,
    state: () => qaluState,
    ref: () => qaluRef(),
    act: (a, u) => qaluDo(a, true, u),
    tick(s) {
        const k = "qalu:" + s.gid + ":" + s.round + ":" + (s.qi || 0) + ":" + qaluShownN(s) + ":" + (s.strikes || 0) + ":" + (s.fx || 0);
        if (s.phase === "face") {
            if (!s.bz) {
                const u = [s.face && s.face.b, s.face && s.face.r].find(b => gbIsBot(b) && gbWait("qalu:" + s.gid + ":" + s.round + ":" + (s.qi || 0) + ":bz:" + b, 1500, 4500));
                if (u) gbRun("qalu", () => qaluDo({ t: "buzz" }, true, u));
            } else if (gbIsBot(s.bz)) gbQaluSay(s, s.bz, k + ":f:" + s.bz);
            else {
                /* اللي ضغط قال جوابه، والثاني (لو وهمي) يرد بعده */
                const o = [s.face.b, s.face.r].find(b => b !== s.bz && gbIsBot(b));
                if (o && (s.fx || 0) > 0) gbQaluSay(s, o, k + ":f2:" + o);
            }
        } else if (s.phase === "play") {
            const u = qaluTurnOf(s);
            if (gbIsBot(u)) gbQaluSay(s, u, k + ":p:" + u);
        } else if (s.phase === "steal") {
            const u = qaluTeam(s, qaluOther(s.ctrl)).find(gbIsBot);
            if (u) gbQaluSay(s, u, k + ":s");
        }
    }
});
