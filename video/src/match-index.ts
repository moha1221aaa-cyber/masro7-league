/* مدخل فيديو المواجهة: npx remotion render src/match-index.ts Match out.mp4 */
import { registerRoot, Composition } from "remotion";
import React from "react";
import { Match, TOTAL } from "./Match";

registerRoot(() => React.createElement(Composition, { id: "Match", component: Match, durationInFrames: TOTAL, fps: 30, width: 720, height: 1280 }));
