/* ===== نظام الإقصاء للمسابقة التجريبية (7 ديسمبر 2026، طلب محمد: "سو في التجريبية نظام الاقصاء بدون دوري") =====
   league/current.trial.ko = { size: حجم الشجرة (2، 4، 8، 16...), seeds: [أسماء الدور الأول، و "" = تأهل مباشر] }.
   matches فيها بس المواجهات اللي طرفينها معروفين: round = الدور (1 أول دور)، k = مكانها في الدور.
   koResolve يبني الشجرة من seeds والنتايج ويرجّع قائمة المواجهات من جديد: الفائز يتأهل للدور اللي بعده،
   والتعادل ينتظر المنظم يختار المتأهل (w = 1 أو 2)، ولو تغيّرت نتيجة قديمة المواجهات اللي بعدها تنبني من جديد.
   ينادى من save() و bcApplyResults (نتيجة البث)، فالبث يمشي زي قبل: كل بث ياخذ مواجهات الدور اللي ما انلعبت. */
const KO_PRIZE = "الجائزة ٢٠ بدون الف ريال";

function koIs() { return !!(leagueTrial && leagueTrial.ko && Array.isArray(leagueTrial.ko.seeds)); }
function koRounds(ko) { ko = ko || (leagueTrial && leagueTrial.ko); return ko && ko.size ? Math.round(Math.log2(ko.size)) : 0; }
function koIsFinal(r, ko) { const n = koRounds(ko); return !!n && Number(r) === n; }
function koRoundName(r, ko) {
    const left = koRounds(ko) - Number(r) + 1;   /* كم دور باقي مع هذا */
    if (left === 1) return "النهائي";
    if (left === 2) return "نصف النهائي";
    if (left === 3) return "ربع النهائي";
    if (left >= 4) return "دور الـ" + Math.pow(2, left);
    return "الدور " + r;
}
function koPlayed(m) { return m && m.s1 !== "" && m.s2 !== "" && m.s1 != null && m.s2 != null; }
/* 1 أو 2 لو المواجهة انحسمت، وإلا 0 (ما انلعبت، أو تعادل ينتظر المنظم) */
function koWinnerSide(m) {
    if (!koPlayed(m)) return 0;
    const a = Number(m.s1), b = Number(m.s2);
    if (a > b) return 1;
    if (b > a) return 2;
    return m.w === 1 || m.w === 2 ? m.w : 0;
}

/* القرعة: أسماء عشوائية، والتأهل المباشر (لو العدد مو 2 أو 4 أو 8...) واحد بس في كل مواجهة من الدور الأول */
function koDraw(names) {
    const arr = names.slice();
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    let size = 2;
    while (size < arr.length) size *= 2;
    const byes = size - arr.length, half = size / 2;
    /* التأهل المباشر في المواجهات الزوجية أول (0، 2، 4...) عشان اللي تأهلوا مباشرة ما يتقابلون في الدور الثاني إلا لو ما فيه حل */
    const even = [], odd = [];
    for (let i = 0; i < half; i++) (i % 2 ? odd : even).push(i);
    const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const byeAt = new Set(mix(even).concat(mix(odd)).slice(0, byes));
    const pairs = [];
    for (let i = 0; i < half; i++) pairs.push(byeAt.has(i) ? [arr.shift(), ""] : [arr.shift(), arr.shift()]);
    return { size: size, seeds: [].concat.apply([], pairs) };
}

/* الشجرة كاملة: لكل دور خاناته (اسم، "" تأهل مباشر، null ما انعرف للحين) ومواجهاته */
function koTree(list, ko) {
    const n = koRounds(ko), rounds = [];
    let slots = (ko.seeds || []).slice(0, ko.size).map(x => x || "");
    while (slots.length < ko.size) slots.push("");
    for (let r = 1; r <= n; r++) {
        const games = [], next = [];
        for (let k = 0; k < slots.length / 2; k++) {
            const a = slots[2 * k], b = slots[2 * k + 1];
            const g = { r: r, k: k, a: a, b: b, m: null, win: null };
            if (a && b) {
                g.m = list.find(x => Number(x.round) === r && x.p1 === a && x.p2 === b) || null;
                const side = koWinnerSide(g.m);
                g.win = side === 1 ? a : side === 2 ? b : null;
            } else if (a === null || b === null) g.win = null;        /* طرف ما انعرف */
            else g.win = a || b || "";                               /* تأهل مباشر */
            games.push(g); next.push(g.win);
        }
        rounds.push(games);
        slots = next;
    }
    const final = rounds.length ? rounds[rounds.length - 1][0] : null;
    return { rounds: rounds, champion: final && final.win ? final.win : "" };
}

