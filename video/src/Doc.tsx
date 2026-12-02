/* وثائقي جرافيك افتتاحي/توضيحي/إعلاني لدوري مسروح: لقطات البث الحقيقية + رسوم + مؤثرات + تعليق (promoData.json) */
import { AbsoluteFill, Audio, Img, Sequence, interpolate, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, fontFamily } from "./explainerTheme";
import data from "./docData.json";

const FPS = 30;
type Line = { file: string; text: string; at: number; dur: number };
type Sc = { id: string; lines: Line[]; dur: number };
const scenes = data as Sc[];
export const docSceneFr = (s: Sc) => Math.ceil(s.dur * FPS);
export const DOC_TOTAL = scenes.reduce((a, s) => a + docSceneFr(s), 0);
const S = (f: string) => staticFile("promo/" + f);
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => 1 - Math.pow(1 - clamp(x), 4);
const back = (x: number) => { const t = clamp(x), c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const useSec = () => useCurrentFrame() / FPS;
const AR = (n: number | string) => String(n).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[+d]);

const Sfx: React.FC<{ f: string; at?: number; v?: number }> = ({ f, at = 0, v = 0.3 }) => (
  <Sequence from={Math.round(at * FPS)}><Audio src={S("sfx/" + f + ".mp3")} volume={v} /></Sequence>
);

