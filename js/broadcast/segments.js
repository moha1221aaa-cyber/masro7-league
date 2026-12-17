/* فقرات المواجهة (9 نوفمبر 2026، طلب محمد): كل مواجهة 3 فقرات ورا بعض
   1) الأسئلة بالجرس (5 جولات، الكود القديم في engine.js و screen.js)
   2) اذكر (جولتين، نقطتين للجولة، 17 ديسمبر 2026 طلب محمد): سؤال "اذكر..." له أجوبة كثيرة يطلع على طول (بدون تصنيف ولا حرف)،
      وكل متسابق بدوره يذكر جواب. الغلط أو انتهاء الوقت (المقدم يضغط) استرايك والدور للثاني، و3 استرايك تخسّر الجولة والثاني ياخذ النقطتين
   3) خمّن الكلمة (جولة وحدة، 3 نقاط): نوع الكلمة (اسم، حيوان، جماد، نبات) بالبكرة أو المقدم يختاره ← الكلمة للمقدم بس ←
      المتسابقين بالدور يخمّنون والمقدم يضغط كم حرف صحيح. 3 استرايك = خسارة الجولة
   قرار محمد: إذا انتهى الوقت ما ينتقل شي لحاله، المقدم هو اللي يقرر صح أو خطأ (الوقت يظهر بس).
   النقاط تنضاف لنفس نقاط الأسئلة (s1 و s2)، وd.sp فيها تفصيل كل فقرة للنتيجة.
   الحالة في وثيقة البث: d.seg (1 الأسئلة، 2، 3) و d.phase "s2" أو "s3" و d.sg (حالة الجولة الحالية، المنظم بس يكتبها).
   الكلمة السرية ما تنكتب في الوثيقة العامة: liveSecrets/seg_<id> (المنظم بس)، وتنكشف في sg.reveal لما تنتهي الجولة.
   كل أزرار المقدم في لوحة تحت الشاشة (#sgDock) خارج الرسم الجزئي، فخانة التخمين ما تنمسح مع تحديثات الشاشة. */
const SG_ROUNDS = { 2: 2, 3: 1 };   /* اذكر جولتين وخمّن الكلمة جولة وحدة (17 ديسمبر 2026) */
const SG_PTS = { 2: 2, 3: 3 };      /* نقاط فائز الجولة: اذكر نقطتين وخمّن الكلمة 3 */
function sgPts(seg) { return seg === 4 ? DU_PTS : (SG_PTS[seg] || 2); }
function sgPtsTxt(n) { return n === 1 ? "نقطة" : (n === 2 ? "نقطتين" : "نقاط"); }
const SG_TURN2_MS = 10000;   /* وقت كل دور في فقرة اذكر */
const SG_TURN3_MS = 10000;
function sgTurnMs(seg) { return seg === 2 ? SG_TURN2_MS : (seg === 4 ? DU_TURN_MS : SG_TURN3_MS); }   /* وقت كل دور في فقرة الكلمات (طلب محمد 9 نوفمبر: 10 ث) */
const SG_LEN = 3;            /* الكلمة دايم 3 حروف */
let SG_SPIN_MS = 4800;       /* مدة لفة العجلة (let: الاختبار يقصرها) */
const SG_STRIKES = 3;
const SG_CATS3 = ["اسم إنسان", "اسم حيوان", "جماد", "نبات"];
/* أسئلة فقرة اذكر: كل سؤال له أجوبة كثيرة ومن مجالات مختلفة */
const SG_Q2 = [
    "اذكر أندية حققت دوري أبطال أوروبا", "اذكر منتخبات تأهلت لكأس العالم", "اذكر لاعبين سعوديين لعبوا في كأس العالم", "اذكر أندية في الدوري السعودي للمحترفين",
    "اذكر لاعبين فازوا بالكرة الذهبية", "اذكر رياضات فيها كرة", "اذكر رياضات أولمبية", "اذكر أندية إنجليزية", "اذكر أندية إسبانية", "اذكر مدربين دربوا المنتخب السعودي",
    "اذكر دول عربية", "اذكر دول أفريقية", "اذكر دول أوروبية", "اذكر دول آسيوية", "اذكر دول في أمريكا الجنوبية", "اذكر عواصم عربية", "اذكر عواصم أوروبية",
    "اذكر مدن سعودية", "اذكر مناطق أو محافظات في السعودية", "اذكر دول تطل على البحر الأحمر", "اذكر دول تطل على البحر المتوسط", "اذكر أنهار في العالم",
    "اذكر جبال مشهورة", "اذكر جزر مشهورة", "اذكر دول عملتها الدينار", "اذكر دول عملتها الدولار", "اذكر لغات منطوقة في العالم",
    "اذكر حيوانات تعيش في البحر", "اذكر حيوانات مفترسة", "اذكر طيور", "اذكر حشرات", "اذكر زواحف", "اذكر حيوانات أليفة", "اذكر حيوانات من الثدييات",
    "اذكر فواكه", "اذكر خضروات", "اذكر أكلات شعبية سعودية", "اذكر أكلات إيطالية", "اذكر توابل وبهارات", "اذكر أنواع حلويات", "اذكر مشروبات ساخنة", "اذكر أنواع خبز",
    "اذكر أنبياء ذُكروا في القرآن", "اذكر سور في القرآن الكريم", "اذكر صحابة رسول الله", "اذكر غزوات في التاريخ الإسلامي", "اذكر أسماء من أسماء الله الحسنى",
    "اذكر خلفاء أمويين أو عباسيين", "اذكر ملوك المملكة العربية السعودية", "اذكر حضارات قديمة", "اذكر عجائب الدنيا السبع القديمة أو الجديدة", "اذكر مخترعين مشهورين",
    "اذكر عناصر في الجدول الدوري", "اذكر كواكب المجموعة الشمسية وأقمارها", "اذكر أعضاء في جسم الإنسان", "اذكر عظام في جسم الإنسان", "اذكر أمراض معدية",
    "اذكر وحدات قياس", "اذكر أشكال هندسية", "اذكر ألوان", "اذكر آلات موسيقية", "اذكر مهن ووظائف", "اذكر أدوات في المطبخ", "اذكر أدوات النجار أو الميكانيكي",
    "اذكر ماركات سيارات", "اذكر شركات تقنية", "اذكر تطبيقات جوال", "اذكر شركات طيران", "اذكر وسائل نقل", "اذكر أجزاء السيارة",
    "اذكر شعراء عرب", "اذكر بحور الشعر العربي", "اذكر حروف الجر", "اذكر علامات الترقيم", "اذكر أشهر هجرية أو ميلادية", "اذكر أيام وطنية أو أعياد في العالم",
    "اذكر أفلام كرتون", "اذكر شخصيات كرتونية", "اذكر مسلسلات خليجية", "اذكر ألعاب فيديو", "اذكر ألعاب شعبية", "اذكر ألعاب ورق أو ألعاب طاولة",
    "اذكر مطارات دولية", "اذكر معالم سياحية في العالم", "اذكر جامعات سعودية", "اذكر صحف أو قنوات عربية", "اذكر أشياء موجودة في المدرسة", "اذكر أشياء تلقاها في البر أو الكشتة"
];
const SG_WORDS = {
    "اسم إنسان": ["علي", "عمر", "سعد", "فهد", "ريم", "منى", "هند", "نوف", "هدى", "نور", "جود", "لين", "رند", "سما", "ياسر", "وعد", "ضحى", "سلا", "غيد", "لمى", "حمد", "زيد", "أحمد"],
    "اسم حيوان": ["أسد", "نمر", "ذئب", "فيل", "قرد", "ضبع", "جمل", "كلب", "فأر", "صقر", "نسر", "ديك", "حوت", "وعل", "ظبي", "نمل", "نحل", "بط", "غنم", "ثور", "حمل", "بوم", "قطه", "هرة", "فرس", "بغل", "دجاج", "ضفدع"],
    "جماد": ["باب", "قلم", "مقص", "صحن", "كوب", "سقف", "ثوب", "حجر", "طبق", "حبل", "سلم", "لوح", "قدر", "ورق", "كأس", "بيت", "كيس", "سيف", "مرآة", "شمع", "سجاد", "علم", "رمح", "عصا", "قفل", "دلو", "جرس", "نار", "مال", "ساعة", "كتاب"],
    "نبات": ["تين", "موز", "بصل", "ثوم", "قمح", "أرز", "ورد", "فول", "نخل", "كرز", "لوز", "جوز", "بلح", "عنب", "خوخ", "فجل", "ذرة", "سدر", "طلح", "شيح", "عشب", "قرع", "لفت", "تمر", "نبق", "رطب", "سلق", "حمص", "عدس", "شاي", "كرم", "سمر", "غضا"]
};
/* الكلمة دايم 3 حروف: أي كلمة بغير هالطول تنشال */
Object.keys(SG_WORDS).forEach(k => { SG_WORDS[k] = SG_WORDS[k].filter(w => sgNorm(w).length === SG_LEN); });
const SG = { words: {}, secTried: {}, prevKey: "", prevSnap: null, wheelAt: 0, lastSec: -1, dockSig: "" };

