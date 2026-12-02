/* مدخل الوثائقي السينمائي: npx remotion render src/doc-index.ts Doc out.mp4 */
import { registerRoot, Composition } from "remotion";
import React from "react";
import { Doc, DOC_TOTAL } from "./Doc";

registerRoot(() => React.createElement(Composition, { id: "Doc", component: Doc, durationInFrames: DOC_TOTAL, fps: 30, width: 1080, height: 1920 }));
