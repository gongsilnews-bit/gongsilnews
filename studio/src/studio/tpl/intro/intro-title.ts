/** 인트로 1 — "제목 펼치기" (2026-12-19): 흰 바탕에 색 띠가 지나가고 영상 제목·동네가 올라온다 */
import { easeInOut, easeOut, font, prog, wrap } from "../draw";
import { W, H, type Part } from "../types";

const part: Part = {
  id: "intro-title",
  kind: "intro",
  name: "제목 펼치기",
  desc: "색 띠가 지나가고 제목이 올라와요",
  sec: 2.5,
  draw: (g, s, t, dur, c) => {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, W, H);
    // 색 띠 — 왼쪽에서 오른쪽으로 쓸고 지나감
    const sweep = easeInOut(prog(t, 0, 0.9));
    const back = easeInOut(prog(t, 0.6, 1.4));
    g.fillStyle = c.accent;
    g.fillRect(W * back, 0, W * (sweep - back), H);
    const a = easeOut(prog(t, 0.9, 1.6));
    g.globalAlpha = a;
    g.fillStyle = "#1b1d22";
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    g.font = font(96, 800);
    const title = s.head || c.data.title || "";
    const lines = wrap(g, title, 1500, 2);
    const y0 = H / 2 + 30 * (1 - a) - (lines.length - 1) * 56;
    lines.forEach((ln, i) => g.fillText(ln, W / 2, y0 + i * 112));
    const sub = s.line || c.data.address || "";
    if (sub) {
      g.font = font(40, 500);
      g.fillStyle = "#5c6270";
      g.fillText(sub, W / 2, y0 + (lines.length - 1) * 112 + 84);
    }
    g.fillStyle = c.accent;
    g.fillRect(W / 2 - 60 * a, y0 - 120, 120 * a, 8);
    g.textAlign = "left";
    g.globalAlpha = 1;
  },
};
export default part;