/* ===== طبقات سينمائية ===== */
const Bg: React.FC<{ src: string; z0?: number; z1?: number; px?: number; py?: number; dark?: number; blur?: number }> = ({ src, z0 = 1.06, z1 = 1.22, px = 0, py = 0, dark = 0.45, blur = 0 }) => {
  const f = useCurrentFrame(); const { durationInFrames: d } = useVideoConfig(); const t = f / d; const z = z0 + (z1 - z0) * t;
  return (
    <AbsoluteFill>
      <Img src={S(src)} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${z}) translate(${px * t}px, ${py * t}px)`, filter: blur ? `blur(${blur}px)` : undefined }} />
      <AbsoluteFill style={{ background: `linear-gradient(180deg, rgba(2,6,23,${dark + 0.25}) 0%, rgba(2,6,23,${dark * 0.45}) 38%, rgba(2,6,23,${dark + 0.3}) 100%)` }} />
    </AbsoluteFill>
  );
};
const Dust: React.FC<{ n?: number; seed?: string }> = ({ n = 40, seed = "d" }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      {Array.from({ length: n }).map((_, i) => {
        const r1 = random(seed + i), r2 = random(seed + "y" + i), r3 = random(seed + "s" + i), sp = 0.3 + r3 * 1.1;
        const y = (((r2 * 1980 - f * sp * 1.5) % 1980) + 1980) % 1980 - 30, x = r1 * 1080 + Math.sin((f + i * 31) / 50) * 20, o = 0.2 + 0.6 * Math.abs(Math.sin((f + i * 13) / 38));
        return <div key={i} style={{ position: "absolute", left: x, top: y, width: 2 + r3 * 5, height: 2 + r3 * 5, borderRadius: "50%", background: "#fde68a", opacity: o, boxShadow: "0 0 12px #facc15" }} />;
      })}
    </AbsoluteFill>
  );
};
const Beams: React.FC<{ o?: number }> = ({ o = 0.5 }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ mixBlendMode: "screen", opacity: o }}>
      {[-20, 4, 24].map((a, i) => (
        <div key={i} style={{ position: "absolute", top: -240, left: 120 + i * 340, width: 240, height: 2400, background: "linear-gradient(180deg, rgba(250,204,21,.6), rgba(250,204,21,0))", transform: `rotate(${a + Math.sin(f / 75 + i * 2) * 7}deg)`, transformOrigin: "top center", filter: "blur(26px)" }} />
      ))}
    </AbsoluteFill>
  );
};
const Vignette = () => <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 46%, transparent 38%, rgba(0,0,0,.72) 100%)" }} />;
const Flash: React.FC<{ k?: number }> = ({ k = 0.8 }) => {
  const f = useCurrentFrame(); const o = interpolate(f, [0, 14], [k, 0], { extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 45%, #fffbe6, #facc15 55%, transparent 100%)", opacity: o, mixBlendMode: "screen" }} />;
};
const Bars = () => (
  <>
    <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 70, background: "linear-gradient(#000, transparent)" }} />
    <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 90, background: "linear-gradient(transparent, #000)" }} />
  </>
);
const SceneFade: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const f = useCurrentFrame(); const { durationInFrames: d } = useVideoConfig();
  const o = Math.min(1, f / 5, (d - f) / 8);
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};
const Narration: React.FC<{ s: Sc }> = ({ s }) => (
  <>{s.lines.map((l) => (<Sequence key={l.file} from={Math.round(l.at * FPS)}><Audio src={staticFile(l.file)} volume={1} /></Sequence>))}</>
);
const Caption: React.FC<{ s: Sc; bottom?: number }> = ({ s, bottom = 78 }) => {
  const t = useSec(); const cur = s.lines.find((l) => t >= l.at - 0.05 && t < l.at + l.dur + 0.3);
  if (!cur) return null; const k = ease((t - cur.at) / 0.4), fo = 1 - clamp((t - (cur.at + cur.dur + 0.05)) / 0.25);
  return (
    <div style={{ position: "absolute", left: 70, right: 70, bottom, display: "flex", justifyContent: "center", opacity: k * fo, filter: `blur(${(1 - k) * 8}px)`, direction: "rtl" }}>
      <div style={{ fontFamily, fontWeight: 700, fontSize: cur.text.length > 70 ? 40 : 46, lineHeight: 1.55, color: "#f8fafc", textAlign: "center", textShadow: "0 3px 22px #000, 0 0 2px #000", letterSpacing: 0.5 }}>{cur.text}</div>
    </div>
  );
};

/* ===== طبقات الوثائقي: كاميرا، تدرج لوني، حبيبات، بوكيه، شرائط ===== */
const Camera: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const f = useCurrentFrame(); const { durationInFrames: d } = useVideoConfig(); const t = f / d;
  const sx = Math.sin(f / 17) * 3.2 + Math.sin(f / 7.3) * 1.1, sy = Math.cos(f / 23) * 3.0 + Math.cos(f / 9.1) * 1.0, rot = Math.sin(f / 61) * 0.35;
  return <AbsoluteFill style={{ transform: `translate(${sx}px, ${sy}px) rotate(${rot}deg) scale(${1.045 + t * 0.03})`, filter: "contrast(1.08) saturate(1.12)" }}>{children}</AbsoluteFill>;
};
const Grade = () => (
  <>
    <AbsoluteFill style={{ background: "linear-gradient(160deg, rgba(0,70,110,.20), rgba(255,130,30,.14))", mixBlendMode: "soft-light" }} />
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 40%, transparent 35%, rgba(0,0,0,.55) 100%)" }} />
  </>
);
const Grain = () => {
  const f = useCurrentFrame(); const i = f % 3, ox = (random("gx" + f) - 0.5) * 120, oy = (random("gy" + f) - 0.5) * 120;
  return <AbsoluteFill style={{ opacity: 0.16, mixBlendMode: "overlay", pointerEvents: "none" }}><Img src={S(`img/grain${i}.png`)} style={{ width: "112%", height: "112%", margin: "-6%", transform: `translate(${ox}px, ${oy}px)` }} /></AbsoluteFill>;
};
const Bokeh: React.FC<{ seed?: string }> = ({ seed = "b" }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ mixBlendMode: "screen", pointerEvents: "none" }}>
      {Array.from({ length: 9 }).map((_, i) => {
        const r = (k: string) => random(seed + k + i), sz = 90 + r("s") * 190, x = r("x") * 1200 - 60 + Math.sin((f + i * 40) / 160) * 40, y = ((r("y") * 2200 - f * (0.25 + r("v") * 0.5)) % 2200 + 2200) % 2200 - 140;
        return <div key={i} style={{ position: "absolute", left: x, top: y, width: sz, height: sz, borderRadius: "50%", background: `radial-gradient(circle, rgba(250,204,21,${0.10 + r("o") * 0.14}), transparent 70%)`, filter: "blur(10px)" }} />;
      })}
    </AbsoluteFill>
  );
};
const Streak: React.FC<{ at: number }> = ({ at }) => {
  const t = useSec() - at; if (t < 0 || t > 1.4) return null; const u = t / 1.4;
  return <div style={{ position: "absolute", left: -400 + u * 1900, top: 900, width: 900, height: 5, background: "linear-gradient(90deg, transparent, #7dd3fc, #fff, #7dd3fc, transparent)", filter: "blur(3px)", opacity: Math.sin(u * Math.PI) * 0.9, boxShadow: "0 0 50px 10px rgba(125,211,252,.55)" }} />;
};
const CineBars: React.FC<{ s: Sc }> = ({ s }) => {
  const t = useSec(); const k = ease(t / 0.9);
  return (
    <>
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 78 * k, background: "#000" }} />
      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 250 * k, background: "linear-gradient(transparent, #000 28%)" }} />
    </>
  );
};

/* ===== الهاتف ===== */
const Phone: React.FC<{ shots: { src: string; from: number }[]; w?: number; top?: number }> = ({ shots, w = 520, top = 280 }) => {
  const f = useCurrentFrame(); const t = f / FPS; const h = Math.round((w * 1688) / 780);
  const k = back(t / 0.7), sc = 0.82 + 0.18 * k, op = clamp(t / 0.35);
  const rot = Math.sin(t / 2.2) * 5, fy = Math.sin(t / 1.6) * 9;
  let cur = 0; shots.forEach((s, i) => { if (t >= s.from) cur = i; });
  const sweep = ((t * 380) % 2600) - 900;
  return (
    <div style={{ position: "absolute", left: (1080 - w) / 2, top, width: w, height: h, opacity: op, transform: `perspective(1800px) rotateY(${rot}deg) translateY(${fy}px) scale(${sc})`, borderRadius: 54, overflow: "hidden", border: "3px solid #facc15", boxShadow: "0 0 100px rgba(250,204,21,.38), 0 50px 130px rgba(0,0,0,.85)", background: "#020617" }}>
      {shots.map((s, i) => {
        const ap = i === cur ? ease((t - s.from) / 0.35 + (i === 0 ? 1 : 0)) : i < cur ? 0 : 0;
        const prev = i === cur - 1 ? 1 - ease((t - shots[cur].from) / 0.35) : 0;
        return <Img key={i} src={S("img/" + s.src + ".png")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: Math.max(ap, prev), transform: i === cur ? `scale(${1 + (1 - ease((t - s.from) / 0.5)) * 0.04})` : undefined }} />;
      })}
      <div style={{ position: "absolute", top: -200, bottom: -200, width: 120, left: sweep, background: "linear-gradient(90deg, transparent, rgba(255,255,255,.16), transparent)", transform: "rotate(18deg)" }} />
    </div>
  );
};
const TopBadge: React.FC<{ num: string; title: string }> = ({ num, title }) => {
  const t = useSec(); const k = back(t / 0.6);
  return (
    <div style={{ position: "absolute", top: 108, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 26, opacity: clamp(t / 0.3), transform: `translateY(${(1 - k) * -40}px)`, direction: "rtl" }}>
      <div style={{ width: 118, height: 118, borderRadius: "50%", background: "linear-gradient(135deg, #facc15, #fde68a)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily, fontWeight: 800, fontSize: 78, color: C.ink, boxShadow: "0 0 60px rgba(250,204,21,.65)" }}>{num}</div>
      <div style={{ fontFamily, fontWeight: 800, fontSize: 70, color: "#fff", textShadow: "0 4px 30px #000" }}>{title}</div>
    </div>
  );
};
const Callout: React.FC<{ items: { line: number; text: string; sub?: string; color?: string }[]; s: Sc; y?: number }> = ({ items, s, y = 1450 }) => {
  const t = useSec(); let cur = -1; items.forEach((c, i) => { if (t >= s.lines[c.line].at) cur = i; });
  if (cur < 0) return null; const c = items[cur], k = back((t - s.lines[c.line].at) / 0.5), col = c.color || C.gold;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: y, display: "flex", flexDirection: "column", alignItems: "center", opacity: clamp((t - s.lines[c.line].at) / 0.2), transform: `scale(${0.6 + 0.4 * k})`, direction: "rtl" }}>
      <div style={{ fontFamily, fontWeight: 800, fontSize: 82, color: "#fff", textShadow: `0 0 36px ${col}88, 0 6px 24px #000`, lineHeight: 1.1, borderBottom: `4px solid ${col}`, paddingBottom: 6 }}>{c.text}</div>
      {c.sub && <div style={{ fontFamily, fontWeight: 700, fontSize: 36, color: "#cbd5e1", marginTop: 12, textShadow: "0 3px 14px #000" }}>{c.sub}</div>}
    </div>
  );
};
const CalloutSfx: React.FC<{ items: { line: number }[]; s: Sc; f?: string; v?: number }> = ({ items, s, f = "tick", v = 0.28 }) => (<>{items.map((c, i) => <Sfx key={i} f={f} at={s.lines[c.line].at} v={v} />)}</>);

