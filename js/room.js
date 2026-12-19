/* الغرفة الصوتية: الحالة، الحضور، الواجهة والشات */
const MIC_SLOTS = 15;
const HOST_SEAT = 2; // مقعد المضيف المميز (الأوسط في الصف الأول)
function normalizeRoomMics() {
    const old = Array.isArray(roomState.mics) ? roomState.mics : [];
    roomState.mics = Array.from({ length: MIC_SLOTS }, (_, i) => old[i] || null);
}

let roomState = {
isLive: false,
hostName: "",
hostUid: "",
hostAvatar: "",
mics: Array(MIC_SLOTS).fill(null),
pinnedMsg: null,
chat: [],
game: { active: false, status: "idle", qText: "", s1: 0, s2: 0, p1Name: "", p2Name: "", p1Avatar: "", p2Avatar: "", timer: 30, reveal1: null, reveal2: null }
};

/* إعدادات الغرفة (19 ديسمبر 2026، طلب محمد): room/main.cfg {name, desc, chatLock, micLock}، المنظم بس يكتبها (room-tools.js openRoomSettings).
   القفل تفرضه القواعد (firestore.rules seatOk و chatOk). */
const ROOM_NAME_DEF = "غرفة مسروح";
function roomCfg() { const c = roomState && roomState.cfg; return c && typeof c === "object" ? c : {}; }
function roomName() { return String(roomCfg().name || "").trim() || ROOM_NAME_DEF; }
function roomChatLocked() { return !!roomCfg().chatLock && !isAdmin; }
function roomMicLocked() { return !!roomCfg().micLock && !isAdmin; }

let roomListener = null;
let roomTimerInterval = null;

function initRoomFeature() {
if(!firebaseDB) return;
roomListener = firebaseDB.collection("room").doc("main").onSnapshot(doc => {
if(doc.exists) {
const wasLive = !!(roomState && roomState.isLive);
roomState = doc.data();
if (roomStateLoaded && !wasLive && roomState.isLive && !(currentUser && roomState.hostUid === currentUser.uid)) notify("الغرفة الصوتية مباشرة 🎙️", (roomState.hostName ? roomState.hostName + " فتح الغرفة" : "الغرفة الصوتية فتحت") + "، ادخل وشارك", "room_" + (roomState.startedAt || Date.now()), "/");
} else {
roomState = {
isLive: false, hostName: "", hostUid: "", hostAvatar: "",
mics: Array(MIC_SLOTS).fill(null), pinnedMsg: null, chat: [],
game: { active: false, status: "idle", qText: "", s1: 0, s2: 0, p1Name: "", p2Name: "", p1Avatar: "", p2Avatar: "", timer: 30, reveal1: null, reveal2: null }
};
}

roomStateLoaded = true;
normalizeRoomMics();
if (isAdmin) loadRoomBank();
syncMyMicWithState();

/* أي شخص يفتح الغرفة وهي مباشرة ينضم تلقائيًا كمستمع في أجورا (بدون طلب
   إذن المايك)، حتى يسمع المتحدثين فعليًا لا كواجهة شكلية فقط. */
if(roomState.isLive && roomScreenOpen && !agoraJoined && Date.now() - agoraLastFail > 10000) {
ensureAgoraJoined().catch(err => { agoraLastFail = Date.now(); console.error("تعذر الانضمام كمستمع لقناة أجورا:", err); });
}
if(!roomState.isLive && agoraJoined) {
leaveVoiceChannel();
}

renderRoomUI();
});
}

/* الوثيقة كاملة: للمنظم بس (المرحلة 2، 26 أكتوبر 2026: قواعد Firestore ترفض غيره).
   المايك والشات وجواب اللعبة من أي أحد تمر على roomUserTx (حقله بس، من آخر نسخة في القاعدة) */
