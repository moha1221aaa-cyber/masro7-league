/* تريلر "قريباً" لدوري مسروح (٢٧ ث، عمودي): مشاهد سينمائية + نصوص قصيرة بتوهج وخلل + ضربات صوتية. بدون تعليق صوتي */
import { AbsoluteFill, Img, Sequence, interpolate, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, fontFamily } from "./explainerTheme";
import { Bg, Dust, Beams, Vignette, Sfx, ease, back, clamp } from "./Promo";

const FPS = 30;
export const TEASER_TOTAL = 27 * FPS;
const S = (f: string) => staticFile("promo/" + f);

/* مشهد بحركة كاميرا وانتقال تقريب مموّه */
const Shot: React.FC<{ src: string; dur: number; z0?: number; z1?: number; px?: number; py?: number; dark?: number; children?: React.ReactNode }> = ({ src, dur, z0 = 1.1, z1 = 1.32, px = 0, py = 0, dark = 0.35, children }) => {
  const f = useCurrentFrame(); const inK = clamp(f / 10), outK = clamp((f - (dur * FPS - 7)) / 7);
  const blur = (1 - ease(inK)) * 26 + outK * 18, boost = (1 - ease(inK)) * 0.45 + outK * 0.25, op = Math.min(inK * 1.6, 1) * (1 - outK * 0.9);
  const sh = f < 8 ? (random("sh" + f) - 0.5) * 22 : 0;
  return (
    <AbsoluteFill style={{ opacity: op, transform: `translate(${sh}px, ${-sh * 0.6}px) scale(${1 + boost})`, filter: blur > 0.5 ? `blur(${blur}px)` : undefined }}>
      <Bg src={src} z0={z0} z1={z1} px={px} py={py} dark={dark} />
      {children}
    </AbsoluteFill>
  );
};