/* ===== أدوات صافية (تنختبر بدون واجهة) ===== */
/* نفس الحرف بدون تشكيل: أ إ آ ← ا، ى ← ي، ة ← ه، ؤ ← و، ئ ← ي. وكل غير الحروف العربية ينشال */
function sgNorm(s) {
    return String(s || "").replace(/[ً-ٰٟـ]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي")
        .replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/[^ء-غف-ي]/g, "");
}
function sgLS(k, v) {
    try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || "null"); localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
    return null;
}
/* سؤال اذكر جديد (ما يتكرر: آخر 150 سؤال تنحفظ في جهاز المنظم) */
function sgNewQ2(avoid) {
    const used = sgLS("sg_used_q2") || [];
    let pool = SG_Q2.filter(q => used.indexOf(q) === -1 && q !== avoid);
    if (!pool.length) pool = SG_Q2.filter(q => q !== avoid);
    const q = pool[sgRand(pool.length)];
    sgLS("sg_used_q2", used.concat([q]).slice(-150));
    return q;
}
function sgOther(n) { return n === 1 ? 2 : 1; }
/* جولة جديدة. used/ul = اللي طلع قبل في هالمواجهة (التصنيف والحرف ما يتكرر لين تخلص الخيارات) */
function sgNewRound(seg, r, now, prev) {
    const p = prev || {};
    return {
        r: r, st: seg === 2 ? "q" : "cat", at: now, n: 0, first: r % 2 === 0 ? 1 : 2,
        items: seg === 2 ? [] : SG_CATS3.slice(), used: (p.used || []).slice(),
        q: seg === 2 ? sgNewQ2(p.q) : "", cat: "", picked: 0, wheel: null, turn: 0, tEnd: 0, cnt: 0, win: 0, why: "", gs: [], sk: [0, 0], len: 0, reveal: ""
    };
}
/* تحديث حالة الجولة (n يزيد مع كل تغيير: يمنع ضغطتين على نفس الزر) */
function sgUpd(x, patch, extra, now) {
    const sg = Object.assign({}, x.sg, patch, { n: (x.sg.n || 0) + 1, at: now });
    return Object.assign({ sg: sg }, extra || {});
}
/* نقطة لفائز الجولة، وتفصيلها في d.sp (g2 و g3) للنتيجة */
function sgAward(d, winner, seg) {
    if (winner !== 1 && winner !== 2) return {};
    const u = {}, k = "s" + winner, pts = sgPts(seg);   /* ضد وند 5، اذكر 2، خمّن الكلمة 3 (طلب محمد 17 ديسمبر 2026) */
    u[k] = (d[k] || 0) + pts;
    const s1 = u.s1 != null ? u.s1 : (d.s1 || 0), s2 = u.s2 != null ? u.s2 : (d.s2 || 0);
    u.bh1 = Math.max(d.bh1 || 0, s2 - s1);
    u.bh2 = Math.max(d.bh2 || 0, s1 - s2);
    const sp = Object.assign({}, d.sp || {}), key = "g" + seg, cur = (sp[key] || [0, 0]).slice();
    cur[winner - 1] += pts;
    sp[key] = cur; u.sp = sp;
    return u;
}
/* عشوائي حقيقي من المتصفح (crypto) بدل Math.random، وبدون انحياز */
function sgRand(n) {
    if (n <= 1) return 0;
    try {
        const a = new Uint32Array(1), lim = Math.floor(4294967296 / n) * n;
        do { crypto.getRandomValues(a); } while (a[0] >= lim);
        return a[0] % n;
    } catch (e) { return Math.floor(Math.random() * n); }
}
function sgPickIdx(items, avoid) {
    const all = items.map((_, i) => i), free = all.filter(i => (avoid || []).indexOf(items[i]) === -1);
    const pool = free.length ? free : all;
    return pool[sgRand(pool.length)];
}
/* اللفة: النتيجة (i) والترتيب على البكرة (seed) وبداية الشريط (s) وعدد اللفات (loops) كلها عشوائية في كل مرة،
   فالجديد ما يتوقعه أحد من اللي قبله (المنظم يكتبها، وكل الأجهزة ترسم نفس الشي) */
function sgWheelObj(kind, items, i, now) {
    return { k: kind, i: i, at: now, n: items.length, seed: sgRand(4294967295) + 1, loops: 4 + sgRand(4), s: sgRand(items.length) };
}
function sgShuffle(n, seed) {
    const a = Array.from({ length: n }, (_, k) => k);
    let t = seed >>> 0;
    const rnd = () => { t = (t + 0x6D2B79F5) >>> 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
    for (let k = n - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); const x = a[k]; a[k] = a[j]; a[j] = x; }
    return a;
}
function sgWheelDone(w) { return !!w && bcNow() >= w.at + SG_SPIN_MS + 200; }
/* كلمة جديدة للتصنيف (ما تتكرر: آخر 200 كلمة تنحفظ في جهاز المنظم) */
function sgNewWord(cat, avoid) {
    const bank = SG_WORDS[cat] || [];
    if (!bank.length) return "";
    const used = sgLS("sg_used_words") || [];
    let pool = bank.filter(w => used.indexOf(w) === -1 && w !== avoid);
    if (!pool.length) pool = bank.filter(w => w !== avoid);
    const w = pool[sgRand(pool.length)];
    sgLS("sg_used_words", used.concat([w]).slice(-200));
    return w;
}