function saveRoomState(include) {
if(!firebaseDB || !isAdmin) return;
/* الـ ID ما يُحفظ من هنا (يتغير فقط من زر المسؤول) عشان نسخة قديمة ما ترجعه، وبنك الأسئلة صار في liveSecrets/_roombank.
   المقاعد والشات ما تنكتب إلا لو الحركة نفسها غيّرتها (include)، عشان نسخة المنظم ما تمسح مقعد أو رسالة كتبها غيره قبلها بلحظة */
let roomData = Object.assign({}, roomState);
delete roomData.accessId;
delete roomData.qbank;
if (!(include || []).includes("mics")) delete roomData.mics;
if (!(include || []).includes("chat")) delete roomData.chat;
firebaseDB.collection("room").doc("main").set(roomData, { merge: true }).catch(err => console.log(err));
}

/* تعديل حقل واحد في الغرفة من آخر نسخة في القاعدة (transaction): mut(الوثيقة) يرجّع التعديل أو null.
   كان كل جهاز يكتب الغرفة كاملة من نسخته، فأي أحد يقدر يطرد المايكات أو يمسح الشات، وأي نسخة قديمة تمسح اللي قبلها */
function roomUserTx(mut) {
    if (!firebaseDB) return Promise.resolve(null);
    const ref = firebaseDB.collection("room").doc("main");
    return firebaseDB.runTransaction(async tx => {
        const s = await tx.get(ref);
        const u = mut(s.exists ? s.data() : {});
        if (u) tx.update(ref, u);
        return u;
    });
}
/* أترك مقعدي (لو للحين حقي في القاعدة) */
function roomReleaseMySeat(index) {
    if (!currentUser) return Promise.resolve(null);
    const uid = currentUser.uid;
    return roomUserTx(d => { const m = roomMicsOf(d); if (!m[index] || m[index].uid !== uid) return null; m[index] = null; return { mics: m }; }).catch(() => null);
}
function roomMicsOf(d) {
    const old = Array.isArray(d && d.mics) ? d.mics : [];
    return Array.from({ length: MIC_SLOTS }, (_, i) => old[i] || null);
}

/* بنك أسئلة الغرفة (فيه الأجوبة): كان في room/main وأي أحد يقراه، الحين في liveSecrets/_roombank (المنظم بس) */
let roomBank = [];
let roomBankSub = null;
function roomBankRef() { return firebaseDB.collection("liveSecrets").doc("_roombank"); }
function loadRoomBank() {
    if (!firebaseDB || !isAdmin || roomBankSub) return;
    roomBankSub = roomBankRef().onSnapshot(s => {
        const items = s.exists && Array.isArray(s.data().items) ? s.data().items : [];
        /* النقل من الطريقة القديمة: البنك في room/main ينتقل مرة وحدة وينشال من هناك */
        const legacy = Array.isArray(roomState.qbank) ? roomState.qbank.filter(q => q && q.text) : [];
        if (legacy.length) {
            const have = new Set(items.map(q => q && q.text));
            const merged = items.concat(legacy.filter(q => !have.has(q.text)));
            roomBankRef().set({ items: merged, at: Date.now() })
                .then(() => firebaseDB.collection("room").doc("main").update({ qbank: firebase.firestore.FieldValue.delete() }))
                .catch(err => console.log("roombank:", err));
            delete roomState.qbank;
            roomBank = merged;
        } else roomBank = items;
        if (typeof renderQBankList === "function" && document.getElementById("roomQBankModal")) { try { renderQBankList(); } catch (e) {} }
    }, err => console.log("roombank:", err));
}
function saveRoomBank() {
    if (!firebaseDB || !isAdmin) return;
    roomBankRef().set({ items: roomBank, at: Date.now() }).catch(err => console.log(err));
}

let presenceListener = null;
let cachedPresence = {};
let presenceInterval = null;

function getGuestId() {
    let id = null;
    try { id = localStorage.getItem("guestId"); } catch (e) {}
    if (!id) {
        id = "g" + Math.random().toString(36).slice(2) + Date.now().toString(36);
        try { localStorage.setItem("guestId", id); } catch (e) {}
    }
    return id;
}

function myPresenceId() { return currentUser ? currentUser.uid : "guest_" + getGuestId(); }

