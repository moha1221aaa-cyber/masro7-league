/* POST /push: إشعارات توصل والجوال مقفول (Web Push، 19 ديسمبر 2026، طلب محمد: "ادعُ الحضور").
   المنظم بس يرسل (توكن Firebase حقه)، والسيرفر يقرا ويكتب Firestore بتوكن المنظم نفسه (بدون حساب خدمة):
   - مفتاح VAPID الخاص في liveSecrets/_vapid (المنظم بس) والعام في room/main/pushKey/vapid (للكل يقرونه).
   - أجهزة كل مستخدم في pushSubs/<uid> {subs: [{e, k, a, at}] لين 5، off: [أنواع موقفة]} (صاحبه والمنظم).
   {a: "init"} ← يجهّز المفتاح ويرجّع pub.
   {a: "send", to: "all" | [uids], title, body, url, tag, from} ← يرسل لين 35 جهاز بالطلب (حد Cloudflare 50 طلب داخلي)
   ويرجّع next لو باقي، والمتصفح يكمّل. الأجهزة اللي انتهى اشتراكها (404/410) تنشال. */
import { verifyFirebaseToken, bearer } from "../lib/firebase-auth.js";
import { isAdminUser } from "../lib/admin.js";
import { FIRESTORE_BASE, fsFields } from "../lib/firestore-public.js";
import { newVapid, vapidFrom, pushOne, PUSH_HOST } from "../lib/webpush.js";

export const PUSH_BATCH = 35;
const json = (status, obj) => new Response(JSON.stringify(obj), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
});

function toValue(x) {
  if (Array.isArray(x)) return { arrayValue: { values: x.map(toValue) } };
  if (typeof x === "boolean") return { booleanValue: x };
  if (typeof x === "number") return Number.isInteger(x) ? { integerValue: String(x) } : { doubleValue: x };
  if (x === null || x === undefined) return { nullValue: null };
  if (typeof x === "object") { const f = {}; for (const k in x) f[k] = toValue(x[k]); return { mapValue: { fields: f } }; }
  return { stringValue: String(x) };
}
const DOCS = "projects/masro7league/databases/(default)/documents/";

function fsApi(token, fetchImpl) {
  const f = fetchImpl || fetch;
  const H = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
  return {
    async get(path) {
      const r = await f(FIRESTORE_BASE + path, { headers: H });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error("get " + r.status);
      return fsFields((await r.json()).fields || {});
    },
    /* يكتب الوثائق مع بعض بطلب واحد (create: true = بشرط ما تكون موجودة) */
    async commit(writes) {
      const body = { writes: writes.map(w => {
        const fields = {}; for (const k in w.data) fields[k] = toValue(w.data[k]);
        const o = { update: { name: DOCS + w.path, fields } };
        if (w.create) o.currentDocument = { exists: false };
        if (w.mask) o.updateMask = { fieldPaths: w.mask };
        return o;
      }) };
      const r = await f(FIRESTORE_BASE.replace(/documents\/$/, "documents:commit"), { method: "POST", headers: H, body: JSON.stringify(body) });
      if (!r.ok) throw new Error("commit " + r.status);
    },
    async batchGet(paths) {
      const r = await f(FIRESTORE_BASE.replace(/documents\/$/, "documents:batchGet"), { method: "POST", headers: H, body: JSON.stringify({ documents: paths.map(p => DOCS + p) }) });
      if (!r.ok) throw new Error("batchGet " + r.status);
      return (await r.json()).filter(x => x.found).map(x => ({ id: x.found.name.split("/").pop(), data: fsFields(x.found.fields || {}) }));
    },
    async list(col) {
      const out = [];
      let page = "";
      for (let i = 0; i < 3; i++) {
        const r = await f(FIRESTORE_BASE + col + "?pageSize=300" + (page ? "&pageToken=" + encodeURIComponent(page) : ""), { headers: H });
        if (!r.ok) throw new Error("list " + r.status);
        const j = await r.json();
        (j.documents || []).forEach(d => out.push({ id: d.name.split("/").pop(), data: fsFields(d.fields || {}) }));
        if (!j.nextPageToken) break;
        page = j.nextPageToken;
      }
      return out;
    }
  };
}

