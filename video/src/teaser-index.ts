/* مدخل التريلر: npx remotion render src/teaser-index.ts Teaser out.mp4 */
import { registerRoot, Composition } from "remotion";
import React from "react";
import { Teaser, TEASER_TOTAL } from "./Teaser";

registerRoot(() => React.createElement(Composition, { id: "Teaser", component: Teaser, durationInFrames: TEASER_TOTAL, fps: 30, width: 1080, height: 1920 }));
