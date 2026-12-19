/* اختبار /push (functions/push.js): المنظم بس، المفتاح يتجهز مرة، التشفير ينفك عند الجوال (RFC 8291)،
   الأنواع الموقفة ما توصل، الدفعات (next)، والأجهزة المنتهية تنشال. بدون شبكة: fetch وهمي. */
import { handlePush, pushTargets, pushPayload, pushType, PUSH_BATCH } from "../../functions/push.js";
import { unb64u, b64u } from "../../lib/webpush.js";
let failed = 0;
const t = (name, cond) => { if (cond) console.log("PASS " + name); else { failed++; console.log("FAIL " + name); } };

/* جوال وهمي: مفاتيحه، ويفك الرسالة */
async function phone() {
  const pair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const pub = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  return { pair, k: b64u(pub), a: b64u(auth), pub, auth };
}
const hm = async (k, d) => new Uint8Array(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", k, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), d));
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const utf = s => new TextEncoder().encode(s);
async function decrypt(ph, body) {
  const salt = body.slice(0, 16), idlen = body[20], as = body.slice(21, 21 + idlen), ct = body.slice(21 + idlen);
  const asKey = await crypto.subtle.importKey("raw", as, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: asKey }, ph.pair.privateKey, 256));
  const ikm = await hm(await hm(ph.auth, shared), cat(utf("WebPush: info\0"), ph.pub, as, new Uint8Array([1])));
  const prk = await hm(salt, ikm);
  const cek = (await hm(prk, cat(utf("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hm(prk, cat(utf("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);
  const pt = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce }, await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"]), ct));
  return JSON.parse(new TextDecoder().decode(pt.slice(0, pt.lastIndexOf(2))));
}

/* Firestore وهمي */
function fakeEnv(subsDocs) {
  const store = {};
  const sent = [];
  let commits = 0;
  const enc = x => Array.isArray(x) ? { arrayValue: { values: x.map(enc) } } : typeof x === "number" ? { integerValue: String(x) } : typeof x === "object" ? { mapValue: { fields: Object.fromEntries(Object.entries(x).map(([k, v]) => [k, enc(v)])) } } : { stringValue: String(x) };
  const dec = v => "stringValue" in v ? v.stringValue : "integerValue" in v ? Number(v.integerValue) : "doubleValue" in v ? v.doubleValue : "arrayValue" in v ? (v.arrayValue.values || []).map(dec) : "mapValue" in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, dec(x)])) : null;
  const doc = (path, data) => ({ name: "projects/masro7league/databases/(default)/documents/" + path, fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, enc(v)])) });
  const fetch = async (url, opt) => {
    opt = opt || {};
    if (/fcm\.googleapis\.com|push\.apple\.com/.test(url)) {
      sent.push({ url, body: new Uint8Array(opt.body), auth: opt.headers.Authorization });
      return new Response("", { status: /gone/.test(url) ? 410 : 201 });
    }
    if (url.endsWith(":commit")) {
      commits++;
      const b = JSON.parse(opt.body);
      for (const w of b.writes) {
        const path = w.update.name.split("/documents/")[1];
        if (w.currentDocument && w.currentDocument.exists === false && store[path]) return new Response("{}", { status: 409 });
        const data = Object.fromEntries(Object.entries(w.update.fields).map(([k, v]) => [k, dec(v)]));
        store[path] = w.updateMask ? Object.assign({}, store[path] || subsDocs[path.split("/")[1]] || {}, data) : data;
      }
      return new Response("{}", { status: 200 });
    }
    if (url.endsWith(":batchGet")) {
      const b = JSON.parse(opt.body);
      return new Response(JSON.stringify(b.documents.map(n => { const id = n.split("/").pop(); return subsDocs[id] ? { found: doc("pushSubs/" + id, subsDocs[id]) } : { missing: n }; })), { status: 200 });
    }
    const path = decodeURIComponent(url.split("/documents/")[1].split("?")[0]);
    if (path === "pushSubs") return new Response(JSON.stringify({ documents: Object.keys(subsDocs).map(id => doc("pushSubs/" + id, subsDocs[id])) }), { status: 200 });
    if (store[path]) return new Response(JSON.stringify(doc(path, store[path])), { status: 200 });
    return new Response("{}", { status: 404 });
  };
  return { fetch, store, sent, commits: () => commits };
}
const req = (body) => new Request("https://x/push", { method: "POST", headers: { Authorization: "Bearer tok", "Content-Type": "application/json" }, body: JSON.stringify(body) });
const admin = async () => ({ uid: "u_admin", email: "moha1221aaa@gmail.com" });
const fan = async () => ({ uid: "u_fan", email: "fan@x.com" });

