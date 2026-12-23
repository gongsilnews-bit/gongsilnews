/** 로고 1 — "가운데" (2026-12-19): 흰 바탕 가운데 로고 그림(없으면 사무소 이름)이 살짝 커지며 나타난다 */
import { easeOut, font, mediaSize, prog } from "../draw";
import { W, H, type Part } from "../types";

const part: Part = {
  id: "logo-center",
  kind: "logo",
  name: "가운데",
  desc: "흰 바탕 가운데 로고가 나타나요",
  sec: 2,
  draw: (g, s, t, dur, c) => {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, W, H);
    const a = easeOut(prog(t, 0.1, 0.8));
    const out = 1 - easeOut(prog(t, dur - 0.4, dur));
    g.globalAlpha = a * out;
    const sc = 0.92 + 0.08 * a;
    const im = c.img(c.data.logo), sz = mediaSize(im);
    if (im && sz.w) {
      const maxW = 700 * sc, maxH = 360 * sc;
      const k = Math.min(maxW / sz.w, maxH / sz.h);
      const w = sz.w * k, h = sz.h * k;
      g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
    } else {
      const name = s.head || c.data.office || "";
      g.fillStyle = c.accent;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = font(Math.round(84 * sc), 800);
      g.fillText(name, W / 2, H / 2);
      g.textAlign = "left";
    }
    g.globalAlpha = 1;
  },
};
export default part;