/* ===== الدخول للفقرات والخروج منها (engine.js يناديها) ===== */
function sgEnter(d, seg, now, r) {
    const u = { scene: "playing", seg: seg, phase: "s" + seg, deadline: 0, lastAnswer: null, buzzer: 0, answerer: 0, sg: seg === 4 ? duNewRound(d, now) : sgNewRound(seg, r || 0, now, null) };
    /* lks: لحظة قفل توقع فائز هالفقرة (predict.js). الرجوع لفقرة متخطاة ما يغيّر لحظة قفلها الأولى */
    if (!(((d.lks || {})[d.cur] || {})["g" + seg])) u["lks." + d.cur + ".g" + seg] = now;
    return u;
}
/* ===== تخطي الفقرة والرجوع لها (17 ديسمبر 2026، طلب محمد) =====
   d.skp: الفقرات المتخطاة [{s: الفقرة, r: من وين تكمل (رقم السؤال في الأولى، والجولة في الباقي)}]، و d.sgd: الفقرات اللي خلصت.
   الفقرة الجاية = أول فقرة بعد الحالية ما خلصت ولا انتخطت. المتخطاة ترجع بزر المقدم، ولو ما بقى شي بعدها يرجع للمتخطاة بنفسه */
const SG_SEG_ORD = ["", "الأولى", "الثانية", "الثالثة", "الرابعة"];
const SG_SEG_NM = ["", "الأسئلة", "اذكر", "خمّن الكلمة", "ضد وند"];
function sgSegLabel(s) { return "الفقرة " + SG_SEG_ORD[s] + ": " + SG_SEG_NM[s]; }
function sgSkp(d) { return Array.isArray(d && d.skp) ? d.skp : []; }
function sgDoneSegs(d) { return Array.isArray(d && d.sgd) ? d.sgd : []; }
function sgNextSeg(d, seg) {
    const sk = sgSkp(d).map(k => k.s), dn = sgDoneSegs(d);
    for (let s = seg + 1; s <= 4; s++) if (dn.indexOf(s) < 0 && sk.indexOf(s) < 0) return s;
    return 0;
}
/* الطلوع من الفقرة الحالية: لو خلصت تنحسب خالصة، وإلا تنحفظ متخطاة بمكانها */
function sgLeave(x) {
    const seg = x.seg;
    let r, total;
    if (seg === 1) { r = (x.qIndex || 0) + (x.phase === "reveal" ? 1 : 0); total = (x.questions || []).length; }
    else { r = x.sg ? (x.sg.r || 0) + (x.sg.st === "done" ? 1 : 0) : 0; total = sgRounds(seg, x); }
    let skp = sgSkp(x).filter(k => k.s !== seg);
    const sgd = sgDoneSegs(x).filter(s => s !== seg);
    if (r >= total) sgd.push(seg); else skp = skp.concat([{ s: seg, r: r }]);
    return { skp: skp, sgd: sgd };
}
/* دخول فقرة متخطاة من مكانها */
function sgReturnUpd(x, k, now) {
    const skp = sgSkp(x).filter(z => z.s !== k.s);
    const u = k.s === 1 ? Object.assign(liveQuestionUpd(k.r || 0, now), { seg: 1, sg: null }) : sgEnter(x, k.s, now, k.r || 0);
    return Object.assign(u, { skp: skp });
}
/* بعد ما تخلص الفقرة أو تنتخطى: الجاية، وإلا أول متخطاة، وإلا النتيجة */
function sgGoOn(x, seg, now, L, backToSkipped) {
    const nx = Object.assign({}, x, L), n = sgNextSeg(nx, seg);
    if (n) return Object.assign(sgEnter(nx, n, now), L);
    const k = backToSkipped ? sgSkp(nx).find(z => z.s !== seg) : null;
    if (k) return Object.assign(sgReturnUpd(nx, k, now), { sgd: L.sgd });
    return Object.assign(bcFinishUpd(nx, now), L);
}
function sgSegNow() { const d = liveMatchesCache[openLiveId]; return (d && isAdmin && d.status === "live" && d.scene === "playing" && d.seg >= 1 && d.seg <= 4) ? d : null; }
async function sgSkipSeg() {
    const d0 = sgSegNow();
    if (!d0) return;
    if (d0.sg && d0.sg.wheel && !sgWheelDone(d0.sg.wheel)) return sgToastWait();
    const id = openLiveId, seg = d0.seg, L0 = sgLeave(d0), nx0 = Object.assign({}, d0, L0);
    const toEnd = !sgNextSeg(nx0, seg) && !sgSkp(nx0).some(z => z.s !== seg);
    const ok = await uiConfirm(toEnd ? "ما بعدها فقرة، فتروح لنتيجة المواجهة بدونها." : "تقدر ترجع لها بعدين من نفس المكان.", { title: "تخطي فقرة " + SG_SEG_NM[seg] + "؟", ok: "تخطي", cancel: "إلغاء", danger: false });
    if (!ok) { bcActRelease && bcActRelease(); return; }
    liveTx(id, (x, now) => {
        if (x.status !== "live" || x.scene !== "playing" || x.seg !== seg || x.cur !== d0.cur) return null;
        return sgGoOn(x, seg, now, sgLeave(x), true);
    }).catch(err => roomToast("تعذّر: " + (err && err.message), "alert"));
}
function sgBackSeg(s) {
    const d0 = sgSegNow();
    if (!d0 || !sgSkp(d0).some(k => k.s === s)) return;
    if (d0.sg && d0.sg.wheel && !sgWheelDone(d0.sg.wheel)) return sgToastWait();
    liveTx(openLiveId, (x, now) => {
        if (x.status !== "live" || x.scene !== "playing" || x.cur !== d0.cur || x.seg !== d0.seg) return null;
        const L = sgLeave(x), nx = Object.assign({}, x, L), k = sgSkp(nx).find(z => z.s === s);
        if (!k) return null;
        return Object.assign(sgReturnUpd(nx, k, now), { sgd: L.sgd });
    }).catch(err => roomToast("تعذّر: " + (err && err.message), "alert"));
}
/* أزرار المقدم: الرجوع للمتخطاة وتخطي الحالية */
function sgSegCtlHTML(d) {
    const back = sgSkp(d).map(k => `<button class="bc-ghost" onclick="sgBackSeg(${k.s})">${ic("undo")} ارجع لفقرة ${SG_SEG_NM[k.s]}</button>`).join("");
    const L = sgLeave(d), done = L.sgd.indexOf(d.seg) >= 0;
    if (!back && done) return "";
    return `<div class="sg-segctl">${back}${done ? "" : `<button class="lv-link" onclick="sgSkipSeg()">تخطي الفقرة</button>`}</div>`;
}
/* اسم زر الانتقال بعد آخر جولة */
function sgNextLabel(d) {
    const L = sgLeave(d), n = sgNextSeg(Object.assign({}, d, L), d.seg);
    return n ? sgSegLabel(n) : "نتيجة المواجهة";
}
/* عدد جولات الفقرة (الرابعة "ضد وند" جولة وحدة) */
function sgRounds(seg, d) { return seg === 4 ? DU_ROUNDS : (d && d.mini ? 1 : (SG_ROUNDS[seg] || 1)); }   /* البث التجريبي المصغر: جولة وحدة */
function sgNextUpd(x, now) {
    const sg = x.sg;
    if (sg.r + 1 < sgRounds(x.seg, x)) return { phase: "s" + x.seg, sg: x.seg === 4 ? duNewRound(x, now) : sgNewRound(x.seg, sg.r + 1, now, sg) };
    return sgGoOn(x, x.seg, now, sgLeave(x), false);
}

