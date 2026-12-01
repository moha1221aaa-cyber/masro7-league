/* مدخل مستقل لفيديو الشرح: npx remotion render src/explainer-index.ts Explainer out.mp4 */
import { registerRoot } from "remotion";
import { Composition } from "remotion";
import React from "react";
import { Explainer, TOTAL } from "./Explainer";

const Root: React.FC = () =>
  React.createElement(Composition, { id: "Explainer", component: Explainer, durationInFrames: TOTAL, fps: 30, width: 720, height: 1280 });
registerRoot(Root);