function sendPresenceHeartbeat() {
    if (!firebaseDB) return;
    let name = (currentUserDocData && currentUserDocData.name) ? currentUserDocData.name
        : (currentUser ? (currentUser.displayName || (currentUser.email || "مستخدم").split("@")[0]) : "ضيف");
    let photoURL = (currentUserDocData && currentUserDocData.photoURL) ? currentUserDocData.photoURL : "";
    firebaseDB.collection("room").doc("main").collection("presence").doc(myPresenceId()).set({
        name: String(name || "").slice(0, 60), photoURL: String(photoURL || "").slice(0, 500), isAdmin: !!isAdmin,
        lastSeen: firebase.firestore.FieldValue.serverTimestamp()
    }, { merge: true }).catch(() => {});
}

let presenceLoaded = false;
function startPresenceListener() {
    if (!firebaseDB || presenceListener) return;
    presenceListener = firebaseDB.collection("room").doc("main").collection("presence").onSnapshot(snap => {
        cachedPresence = {};
        snap.forEach(d => { cachedPresence[d.id] = d.data({ serverTimestamps: "estimate" }); });
        presenceLoaded = true;
        roomTrackJoins();
        renderRoomUI();
        if (typeof renderRoomCard === "function") renderRoomCard();
        renderParticipantsModalIfOpen();
    });
}

/* «فلان انضم للغرفة»: سطر في الشات عند كل جهاز (ما ينكتب في القاعدة).
   أول قراءة للحاضرين ما تنعلن، وبعدها أي أحد يصير حاضر وما كان حاضر ينعلن. */
let roomJoinSeen = null;
let roomJoins = [];
function presenceActiveIds() {
    const now = Date.now(), out = new Set();
    for (const [id, p] of Object.entries(cachedPresence)) {
        const t = p.lastSeen && p.lastSeen.toMillis ? p.lastSeen.toMillis() : 0;
        if (now - t < 45000) out.add(id);
    }
    return out;
}
function roomTrackJoins() {
    const act = presenceActiveIds();
    if (roomJoinSeen) {
        const chat = (roomState && Array.isArray(roomState.chat)) ? roomState.chat : [];
        const after = chat.length && typeof roomChatKey === "function" ? roomChatKey(chat[chat.length - 1]) : "";
        act.forEach(id => {
            if (roomJoinSeen.has(id) || id === myPresenceId()) return;
            const name = String((cachedPresence[id] || {}).name || "ضيف").slice(0, 60);
            roomJoins.push({ id, name, after, at: Date.now() });
        });
        if (roomJoins.length > 30) roomJoins = roomJoins.slice(-30);
    }
    roomJoinSeen = act;
}
function roomJoinHTML(j) {
    return `<div class="room-chat-join"><span>${icf('users')}<b>${escapeHTML(j.name)}</b> انضم للغرفة</span></div>`;
}

function presentCount() {
    const now = Date.now();
    return Object.values(cachedPresence).filter(p => {
        const t = p.lastSeen && p.lastSeen.toMillis ? p.lastSeen.toMillis() : 0;
        return now - t < 45000;
    }).length;
}

function joinRoomPresence() {
    sendPresenceHeartbeat();
    startPresenceListener();
    if (!presenceInterval) presenceInterval = setInterval(sendPresenceHeartbeat, 20000);
}

function renderParticipantsModalIfOpen() {
    if (activeModalId === "roomParticipantsModal") renderParticipantsModal();
}