/* ===== أفعال المقدم (كلها transaction على وثيقة البث، والمنظم بس) ===== */
function sgCur() { const d = liveMatchesCache[openLiveId]; return (d && isAdmin && d.status === "live" && d.scene === "playing" && d.sg && (d.seg === 2 || d.seg === 3 || d.seg === 4)) ? d : null; }
function sgAct(build) {
    const id = openLiveId, d0 = sgCur();
    if (!id || !d0) { bcUndoNext = ""; return Promise.resolve(); }
    const dock = document.getElementById("sgDock");
    if (dock) dock.classList.add("busy");
    return liveTx(id, (x, now) => {
        if (x.status !== "live" || x.scene !== "playing" || x.seg !== d0.seg || x.cur !== d0.cur || !x.sg
            || x.sg.r !== d0.sg.r || x.sg.st !== d0.sg.st || x.sg.n !== d0.sg.n) return null;
        return build(x, now);
    }).then(u => { if (!u) { sgBusyOff(); bcRedrawAll(); } })
      .catch(err => { sgBusyOff(); roomToast("تعذّر: " + (err && err.message), "alert"); bcRedrawAll(); });
}
function sgBusyOff() { const dock = document.getElementById("sgDock"); if (dock) dock.classList.remove("busy"); }
function sgToastWait() { roomToast("انتظر الاختيار يخلص", "hourglass"); }

/* لفّ العجلة الأولى (التصنيف) */
async function sgSpin() {
    const d0 = sgCur();
    if (!d0 || d0.seg !== 3 || d0.sg.st !== "cat" || d0.sg.wheel || d0.sg.picked) return;
    const sg = d0.sg, i = sgPickIdx(sg.items, sg.used), cat = sg.items[i];
    /* الكلمة تنختار وتنحفظ عند المنظم قبل ما تنكتب نتيجة العجلة */
    const word = sgNewWord(cat);
    if (word) await sgSetWord(d0, word);
    return sgAct((x, now) => sgUpd(x, { wheel: sgWheelObj("cat", x.sg.items, i, now), cat: cat, len: SG_LEN }, null, now));
}
/* الفقرة الثالثة: المقدم يختار نوع الكلمة بنفسه (لو المتسابقين يبون نوع معيّن) */
async function sgPickCat(i) {
    const d0 = sgCur();
    if (!d0 || d0.seg !== 3 || d0.sg.st !== "cat" || d0.sg.wheel || d0.sg.picked) return;
    const cat = d0.sg.items[i];
    if (!cat) return;
    const word = sgNewWord(cat);
    if (word) await sgSetWord(d0, word);
    return sgAct((x, now) => sgUpd(x, { cat: cat, len: SG_LEN, picked: 1 }, null, now));
}
/* الفقرة الثانية: سؤال اذكر غيره (قبل ما تبدأ الجولة) */
function sgReQ() {
    const d0 = sgCur();
    if (!d0 || d0.seg !== 2 || d0.sg.st !== "q") return;
    const q = sgNewQ2(d0.sg.q);
    sgAct((x, now) => sgUpd(x, { q: q }, null, now));
}
/* يبدأ اللعب بعد ما تقف العجلة */
function sgStart() {
    const d0 = sgCur();
    if (!d0) return;
    if (d0.seg === 2 && d0.sg.st !== "q") return;
    if (d0.seg === 3) {
        if (d0.sg.st !== "cat" || !(d0.sg.wheel || d0.sg.picked)) return;
        if (d0.sg.wheel && !sgWheelDone(d0.sg.wheel)) return sgToastWait();
        if (!sgWordOf(d0)) return roomToast("اكتب الكلمة أول (كلمة من عندي)", "alert");
    }
    const ms = d0.seg === 2 ? SG_TURN2_MS : SG_TURN3_MS;
    sgAct((x, now) => sgUpd(x, { st: "play", turn: x.sg.first, tEnd: now + ms, used: x.seg === 3 ? x.sg.used.concat([x.sg.cat]) : x.sg.used }, null, now));
}
/* نهاية الجولة: win = رقم الفائز (0 بدون نقطة) */
function sgEndRound(x, now, win, why, extra) {
    return sgUpd(x, Object.assign({ st: "done", win: win, why: why, tEnd: 0 }, extra || {}), sgAward(x, win, x.seg), now);
}
/* الفقرة الثانية: جواب المتسابق صح ← الدور للثاني */
function sgOk() {
    const d0 = sgCur();
    if (!d0 || d0.seg !== 2 || d0.sg.st !== "play") return;
    bcUndoArm("sg");
    sgAct((x, now) => sgUpd(x, { turn: sgOther(x.sg.turn), tEnd: now + SG_TURN2_MS, cnt: (x.sg.cnt || 0) + 1 }, null, now));
}
/* غلط (أو انتهى وقته وما جاوب) ← استرايك والدور للثاني، و3 استرايك تخسّر الجولة والثاني ياخذ النقطتين (طلب محمد 17 ديسمبر 2026) */
function sgBad() {
    const d0 = sgCur();
    if (!d0 || d0.seg !== 2 || d0.sg.st !== "play") return;
    bcUndoArm("sg");
    sgAct((x, now) => {
        const t = x.sg.turn, sk = (x.sg.sk || [0, 0]).slice(), gs = (x.sg.gs || []).concat([{ p: t, x: 1 }]).slice(-30);
        sk[t - 1]++;
        if (sk[t - 1] >= SG_STRIKES) return sgEndRound(x, now, sgOther(t), "strikes", { gs: gs, sk: sk });
        return sgUpd(x, { gs: gs, sk: sk, turn: sgOther(t), tEnd: now + SG_TURN2_MS }, null, now);
    });
}
function sgSkip() {
    const d0 = sgCur();
    if (!d0 || d0.sg.st !== "play") return;
    sgAct((x, now) => sgEndRound(x, now, 0, "skip", x.seg === 3 ? { reveal: sgWordOf(x) || "" } : null));
}
function sgNext() {
    const d0 = sgCur();
    if (!d0 || d0.sg.st !== "done") return;
    sgAct((x, now) => sgNextUpd(x, now));
}

