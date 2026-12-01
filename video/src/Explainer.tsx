/* فيديو شرح نظام الفقرات واللعب في بث دوري مسروح: لقطات حقيقية من البث + تعليق صوتي */
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, fontFamily } from "./explainerTheme";
import scenesJson from "./scenes.json";

type Line = { file: string; text: string; at: number; dur: number };
type Scene = { id: string; tag: string; take: string; t: number; w: number; panels: string[][]; lines: Line[]; dur: number };
export const scenes = scenesJson as Scene[];
const FPS = 30;
export const INTRO = 3.5 * FPS;
export const OUTRO = 3 * FPS;
export const sceneFrames = (s: Scene) => Math.ceil(s.dur * FPS);
export const TOTAL = INTRO + scenes.reduce((a, s) => a + sceneFrames(s), 0) + OUTRO;

const SFX: Record<string, [string, number, number][]> = {
  s2: [["sfx/ident.mp3", 0.2, 0.12]],
  s4: [["sfx/buzz.mp3", 0.1, 0.12]],
  s5: [["sfx/correct.mp3", 5.5, 0.1]],
  s7: [["sfx/sx_seg_22.mp3", 0.2, 0.12]],
  s10: [["sfx/sx_seg_22.mp3", 0.1, 0.12]],
  s12: [["sfx/sx_seg_22.mp3", 0.1, 0.12]],
  s15: [["sfx/applause.mp3", 0.5, 0.1]],
};

const Bg: React.FC = () => (
  <AbsoluteFill style={{ background: `radial-gradient(120% 80% at 50% 0%, ${C.blue}55 0%, ${C.deep} 45%, ${C.ink} 100%)` }} />
);

const Phone: React.FC<{ src: string; from: number; rate: number; w: number; label: string }> = ({ src, from, rate, w, label }) => {
  const h = Math.round((w * 1688) / 780);
  return (
    <div style={{ width: w, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
      <div style={{ width: w, height: h, borderRadius: 34, overflow: "hidden", border: `3px solid ${C.gold}`, boxShadow: `0 0 60px ${C.gold}44, 0 20px 60px #000a`, background: "#000" }}>
        <OffthreadVideo src={staticFile(src)} startFrom={Math.round(from * FPS)} playbackRate={rate} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </div>
      <div style={{ fontFamily, fontWeight: 800, fontSize: 26, color: C.gold2, letterSpacing: 0 }}>{label}</div>
    </div>
  );
};

const SceneView: React.FC<{ s: Scene; idx: number }> = ({ s, idx }) => {
  const frame = useCurrentFrame();
  const total = sceneFrames(s);
  const rate = Math.max(0.5, Math.min(1, s.w / s.dur));
  const fade = Math.min(1, frame / 8, (total - frame) / 8);
  const sec = frame / FPS;
  const cur = s.lines.find((l) => sec >= l.at && sec < l.at + l.dur + 0.3) ?? (sec < s.lines[0].at ? s.lines[0] : s.lines[s.lines.length - 1]);
  const two = s.panels.length > 1;
  const pw = two ? 330 : 392;
  const tagIn = interpolate(frame, [0, 10], [-30, 0], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ opacity: fade }}>
      <div style={{ position: "absolute", top: 54, left: 0, right: 0, display: "flex", justifyContent: "center", transform: `translateY(${tagIn}px)` }}>
        <div style={{ fontFamily, fontWeight: 800, fontSize: 36, color: C.ink, background: `linear-gradient(90deg, ${C.gold}, ${C.gold2})`, padding: "10px 34px", borderRadius: 60, boxShadow: `0 8px 30px ${C.gold}55` }}>{s.tag}</div>
      </div>
      <div style={{ position: "absolute", top: 150, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 24, direction: "ltr" }}>
        {s.panels.map((p, i) => (
          <Phone key={i} src={`rec/${s.take}-${p[0]}.mp4`} from={s.t} rate={rate} w={pw} label={p[1]} />
        ))}
      </div>
      <div style={{ position: "absolute", bottom: 56, left: 40, right: 40, minHeight: 150, display: "flex", alignItems: "center", justifyContent: "center", background: "#020617d9", border: `2px solid ${C.blue}`, borderRadius: 28, padding: "20px 30px", direction: "rtl" }}>
        <div key={cur.file} style={{ fontFamily, fontWeight: 700, fontSize: 38, lineHeight: 1.55, color: "#fff", textAlign: "center" }}>{cur.text}</div>
      </div>
      <div style={{ position: "absolute", bottom: 0, left: 0, height: 6, width: `${(100 * (frame / total))}%`, background: C.gold, opacity: 0.0 }} />
      {s.lines.map((l) => (
        <Sequence key={l.file} from={Math.round(l.at * FPS)}>
          <Audio src={staticFile(l.file)} volume={1} />
        </Sequence>
      ))}
      {(SFX[s.id] ?? []).map(([f, at, v], i) => (
        <Sequence key={i} from={Math.round(at * FPS)}>
          <Audio src={staticFile(f)} volume={v} />
        </Sequence>
      ))}
      <div style={{ position: "absolute", top: 60, right: 30, fontFamily, fontWeight: 800, fontSize: 24, color: C.gold2, opacity: 0.7 }}>{idx + 1}/{scenes.length}</div>
    </AbsoluteFill>
  );
};

const Title: React.FC<{ big: string; small: string }> = ({ big, small }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const o = Math.min(1, frame / 12, (durationInFrames - frame) / 12);
  const sc = interpolate(frame, [0, 20], [0.9, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: o, direction: "rtl" }}>
      <Img src={staticFile("logo.png")} style={{ width: 240, height: 240, borderRadius: 48, transform: `scale(${sc})`, boxShadow: `0 0 90px ${C.gold}55` }} />
      <div style={{ fontFamily, fontWeight: 800, fontSize: 66, color: "#fff", marginTop: 44, textAlign: "center" }}>{big}</div>
      <div style={{ fontFamily, fontWeight: 700, fontSize: 38, color: C.gold, marginTop: 16, textAlign: "center" }}>{small}</div>
    </AbsoluteFill>
  );
};

export const Explainer: React.FC = () => {
  let at = INTRO;
  return (
    <AbsoluteFill style={{ backgroundColor: C.ink }}>
      <Bg />
      <Sequence durationInFrames={INTRO}>
        <Title big="كيف تلعب في بث دوري مسروح" small="نظام الفقرات واللعب، من داخل البث" />
        <Audio src={staticFile("sfx/riser.mp3")} volume={0.2} />
      </Sequence>
      {scenes.map((s, i) => {
        const from = at;
        at += sceneFrames(s);
        return (
          <Sequence key={s.id} from={from} durationInFrames={sceneFrames(s)}>
            <SceneView s={s} idx={i} />
          </Sequence>
        );
      })}
      <Sequence from={at} durationInFrames={OUTRO}>
        <Title big="دوري مسروح" small="الأسرع على الجرس يجاوب" />
      </Sequence>
    </AbsoluteFill>
  );
};