function renderParticipantsModal() {
    const body = document.getElementById("roomParticipantsModalBody");
    if (!body) return;
    const now = Date.now();
    const list = Object.entries(cachedPresence)
        .filter(([id, p]) => now - ((p.lastSeen && p.lastSeen.toMillis) ? p.lastSeen.toMillis() : 0) < 45000)
        .sort((a, b) => (b[1].isAdmin ? 1 : 0) - (a[1].isAdmin ? 1 : 0));
    if (list.length === 0) {
        body.innerHTML = `<div class="rm-empty">ما فيه أحد في الغرفة حالياً</div>`;
        return;
    }
    let html = `<div class="rm-count">${icf("users")} ${list.length} في الغرفة</div><div class="rm-list">`;
    list.forEach(([id, p]) => {
        let isMe = id === myPresenceId();
        const nm = p.name || "ضيف";
        const onMic = (roomState.mics || []).some(m => m && m.uid === id);
        const av = p.photoURL ? `<img loading="lazy" decoding="async" src="${safeSrc(cdnThumb(p.photoURL))}" alt="">` : `<span>${escapeHTML(nm.charAt(0))}</span>`;
        html += `
<div class="rm-row${isMe ? " me" : ""}">
<div class="rm-av">${av}</div>
<div class="rm-name">${escapeHTML(nm)}${p.isAdmin ? icf("crown", "gold") : ""}</div>
${isMe ? '<span class="rm-tag">أنت</span>' : ""}${onMic ? `<span class="rm-mic">${icf("mic")}</span>` : ""}${isAdmin && !isMe && !onMic && roomState.isLive && !/^guest_/.test(id) ? `<button class="rm-raise" onclick="adminRaiseToMic(${jsArg(id)})">${icf("mic")} للمايك</button>` : ""}
</div>`;
    });
    html += `</div>`;
    body.innerHTML = html;
}

function openParticipantsModal() {
    renderParticipantsModal();
    openModal("roomParticipantsModal");
}