/* نص بتوهج/كروم مع خلل لوني في أول لحظات ظهوره */
const Title: React.FC<{ text: string; at?: number; fire?: boolean; size?: number; top?: number; sub?: string }> = ({ text, at = 0.35, fire = false, size = 150, top = 1050, sub }) => {
  const f = useCurrentFrame(); const t = f / FPS - at; if (t < 0) return null;
  const k = ease(t / 0.35), g = t < 0.55 ? 1 : 0, j = (n: number) => (random(`g${n}-${Math.floor(f / 2)}`) - 0.5) * 2;
  const fl = 0.88 + 0.12 * Math.sin(f * 1.7) + (random("fl" + f) - 0.5) * 0.08;
  const fill = fire ? "linear-gradient(180deg,#fff7c2 0%,#ffd23f 35%,#ff7a18 70%,#d62828 100%)" : "linear-gradient(180deg,#ffffff 0%,#dfe6f2 45%,#8f9bb3 100%)";
  const base: React.CSSProperties = { position: "absolute", left: 40, right: 40, top, textAlign: "center", direction: "rtl", fontFamily, fontWeight: 800, fontSize: size, lineHeight: 1.1, whiteSpace: "nowrap" };
  return (
    <>
      {g > 0 && <div style={{ ...base, color: "#ff2a55", opacity: 0.75 * (1 - t / 0.55), transform: `translate(${j(1) * 16 + 8}px, ${j(2) * 6}px)`, mixBlendMode: "screen" }}>{text}</div>}
      {g > 0 && <div style={{ ...base, color: "#22e0ff", opacity: 0.75 * (1 - t / 0.55), transform: `translate(${j(3) * 16 - 8}px, ${j(4) * 6}px)`, mixBlendMode: "screen" }}>{text}</div>}
      <div style={{ ...base, opacity: k, transform: `translateY(${(1 - k) * 36}px) scale(${1.12 - 0.12 * k})`, filter: `drop-shadow(0 8px 24px rgba(0,0,0,.9)) drop-shadow(0 0 ${fire ? 40 : 24}px ${fire ? "rgba(255,120,20,.85)" : "rgba(255,255,255,.35)"}) brightness(${fl})` }}>
        <span style={{ background: fill, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", WebkitTextStroke: fire ? "2px rgba(120,20,0,.5)" : "2px rgba(20,30,50,.55)" }}>{text}</span>
      </div>
      {sub && <div style={{ position: "absolute", left: 40, right: 40, top: top + size * 1.25, textAlign: "center", direction: "rtl", fontFamily, fontWeight: 700, fontSize: 52, color: "#fde68a", opacity: ease((t - 0.35) / 0.5), textShadow: "0 4px 24px #000", letterSpacing: 2 }}>{sub}</div>}
    </>
  );
};

/* مربعات خلل ملونة تومض */
const Glitch: React.FC<{ n?: number; on?: boolean }> = ({ n = 5, on = true }) => {
  const f = useCurrentFrame(); if (!on) return null; const q = Math.floor(f / 3);
  return (
    <AbsoluteFill style={{ mixBlendMode: "screen", pointerEvents: "none" }}>
      {Array.from({ length: n }).map((_, i) => { const r = (s: string) => random(`b${i}${s}${q}`); if (r("v") < 0.45) return null; return (
        <div key={i} style={{ position: "absolute", left: r("x") * 1000, top: r("y") * 1800, width: 30 + r("w") * 260, height: 14 + r("h") * 160, background: ["#a3e635", "#d946ef", "#7c3aed", "#f43f5e", "#22d3ee"][Math.floor(r("c") * 5)], opacity: 0.35 + r("o") * 0.5 }} />); })}
    </AbsoluteFill>
  );
};
const Leak: React.FC<{ at: number; color?: string }> = ({ at, color = "#ffb347" }) => {
  const f = useCurrentFrame(); const o = interpolate(f / FPS - at, [0, 0.12, 0.6], [0, 0.95, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ background: `radial-gradient(circle at 70% 30%, #fff, ${color} 45%, transparent 85%)`, opacity: o, mixBlendMode: "screen" }} />;
};
const Cut: React.FC<{ src: string; from: number; dur: number }> = ({ src, from, dur }) => (
  <Sequence from={Math.round(from * FPS)} durationInFrames={Math.round(dur * FPS)}>
    <CutInner src={src} />
  </Sequence>
);
const CutInner: React.FC<{ src: string }> = ({ src }) => {
  const f = useCurrentFrame(); const z = 1 + f * 0.006;
  return (
    <div style={{ position: "absolute", left: (1080 - 640) / 2, top: 330, width: 640, height: 1385, borderRadius: 56, overflow: "hidden", border: "3px solid #facc15", boxShadow: "0 0 120px rgba(250,204,21,.55), 0 50px 120px #000" }}>
      <Img src={S("img/" + src + ".png")} style={{ width: "100%", height: "100%", transform: `scale(${z})` }} />
    </div>
  );
};

export const Teaser: React.FC = () => {
  const f = useCurrentFrame(); const t = f / FPS;
  const seq = (from: number, dur: number, node: React.ReactNode) => <Sequence from={Math.round(from * FPS)} durationInFrames={Math.round(dur * FPS)}>{node}</Sequence>;
  const logoK = back((t - 17.3) / 0.9), cs = clamp((t - 19.8) / 0.5);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {seq(0, 3.2, <Shot src="img/shot_wide.jpg" dur={3.2} z0={1.05} z1={1.3} dark={0.5}><Title text="في كل مجلس" at={0.6} /></Shot>)}
      {seq(3.0, 3.0, <Shot src="img/shot_podium.jpg" dur={3} z0={1.12} z1={1.34} px={-30}><Title text="فيه سؤال" at={0.35} /></Shot>)}
      {seq(5.8, 3.0, <Shot src="img/shot_screen.jpg" dur={3} z0={1.1} z1={1.36} py={-40}><Title text="وفيه ثانية" at={0.35} /></Shot>)}
      {seq(8.6, 3.0, <Shot src="img/shot_closing.jpg" dur={3} z0={1.14} z1={1.4} px={30}><Title text="تقلب كل شي" at={0.35} fire /></Shot>)}
      {seq(11.4, 3.2, (
        <Shot src="img/shot_ident.jpg" dur={3.2} dark={0.65} z0={1.2} z1={1.35}>
          <Cut src="question" from={0.0} dur={0.65} /><Cut src="judge" from={0.65} dur={0.65} /><Cut src="seg2" from={1.3} dur={0.65} /><Cut src="seg3" from={1.95} dur={0.65} /><Cut src="seg4" from={2.6} dur={0.6} />
          <Title text="٤ فقرات" at={0.1} top={150} size={130} /><Title text="جرس واحد" at={1.6} top={1740} size={110} fire />
        </Shot>))}
      {seq(14.4, 3.0, <Shot src="img/shot_winner.jpg" dur={3} z0={1.1} z1={1.36}><Title text="وفائز واحد" at={0.4} fire /></Shot>)}
      {seq(17.0, 10, (
        <AbsoluteFill>
          <Bg src="img/shot_ident.jpg" z0={1.05} z1={1.35} dark={0.4} />
          <Beams o={0.7} />
          <div style={{ position: "absolute", left: 0, right: 0, top: 360, display: "flex", flexDirection: "column", alignItems: "center", opacity: clamp((t - 17.2) / 0.3) * (1 - 0.0) }}>
            <Img src={S("img/logo.png")} style={{ width: 330, height: 330, borderRadius: 66, transform: `scale(${0.3 + 0.7 * logoK})`, boxShadow: "0 0 160px rgba(250,204,21,.8)" }} />
          </div>
          <Title text="دوري مسروح" at={17.9 - 17} top={760} size={150} />
          <Title text="COMING SOON" at={19.9 - 17} top={1010} size={128} fire />
          <Title text="قريباً" at={20.4 - 17} top={1200} size={170} fire sub="الأسرع على الجرس... يجاوب" />
          <AbsoluteFill style={{ background: `rgba(0,0,0,${clamp((t - 25.2) / 1.8)})` }} />
        </AbsoluteFill>))}
      <Beams o={t > 17 ? 0.35 : 0.2} /><Dust n={44} seed="tz" /><Glitch n={6} on={(t > 0.4 && t < 14) || (t > 19.8 && t < 21.5)} /><Vignette />
      <Leak at={3.0} /><Leak at={5.8} color="#ff7a18" /><Leak at={8.6} /><Leak at={11.4} color="#a78bfa" /><Leak at={14.4} /><Leak at={17.0} color="#fff" /><Leak at={19.8} color="#ff5a1f" />
      {/* الصوت */}
      {[0.2, 1.25, 2.3].map((x, i) => <Sfx key={i} f="heartbeat" at={x} v={0.55 + i * 0.1} />)}
      <Sfx f="riser" at={0.2} v={0.45} />
      {[0.6, 3.35, 6.15, 8.95].map((x, i) => <Sfx key={i} f="impact" at={x} v={0.7} />)}
      {[3.0, 5.8, 8.6, 11.4, 14.4].map((x, i) => <Sfx key={i} f="whoosh" at={x} v={0.55} />)}
      <Sfx f="riser" at={7.6} v={0.4} /><Sfx f="braam" at={8.6} v={0.55} />
      {[11.4, 12.05, 12.7, 13.35, 14.0].map((x, i) => <Sfx key={i} f="slam" at={x} v={0.45} />)}
      <Sfx f="slam" at={13.0} v={0.7} />
      <Sfx f="riser" at={15.6} v={0.55} /><Sfx f="braam" at={17.0} v={0.9} /><Sfx f="impact" at={17.05} v={0.85} />
      <Sfx f="impact" at={17.95} v={0.6} /><Sfx f="slam" at={19.9} v={0.85} /><Sfx f="fireworks" at={20.0} v={0.7} /><Sfx f="impact" at={20.4} v={0.8} />
      <Sfx f="applause" at={20.8} v={0.25} />
    </AbsoluteFill>
  );
};
