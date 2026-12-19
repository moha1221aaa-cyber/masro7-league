/* Web Push بدون مكتبات (19 ديسمبر 2026، نفس طريقة تنبيه الطلبات في فيكارو):
   تشفير RFC 8291 (aes128gcm) وتوقيع VAPID (RFC 8292) بـ WebCrypto.
   عناوين الاشتراك تنقبل بس من خدمات الإشعارات المعروفة (قوقل وأبل وموزيلا ومايكروسوفت)، عشان ما نرسل لأي رابط. */
export const PUSH_HOST = /^https:\/\/(fcm\.googleapis\.com|[a-z0-9.-]*\.push\.apple\.com|updates\.push\.services\.mozilla\.com|push\.services\.mozilla\.com|[a-z0-9.-]*\.notify\.windows\.com)\//;
export const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
export const unb64u = (s) => Uint8Array.from(atob(String(s).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(s).length + 3) % 4)), (c) => c.charCodeAt(0));
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const utf = (s) => new TextEncoder().encode(s);
async function hmac(key, data) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}

/* زوج مفاتيح VAPID جديد: الخاص jwk (ينحفظ في liveSecrets/_vapid للمنظم بس) والعام pub (للكل) */
export async function newVapid() {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const pub = b64u(await crypto.subtle.exportKey("raw", pair.publicKey));
  return { jwk: JSON.stringify(jwk), pub };
}
export async function vapidFrom(rec) {
  const key = await crypto.subtle.importKey("jwk", JSON.parse(rec.jwk), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  return { key, pub: rec.pub };
}

/* يشفّر الرسالة لجهاز واحد (s = {e, k, a}) ويرسلها. يرجّع رقم الحالة (404 و 410 = الاشتراك انتهى) */
export async function pushOne(v, s, payload, jwts, fetchImpl) {
  if (!PUSH_HOST.test(String(s.e || ""))) return 0;
  const ua = unb64u(s.k), secret = unb64u(s.a);
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const as = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, eph.privateKey, 256));
  const ikm = await hmac(await hmac(secret, shared), cat(utf("WebPush: info\0"), ua, as, new Uint8Array([1])));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(utf("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, cat(utf("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);
  const aes = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, cat(utf(JSON.stringify(payload)), new Uint8Array([2]))));
  const body = cat(salt, new Uint8Array([0, 0, 16, 0, 65]), as, ct);
  const aud = new URL(s.e).origin;
  if (!jwts[aud]) {
    const unsigned = b64u(utf(JSON.stringify({ typ: "JWT", alg: "ES256" }))) + "." + b64u(utf(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://masro7-league.pages.dev" })));
    jwts[aud] = unsigned + "." + b64u(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, v.key, utf(unsigned)));
  }
  const res = await (fetchImpl || fetch)(s.e, { method: "POST", body, headers: {
    "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "1800", Urgency: "high",
    Authorization: "vapid t=" + jwts[aud] + ", k=" + v.pub } });
  return res.status;
}