function renderRoomUI() {
let container = document.getElementById("roomContent");
let tabIcon = document.getElementById("roomTabIcon");
renderRoomCard();
if(!container) return;

if(tabIcon) {
tabIcon.style.color = roomState.isLive ? "#4ade80" : "#94a3b8";
}

if(!roomState.isLive && !isAdmin) {
container.innerHTML = `
<div class="room-offline-box">
<div class="room-offline-icon">${ic("mic")}</div>
<h3>غرفة البث الصوتي مغلقة حالياً</h3>
<p style="font-size:12px; color:#94a3b8; margin-top:6px;">ستفتح الغرفة عند بدء البث المباشر والمسابقات من قبل المسؤول.</p>
</div>
`;
updateComposerState();
return;
}

let isHostOrAdmin = isAdmin || (currentUser && roomState.hostUid === currentUser.uid);

let html = "";

if(isAdmin && !roomState.isLive) {
html += `
<div style="text-align:center; margin-bottom:12px;">
<button onclick="startRoomBroadcast()" style="background:#059669; font-size:15px; padding:12px 24px;">${ic("mic")} بدء البث الصوتي المباشر</button>
</div>
`;
}

let seatedCount = (roomState.mics || []).filter(m => m).length;
html += `
<div class="room-toolbar">
<div class="room-status-pill">${icf('mic')} ${seatedCount} / ${MIC_SLOTS}</div>
${roomCfg().micLock ? `<div class="room-status-pill lock" title="المايكات مقفلة">${icf('lock')} المايك</div>` : ""}${roomCfg().chatLock ? `<div class="room-status-pill lock" title="الشات مقفل">${icf('lock')} الشات</div>` : ""}
<button class="room-presence-btn" onclick="openParticipantsModal()" title="الحاضرون" aria-label="الحاضرون">${icf('users')} <b>${presentCount()}</b></button>
</div>
`;

html += `<div class="mic-stage"><div class="mic-grid">`;
for(let i=0; i<MIC_SLOTS; i++) {
let m = roomState.mics[i];
const host = i === HOST_SEAT;
if(m) {
let avatarUrl = m.avatar || getPlayerAvatar(m.name).url;
let isMine = currentUser && m.uid === currentUser.uid;
let clickAttr = `onclick="roomSeatMenu(${i})"`;
html += `
<div class="mic-slot taken${host ? ' host-seat' : ''}${isMine ? ' mine' : ''}">
<div class="mic-slot-avatar-wrap ${m.muted ? 'muted' : 'speaking'}" role="button" tabindex="0" aria-label="${escapeHTML(m.name)}" ${clickAttr}>
<img loading="lazy" decoding="async" src="${safeSrc(cdnThumb(avatarUrl))}" class="mic-slot-avatar" alt="">
${host ? `<span class="mic-slot-crown">${icf('crown')}</span>` : ''}
${m.muted ? `<span class="mic-slot-muted-icon">${icf('mic-off')}</span>` : ''}
</div>
<div class="mic-slot-name">${escapeHTML(m.name)}</div>
</div>`;
} else {
let canTakeMic = currentUser && roomState.isLive;
const micLock = roomMicLocked();
html += `
<div class="mic-slot${host ? ' host-seat' : ''}${micLock && !host ? ' locked' : ''}">
<button class="mic-slot-empty" ${canTakeMic && (!host || isAdmin) ? `onclick="takeMicSlot(${i})"` : 'disabled'} aria-label="مقعد ${i + 1}${micLock ? " (مقفل)" : ""}">${host ? icf('crown') : icf(micLock ? 'lock' : 'mic')}</button>
<div class="mic-slot-num">${host ? 'المضيف' : (i + 1)}</div>
</div>`;
}
}
html += `</div></div>`;

if(roomState.game && roomState.game.active) {
html += renderGameWidgetHTML();
}
if (typeof somRoomPill === "function") html += somRoomPill();
if (typeof baraRoomPill === "function") html += baraRoomPill();
if (typeof sabqRoomPill === "function") html += sabqRoomPill();
if (typeof najinRoomPill === "function") html += najinRoomPill();
if (typeof jabhaRoomPill === "function") html += jabhaRoomPill();
if (typeof qaluRoomPill === "function") html += qaluRoomPill();
if (typeof shifraRoomPill === "function") html += shifraRoomPill();

if (roomState.pinnedMsg) html += `
<div class="room-notice pinned">
<span class="rn-ico">${icf('pin')}</span>
<div class="rn-body"><div class="rn-label">رسالة مثبّتة</div><div class="rn-text">${escapeHTML(roomState.pinnedMsg)}</div></div>
${isHostOrAdmin ? `<button class="rn-x" onclick="unpinMessage()" title="إلغاء التثبيت" aria-label="إلغاء التثبيت">${icf('close')}</button>` : ''}
</div>`;
html += `
<div class="room-chat-box">
<div class="room-chat-messages" id="roomChatMessagesBox">
`;

const joinsAt = {};
const joinKeys = new Set((roomState.chat || []).map(m => typeof roomChatKey === "function" ? roomChatKey(m) : ""));
let joinsTop = "";
roomJoins.forEach(j => {
    if (j.after && joinKeys.has(j.after)) joinsAt[j.after] = (joinsAt[j.after] || "") + roomJoinHTML(j);
    else if (!j.after) joinsTop += roomJoinHTML(j);
});
if (joinsTop) html += joinsTop;
if(roomState.chat && roomState.chat.length > 0) {
roomState.chat.forEach((msg, idx) => {
let av = getPlayerAvatar(msg.senderName);
html += `
<div class="room-chat-msg${currentUser && msg.senderUid === currentUser.uid ? " mine" : ""}">
<img loading="lazy" decoding="async" src="${safeSrc(av.url)}" class="room-chat-msg-avatar" alt="">
<div class="room-chat-msg-main">
<div class="room-chat-msg-name">${escapeHTML(msg.senderName)}</div>
<div class="room-chat-msg-body" role="button" tabindex="0" onclick="roomChatMenu(${idx})" aria-label="خيارات الرسالة">${escapeHTML(msg.text)}${msg.ed ? '<span class="room-chat-ed">معدّلة</span>' : ""}</div>
</div>
</div>`;
const jk = typeof roomChatKey === "function" ? roomChatKey(msg) : "";
if (joinsAt[jk]) html += joinsAt[jk];
});
} else if (!joinsTop) {
html += `<div class="room-chat-empty">ما فيه رسائل للحين، ابدأ السالفة!</div>`;
}

html += `
</div>
</div>
`;

container.innerHTML = html;
updateComposerState();
if (typeof somRender === "function") somRender();
if (typeof baraRender === "function") baraRender();
if (typeof sabqRender === "function") sabqRender();
if (typeof najinRender === "function") najinRender();
if (typeof jabhaRender === "function") jabhaRender();
if (typeof qaluRender === "function") qaluRender();
if (typeof shifraRender === "function") shifraRender();

let chatBox = document.getElementById("roomChatMessagesBox");
if(chatBox) chatBox.scrollTop = chatBox.scrollHeight;
}
