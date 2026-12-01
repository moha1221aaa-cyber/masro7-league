/* فيديو مواجهة كاملة (كل الفقرات والجولات) مثل بث حقيقي: لقطة المشاهد + صوت المذيع والمتسابقين من matchfull.json */
import { AbsoluteFill, Audio, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import { C, fontFamily } from "./explainerTheme";
import data from "./matchfull.json";

const FPS = 30;
export const FULL_FRAMES = Math.ceil(data.dur * FPS);
const SP: Record<string, { name: string; color: string }> = {
  N: { name: "المذيع", color: C.gold },
  "1": { name: "علي امقشموع", color: "#60a5fa" },
  "2": { name: "علي سكيني", color: "#4ade80" },
};

export const MatchFull: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const tag = data.tags.find((x) => t >= x.t0 && t < x.t1) ?? data.tags[0];
  const cap = data.caps.find((c) => t >= c.s && t < c.e + 0.4);
  const sp = cap ? SP[cap.sp] : null;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(120% 80% at 50% 0%, ${C.blue}55 0%, ${C.deep} 45%, ${C.ink} 100%)` }}>
      <Audio src={staticFile("full/audio.mp3")} />
      <div style={{ position: "absolute", top: 36, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <div style={{ fontFamily, fontWeight: 800, fontSize: 34, color: C.ink, background: `linear-gradient(90deg, ${C.gold}, ${C.gold2})`, padding: "8px 32px", borderRadius: 60 }}>{tag.text}</div>
      </div>
      <div style={{ position: "absolute", top: 108, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <div style={{ width: 470, height: 1017, borderRadius: 30, overflow: "hidden", border: `3px solid ${C.gold}`, boxShadow: `0 0 60px ${C.gold}44`, background: "#000" }}>
          <OffthreadVideo src={staticFile("full/fan.mp4")} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </div>
      </div>
      <div style={{ position: "absolute", bottom: 22, left: 36, right: 36, height: 110, display: "flex", alignItems: "center", justifyContent: "center", direction: "rtl" }}>
        {cap && sp && (
          <div style={{ display: "flex", alignItems: "center", gap: 14, background: "#020617e6", border: `2px solid ${sp.color}`, borderRadius: 24, padding: "10px 24px", maxWidth: "100%" }}>
            <div style={{ fontFamily, fontWeight: 800, fontSize: 24, color: C.ink, background: sp.color, borderRadius: 14, padding: "4px 14px", whiteSpace: "nowrap" }}>{sp.name}</div>
            <div style={{ fontFamily, fontWeight: 700, fontSize: cap.text.length > 70 ? 26 : 32, lineHeight: 1.4, color: "#fff" }}>{cap.text}</div>
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