/* ----- الفقرة الثالثة: الكلمة السرية ----- */
function sgWKey(d) { return openLiveId + "|" + d.cur + "|" + d.sg.r; }
function sgWordOf(d) { return d && d.sg ? (SG.words[sgWKey(d)] || "") : ""; }
function sgSetWord(d, word) {
    SG.words[sgWKey(d)] = word;
    if (!firebaseDB) return Promise.resolve();
    return firebaseDB.collection("liveSecrets").doc("seg_" + openLiveId).set({ ["w" + d.cur + "_" + d.sg.r]: word }, { merge: true }).catch(() => {});
}
/* لو المنظم أعاد تحميل الصفحة: الكلمة ترجع من liveSecrets */
function sgLoadWord(d) {
    if (!isAdmin || !firebaseDB || !d.sg || d.seg !== 3 || !d.sg.len) return;
    const key = sgWKey(d);
    if (SG.words[key] || (SG.secTried[key] && bcNow() - SG.secTried[key] < 4000)) return;
    SG.secTried[key] = bcNow();
    firebaseDB.collection("liveSecrets").doc("seg_" + openLiveId).get().then(s => {
        const v = s.exists ? (s.data() || {})["w" + d.cur + "_" + d.sg.r] : "";
        if (v && !SG.words[key]) { SG.words[key] = v; sgDockPaint(liveMatchesCache[openLiveId]); }
    }).catch(() => {});
}
async function sgReword() {
    const d0 = sgCur();
    if (!d0 || d0.seg !== 3 || !d0.sg.cat) return;
    if (d0.sg.st === "cat" && d0.sg.wheel && !sgWheelDone(d0.sg.wheel)) return sgToastWait();
    if (d0.sg.st === "play" && (d0.sg.gs.length || d0.sg.sk[0] || d0.sg.sk[1])) return roomToast("بدأ التخمين، ما تتغير الكلمة", "alert");
    if (d0.sg.st !== "cat" && d0.sg.st !== "play") return;
    const word = sgNewWord(d0.sg.cat, sgWordOf(d0));
    if (!word) return roomToast("ما فيه كلمات جاهزة لهذا التصنيف، اكتب كلمتك", "alert");
    await sgSetWord(d0, word);
    sgAct((x, now) => sgUpd(x, { len: SG_LEN }, null, now));
}
async function sgCustomWord() {
    const d0 = sgCur();
    if (!d0 || d0.seg !== 3 || !d0.sg.cat) return;
    if (d0.sg.st === "cat" && d0.sg.wheel && !sgWheelDone(d0.sg.wheel)) return sgToastWait();
    if (d0.sg.st === "play" && (d0.sg.gs.length || d0.sg.sk[0] || d0.sg.sk[1])) return roomToast("بدأ التخمين، ما تتغير الكلمة", "alert");
    if (d0.sg.st !== "cat" && d0.sg.st !== "play") return;
    const t = await uiPrompt("اكتب الكلمة (" + d0.sg.cat + "):", "");
    const w = String(t || "").trim().replace(/\s+/g, "");
    const n = sgNorm(w).length;
    if (!w) return;
    if (n !== SG_LEN) return roomToast("الكلمة لازم 3 حروف", "alert");
    await sgSetWord(d0, w);
    sgAct((x, now) => sgUpd(x, { len: n }, null, now));
}
/* ----- التخمين: المتسابق يقول كلمته بالصوت والمقدم يضغط كم حرف صحيح (0 إلى 3)، أو استرايك (طلب محمد 9 نوفمبر) ----- */
function sgHit(n) {
    const d0 = sgCur();
    if (!d0 || d0.seg !== 3 || d0.sg.st !== "play" || !(n >= 0 && n <= 3)) return;
    bcUndoArm("sg");
    sgAct((x, now) => {
        const t = x.sg.turn, gs = x.sg.gs.concat([{ p: t, n: n }]);
        /* 3 حروف صحيحة = عرف الكلمة */
        if (n === SG_LEN) return sgEndRound(x, now, t, "found", { gs: gs, reveal: sgWordOf(x) || "" });
        return sgUpd(x, { gs: gs, turn: sgOther(t), tEnd: now + SG_TURN3_MS }, null, now);
    });
}
/* استرايك: انتهى وقته، أو كلمة بحروف غير 3، أو من غير التصنيف (المقدم يحكم) */
function sgStrike() {
    const d0 = sgCur();
    if (!d0 || d0.seg !== 3 || d0.sg.st !== "play") return;
    bcUndoArm("sg");
    sgAct((x, now) => {
        const t = x.sg.turn, sk = x.sg.sk.slice(), gs = x.sg.gs.concat([{ p: t, x: 1 }]);
        sk[t - 1]++;
        if (sk[t - 1] >= SG_STRIKES) return sgEndRound(x, now, sgOther(t), "strikes", { gs: gs, sk: sk, reveal: sgWordOf(x) || "" });
        return sgUpd(x, { gs: gs, sk: sk, turn: sgOther(t), tEnd: now + SG_TURN3_MS }, null, now);
    });
}

/* ===== الرسم: بكرة الاختيار (بدل العجلة، طلب محمد): شريط يدور بسرعة ويبطّئ لين يقف على النتيجة في الوسط.
   النتيجة (w.i) مكتوبة من المقدم، والحركة محسوبة من وقت السيرفر (w.at): كل الأجهزة تقف على نفس العنصر بنفس اللحظة، واللي دخل متأخر يشوفها نص دورانها ===== */
function sgReelHTML(items, w, letters) {
    const n = items.length, loops = w ? (w.loops || 4) : 4, cells = [];
    const order = w && w.seed ? sgShuffle(n, w.seed) : items.map((_, k) => k);
    for (let l = 0; l < loops + 3; l++) order.forEach(k => cells.push(`<div class="c">${escapeHTML(String(items[k]))}</div>`));
    let style = "";
    if (w) {
        const p = order.indexOf(w.i), st = (w.s || 0) % n, fi = loops * n + p, el = Math.min(SG_SPIN_MS, Math.max(0, bcNow() - w.at));
        style = `--from:calc(var(--h) * ${-st});--to:calc(var(--h) * ${-(fi - 1)});--dur:${SG_SPIN_MS}ms;animation-timing-function:cubic-bezier(.12,.72,.08,1),linear;animation-delay:${-el}ms;animation-fill-mode:both;`;
    } else style = `--n:${n};animation:sgIdle ${Math.max(8, n * 1.2)}s linear infinite;`;
    const flash = w ? `animation-delay:${Math.max(0, SG_SPIN_MS - Math.min(SG_SPIN_MS, Math.max(0, bcNow() - w.at)))}ms;` : "";
    return `<div class="sg-reel ${letters ? "let" : ""} ${w ? "go" : "idle"}"><div class="sg-strip" style="${style}">${cells.join("")}</div><i class="sg-sel" style="${flash}"></i><i class="sg-fade"></i></div>`;
}
function sgHold(w, ms) { return bcNow() >= (w ? w.at : 0) + ms ? "" : "sg-hold"; }

