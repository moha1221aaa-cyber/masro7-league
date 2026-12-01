/* نفس ألوان theme.ts بس بدون تحميل الخط من قوقل (الريندر هنا ما يوصل له): الخط من public/fonts */
import { delayRender, continueRender, staticFile } from "remotion";

export const C = { navy: "#030a24", blue: "#1e40af", deep: "#0b1638", gold: "#facc15", gold2: "#fde68a", ink: "#020617" };
export const fontFamily = "TajawalLocal, 'DejaVu Sans', sans-serif";
const h = delayRender("font");
Promise.all([700, 800].map((w) =>
  new FontFace("TajawalLocal", `url(${staticFile(`fonts/tajawal-arabic-${w}-normal.woff2`)})`, { weight: String(w) }).load().then((f) => document.fonts.add(f)),
)).catch(() => {}).finally(() => continueRender(h));