/* قائمة المواجهات من الشجرة (بنفس شكل league/current.matches) */
function koResolve(list, ko) {
    if (!ko || !ko.size) return list;
    const out = [];
    koTree(list, ko).rounds.forEach(games => games.forEach(g => {
        if (!g.a || !g.b) return;
        const old = g.m || {};
        const m = { p1: g.a, p2: g.b, s1: old.s1 != null ? old.s1 : "", s2: old.s2 != null ? old.s2 : "", round: g.r, k: g.k };
        if ((old.w === 1 || old.w === 2) && koPlayed(m) && Number(m.s1) === Number(m.s2)) m.w = old.w;
        out.push(m);
    }));
    return out;
}

/* المنظم يختار المتأهل لو المواجهة انتهت تعادل */
function koPickWinner(m, side) {
    if (!isAdmin || !koIs()) return;
    m.w = side;
    save();
}

/* الترتيب في الإقصاء: الشجرة بدل جدول النقاط */
function koRenderBracket() {
    const sec = document.getElementById("table");
    if (!sec) return;
    let box = document.getElementById("koBracket");
    const tbl = sec.querySelector("table"), share = sec.querySelector(".share-btn-wa");
    if (!koIs()) {
        if (box) box.remove();
        if (tbl) tbl.style.display = "";
        if (share) share.style.display = "";
        return;
    }
    if (tbl) tbl.style.display = "none";
    if (share) share.style.display = "none";
    if (!box) { box = document.createElement("div"); box.id = "koBracket"; box.className = "ko-bracket"; sec.appendChild(box); }
    const ko = leagueTrial.ko, t = koTree(serializeMatches(), ko);
    const side = (name, g, isWin) => {
        if (name === null) return `<div class="ko-p tbd">؟</div>`;
        if (name === "") return `<div class="ko-p bye">تأهل مباشر</div>`;
        return `<div class="ko-p${isWin ? " win" : g.win ? " out" : ""}" onclick="openUserProfile(${jsArg(playerLinks[name] || "")}, ${jsArg(name)})">
<img loading="lazy" decoding="async" src="${safeSrc(getPlayerAvatar(name).url)}" alt=""><span>${escapeHTML(name)}${trialMembersText(name) ? `<small class="ko-team">${escapeHTML(trialMembersText(name))}</small>` : ""}</span></div>`;
    };
    box.innerHTML = (t.champion ? `<div class="ko-champ">${ic("crown")} البطل: <b>${escapeHTML(t.champion)}</b><small>${escapeHTML(KO_PRIZE)}</small></div>` : "")
        + t.rounds.map((games, i) => {
            const fin = i === t.rounds.length - 1;
            return `<div class="ko-round${fin ? " final" : ""}"><h3 class="round-head">${escapeHTML(koRoundName(i + 1, ko))}</h3>
${fin ? `<div class="ko-prize">${ic("trophy")} ${escapeHTML(KO_PRIZE)}</div>` : ""}
${games.map(g => {
    if (g.a === "" && g.b === "") return "";
    const m = g.m, sc = koPlayed(m) ? `${escapeHTML(String(m.s1))} - ${escapeHTML(String(m.s2))}` : (g.a === "" || g.b === "") ? "" : "ضد";
    return `<div class="ko-game">${side(g.a, g, !!g.win && g.win === g.a)}<div class="ko-sc">${sc}</div>${side(g.b, g, !!g.win && g.win === g.b)}</div>`;
}).join("")}</div>`;
        }).join("");
}

/* بطاقة المواجهة: الدور، وبطاقة الجائزة في النهائي، وقرار التعادل */
function koDecorateCard(div, m) {
    if (!koIs()) return;
    if (koIsFinal(m.round)) {
        div.classList.add("ko-final-card");
        const p = document.createElement("div");
        p.className = "ko-prize";
        p.innerHTML = `${ic("trophy")} ${escapeHTML(KO_PRIZE)}`;
        div.insertBefore(p, div.firstChild);
    }
    if (!koPlayed(m) || Number(m.s1) !== Number(m.s2)) return;
    const row = document.createElement("div");
    row.className = "ko-tie";
    const w = m.w === 1 ? m.p1.name : m.w === 2 ? m.p2.name : "";
    if (isAdmin) {
        row.innerHTML = `<span>تعادل · مين يتأهل؟</span>`;
        [1, 2].forEach(s => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = m.w === s ? "on" : "";
            b.textContent = s === 1 ? m.p1.name : m.p2.name;
            b.onclick = (e) => { e.stopPropagation(); koPickWinner(m, s); };
            row.appendChild(b);
        });
    } else row.innerHTML = w ? `<span>تعادل · تأهل <b>${escapeHTML(w)}</b></span>` : `<span>تعادل · ينتظر قرار المنظم</span>`;
    div.appendChild(row);
}