/* ===== الرسم: شاشة الفقرة (للكل) ===== */
function sgHeadHTML(d) {
    const sg = d.sg || {}, seg = d.seg;
    const step = (n, t) => `<span class="${n < seg ? "done" : (n === seg ? "cur" : "")}">${n < seg ? ic("check") : n}<b>${t}</b></span>`;
    const sp = d.sp || {}, o = bcCur(d) || {};
    const pts = k => { const v = sp[k]; return v ? ` <em>${v[0]}-${v[1]}</em>` : ""; };
    return `<div class="sg-steps">${step(1, "الأسئلة")}${step(2, "اذكر" + (seg > 2 ? pts("g2") : ""))}${step(3, "الكلمات" + (seg > 3 ? pts("g3") : ""))}${step(4, "ضد وند")}</div>`;
}
function sgWheelStageHTML(d) {
    const sg = d.sg, w = sg.wheel;
    const chip = `<div class="sg-chip">نوع الكلمة</div>`;
    /* المقدم اختار النوع بنفسه: بدون بكرة */
    if (sg.picked) return `${chip}<div class="sg-res"><span class="lbl">${escapeHTML(sg.cat)}</span><small>من ${sg.len} حروف</small></div>`;
    let res;
    if (w) res = `<div class="sg-res ${sgHold(w, SG_SPIN_MS + 200)}" data-after="${w.at + SG_SPIN_MS + 200}"><span class="lbl">${escapeHTML(sg.cat)}</span><small>من ${sg.len} حروف</small></div>`;
    else res = `<div class="sg-res idle"></div>`;
    return `${chip}${sgReelHTML(sg.items, w, false)}${res}`;
}
/* الفقرة الثانية قبل ما تبدأ: السؤال يطلع للكل */
function sgQ2HTML(d) {
    return `<div class="sg-chip">اذكر</div><div class="sg-prompt sg-q2"><b>${escapeHTML(d.sg.q || "")}</b></div>`;
}
function sgTurnHTML(d, me) {
    const sg = d.sg, nm = escapeHTML(livePlayerName(d, sg.turn)), total = sgTurnMs(d.seg);
    const left = Math.max(0, (sg.tEnd || 0) - bcNow());
    const ring = `<div class="st-ring"><svg viewBox="0 0 44 44"><circle class="bg" cx="22" cy="22" r="19"/><circle class="fg" id="sgRing" cx="22" cy="22" r="19" style="stroke-dashoffset:${(119.4 * (1 - Math.min(1, left / total))).toFixed(1)}"/></svg><b id="sgTimerNum">${Math.ceil(left / 1000)}</b></div>`;
    const mine = me && me === sg.turn;
    return `<div class="sg-turn ${left <= 0 ? "over" : ""}" id="sgTurn">${ring}<div class="tx"><b>الدور على ${nm}</b><span class="ov">${ic("alarm")} انتهى الوقت</span>${mine ? `<span class="nm">دورك!</span>` : ""}</div></div>`;
}
function sgSksHTML(d) {
    const sg = d.sg, o = bcCur(d) || {}, sk = sg.sk || [0, 0];
    const box = n => `<div class="sg-sk ${sg.turn === n ? "on" : ""}"><b>${escapeHTML(n === 1 ? o.p1 : o.p2)}</b><div>${Array.from({ length: SG_STRIKES }, (_, k) => `<i class="${k < sk[n - 1] ? "full" : ""}">${k < sk[n - 1] ? ic("x") : ""}</i>`).join("")}</div></div>`;
    return `<div class="sg-sks">${box(1)}${box(2)}</div>`;
}
function sgPlay2HTML(d, me) {
    const sg = d.sg;
    return `<div class="sg-prompt sg-q2"><b>${escapeHTML(sg.q || "")}</b></div>
${sgTurnHTML(d, me)}
${sgSksHTML(d)}
<div class="sg-cnt">${ic("check-circle")} أجوبة صحيحة: <b>${sg.cnt || 0}</b></div>`;
}
const SG_HITS = ["ولا حرف", "حرف صحيح", "حرفين صحيحة", "3 حروف صحيحة"];
function sgFbHTML(g) {
    if (g.x) return `<i class="x">استرايك</i>`;
    return `<i class="n${g.n}">${SG_HITS[g.n] || ""}</i>`;
}
function sgPlay3HTML(d, me) {
    const sg = d.sg, o = bcCur(d) || {};
    const rows = sg.gs.slice().reverse().slice(0, 4).map(g => `<div class="sg-g p${g.p}"><span class="who">${escapeHTML(g.p === 1 ? o.p1 : o.p2)}</span><span class="fb">${sgFbHTML(g)}</span></div>`).join("");
    return `<div class="sg-prompt"><small>${escapeHTML(sg.cat)}</small><b>من ${sg.len} حروف</b></div>
${sgTurnHTML(d, me)}
${sgSksHTML(d)}
<div class="sg-gs">${rows}</div>
`;
}
function sgDoneHTML(d) {
    const sg = d.sg, o = bcCur(d) || {}, w = sg.win;
    const q2 = d.seg === 2 && sg.q ? `<div class="sg-prompt sg-q2 sm"><b>${escapeHTML(sg.q)}</b><small>${sg.cnt || 0} أجوبة صحيحة</small></div>` : "";
    const word = d.seg === 3 && sg.reveal ? `<div class="sg-word"><small>الكلمة كانت</small>${Array.from(String(sg.reveal)).map(c => `<span>${escapeHTML(c)}</span>`).join("")}</div>` : "";
    return `${w ? `<div class="sg-win"><img src="${safeSrc(bcAv(o, w))}" alt=""><div class="t">${ic("trophy")} ${escapeHTML(livePlayerName(d, w))}</div><div class="s">\u2066+${sgPts(d.seg)}\u2069 ${sgPtsTxt(sgPts(d.seg))}</div></div>` : `<div class="sg-win none"><div class="t">بدون نقطة</div></div>`}${q2}${word}
<div class="sg-score">${escapeHTML(o.p1 || "")} <b>${d.s1 || 0}</b> - <b>${d.s2 || 0}</b> ${escapeHTML(o.p2 || "")}</div>`;
}
function bcSegHTML(d, me) {
    const sg = d.sg;
    if (!sg) return `<div class="lv-muted">...</div>`;
    let h = sgHeadHTML(d);
    if (d.seg === 4) return h + duHTML(d, me);
    if (sg.st === "play") h += d.seg === 2 ? sgPlay2HTML(d, me) : sgPlay3HTML(d, me);
    else if (sg.st === "done") h += sgDoneHTML(d);
    else if (d.seg === 2) h += sgQ2HTML(d);
    else h += sgWheelStageHTML(d);
    return h;
}

