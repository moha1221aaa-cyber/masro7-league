/* مدخل فيديو المواجهة الكاملة: npx remotion render src/matchfull-index.ts MatchFull out.mp4 */
import { registerRoot, Composition } from "remotion";
import React from "react";
import { MatchFull, FULL_FRAMES } from "./MatchFull";

registerRoot(() => React.createElement(Composition, { id: "MatchFull", component: MatchFull, durationInFrames: FULL_FRAMES, fps: 30, width: 720, height: 1280 }));
