/* مدخل الوثائقي الافتتاحي: npx remotion render src/promo-index.ts Promo out.mp4 */
import { registerRoot, Composition } from "remotion";
import React from "react";
import { Promo, PROMO_TOTAL } from "./Promo";

registerRoot(() => React.createElement(Composition, { id: "Promo", component: Promo, durationInFrames: PROMO_TOTAL, fps: 30, width: 1080, height: 1920 }));