/* ===== لوحة المقدم تحت الشاشة (#sgDock) ===== */
function sgDockPaint(d) {
    const scr = document.getElementById("liveScreen");
    duPaint(d);   /* الفقرة الرابعة: الخلفية وصوتها، واختيار المتسابق (برا الرسم الجزئي) */
    let dock = document.getElementById("sgDock");
    const on = !!(scr && isAdmin && d && d.status === "live" && d.scene === "playing" && (d.seg === 2 || d.seg === 3 || d.seg === 4) && d.sg);
    if (!on) { if (dock) dock.remove(); if (scr) scr.classList.remove("sg-dock-on"); SG.dockSig = ""; return; }
    if (d.seg === 4) return duDockPaint(d, scr, dock);
    sgLoadWord(d);
    const sg = d.sg, w = sg.wheel, word = sgWordOf(d), cat = escapeHTML(sg.cat || "");
    const hold = (ms, cls) => `${cls || ""} ${sgHold(w, ms)}`;
    const btn = (fn, cls, icon, txt, after) => `<button class="${cls} ${after ? hold(SG_SPIN_MS + 200) : ""}" ${after ? `data-after="${w.at + SG_SPIN_MS + 200}"` : ""} onclick="${fn}()">${icon ? ic(icon) : ""} ${txt}</button>`;
    const first = escapeHTML(livePlayerName(d, sg.first)), turn = escapeHTML(livePlayerName(d, sg.turn));
    let h = "";
    const wordBox = () => `<div class="sg-wordbox"><small>الكلمة</small><b>${escapeHTML(word || "…")}</b></div>`;
    if (sg.st === "q" && d.seg === 2) {
        h = btn("sgStart", "bc-go", "zap", "ابدأ الجولة (" + first + " يبدأ)") + `<div class="sg-row2"><button class="bc-ghost" onclick="sgReQ()">${ic("dice")} سؤال غيره</button></div>`;
    } else if (sg.st === "cat" && d.seg === 3) {
        if (!w && !sg.picked) h = btn("sgSpin", "bc-go", "dice", "اختيار عشوائي لنوع الكلمة")
            + `<div class="sg-pick"><small>أو اختر النوع بنفسك</small><div>${sg.items.map((c, i) => `<button class="bc-ghost" onclick="sgPickCat(${i})">${escapeHTML(c)}</button>`).join("")}</div></div>`;
        else if (sg.picked) h = `${wordBox()}<div class="sg-row2"><button class="bc-ghost" onclick="sgReword()">كلمة غيرها</button><button class="bc-ghost" onclick="sgCustomWord()">${ic("pencil")} كلمة من عندي</button></div>`
            + btn("sgStart", "bc-go", "zap", "ابدأ الجولة (" + first + " يبدأ)");
        else h = `<div class="${hold(SG_SPIN_MS + 200)}" data-after="${w.at + SG_SPIN_MS + 200}">${wordBox()}<div class="sg-row2"><button class="bc-ghost" onclick="sgReword()">كلمة غيرها</button><button class="bc-ghost" onclick="sgCustomWord()">${ic("pencil")} كلمة من عندي</button></div></div>`
            + btn("sgStart", "bc-go", "zap", "ابدأ الجولة (" + first + " يبدأ)", 1);
    } else if (sg.st === "play" && d.seg === 2) {
        h = `<div class="bc-verdict"><button class="ok" onclick="sgOk()">${ic("check-circle")} صح · الدور للثاني</button><button class="no" onclick="sgBad()">${ic("x-circle")} غلط / خلص وقته · استرايك</button></div>`
          + `<button class="lv-link" onclick="sgSkip()">إنهاء الجولة بدون نقطة</button>`;
    } else if (sg.st === "play" && d.seg === 3) {
        h = wordBox()
          + `<div class="sg-hits"><button class="h0" onclick="sgHit(0)">ولا حرف</button><button class="h1" onclick="sgHit(1)">حرف صحيح</button><button class="h2" onclick="sgHit(2)">حرفين صحيحة</button><button class="h3" onclick="sgHit(3)">ثلاث حروف صحيحة</button></div>`
          + `<button class="sg-strike" onclick="sgStrike()">${ic("x-circle")} استرايك</button>`
          + `<div class="sg-row2">${sg.gs.length || sg.sk[0] || sg.sk[1] ? "" : `<button class="bc-ghost" onclick="sgReword()">كلمة غيرها</button><button class="bc-ghost" onclick="sgCustomWord()">${ic("pencil")} كلمة من عندي</button>`}<button class="lv-link" onclick="sgSkip()">إنهاء بدون نقطة</button></div>`;
    } else if (sg.st === "done") {
        const last = sg.r + 1 >= sgRounds(d.seg, d);
        h = btn("sgNext", "bc-go", last ? "target" : "zap", last ? sgNextLabel(d) : "الجولة التالية");
    }
    if (sg.st !== "play") h += sgSegCtlHTML(d);
    /* البث الخاص التجريبي: تخطي الفقرة الثانية للثالثة */
    if (bcIsReh(openLiveId) && (d.seg === 2 || d.seg === 3)) h += `<button class="lv-link" onclick="bcRehSkip()">تخطي للفقرة ${d.seg === 2 ? "الثالثة" : "الرابعة"} (التجربة)</button>`;
    /* التركيب يتغير بس لو تغيّر المحتوى: الخانة المكتوبة فيها ما تنمسح مع الرسم */
    const sig = d.seg + "|" + sg.r + "|" + sg.st + "|" + sg.n + "|" + (w ? w.at : 0) + "|" + (word ? 1 : 0) + "|" + (sg.items || []).length + "|" + sg.turn + "|" + (sg.wheel ? 1 : 0) + "|" + (sg.picked ? 1 : 0) + "|" + JSON.stringify(sgSkp(d)) + "|" + sgDoneSegs(d).join();
    if (!dock) {
        dock = document.createElement("div");
        dock.id = "sgDock"; dock.className = "sg-dock";
        const body = document.getElementById("liveScreenBody");
        scr.insertBefore(dock, body ? body.nextSibling : null);
    }
    scr.classList.add("sg-dock-on");
    if (SG.dockSig !== sig) { SG.dockSig = sig; dock.innerHTML = h; dock.classList.remove("busy"); }
}

/* ===== كل 200ms (من liveTick): العجلة تعرض نتيجتها بعد ما تقف، والعداد، وأصوات اللحظة ===== */
function sgTick(d) {
    const sg = d.sg;
    if (!sg) return;
    if (d.seg === 4) duBed(d.status === "live" && sg.st !== "done");   /* صوت خلفية الفقرة الرابعة يبدأ أول ما يتحمّل */
    document.querySelectorAll("#liveScreen .sg-hold").forEach(el => { if (bcNow() >= Number(el.dataset.after || 0)) el.classList.remove("sg-hold"); });
    if (sg.st === "play" && sg.tEnd) {
        const total = sgTurnMs(d.seg), left = Math.max(0, sg.tEnd - bcNow()), pct = Math.min(1, left / total);
        const ring = document.getElementById("sgRing"), num = document.getElementById("sgTimerNum"), t = document.getElementById("sgTurn");
        if (ring) { ring.style.strokeDashoffset = (119.4 * (1 - pct)).toFixed(1); ring.style.stroke = pct > 0.5 ? "#4ade80" : (pct > 0.25 ? "#facc15" : "#ef4444"); }
        const s = Math.ceil(left / 1000);
        if (num && num.textContent !== String(s)) num.textContent = s;
        if (t) t.classList.toggle("over", left <= 0);
        if (s !== SG.lastSec) {
            const first = SG.lastSec === -1;   /* أول قراءة (فتحت البث متأخر): بدون صوت */
            SG.lastSec = s;
            if (!first && s > 0 && s <= 3) cinePlay("tick", 0.85);
            else if (!first && s === 0) SG_SFX.time();
        }
    } else SG.lastSec = -1;
}
/* الأصوات القديمة (سينمائية)، احتياط بس لو صوت المسابقات ما تحمّل. كانت من نفس مؤثرات البث (audio/: impact و slam و braam و whoosh و riser و tick و wrong و correct و timeout و match_end و applause)
   عشان تكون متناسقة مع باقي البث (طلب محمد 10 نوفمبر: بدون أجراس ولا رنين، كل شي قوي واحترافي). الأقوى مع زيادة الحروف الصحيحة */