/* ===== عناصر جانبية ===== */
const Ring: React.FC<{ x: number; y: number; from: number; total: number; color?: string; label: string; start: number }> = ({ x, y, from, total, color = "#facc15", label, start }) => {
  const t = useSec(); const k = back((t - start) / 0.5); if (t < start) return null;
  const left = Math.max(0, from - (t - start) * (from / total)), R = 86, circ = 2 * Math.PI * R;
  return (
    <div style={{ position: "absolute", left: x - 120, top: y - 120, width: 240, height: 240, transform: `scale(${k})`, opacity: clamp((t - start) / 0.2) }}>
      <svg width={240} height={240} viewBox="0 0 240 240">
        <circle cx={120} cy={120} r={R} stroke="rgba(255,255,255,.14)" strokeWidth={14} fill="rgba(2,6,23,.7)" />
        <circle cx={120} cy={120} r={R} stroke={color} strokeWidth={14} fill="none" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - left / from)} transform="rotate(-90 120 120)" style={{ filter: `drop-shadow(0 0 14px ${color})` }} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily, fontWeight: 800, color: "#fff" }}>
        <div style={{ fontSize: 76, lineHeight: 1 }}>{AR(Math.ceil(left))}</div><div style={{ fontSize: 28, color }}>{label}</div>
      </div>
    </div>
  );
};
const Badge: React.FC<{ x: number; y: number; start: number; text: string; sub?: string; color?: string; size?: number }> = ({ x, y, start, text, sub, color = "#facc15", size = 150 }) => {
  const t = useSec(); if (t < start) return null; const k = back((t - start) / 0.55);
  return (
    <div style={{ position: "absolute", left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: "50%", transform: `scale(${k}) rotate(${(1 - k) * -40}deg)`, background: `radial-gradient(circle at 35% 30%, ${color}, #b45309)`, boxShadow: `0 0 60px ${color}aa`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily, fontWeight: 800, color: C.ink }}>
      <div style={{ fontSize: size * 0.5, lineHeight: 1 }}>{text}</div>{sub && <div style={{ fontSize: size * 0.2 }}>{sub}</div>}
    </div>
  );
};
const Strikes: React.FC<{ x: number; y: number; times: number[] }> = ({ x, y, times }) => {
  const t = useSec(); if (t < times[0] - 0.3) return null;
  return (
    <div style={{ position: "absolute", left: x - 90, top: y, width: 180, display: "flex", flexDirection: "column", alignItems: "center", gap: 14, opacity: clamp((t - times[0] + 0.3) / 0.3) }}>
      <div style={{ fontFamily, fontWeight: 800, fontSize: 36, color: "#fca5a5" }}>استرايك</div>
      <div style={{ display: "flex", gap: 14 }}>
        {times.map((ts, i) => { const on = t >= ts, k = back((t - ts) / 0.4); return (
          <div key={i} style={{ width: 52, height: 52, borderRadius: "50%", border: "4px solid #ef4444", background: on ? "#ef4444" : "rgba(2,6,23,.6)", transform: `scale(${on ? 0.7 + 0.3 * k : 1})`, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontFamily, fontWeight: 800, fontSize: 34, boxShadow: on ? "0 0 26px #ef4444" : "none" }}>{on ? "×" : ""}</div>); })}
      </div>
    </div>
  );
};
const Wheel: React.FC<{ x: number; y: number; start: number; stopAt: number; letter: string }> = ({ x, y, start, stopAt, letter }) => {
  const t = useSec(); if (t < start) return null; const u = clamp((t - start) / (stopAt - start)), rot = (1 - Math.pow(1 - u, 3)) * 1260 + 20;
  const k = back((t - start) / 0.5), L = ["ا", "ب", "ح", "د", "ر", "س", "ع", "م", "ن", "هـ", "و", "ي"];
  return (
    <div style={{ position: "absolute", left: x - 125, top: y - 125, width: 250, height: 250, transform: `scale(${k})` }}>
      <div style={{ position: "absolute", inset: 0, borderRadius: "50%", border: "6px solid #facc15", background: "radial-gradient(circle, #0b1638, #020617)", boxShadow: "0 0 60px rgba(250,204,21,.5)", transform: `rotate(${rot}deg)` }}>
        {L.map((c, i) => <div key={i} style={{ position: "absolute", left: 125 - 18, top: 14, width: 36, textAlign: "center", fontFamily, fontWeight: 800, fontSize: 32, color: "#fde68a", transform: `rotate(${i * 30}deg)`, transformOrigin: "18px 111px" }}>{c}</div>)}
      </div>
      <div style={{ position: "absolute", left: 125 - 14, top: -18, width: 0, height: 0, borderLeft: "14px solid transparent", borderRight: "14px solid transparent", borderTop: "30px solid #ef4444" }} />
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily, fontWeight: 800, fontSize: 96, color: "#facc15", opacity: u > 0.9 ? 1 : 0, textShadow: "0 0 30px #facc15" }}>{letter}</div>
    </div>
  );
};
const Boxes: React.FC<{ x: number; y: number; start: number; letters: string[]; flips: number[]; cols: string[] }> = ({ x, y, start, letters, flips, cols }) => {
  const t = useSec(); if (t < start) return null;
  return (
    <div style={{ position: "absolute", left: x - 100, top: y, width: 200, display: "flex", flexDirection: "column", alignItems: "center", gap: 14, opacity: clamp((t - start) / 0.3) }}>
      <div style={{ fontFamily, fontWeight: 800, fontSize: 34, color: "#fde68a" }}>٣ حروف</div>
      <div style={{ display: "flex", gap: 12 }}>
        {letters.map((l, i) => { const fl = clamp((t - flips[i]) / 0.5); return (
          <div key={i} style={{ width: 58, height: 76, borderRadius: 12, border: `3px solid ${fl > 0.5 ? cols[i] : "#facc15"}`, background: fl > 0.5 ? cols[i] + "33" : "rgba(2,6,23,.75)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily, fontWeight: 800, fontSize: 46, color: fl > 0.5 ? "#fff" : "transparent", transform: `rotateX(${(1 - Math.abs(fl * 2 - 1)) * 0 + (fl < 1 ? fl * 180 : 0)}deg)` }}>{fl > 0.5 ? l : "?"}</div>); })}
      </div>
    </div>
  );
};
const YesNo: React.FC<{ x: number; y: number; times: number[] }> = ({ x, y, times }) => {
  const t = useSec(); if (t < times[0]) return null;
  return (
    <div style={{ position: "absolute", left: x - 100, top: y, width: 200, display: "flex", flexDirection: "column", gap: 14, alignItems: "center" }}>
      {times.map((ts, i) => { const k = back((t - ts) / 0.45), yes = i % 2 === 0; return (
        <div key={i} style={{ width: 190, padding: "10px 0", borderRadius: 16, textAlign: "center", fontFamily, fontWeight: 800, fontSize: 44, color: "#fff", background: yes ? "#16a34a" : "#dc2626", transform: `scale(${t >= ts ? 0.6 + 0.4 * k : 0})`, boxShadow: `0 0 30px ${yes ? "#22c55e" : "#ef4444"}88` }}>{yes ? "نعم" : "لا"}</div>); })}
    </div>
  );
};

/* ===== المشاهد ===== */
const SceneFrame: React.FC<{ s: Sc; bg: string; dark?: number; children: React.ReactNode; z?: [number, number]; px?: number; py?: number; beams?: number; seed?: string }> = ({ s, bg, dark = 0.5, children, z = [1.08, 1.24], px = 0, py = 0, beams = 0.4, seed }) => (
  <SceneFade>
    <Camera>
      <Bg src={bg} dark={dark} z0={z[0]} z1={z[1]} px={px} py={py} />
      <Beams o={beams} /><Bokeh seed={seed || s.id} /><Dust seed={seed || s.id} n={30} />
      {children}
    </Camera>
    <Grade /><Vignette /><CineBars s={s} /><Grain /><Narration s={s} /><Caption s={s} />
    <Streak at={0.15} /><Flash k={0.55} /><Sfx f="whoosh" at={0} v={0.3} />
  </SceneFade>
);

const Cold: React.FC<{ s: Sc }> = ({ s }) => {
  const t = useSec(); const L = s.lines;
  const word = (i: number) => { const l = L[i], k = ease((t - l.at) / 0.9), out = i < 3 ? 1 - clamp((t - (l.at + l.dur - 0.1)) / 0.5) : 1; return { op: k * out, y: (1 - k) * 40, sc: 0.94 + 0.06 * k }; };
  const logoK = back((t - L[3].at) / 1.1);
  return (
    <SceneFade>
      <AbsoluteFill style={{ background: "#000" }} />
      <Bg src="img/shot_ident.jpg" dark={0.6} z0={1.0} z1={1.3} />
      <AbsoluteFill style={{ background: `rgba(0,0,0,${t < L[3].at - 0.4 ? 0.88 : Math.max(0, 0.88 - (t - (L[3].at - 0.4)) * 1.1)})` }} />
      <Beams o={t > L[3].at ? 0.7 : 0.18} /><Dust n={50} seed="cold" />
      {[0, 1, 2].map((i) => { const w = word(i); return (
        <div key={i} style={{ position: "absolute", left: 60, right: 60, top: 760, textAlign: "center", direction: "rtl", fontFamily, fontWeight: 800, fontSize: i === 2 ? 112 : 92, lineHeight: 1.35, color: i === 2 ? C.gold : "#fff", opacity: w.op, transform: `translateY(${w.y}px) scale(${w.sc})`, textShadow: "0 6px 40px #000", letterSpacing: 0 }}>{L[i].text}</div>); })}
      {t >= L[3].at - 0.1 && (
        <div style={{ position: "absolute", left: 0, right: 0, top: 540, display: "flex", flexDirection: "column", alignItems: "center", direction: "rtl" }}>
          <div style={{ position: "absolute", top: 90, width: 360 + 900 * clamp((t - L[3].at) / 0.9), height: 360 + 900 * clamp((t - L[3].at) / 0.9), borderRadius: "50%", border: "4px solid rgba(250,204,21,.6)", opacity: 1 - clamp((t - L[3].at) / 0.9), left: "50%", marginLeft: -(180 + 450 * clamp((t - L[3].at) / 0.9)), marginTop: -(450 * clamp((t - L[3].at) / 0.9)) }} />
          <Img src={S("img/logo.png")} style={{ width: 360, height: 360, borderRadius: 72, transform: `scale(${0.3 + 0.7 * logoK})`, opacity: clamp((t - L[3].at) / 0.3), boxShadow: "0 0 140px rgba(250,204,21,.7)" }} />
          <div style={{ marginTop: 56, fontFamily, fontWeight: 800, fontSize: 100, color: "#fff", opacity: ease((t - L[3].at - 0.4) / 0.6), textShadow: "0 0 50px rgba(250,204,21,.6), 0 6px 30px #000" }}>دوري بنو مسروح</div>
          <div style={{ fontFamily, fontWeight: 800, fontSize: 60, color: C.gold, opacity: ease((t - L[3].at - 0.7) / 0.6), letterSpacing: 18 + 26 * (1 - ease((t - L[3].at - 0.7) / 1.4)) }}>MASRO7 LEAGUE</div>
          <div style={{ fontFamily, fontWeight: 700, fontSize: 44, color: "#e2e8f0", marginTop: 14, opacity: ease((t - L[3].at - 1.1) / 0.6) }}>للنخبة</div>
        </div>)}
      <Grade /><Vignette /><Grain /><Narration s={s} /><Caption s={s} />
      {[0.3, 1.34, 2.38, 3.42, 4.46, 5.5].filter((x) => x < L[3].at - 0.2).map((x, i) => <Sfx key={i} f="heartbeat" at={x} v={0.35 + i * 0.07} />)}
      <Sfx f="riser" at={Math.max(0, L[2].at - 0.2)} v={0.4} /><Sfx f="braam" at={L[3].at - 0.05} v={0.7} /><Sfx f="impact" at={L[3].at} v={0.55} />
      {t >= L[3].at - 0.1 && <Flash k={0.9} />}
      <Flash k={0} />
    </SceneFade>
  );
};

const Chapter: React.FC<{ s: Sc; n: number; title: string; sub: string; bg: string }> = ({ s, n, title, sub, bg }) => {
  const t = useSec(); const k = ease(t / 0.9), kt = ease((t - 0.35) / 0.8), ks = ease((t - 0.9) / 0.6);
  return (
    <SceneFade>
      <Bg src={bg} dark={0.62} z0={1.02} z1={1.28} />
      <Beams o={0.5} /><Dust n={34} seed={s.id} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 380, textAlign: "center", fontFamily, fontWeight: 800, fontSize: 560, lineHeight: 1, color: "transparent", WebkitTextStroke: "5px rgba(250,204,21,.55)", opacity: k * 0.9, transform: `scale(${1.25 - 0.25 * k})` }}>{AR("0" + n)}</div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 960, textAlign: "center", fontFamily, fontWeight: 700, fontSize: 44, color: C.gold, letterSpacing: 8, opacity: ks }}>الفصل {["", "الأول", "الثاني", "الثالث", "الرابع", "الخامس"][n]}</div>
      <div style={{ position: "absolute", left: 80, right: 80, top: 1040, textAlign: "center", direction: "rtl" }}>
        <div style={{ display: "inline-block", fontFamily, fontWeight: 800, fontSize: 150, color: "#fff", textShadow: "0 8px 50px #000, 0 0 60px rgba(250,204,21,.4)", filter: `blur(${(1 - kt) * 16}px)`, opacity: kt }}>{title}</div>
      </div>
      <div style={{ position: "absolute", left: 340, right: 340, top: 1260, height: 5, background: "linear-gradient(90deg, transparent, #facc15, transparent)", transform: `scaleX(${ease((t - 0.6) / 0.8)})` }} />
      <div style={{ position: "absolute", left: 60, right: 60, top: 1300, textAlign: "center", fontFamily, fontWeight: 700, fontSize: 48, color: "#e2e8f0", opacity: ks, direction: "rtl" }}>{sub}</div>
      <Grade /><Vignette /><Grain />
      <Flash /><Sfx f="riser" at={0} v={0.42} /><Sfx f="whoosh" at={0} v={0.4} /><Sfx f="braam" at={0.95} v={0.55} /><Sfx f="impact" at={1.0} v={0.4} />
    </SceneFade>
  );
};

const Icon: React.FC<{ kind: string; size?: number }> = ({ kind, size = 120 }) => {
  const g = "#facc15";
  if (kind === "swords") return (<svg width={size} height={size} viewBox="0 0 100 100"><g stroke={g} strokeWidth={7} strokeLinecap="round" fill="none"><path d="M18 18 L72 72 M72 72 L82 62 M60 60 L70 70" /><path d="M82 18 L28 72 M28 72 L18 62 M40 60 L30 70" /></g></svg>);
  if (kind === "live") return (<svg width={size} height={size} viewBox="0 0 100 100"><rect x={12} y={22} width={76} height={50} rx={10} stroke={g} strokeWidth={6} fill="none" /><circle cx={30} cy={40} r={7} fill="#ef4444" /><path d="M42 40 H74 M42 54 H62" stroke={g} strokeWidth={6} strokeLinecap="round" /><path d="M34 84 H66" stroke={g} strokeWidth={6} strokeLinecap="round" /></svg>);
  return (<svg width={size} height={size} viewBox="0 0 100 100"><path d="M30 18 H70 V40 C70 56 60 64 50 64 C40 64 30 56 30 40 Z" stroke={g} strokeWidth={6} fill="none" /><path d="M30 24 H16 C16 40 22 46 32 48 M70 24 H84 C84 40 78 46 68 48" stroke={g} strokeWidth={6} fill="none" /><path d="M50 64 V80 M34 82 H66" stroke={g} strokeWidth={6} strokeLinecap="round" /></svg>);
};
const Concept: React.FC<{ s: Sc }> = ({ s }) => {
  const t = useSec(); const cards = [["swords", "مواجهة", "متسابقان وجهاً لوجه", 1], ["live", "بث مباشر", "استوديو ومقدم وجمهور", 2], ["trophy", "ترتيب", "جولة بعد جولة لين القمة", 2]] as const;
  return (
    <SceneFrame s={s} bg="img/shot_wide.jpg" dark={0.5}>
      {cards.map(([ic, ti, su, li], i) => { const st = s.lines[i === 0 ? 1 : i === 1 ? 2 : 2].at + (i === 2 ? 2.2 : 0) - (i === 0 ? 0.2 : 0.1), k = back((t - st) / 0.7); return (
        <div key={i} style={{ position: "absolute", left: 90, right: 90, top: 330 + i * 400, height: 340, borderRadius: 44, background: "linear-gradient(135deg, rgba(11,22,56,.88), rgba(2,6,23,.82))", border: "2px solid rgba(250,204,21,.55)", boxShadow: "0 0 80px rgba(250,204,21,.18), 0 30px 80px rgba(0,0,0,.7)", display: "flex", alignItems: "center", gap: 44, padding: "0 56px", direction: "rtl", opacity: clamp((t - st) / 0.3), transform: `translateX(${(1 - k) * 260}px) scale(${0.9 + 0.1 * k})` }}>
          <Icon kind={ic} size={170} />
          <div><div style={{ fontFamily, fontWeight: 800, fontSize: 96, color: "#fff", lineHeight: 1.1 }}>{ti}</div><div style={{ fontFamily, fontWeight: 700, fontSize: 44, color: C.gold2, marginTop: 8 }}>{su}</div></div>
        </div>); })}
      <Sfx f="slam" at={s.lines[1].at - 0.2} v={0.3} /><Sfx f="slam" at={s.lines[2].at - 0.1} v={0.3} /><Sfx f="slam" at={s.lines[2].at + 2.1} v={0.3} /><Sfx f="reveal" at={s.lines[3].at} v={0.3} />
    </SceneFrame>
  );
};
const Intro4: React.FC<{ s: Sc }> = ({ s }) => {
  const t = useSec(); const items = [["١", "الأسئلة بالجرس"], ["٢", "عجلة الحروف"], ["٣", "خمّن الكلمة"], ["٤", "ضد وند"]];
  return (
    <SceneFrame s={s} bg="img/shot_podium.jpg" dark={0.5}>
      <div style={{ position: "absolute", top: 140, left: 0, right: 0, textAlign: "center", fontFamily, fontWeight: 800, fontSize: 84, color: "#fff", direction: "rtl", textShadow: "0 6px 30px #000", opacity: ease(t / 0.5) }}>مواجهة واحدة... <span style={{ color: C.gold }}>٤ فقرات</span></div>
      {items.map(([n, ti], i) => { const st = 0.9 + i * 0.75, k = back((t - st) / 0.6); return (
        <div key={i} style={{ position: "absolute", left: 110, right: 110, top: 380 + i * 270, height: 220, borderRadius: 40, background: "linear-gradient(135deg, rgba(11,22,56,.9), rgba(2,6,23,.85))", border: "2px solid rgba(250,204,21,.6)", display: "flex", alignItems: "center", gap: 40, padding: "0 50px", direction: "rtl", opacity: clamp((t - st) / 0.25), transform: `translateX(${(1 - k) * -320}px)`, boxShadow: "0 0 60px rgba(250,204,21,.2), 0 24px 60px #000a" }}>
          <div style={{ width: 130, height: 130, borderRadius: "50%", background: "linear-gradient(135deg,#facc15,#fde68a)", color: C.ink, fontFamily, fontWeight: 800, fontSize: 90, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 0 50px rgba(250,204,21,.6)" }}>{n}</div>
          <div style={{ fontFamily, fontWeight: 800, fontSize: 84, color: "#fff" }}>{ti}</div>
        </div>); })}
      {[0, 1, 2, 3].map((i) => <Sfx key={i} f="slam" at={0.9 + i * 0.75} v={0.28} />)}
    </SceneFrame>
  );
};


const Notes: React.FC<{ s: Sc; notes: { line: number; label: string; fx: number; fy: number; side: "l" | "r" }[]; w?: number; top?: number }> = ({ s, notes, w = 520, top = 280 }) => {
  const t = useSec(); const h = (w * 1688) / 780, left = (1080 - w) / 2;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {notes.map((n, i) => {
        const t0 = s.lines[n.line].at; if (t < t0) return null; const u = ease((t - t0) / 0.8), px = left + n.fx * w, py = top + n.fy * h, ex = n.side === "r" ? 830 : 250, x2 = px + (ex - px) * u;
        const t1 = n.line + 1 < s.lines.length ? s.lines[n.line + 1].at : s.dur, fade = 1 - clamp((t - (t1 + 1.2)) / 0.6);
        return (
          <div key={i} style={{ opacity: fade }}>
            <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
              <line x1={px} y1={py} x2={x2} y2={py} stroke="#facc15" strokeWidth={3} style={{ filter: "drop-shadow(0 0 8px #facc15)" }} />
              <circle cx={px} cy={py} r={9 + 4 * Math.sin(t * 6)} fill="none" stroke="#facc15" strokeWidth={3} />
              <circle cx={px} cy={py} r={4} fill="#facc15" />
            </svg>
            <div style={{ position: "absolute", top: py - 62, left: n.side === "r" ? 840 : 20, width: 215, height: 124, display: "flex", alignItems: "center", justifyContent: n.side === "r" ? "flex-end" : "flex-start", textAlign: n.side === "r" ? "left" : "right", direction: "rtl", fontFamily, fontWeight: 700, fontSize: 31, lineHeight: 1.25, color: "#fff", textShadow: "0 3px 16px #000", opacity: ease((t - t0 - 0.5) / 0.4), transform: `translateX(${(1 - ease((t - t0 - 0.5) / 0.4)) * (n.side === "r" ? 20 : -20)}px)` }}>{n.label}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const Seg: React.FC<{ s: Sc; num: string; title: string; bg: string; shots: { src: string; from: number }[]; items: { line: number; text: string; sub?: string; color?: string }[]; extra?: React.ReactNode; notes?: { line: number; label: string; fx: number; fy: number; side: "l" | "r" }[] }> = ({ s, num, title, bg, shots, items, extra, notes }) => (
  <SceneFrame s={s} bg={bg} dark={0.58}>
    <TopBadge num={num} title={title} />
    <Phone shots={shots} />
    {notes && <Notes s={s} notes={notes} />}
    {extra}
    <Callout items={items} s={s} />
    <CalloutSfx items={items} s={s} />
    <Sfx f="sx_seg_22" at={0.05} v={0.4} /><Sfx f="impact" at={0.1} v={0.4} />
  </SceneFrame>
);

const Points: React.FC<{ s: Sc }> = ({ s }) => {
  const t = useSec(); const rows = [["فوز", "+٣", "#4ade80", 1], ["تعادل", "+١", "#facc15", 1.9], ["خسارة", "٠", "#f87171", 2.6]] as const;
  return (
    <SceneFrame s={s} bg="img/shot_winner.jpg" dark={0.55}>
      <TopBadge num="★" title="النقاط والترتيب" />
      <Phone shots={[{ src: "result", from: 0 }, { src: "home2", from: s.lines[1].at }]} w={470} top={270} />
      {rows.map(([a, b, c, st0], i) => { const st = s.lines[1].at + (i === 0 ? 0 : i === 1 ? 1.6 : 2.6), k = back((t - st) / 0.5); return (
        <div key={i} style={{ position: "absolute", left: i === 0 ? 40 : i === 1 ? 40 : 40, top: 560 + i * 190, width: 250, height: 150, borderRadius: 30, background: "rgba(2,6,23,.86)", border: `3px solid ${c}`, boxShadow: `0 0 40px ${c}66`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily, fontWeight: 800, opacity: clamp((t - st) / 0.2), transform: `translateX(${(1 - k) * -300}px)`, direction: "rtl" }}>
          <div style={{ fontSize: 48, color: "#fff" }}>{a}</div><div style={{ fontSize: 74, color: c, lineHeight: 1 }}>{b}</div></div>); })}
      <Callout s={s} y={1450} items={[{ line: 0, text: "٤ فقرات = نتيجة", sub: "مجموع النقاط يحسم المواجهة" }, { line: 1, text: "٣ نقاط للفوز", sub: "ونقطة لكل واحد في التعادل", color: "#4ade80" }, { line: 2, text: "الصدارة للأكثر نقاطاً", sub: "ترتيب الدوري", color: "#facc15" }]} />
      <CalloutSfx s={s} items={[{ line: 0 }, { line: 1 }, { line: 2 }]} /><Sfx f="reveal" at={s.lines[2].at} v={0.35} />
    </SceneFrame>
  );
};
const Face: React.FC<{ c: string }> = ({ c }) => (<svg width={80} height={80} viewBox="0 0 80 80"><circle cx={40} cy={40} r={36} fill={c} /><circle cx={28} cy={32} r={5} fill="#1f2937" /><circle cx={52} cy={32} r={5} fill="#1f2937" /><path d="M24 50 Q40 66 56 50" stroke="#1f2937" strokeWidth={5} fill="none" strokeLinecap="round" /></svg>);
const Audience: React.FC<{ s: Sc }> = ({ s }) => {
  const t = useSec(); const st = s.lines[2].at;
  return (
    <SceneFrame s={s} bg="img/shot_screen.jpg" dark={0.5}>
      <TopBadge num="👥" title="أنت جزء من البث" />
      <Phone shots={[{ src: "question", from: 0 }, { src: "home2", from: s.lines[1].at }, { src: "seg2", from: s.lines[3].at }]} w={500} top={270} />
      {Array.from({ length: 16 }).map((_, i) => { const t0 = st + i * 0.22, u = clamp((t - t0) / 2.4), x = 120 + random("e" + i) * 840; if (t < t0 || u >= 1) return null; return (<div key={i} style={{ position: "absolute", left: x, top: 1330 - u * 1000, opacity: 1 - u * u, transform: `scale(${0.7 + random("s" + i) * 0.6})` }}><Face c={["#facc15", "#fb923c", "#f472b6", "#60a5fa"][i % 4]} /></div>); })}
      <Callout s={s} y={1450} items={[{ line: 0, text: "لستم مشاهدين فقط", sub: "" }, { line: 1, text: "توقّع الفائز +٣", sub: "وكل فقرة +١ · وكلها صح +٢", color: "#4ade80" }, { line: 2, text: "ترتيب الجمهور", sub: "تفاعل بالإيموجي مباشرة", color: "#60a5fa" }, { line: 3, text: "ألعاب الغرفة الصوتية", sub: "السوم · برا السالفة", color: "#f472b6" }]} />
      <CalloutSfx s={s} items={[{ line: 0 }, { line: 1 }, { line: 2 }, { line: 3 }]} />
    </SceneFrame>
  );
};

const Announce: React.FC<{ s: Sc }> = ({ s }) => {
  const t = useSec(); const L = s.lines; const k1 = back((t - L[0].at) / 0.8), k4 = back((t - L[3].at) / 0.9);
  const pills = ["الاستوديو جاهز", "المقدم جاهز", "الجرس ينتظر"];
  return (
    <SceneFrame s={s} bg="img/shot_ident.jpg" dark={0.4} beams={0.7}>
      <div style={{ position: "absolute", top: 100, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: ease(t / 0.4) }}>
        <div style={{ fontFamily, fontWeight: 800, fontSize: 48, color: C.ink, background: "linear-gradient(90deg,#facc15,#fde68a)", padding: "8px 40px", borderRadius: 60, letterSpacing: 6, boxShadow: "0 0 50px rgba(250,204,21,.6)" }}>إعلان</div>
      </div>
      <div style={{ position: "absolute", top: 260, left: 40, right: 40, textAlign: "center", direction: "rtl", fontFamily, fontWeight: 800, fontSize: 138, lineHeight: 1.15, color: "#fff", textShadow: "0 8px 50px #000, 0 0 70px rgba(250,204,21,.5)", opacity: clamp((t - L[0].at) / 0.3) * (1 - clamp((t - L[3].at) / 0.3)), transform: `scale(${0.6 + 0.4 * k1})` }}>المسابقة<br /><span style={{ color: C.gold }}>تبدأ قريباً</span></div>
      {t < L[3].at + 0.35 && pills.map((p, i) => { const st = L[1].at + i * 1.05, k = back((t - st) / 0.5); return (
        <div key={i} style={{ position: "absolute", left: 150, right: 150, top: 760 + i * 130, height: 100, borderRadius: 60, background: "rgba(2,6,23,.82)", border: "2px solid #4ade80", display: "flex", alignItems: "center", justifyContent: "center", gap: 20, fontFamily, fontWeight: 800, fontSize: 56, color: "#fff", direction: "rtl", opacity: clamp((t - st) / 0.2), transform: `scale(${0.7 + 0.3 * k})`, boxShadow: "0 0 40px rgba(74,222,128,.35)" }}><span style={{ color: "#4ade80", fontSize: 64 }}>✓</span>{p}</div>); })}
      {t < L[3].at + 0.35 && (() => { const st = L[2].at, k = back((t - st) / 0.7); return (
        <div style={{ position: "absolute", left: 90, right: 90, top: 1190, display: "flex", flexDirection: "column", alignItems: "center", gap: 18, opacity: clamp((t - st) / 0.3), transform: `translateY(${(1 - k) * 80}px)`, direction: "rtl" }}>
          <div style={{ padding: "26px 60px", borderRadius: 70, background: "linear-gradient(90deg,#facc15,#fde68a)", fontFamily, fontWeight: 800, fontSize: 64, color: C.ink, boxShadow: `0 0 ${50 + 30 * Math.sin(t * 5)}px rgba(250,204,21,.8)` }}>ادخل موقع الدوري</div>
          <div style={{ fontFamily: "monospace", fontWeight: 700, fontSize: 46, color: "#fff", direction: "ltr", textShadow: "0 3px 16px #000", background: "rgba(2,6,23,.7)", padding: "6px 26px", borderRadius: 20 }}>masro7-league.pages.dev</div>
          <div style={{ fontFamily, fontWeight: 700, fontSize: 46, color: C.gold2 }}>🔔 فعّل التنبيهات وكن أول من يشاهد</div>
        </div>); })()}
      {t >= L[3].at && (
        <div style={{ position: "absolute", inset: 0, background: `rgba(2,6,23,${0.97 * ease((t - L[3].at) / 0.35)})` }} />)}
      {t >= L[3].at && (
        <div style={{ position: "absolute", left: 0, right: 0, top: 520, display: "flex", flexDirection: "column", alignItems: "center", direction: "rtl", opacity: clamp((t - L[3].at) / 0.4), transform: `scale(${0.7 + 0.3 * k4})` }}>
          <Img src={S("img/logo.png")} style={{ width: 340, height: 340, borderRadius: 68, boxShadow: "0 0 140px rgba(250,204,21,.75)" }} />
          <div style={{ marginTop: 50, fontFamily, fontWeight: 800, fontSize: 112, color: "#fff", textShadow: "0 0 60px rgba(250,204,21,.6)" }}>دوري مسروح</div>
          <div style={{ fontFamily, fontWeight: 800, fontSize: 70, color: C.gold, marginTop: 10 }}>الأسرع على الجرس... يجاوب</div>
        </div>)}
      <Sfx f="impact" at={L[0].at} v={0.5} /><Sfx f="braam" at={L[0].at} v={0.45} />
      {pills.map((_, i) => <Sfx key={i} f="correct" at={L[1].at + i * 1.05} v={0.3} />)}
      <Sfx f="slam" at={L[2].at} v={0.35} /><Sfx f="fireworks" at={L[3].at} v={0.5} /><Sfx f="applause" at={L[3].at + 0.4} v={0.4} /><Sfx f="big_win" at={L[3].at} v={0} />
    </SceneFrame>
  );
};

const render = (s: Sc) => {
  switch (s.id) {
    case "cold": return <Cold s={s} />;
    case "ch1": return <Chapter s={s} n={1} title="الفكرة" sub="ما هو دوري مسروح؟" bg="img/shot_wide.jpg" />;
    case "concept": return <Concept s={s} />;
    case "ch2": return <Chapter s={s} n={2} title="المواجهة" sub="أربع فقرات... وقانون لكل فقرة" bg="img/shot_podium.jpg" />;
    case "intro4": return <Intro4 s={s} />;
    case "seg1": { const L = s.lines;
      return <Seg s={s} num="١" title="الأسئلة بالجرس" bg="img/shot_screen.jpg" shots={[{ src: "question", from: 0 }, { src: "judge", from: L[3].at }, { src: "reveal", from: L[5].at }]}
        items={[{ line: 1, text: "٥ أسئلة", sub: "تطلع كلمة كلمة" }, { line: 2, text: "١٥ ثانية للجرس", sub: "أول من يضغط يجاوب", color: "#facc15" }, { line: 3, text: "١٠ ثواني للجواب", sub: "بصوتك", color: "#60a5fa" }, { line: 4, text: "المقدم يحكم", sub: "صح ✓  أو  غلط ✗", color: "#4ade80" }, { line: 5, text: "ينتقل للثاني", sub: "لو الجواب غلط", color: "#f87171" }, { line: 6, text: "السؤال الأخير × ٢", sub: "نقطتين... ويقلب كل شي", color: "#facc15" }]}
        notes={[{ line: 1, label: "السؤال يظهر كلمة كلمة", fx: 0.5, fy: 0.46, side: "r" }, { line: 2, label: "زر الجرس", fx: 0.5, fy: 0.74, side: "l" }, { line: 4, label: "الإجابة الصحيحة للمقدم فقط", fx: 0.5, fy: 0.47, side: "r" }, { line: 4, label: "حكم المقدم", fx: 0.5, fy: 0.62, side: "l" }]}
        extra={<><Ring x={140} y={1290} from={15} total={8} label="ثانية" start={L[2].at} color="#facc15" /><Ring x={940} y={1290} from={10} total={6} label="ثانية" start={L[3].at} color="#60a5fa" /><Badge x={1000} y={135} start={L[6].at} text="×٢" sub="نقطتين" size={110} /></>} />; }
    case "seg2": { const L = s.lines;
      return <Seg s={s} num="٢" title="عجلة الحروف" bg="img/shot_wide.jpg" shots={[{ src: "seg2", from: 0 }]}
        notes={[{ line: 1, label: "التصنيف والحرف المطلوب", fx: 0.5, fy: 0.445, side: "r" }, { line: 2, label: "الدور والمؤقت", fx: 0.5, fy: 0.52, side: "l" }, { line: 4, label: "الاسترايك", fx: 0.42, fy: 0.575, side: "r" }]}
        items={[{ line: 1, text: "تصنيف + حرف", sub: "عجلتان تختاران" }, { line: 2, text: "١٠ ثواني للدور", sub: "كلمة من التصنيف بنفس الحرف", color: "#60a5fa" }, { line: 3, text: "غلط أو انتهى الوقت", sub: "= استرايك", color: "#f87171" }, { line: 4, text: "٣ استرايك", sub: "تطيّر عليك الجولة", color: "#ef4444" }, { line: 5, text: "٣ جولات", sub: "والتوتر يزيد", color: "#facc15" }]}
        extra={<><Wheel x={150} y={1240} start={L[1].at} stopAt={L[1].at + 3.2} letter="ب" /><Strikes x={930} y={1190} times={[L[3].at + 1.2, L[4].at + 0.2, L[4].at + 1.2]} /></>} />; }
    case "seg3": { const L = s.lines;
      return <Seg s={s} num="٣" title="خمّن الكلمة" bg="img/shot_podium.jpg" shots={[{ src: "seg3", from: 0 }]}
        notes={[{ line: 1, label: "نوع الكلمة وعدد حروفها", fx: 0.5, fy: 0.465, side: "r" }, { line: 3, label: "نتيجة كل تخمين", fx: 0.5, fy: 0.625, side: "l" }]}
        items={[{ line: 1, text: "كلمة سرية", sub: "٣ حروف · المقدم فقط يشوفها" }, { line: 2, text: "تخمين بصوتك", sub: "والمقدم يحدد كم حرف صحيح", color: "#60a5fa" }, { line: 3, text: "حرف... حرفين... ٣", sub: "٣ حروف = عرفها ونقطة", color: "#4ade80" }, { line: 4, text: "٣ استرايك", sub: "تطيّر عليه الجولة", color: "#f87171" }]}
        extra={<><Boxes x={150} y={1170} start={L[1].at} letters={["ج", "م", "ل"]} flips={[L[3].at + 0.2, L[3].at + 1.3, L[3].at + 2.4]} cols={["#4ade80", "#4ade80", "#4ade80"]} /><Strikes x={930} y={1190} times={[L[4].at + 0.2, L[4].at + 0.9, L[4].at + 1.6]} /></>} />; }
    case "seg4": { const L = s.lines;
      return <Seg s={s} num="٤" title="ضد وند" bg="img/shot_closing.jpg" shots={[{ src: "seg4", from: 0 }]}
        notes={[{ line: 1, label: "التصنيف", fx: 0.5, fy: 0.42, side: "r" }, { line: 2, label: "سجل الأسئلة والأجوبة", fx: 0.5, fy: 0.74, side: "l" }]}
        items={[{ line: 1, text: "اسم في بالك", sub: "تكتبه من جوالك بسر" }, { line: 2, text: "نعم أو لا", sub: "بالدور · ٢٥ ثانية لكل دور", color: "#60a5fa" }, { line: 3, text: "٣ نقاط", sub: "لمن يعرف اللي في بال الثاني", color: "#facc15" }]}
        extra={<><Ring x={150} y={1290} from={25} total={10} label="ثانية" start={L[2].at} color="#60a5fa" /><YesNo x={930} y={1160} times={[L[2].at + 0.8, L[2].at + 1.8, L[2].at + 2.8]} /><Badge x={1000} y={135} start={L[3].at} text="٣" sub="نقاط" size={110} /></>} />; }
    case "ch3": return <Chapter s={s} n={3} title="النقاط والترتيب" sub="من يتصدر الدوري؟" bg="img/shot_winner.jpg" />;
    case "points": return <Points s={s} />;
    case "ch4": return <Chapter s={s} n={4} title="الجمهور" sub="أنت جزء من البث" bg="img/shot_screen.jpg" />;
    case "audience": return <Audience s={s} />;
    case "ch5": return <Chapter s={s} n={5} title="الانطلاق" sub="المسابقة على الأبواب" bg="img/shot_ident.jpg" />;
    case "announce": return <Announce s={s} />;
    default: return null;
  }
};

const WINDOWS = (() => { let at = 0; const w: [number, number][] = []; scenes.forEach((sc) => { sc.lines.forEach((l) => w.push([at + l.at * FPS, at + (l.at + l.dur) * FPS])); at += docSceneFr(sc); }); return w; })();
const musicVol = (f: number) => {
  let duck = 0; for (const [a, b] of WINDOWS) { if (f > a - 8 && f < b + 12) duck = Math.max(duck, Math.min(1, (f - (a - 8)) / 8, (b + 12 - f) / 12)); }
  const fade = Math.min(1, f / 30, (DOC_TOTAL - f) / 45);
  return (0.62 - 0.42 * duck) * Math.max(0, fade);
};
export const Doc: React.FC = () => {
  let at = 0;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Audio src={staticFile("doc/score.mp3")} volume={musicVol} />
      {scenes.map((sc) => { const from = at; at += docSceneFr(sc); return (<Sequence key={sc.id} from={from} durationInFrames={docSceneFr(sc)}>{render(sc)}</Sequence>); })}
    </AbsoluteFill>
  );
};
