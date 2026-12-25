// 뉴스 · 소제목 템플릿 한 벌 그리기 — 바탕(newsTpls) + 글(newsGfx paintLook)
import { paintLook, twL } from "./newsGfx";
import type { TextLook } from "./SubPresets";
import { drawCard, type NewsTpl } from "./newsTpls";

const szOf = (l: TextLook) => Math.max(0.4, Math.min(2.6, (l.size ?? 100) / 100));
/** 글 두 덩이를 그린다. x·y = 왼쪽 위, w = 쓸 수 있는 넓이, k = 배율. 그린 네모 [x, y, w, h] 를 돌려준다 */
export function drawTpl(g: CanvasRenderingContext2D, t: NewsTpl, a: string, lines: string[], la: TextLook, lb: TextLook, x: number, y: number, w: number, k: number): [number, number, number, number] {
  const n = lines.length, lay = t.lay || "in", side = lay === "side" && Boolean(a) && n > 0;
  const P = (t.pad ?? 44) * k, V = (t.v ?? 18) * k, pa = (t.r1.pad ?? 0) * k, pb = (t.r2.box ? t.r2.pad ?? 24 : 0) * k;
  const fitFs = (fs: number, look: TextLook, tx: string[], room: number) => { let f = fs; while (f > 14 * k && Math.max(...tx.map((s) => twL(look, f, 800, s))) > room) f *= 0.96; return f; };
  const wide = (fs: number, look: TextLook, tx: string[]) => (tx.length ? Math.max(...tx.map((s) => twL(look, fs, 800, s))) : 0);
  const fa = a ? fitFs(t.r1.fs * k * szOf(la), la, [a], (side ? w * 0.4 : w - P * 2) - pa * 2) : 0, wa = a ? wide(fa, la, [a]) + pa * 2 : 0;
  const room = (side ? w - wa : w) - P * 2 - pb * 2 - (t.r2.dx || 0) * k;
  const fb = n ? fitFs(t.r2.fs * k * szOf(lb) * (n > 1 ? 0.74 : 1), lb, lines, room) : 0, wb = n ? wide(fb, lb, lines) + pb * 2 : 0;
  const ha = a ? fa * (t.r1.box ? 1.5 : 1.25) : 0, hb = fb * (t.r2.box ? 1.4 : 1.22) * n, gap = a && n ? (t.gap ?? 4) * k : 0;
  const line = (look: TextLook, s: string, fs: number, bx: number, bw: number, cy: number) => {
    const al = look.align || t.align || "left";
    paintLook(g, s, al === "left" ? bx : al === "right" ? bx + bw : bx + bw / 2, cy, fs, 800, look, "#ffffff", al, k);
  };
  /** 상자(있으면)와 글 — [x0, x0+span] 안에서 정렬 */
  const rowA = (x0: number, span: number, yy: number) => {
    const al = la.align || t.align || "left", dx = (t.r1.dx || 0) * k, bx = al === "center" ? x0 + (span - wa) / 2 : al === "right" ? x0 + span - wa - dx : x0 + dx;
    if (t.r1.box) drawCard(g, t.r1.box, bx, yy, wa, ha, k);
    line({ ...la, align: "left" }, a, fa, bx + pa, wa - pa * 2, yy + ha / 2 + fa * 0.03);
  };
  const rowB = (x0: number, span: number, yy: number) => {
    const al = lb.align || t.align || "left", dx = (t.r2.dx || 0) * k, bx = t.r2.box ? (al === "center" ? x0 + (span - wb) / 2 : al === "right" ? x0 + span - wb : x0 + dx) : x0 + dx, bw = t.r2.box ? wb : span - dx;
    if (t.r2.box) drawCard(g, t.r2.box, bx, yy, wb, hb, k);
    lines.forEach((s, i) => line(lb, s, fb, bx + pb, bw - pb * 2, yy + (hb / n) * (i + 0.5) + fb * 0.03));
  };
  if (side) {
    const W = t.fit ? wa + wb + P * 2 : w, H = Math.max(hb + V * 2, fa * 1.5);
    if (t.card) drawCard(g, t.card, x, y, W, H, k);
    if (t.r1.box) drawCard(g, t.r1.box, x, y, wa, H, k);
    line({ ...la, align: "center" }, a, fa, x + pa, wa - pa * 2, y + H / 2 + fa * 0.03);
    rowB(x + wa + P * 0.75, W - wa - P * 1.25, y + (H - hb) / 2);
    return [x, y, W, H];
  }
  if (lay === "out" && n) {
    const W = t.fit ? Math.min(w, Math.max(wb + P * 2, wa + (t.r1.dx || 0) * 2 * k)) : w, cy = a ? y + ha * (1 - (t.lap ?? 0)) : y, H = hb + V * 2;
    if (t.card) drawCard(g, t.card, x, cy, W, H, k);
    rowB(x + P, W - P * 2, cy + V);
    if (a) rowA(x, W, y);
    return [x, y, W, cy + H - y];
  }
  const inner = Math.max(wa, wb + (t.r2.dx || 0) * k), W = t.fit ? inner + P * 2 : w, H = ha + gap + hb + V * 2;
  if (t.card) drawCard(g, t.card, x, y, W, H, k);
  if (a) rowA(x + P, W - P * 2, y + V);
  if (n) rowB(x + P, W - P * 2, y + V + ha + gap);
  return [x, y, W, H];
}