const SG_OLD = {
    miss: () => cinePlay("sg_miss", 1),
    h1: () => cinePlay("sg_h1", 1),
    h2: () => { cinePlay("sg_h2", 1); cinePlay("impact", 0.35); },
    h3: () => { cinePlay("sg_h3", 1); cinePlay("slam", 0.8); cinePlay("applause", 0.45, { dur: 2.2 }); },
    strike: () => cinePlay("sg_strike", 1),
    ok: () => cinePlay("sg_ok", 1),
    bad: () => cinePlay("wrong", 1),
    time: () => cinePlay("timeout", 1),
    pass: () => cinePlay("whoosh", 0.55),
    seg: () => { cinePlay("braam", 0.6); cinePlay("whoosh", 0.6); },
    round: () => { cinePlay("match_end", 1); cinePlay("applause", 0.45, { dur: 2.6 }); },
    land: () => cinePlay("slam", 0.9)
};
/* الصوت الحالي لكل حدث (SG_DEF) أو اللي اختاره المنظم من القائمة (js/sfx.js: sfxPlay) */
SG_OLD.spin = function (w) {
    /* سويش البداية، وتكتكة ميكانيكية تتباعد لين تقف، وصاعد (riser) آخر 3 ث */
    w = w || { at: bcNow() };
    const now0 = bcNow();
    cinePlay("whoosh", 0.7);
    for (let k = 0; k < 26; k++) {
        const at = w.at + SG_SPIN_MS * (1 - Math.pow(1 - k / 26, 2.2)) - bcNow();
        if (at > 0) setTimeout(() => cinePlay("tick", 0.9), at);
    }
    const rs = w.at + SG_SPIN_MS - 3000 - now0;
    setTimeout(() => cinePlay("riser", 0.6), Math.max(0, rs));
};
/* الصوت الحالي لكل حدث (10 نوفمبر، محمد: "أبي أصوات مسابقات مو سينمائية"): أول صوت من قسم "أصوات مسابقات"
   (audio/sx_<حدث>_61.mp3 من tests/harness/audio/gen_gs.py)، ولو ما تحمّل للحين يشتغل القديم */
const SG_GS_N = "61";
const SG_DEF = {};
Object.keys(SG_OLD).forEach(k => {
    SG_DEF[k] = function () {
        if (!cinePlay("sx_" + k + "_" + SG_GS_N, 1)) {
            try { cineLoadSamples(["sx_" + k + "_" + SG_GS_N]); } catch (e) {}
            SG_OLD[k].apply(null, arguments);
        }
    };
});
const SFX_DEFAULT = SG_DEF;
const SG_EXTRA = { h3: ["applause", 0.4, { dur: 2.2 }], round: ["applause", 0.45, { dur: 2.6 }] };   /* صوت التصفيق مع الأصوات المختارة (أصوات المسابقات فيها التصفيق) */
const SG_SFX = {};
Object.keys(SG_DEF).forEach(k => {
    SG_SFX[k] = function () {
        const a = arguments;
        if (typeof sfxChosen === "function" && sfxChosen(k) !== "d" && SG_EXTRA[k] && !(typeof sfxIsGame === "function" && sfxIsGame(k, sfxChosen(k)))) cinePlay(SG_EXTRA[k][0], SG_EXTRA[k][1], SG_EXTRA[k][2]);
        if (typeof sfxPlay === "function") sfxPlay(k, () => SG_DEF[k].apply(null, a)); else SG_DEF[k].apply(null, a);
    };
});
function sgHitSound(key) {
    SG_SFX[key === "x" ? "strike" : (["miss", "h1", "h2", "h3"][key] || "miss")]();
}
/* أصوات وستينجر (تنادى مع كل رسم للشاشة) */
function sgFx(d) {
    const sg = d && d.sg;
    if (sg && d.scene === "playing" && d.seg === 4) { SG.prevKey = ""; SG.prevSnap = null; return duFx(d); }
    duFx(null);
    if (!sg || d.scene !== "playing" || !(d.seg === 2 || d.seg === 3)) { SG.prevKey = ""; SG.prevSnap = null; return; }
    const key = d.cur + ":" + d.seg + ":" + sg.r + ":" + sg.st;
    const snap = { cnt: sg.cnt || 0, gs: (sg.gs || []).length, sk: (sg.sk || [0, 0]).join(), turn: sg.turn };
    const prev = SG.prevSnap, was = SG.prevKey;
    SG.prevKey = key; SG.prevSnap = snap;
    const same = !!prev && key.split(":").slice(0, 3).join() === was.split(":").slice(0, 3).join();
    const fresh = bcNow() - (Number(sg.at) || 0) < 2500;
    const pass = ms => setTimeout(SG_SFX.pass, ms);   /* انتقال الدور للمتسابق الثاني */
    /* فقرة الكلمات: كل ضغطة من المقدم لها مؤثر (يقوى مع عدد الحروف الصحيحة) وبعدها الدور ينتقل */
    if (same && d.seg === 3 && snap.gs > prev.gs) {
        const g = sg.gs[sg.gs.length - 1];
        if (g) { sgHitSound(g.x ? "x" : g.n); if (sg.st === "play") pass(g.n === 0 || g.x ? 900 : 1000); }
    }
    /* فقرة اذكر: جواب صح ← الدور للثاني */
    if (same && d.seg === 2 && snap.cnt > prev.cnt) { SG_SFX.ok(); pass(700); }
    if (key !== was) {
        if ((sg.st === "cat" || sg.st === "q") && sg.r === 0) {
            bcSegIdent(d.seg, sg.at);
            if (fresh) SG_SFX.seg();
        }
        if (sg.st === "play") { showSound(sg.at, "start_q", 0.8); }
        if (sg.st === "done" && fresh) {
            if (d.seg === 2 && (sg.why === "wrong" || sg.why === "strikes")) SG_SFX.bad();
            if (sg.win) setTimeout(SG_SFX.round, d.seg === 3 ? 1500 : 800);
        }
    }
    const w = sg.wheel;
    if (w && w.at !== SG.wheelAt) {
        SG.wheelAt = w.at;
        if (bcNow() - w.at < 1500) SG_SFX.spin(w);
        const wait = w.at + SG_SPIN_MS - bcNow();
        if (wait > -300) setTimeout(SG_SFX.land, Math.max(0, wait));
        /* لحظة الاختيار سينمائية: شاشة مظلمة بشريطين وضوء وتكبير للنتيجة (طلب محمد 10 نوفمبر)، والبكرة قبلها مموّهة فما أحد يقرا اللي يمر */
        if (wait > -600) setTimeout(() => sgCine(liveMatchesCache[openLiveId], w), Math.max(0, wait));
    }
}
function sgCine(d, w) {
    const scr = document.getElementById("liveScreen");
    if (!scr || !d || !d.sg || !d.sg.wheel || d.sg.wheel.at !== w.at) return;
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const sg = d.sg, letter = w.k === "letter", val = letter ? sg.letter : sg.cat;
    if (!val) return;
    const old = scr.querySelector(".sg-cine"); if (old) old.remove();
    const el = document.createElement("div");
    el.className = "sg-cine" + (letter ? " let" : "");
    el.innerHTML = `<i class="sgc-bar top"></i><i class="sgc-bar bot"></i><i class="sgc-glow"></i><i class="sgc-ring"></i><i class="sgc-ring r2"></i><i class="sgc-streak"></i><div class="sgc-txt"><small>${letter ? "الحرف" : (d.seg === 3 ? "نوع الكلمة" : "التصنيف")}</small><b>${escapeHTML(String(val))}</b>${d.seg === 3 ? `<span>من ${SG_LEN} حروف</span>` : ""}</div>`;
    scr.appendChild(el);
    setTimeout(() => el.remove(), 2300);
}