let VAPID = null;   /* في ذاكرة الـ isolate، عشان ما نقراه كل مرة */
async function ensureVapid(db) {
  if (VAPID) return VAPID;
  let rec = await db.get("liveSecrets/_vapid");
  if (!rec || !rec.jwk || !rec.pub) {
    const n = await newVapid();
    try {
      await db.commit([{ path: "liveSecrets/_vapid", data: { jwk: n.jwk, pub: n.pub, at: Date.now() }, create: true },
                       { path: "room/main/pushKey/vapid", data: { pub: n.pub, at: Date.now() } }]);
      rec = n;
    } catch (e) { rec = await db.get("liveSecrets/_vapid"); if (!rec) throw e; }   /* طلبين مع بعض: ناخذ اللي انحفظ */
  }
  VAPID = await vapidFrom(rec);
  VAPID.pub = rec.pub;
  return VAPID;
}

/* نوع الإشعار من بداية tag (نفس prefNotifAllowed في js/prefs.js) */
export function pushType(tag) {
  const t = String(tag || "");
  if (/^res_/.test(t)) return "res";
  if (/^(live_|sch_)/.test(t)) return "live";
  if (/^turn_/.test(t)) return "turn";
  if (/^room_/.test(t)) return "room";
  return "";
}
/* قائمة الأجهزة اللي توصلها الرسالة، بترتيب ثابت (عشان from يكمّل من نفس المكان) */
export function pushTargets(docs, type, skipUid) {
  const out = [];
  docs.sort((x, y) => x.id < y.id ? -1 : x.id > y.id ? 1 : 0).forEach(d => {
    if (d.id === skipUid) return;
    const off = Array.isArray(d.data.off) ? d.data.off : [];
    if (type && off.indexOf(type) !== -1) return;
    (Array.isArray(d.data.subs) ? d.data.subs : []).forEach(s => {
      if (s && typeof s.e === "string" && PUSH_HOST.test(s.e) && s.k && s.a) out.push({ uid: d.id, e: s.e, k: s.k, a: s.a });
    });
  });
  return out;
}
export function pushPayload(b) {
  const clip = (s, n) => String(s || "").replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, " ").trim().slice(0, n);
  const url = String(b.url || "/");
  const tag = String(b.tag || "");
  return {
    title: clip(b.title, 70) || "دوري بنو مسروح للنخبة",
    body: clip(b.body, 200),
    url: /^\/(?!\/)[A-Za-z0-9_\-\/?=&.%]{0,200}$/.test(url) ? url : "/",
    tag: /^[A-Za-z0-9_\-]{1,80}$/.test(tag) ? tag : ""
  };
}

export async function handlePush(request, deps) {
  deps = deps || {};
  const token = bearer(request);
  const user = await (deps.verify || verifyFirebaseToken)(token);
  if (!user) return json(401, { error: "سجّل دخول" });
  if (!isAdminUser(user)) return json(403, { error: "المنظم بس" });
  let b = {};
  try { b = await request.json(); } catch (e) {}
  const db = fsApi(token, deps.fetch);
  try {
    if (b.a === "init") return json(200, { pub: (await ensureVapid(db)).pub });
    if (b.a !== "send") return json(400, { error: "a" });
    const v = await ensureVapid(db);
    const p = pushPayload(b);
    let docs;
    if (Array.isArray(b.to)) {
      const ids = b.to.map(String).filter(x => /^[A-Za-z0-9_\-]{1,128}$/.test(x)).slice(0, 40);
      docs = ids.length ? await db.batchGet(ids.map(x => "pushSubs/" + x)) : [];
    } else docs = await db.list("pushSubs");
    const all = pushTargets(docs, pushType(p.tag), user.uid);
    const from = Math.max(0, Math.floor(Number(b.from) || 0));
    const part = all.slice(from, from + PUSH_BATCH);
    const jwts = {};
    const st = await Promise.all(part.map(s => pushOne(v, s, p, jwts, deps.fetch).catch(() => 0)));
    let sent = 0;
    const gone = {};
    st.forEach((c, i) => {
      if (c >= 200 && c < 300) sent++;
      else if (c === 404 || c === 410) (gone[part[i].uid] = gone[part[i].uid] || []).push(part[i].e);
    });
    /* نشيل الأجهزة اللي انتهت (بطلب واحد) */
    const writes = Object.keys(gone).map(uid => {
      const d = docs.find(x => x.id === uid);
      const subs = (d.data.subs || []).filter(s => s && gone[uid].indexOf(s.e) === -1);
      return { path: "pushSubs/" + uid, data: { subs }, mask: ["subs"] };
    });
    if (writes.length) { try { await db.commit(writes); } catch (e) {} }
    const next = from + PUSH_BATCH < all.length ? from + PUSH_BATCH : null;
    return json(200, { sent, tried: part.length, total: all.length, next });
  } catch (e) {
    return json(502, { error: String(e && e.message || e) });
  }
}

export async function onRequestPost({ request }) {
  return handlePush(request);
}