const p1 = await phone(), p2 = await phone(), p3 = await phone();
const subs = {
  u_admin: { subs: [{ e: "https://fcm.googleapis.com/fcm/send/admin", k: p1.k, a: p1.a }], off: [] },
  u_a: { subs: [{ e: "https://fcm.googleapis.com/fcm/send/a1", k: p1.k, a: p1.a }, { e: "https://web.push.apple.com/gone1", k: p2.k, a: p2.a }], off: [] },
  u_b: { subs: [{ e: "https://web.push.apple.com/b1", k: p2.k, a: p2.a }], off: ["room"] },
  u_c: { subs: [{ e: "https://evil.test/steal", k: p3.k, a: p3.a }, { e: "https://fcm.googleapis.com/fcm/send/c1", k: p3.k, a: p3.a }], off: ["live"] }
};

let E = fakeEnv(subs);
let r = await handlePush(req({ a: "send", to: "all", title: "x" }), { verify: fan, fetch: E.fetch });
t("non-admin is refused", r.status === 403);
r = await handlePush(req({ a: "send" }), { verify: async () => null, fetch: E.fetch });
t("no token is refused", r.status === 401);

r = await handlePush(req({ a: "init" }), { verify: admin, fetch: E.fetch });
let j = await r.json();
t("init makes a key", r.status === 200 && j.pub && unb64u(j.pub).length === 65);
t("private key saved for admin only", !!E.store["liveSecrets/_vapid"] && E.store["liveSecrets/_vapid"].pub === j.pub);
t("public key saved for all", E.store["room/main/pushKey/vapid"] && E.store["room/main/pushKey/vapid"].pub === j.pub);
const pub = j.pub;

r = await handlePush(req({ a: "send", to: "all", title: "الغرفة مفتوحة", body: "تعالوا", url: "/", tag: "room_inv_1" }), { verify: admin, fetch: E.fetch });
j = await r.json();
t("room invite: sent to a1, gone1, c1 (not admin, not b who turned room off, not evil host)", j.tried === 3 && j.sent === 2 && E.sent.length === 3);
t("no request to a host that isn't a push service", !E.sent.some(x => /evil/.test(x.url)));
t("same key kept (no new key per call)", E.store["room/main/pushKey/vapid"].pub === pub);
const a1 = E.sent.find(x => /a1$/.test(x.url));
const got = await decrypt(p1, a1.body);
t("phone decrypts the message", got.title === "الغرفة مفتوحة" && got.body === "تعالوا" && got.tag === "room_inv_1" && got.url === "/");
t("vapid header has the public key", a1.auth.indexOf("k=" + pub) !== -1);
t("dead device removed", E.store["pushSubs/u_a"] && E.store["pushSubs/u_a"].subs.length === 1 && E.store["pushSubs/u_a"].subs[0].e.endsWith("a1"));

E.sent.length = 0;
r = await handlePush(req({ a: "send", to: ["u_b", "u_c"], title: "دورك", tag: "turn_round_1_0" }), { verify: admin, fetch: E.fetch });
j = await r.json();
t("turn: only the two players", j.tried === 2 && E.sent.every(x => /b1|c1/.test(x.url)));

/* دفعات: 80 جهاز ← 3 طلبات */
const many = {};
for (let i = 0; i < 80; i++) many["u" + String(i).padStart(3, "0")] = { subs: [{ e: "https://fcm.googleapis.com/fcm/send/m" + i, k: p1.k, a: p1.a }] };
E = fakeEnv(many);
await handlePush(req({ a: "init" }), { verify: admin, fetch: E.fetch });
let from = 0, total = 0, calls = 0;
while (from !== null && calls < 10) {
  r = await handlePush(req({ a: "send", to: "all", title: "x", tag: "live_x", from }), { verify: admin, fetch: E.fetch });
  j = await r.json(); total += j.sent; from = j.next; calls++;
}
t("80 devices in " + calls + " batches of " + PUSH_BATCH, total === 80 && calls === Math.ceil(80 / PUSH_BATCH) && new Set(E.sent.map(x => x.url)).size === 80);

t("payload: bad url becomes /", pushPayload({ url: "https://evil.test" }).url === "/" && pushPayload({ url: "//evil.test" }).url === "/");
t("payload: live url kept", pushPayload({ url: "/?live=round_3" }).url === "/?live=round_3");
t("payload: bad tag dropped", pushPayload({ tag: "a b<script>" }).tag === "");
t("payload: long body clipped", pushPayload({ body: "x".repeat(500) }).body.length === 200);
t("type from tag", pushType("room_inv_5") === "room" && pushType("sch_r_1") === "live" && pushType("turn_x") === "turn" && pushType("hello") === "");
t("targets skip sender", pushTargets([{ id: "me", data: { subs: [{ e: "https://fcm.googleapis.com/x", k: "k", a: "a" }] } }], "", "me").length === 0);

if (failed) { console.log(failed + " failed"); process.exit(1); }
console.log("all passed");
