// 뉴스 · 소제목 템플릿 (2026-12-25 사장님 "다양한 템플릿을 만들어주기 바람")
//  한 벌 = 윗글(이름표·윗줄) + 아랫글(하단 자막·아랫줄) + 바탕. 여기는 모양 표와 바탕 그리기만 — 글까지 그리는 곳은 newsTplDraw
import type { TextLook } from "./SubPresets";

type G = CanvasRenderingContext2D;
/** 색 하나 또는 왼→오른쪽 색 바뀜 (#rrggbbaa 투명도 가능) */
type Fill = string | [string, string];
export type Card = {
  shape?: "rect" | "round" | "pill" | "slant" | "skew" | "ribbon" | "brush" | "ticket";
  fill?: Fill;
  /** 위→아래로 색 바뀜 */
  down?: boolean;
  r?: number;
  line?: string;
  lw?: number;
  dash?: boolean;
  shadow?: boolean;
  /** 뒤에 어긋나게 깔리는 판 */
  off?: string;
  glow?: string;
  bar?: { at: "left" | "right" | "top" | "bottom" | "both"; c: string; w: number };
  /** 네 귀퉁이 꺾쇠 */
  corner?: string;
};
type Row = { fs: number; look: TextLook; box?: Card; /** 상자 안 좌우 여백 */ pad?: number; /** 옆으로 밀기 */ dx?: number };
export type NewsTpl = {
  id: string;
  label: string;
  group: string;
  part: "name" | "top";
  /** in = 바탕 안에 두 줄 · out = 윗글이 바탕 위에 따로 · side = 윗글이 왼쪽 칸 */
  lay?: "in" | "out" | "side";
  /** 화면 폭 끝까지 */
  full?: boolean;
  /** 글 넓이에 맞춤 */
  fit?: boolean;
  align?: "left" | "center";
  pad?: number;
  v?: number;
  gap?: number;
  /** out — 바탕에 겹치는 만큼 (0~1) */
  lap?: number;
  card?: Card;
  r1: Row;
  r2: Row;
  /** 처음 넣는 글 */
  a?: string;
};
const W = "#FFFFFF", K = "#111111", R = "#E0231C", Y = "#FFD60A", N = "#12295A", B = "#1F5BD8";
const name = (id: string, label: string, group: string, o: Omit<NewsTpl, "id" | "label" | "group" | "part">): NewsTpl => ({ id, label, group, part: "name", ...o });
const top = (id: string, label: string, group: string, o: Omit<NewsTpl, "id" | "label" | "group" | "part">): NewsTpl => ({ id, label, group, part: "top", ...o });
const body = (color: string, look: TextLook = {}, fs = 84): Row => ({ fs, look: { color, ...look } });

export const NEWS_TPLS: NewsTpl[] = [
  /* ── 뉴스 (이름표 + 하단 자막) ── */
  name("flash-red", "속보 빨강", "속보", { lay: "side", a: "속보", card: { fill: "#0E0E12F2" }, r1: { fs: 74, look: { color: W }, box: { fill: R }, pad: 38 }, r2: body(W) }),
  name("flash-yellow", "속보 노랑", "속보", { lay: "side", a: "속보", card: { fill: "#0E0E12F2" }, r1: { fs: 74, look: { color: K }, box: { fill: Y }, pad: 38 }, r2: body(Y) }),
  name("flash-white", "속보 흰 띠", "속보", { lay: "side", a: "속보", card: { fill: W }, r1: { fs: 74, look: { color: W }, box: { shape: "slant", fill: R }, pad: 46 }, r2: body(K) }),
  name("live", "현장 연결", "속보", { lay: "out", lap: 0, a: "현장", card: { fill: ["#7A0D0D", "#C3231C"], bar: { at: "top", c: W, w: 6 } }, r1: { fs: 51, look: { color: "#7A0D0D" }, box: { fill: W }, pad: 28 }, r2: body(W) }),
  name("desk-blue", "앵커 파랑", "속보", { lay: "out", card: { shape: "slant", fill: ["#0B2E7A", "#2C6BE8"], bar: { at: "bottom", c: "#8FC1FF", w: 7 } }, r1: { fs: 51, look: { color: N }, box: { shape: "slant", fill: W }, pad: 34 }, r2: body(W) }),
  name("desk-line", "양쪽 줄", "속보", { full: true, align: "center", card: { fill: "#0B1A3AEB", bar: { at: "both", c: "#4F8DFF", w: 7 } }, r1: { fs: 47, look: { color: "#8FC1FF" } }, r2: body(W, {}, 80) }),
  name("bar-red", "빨강 세로줄", "심플", { card: { fill: ["#000000D9", "#00000000"], bar: { at: "left", c: R, w: 14 } }, r1: { fs: 49, look: { color: "#FF6B62" } }, r2: body(W) }),
  name("bar-sky", "하늘 세로줄", "심플", { card: { fill: W, shadow: true, bar: { at: "left", c: B, w: 16 } }, r1: { fs: 49, look: { color: B } }, r2: body(K) }),
  name("under", "밑줄만", "심플", { fit: true, pad: 6, v: 12, card: { bar: { at: "bottom", c: R, w: 10 } }, r1: { fs: 51, look: { color: W, outline: "#000000", outlineWidth: 4 } }, r2: body(W, { outline: "#000000", outlineWidth: 5 }) }),
  name("glass", "반투명 둥근", "심플", { card: { shape: "round", fill: "#FFFFFF33", line: "#FFFFFF99", lw: 3 }, r1: { fs: 47, look: { color: W, shadow: 0.05 } }, r2: body(W, { shadow: 0.05 }) }),
  name("corner", "꺾쇠", "심플", { fit: true, align: "center", pad: 60, v: 28, card: { fill: "#00000099", corner: W }, r1: { fs: 47, look: { color: "#FFE9A8" } }, r2: body(W, {}, 78) }),
  name("serif", "명조 다큐", "심플", { full: true, align: "center", card: { fill: ["#000000B3", "#000000B3"], bar: { at: "both", c: "#C9A45C", w: 3 } }, r1: { fs: 45, look: { color: "#E2C383", font: "NanumMyeongjo" } }, r2: body(W, { font: "NanumMyeongjo" }, 78) }),
  name("card-white", "흰 카드", "부동산", { lay: "out", lap: 0.5, card: { shape: "round", fill: W, shadow: true }, v: 34, r1: { fs: 47, look: { color: W }, box: { shape: "pill", fill: B }, pad: 30, dx: 36 }, r2: body(K, {}, 80) }),
  name("card-green", "초록 카드", "부동산", { lay: "out", lap: 0.5, v: 34, card: { shape: "round", fill: ["#0B6B3A", "#14A35A"], shadow: true }, r1: { fs: 47, look: { color: "#0B6B3A" }, box: { shape: "pill", fill: "#FFF176" }, pad: 30, dx: 36 }, r2: body(W, {}, 80) }),
  name("card-gold", "남색 금띠", "부동산", { card: { shape: "round", r: 12, fill: ["#0A1A3C", "#1B3468"], line: "#D8B25E", lw: 5 }, r1: { fs: 49, look: { color: "#F0CC79" } }, r2: body(W) }),
  name("ticket", "안내 딱지", "부동산", { lay: "side", a: "안내", card: { shape: "ticket", fill: "#FFF8E7" }, r1: { fs: 60, look: { color: "#C2410C" }, pad: 50 }, r2: body("#3B2A1A", {}, 78) }),
  name("orange", "주황 두 칸", "부동산", { lay: "side", card: { shape: "round", r: 20, fill: "#FFFFFF", shadow: true }, r1: { fs: 58, look: { color: W }, box: { shape: "round", r: 20, fill: ["#FF7A00", "#FF9E2C"] }, pad: 36 }, r2: body(K, {}, 78) }),
  name("retro", "어긋난 노랑", "예능", { lay: "out", lap: 0.4, v: 30, card: { fill: Y, line: K, lw: 6, off: K }, r1: { fs: 51, look: { color: Y, font: "Black Han Sans" }, box: { fill: K }, pad: 26, dx: 24 }, r2: body(K, { font: "Black Han Sans" }, 88) }),
  name("pop", "분홍 알약", "예능", { lay: "out", lap: 0.45, align: "center", v: 32, card: { shape: "pill", fill: ["#FF4F9A", "#FF8A5C"], line: W, lw: 8 }, r1: { fs: 51, look: { color: "#FF3E8A", font: "Jua" }, box: { shape: "pill", fill: W }, pad: 30 }, r2: body(W, { font: "Jua" }, 86) }),
  name("purple", "보라 물결", "예능", { card: { shape: "skew", fill: ["#5B21B6", "#C026D3"] }, pad: 70, r1: { fs: 51, look: { color: "#F5D0FE" } }, r2: body(W, { font: "GmarketSans" }, 80) }),
  name("neon", "네온", "예능", { align: "center", v: 26, card: { shape: "round", fill: "#05060FE6", line: "#22E6FF", lw: 5, glow: "#22E6FF" }, r1: { fs: 49, look: { color: "#FF5FD2" } }, r2: body("#D9FBFF", { glow: "#22E6FF", glowSize: 0.5 }, 80) }),
  name("marker", "형광펜", "예능", { fit: true, lay: "out", lap: 0.1, card: { shape: "brush", fill: "#FFF04D" }, r1: { fs: 51, look: { color: W, outline: "#000000", outlineWidth: 5 }, pad: 6 }, r2: body(K, { font: "Do Hyeon" }, 88) }),
  name("ribbon", "빨강 리본", "예능", { align: "center", pad: 110, lay: "out", lap: 0, v: 14, card: { shape: "ribbon", fill: "#D81F3A" }, r1: { fs: 51, look: { color: W, outline: "#8E0F22", outlineWidth: 6 } }, r2: body(W, { font: "Black Han Sans" }, 84) }),

  /* ── 소제목 (윗줄 + 아랫줄) ── */
  top("h-red-bar", "빨강 세로줄", "뉴스", { fit: true, card: { fill: "#0E0E12E6", bar: { at: "left", c: R, w: 12 } }, r1: { fs: 42, look: { color: "#FF8078" } }, r2: { fs: 56, look: { color: W } } }),
  top("h-white-bar", "흰 카드 파랑줄", "뉴스", { fit: true, card: { fill: W, shadow: true, bar: { at: "left", c: B, w: 14 } }, r1: { fs: 40, look: { color: B } }, r2: { fs: 56, look: { color: K } } }),
  top("h-stairs", "두 칸 계단", "뉴스", { fit: true, gap: 0, pad: 0, v: 0, r1: { fs: 44, look: { color: W }, box: { fill: R }, pad: 26 }, r2: { fs: 54, look: { color: W }, box: { fill: "#15151AF2" }, pad: 26 } }),
  top("h-stairs-navy", "남색·노랑 계단", "뉴스", { fit: true, gap: 0, pad: 0, v: 0, r1: { fs: 44, look: { color: Y }, box: { fill: N }, pad: 26 }, r2: { fs: 54, look: { color: K }, box: { fill: Y }, pad: 26 } }),
  top("h-slant", "사선 두 칸", "뉴스", { fit: true, gap: 6, pad: 0, v: 0, r1: { fs: 44, look: { color: W }, box: { shape: "skew", fill: ["#0B2E7A", "#2C6BE8"] }, pad: 44 }, r2: { fs: 52, look: { color: K }, box: { shape: "skew", fill: W }, pad: 44, dx: 30 } }),
  top("h-live", "작은 딱지", "뉴스", { fit: true, gap: 8, pad: 0, v: 0, a: "오늘의 이슈", r1: { fs: 32, look: { color: W }, box: { shape: "round", r: 8, fill: R }, pad: 18 }, r2: { fs: 60, look: { color: W, outline: "#000000", outlineWidth: 5 } } }),
  top("h-full-dark", "검정 머리띠", "쇼츠", { full: true, align: "center", v: 26, card: { fill: "#0B0B0F" }, r1: { fs: 50, look: { color: W } }, r2: { fs: 60, look: { color: Y } } }),
  top("h-full-white", "흰 머리띠", "쇼츠", { full: true, align: "center", v: 26, card: { fill: W }, r1: { fs: 50, look: { color: K } }, r2: { fs: 60, look: { color: R } } }),
  top("h-full-navy", "남색 머리띠", "쇼츠", { full: true, align: "center", v: 26, card: { fill: ["#0A1A3C", "#1B3E86"], bar: { at: "bottom", c: Y, w: 8 } }, r1: { fs: 50, look: { color: "#CFE0FF" } }, r2: { fs: 60, look: { color: W } } }),
  top("h-big-yellow", "큰 노랑 글씨", "쇼츠", { fit: true, align: "center", pad: 10, v: 8, r1: { fs: 54, look: { color: W, outline: "#000000", outlineWidth: 7, font: "Black Han Sans" } }, r2: { fs: 72, look: { color: Y, outline: "#000000", outlineWidth: 8, font: "Black Han Sans" } } }),
  top("h-big-red", "큰 흰·빨강 글씨", "쇼츠", { fit: true, align: "center", pad: 10, v: 8, r1: { fs: 54, look: { color: K, outline: W, outlineWidth: 7, font: "GmarketSans" } }, r2: { fs: 70, look: { color: R, outline: W, outlineWidth: 8, font: "GmarketSans" } } }),
  top("h-mark", "형광펜 강조", "쇼츠", { fit: true, gap: 6, pad: 0, v: 0, r1: { fs: 50, look: { color: W, outline: "#000000", outlineWidth: 6 } }, r2: { fs: 60, look: { color: K, font: "Do Hyeon" }, box: { shape: "brush", fill: "#FFF04D" }, pad: 24 } }),
  top("h-green", "초록 안내", "부동산", { fit: true, gap: 0, pad: 0, v: 0, r1: { fs: 42, look: { color: W }, box: { shape: "round", r: 10, fill: ["#0B6B3A", "#14A35A"] }, pad: 26 }, r2: { fs: 54, look: { color: "#0B4D2B" }, box: { shape: "round", r: 10, fill: W, shadow: true }, pad: 26 } }),
  top("h-gold", "남색 금테", "부동산", { fit: true, align: "center", pad: 54, v: 26, card: { shape: "round", r: 12, fill: ["#0A1A3C", "#1B3468"], line: "#D8B25E", lw: 4 }, r1: { fs: 38, look: { color: "#F0CC79" } }, r2: { fs: 56, look: { color: W } } }),
  top("h-card", "흰 둥근 카드", "부동산", { fit: true, align: "center", pad: 50, v: 26, card: { shape: "round", fill: W, shadow: true }, r1: { fs: 38, look: { color: "#FF7A00" } }, r2: { fs: 56, look: { color: K } } }),
  top("h-pill", "알약 이름표", "부동산", { fit: true, align: "center", lay: "out", lap: 0.5, pad: 50, v: 34, card: { shape: "round", fill: "#FFFFFFF2", shadow: true }, r1: { fs: 36, look: { color: W }, box: { shape: "pill", fill: B }, pad: 28 }, r2: { fs: 58, look: { color: N } } }),
  top("h-serif", "명조 금줄", "심플", { fit: true, align: "center", pad: 40, v: 22, card: { fill: "#00000080", bar: { at: "both", c: "#C9A45C", w: 3 } }, r1: { fs: 36, look: { color: "#E2C383", font: "NanumMyeongjo" } }, r2: { fs: 54, look: { color: W, font: "NanumMyeongjo" } } }),
  top("h-corner", "꺾쇠", "심플", { fit: true, align: "center", pad: 50, v: 26, card: { fill: "#00000073", corner: W }, r1: { fs: 36, look: { color: "#FFE9A8" } }, r2: { fs: 56, look: { color: W } } }),
  top("h-glass", "반투명", "심플", { fit: true, pad: 40, v: 22, card: { shape: "round", fill: "#FFFFFF33", line: "#FFFFFF99", lw: 3 }, r1: { fs: 38, look: { color: W, shadow: 0.05 } }, r2: { fs: 56, look: { color: W, shadow: 0.05 } } }),
  top("h-under", "밑줄", "심플", { fit: true, pad: 6, v: 12, card: { bar: { at: "bottom", c: Y, w: 9 } }, r1: { fs: 42, look: { color: W, outline: "#000000", outlineWidth: 4 } }, r2: { fs: 60, look: { color: W, outline: "#000000", outlineWidth: 5 } } }),
  top("h-retro", "어긋난 노랑", "예능", { fit: true, pad: 40, v: 20, card: { fill: Y, line: K, lw: 6, off: K }, r1: { fs: 40, look: { color: R, font: "Black Han Sans" } }, r2: { fs: 62, look: { color: K, font: "Black Han Sans" } } }),
  top("h-pop", "분홍 톡톡", "예능", { fit: true, align: "center", lay: "out", lap: 0.45, pad: 60, v: 32, card: { shape: "pill", fill: ["#FF4F9A", "#FF8A5C"], line: W, lw: 7 }, r1: { fs: 38, look: { color: "#FF3E8A", font: "Jua" }, box: { shape: "pill", fill: W }, pad: 28 }, r2: { fs: 60, look: { color: W, font: "Jua" } } }),
  top("h-neon", "네온", "예능", { fit: true, align: "center", pad: 54, v: 26, card: { shape: "round", fill: "#05060FE6", line: "#22E6FF", lw: 4, glow: "#22E6FF" }, r1: { fs: 38, look: { color: "#FF5FD2" } }, r2: { fs: 58, look: { color: "#D9FBFF", glow: "#22E6FF", glowSize: 0.5 } } }),
  top("h-ribbon", "빨강 리본", "예능", { fit: true, align: "center", lay: "out", lap: 0, pad: 90, v: 12, card: { shape: "ribbon", fill: "#D81F3A" }, r1: { fs: 46, look: { color: W, outline: "#8E0F22", outlineWidth: 6 } }, r2: { fs: 58, look: { color: W, font: "Black Han Sans" } } }),
];
export const tplOf = (id?: string) => (id ? NEWS_TPLS.find((t) => t.id === id) : undefined);
/** 캡션·글자 뒤에 깔 수 있는 바탕 — 띠 이름 "t:아이디" */
export const BAND_TPLS = NEWS_TPLS.filter((t) => t.part === "name" && t.card?.fill && !t.card.off && !t.card.glow && !t.card.shadow && t.card.shape !== "ribbon");
export const bandTpl = (b?: string) => (b?.startsWith("t:") ? tplOf(b.slice(2)) : undefined);
export const lightTpl = (b?: string) => { const c = bandTpl(b)?.r2.look.color; return Boolean(c && /^#[0-5]/.test(c)); };

const dark = (hex: string, t: number) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
function path(g: G, c: Card, x: number, y: number, w: number, h: number, u: number) {
  g.beginPath();
  const pts = (a: number[][]) => { a.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath(); };
  const sl = Math.min(h * 0.45, w * 0.15);
  if (c.shape === "round") g.roundRect(x, y, w, h, Math.min((c.r ?? 28) * u, h / 2));
  else if (c.shape === "pill") g.roundRect(x, y, w, h, h / 2);
  else if (c.shape === "slant") pts([[x, y], [x + w - sl, y], [x + w, y + h], [x, y + h]]);
  else if (c.shape === "skew") pts([[x + sl * 0.6, y], [x + w, y], [x + w - sl * 0.6, y + h], [x, y + h]]);
  else if (c.shape === "ticket") {
    const r = Math.min(h * 0.16, 20 * u);
    g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h / 2 - r); g.arc(x + w, y + h / 2, r, -Math.PI / 2, Math.PI / 2, true); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.lineTo(x, y + h / 2 + r); g.arc(x, y + h / 2, r, Math.PI / 2, -Math.PI / 2, true); g.closePath();
  } else if (c.shape === "brush") {
    const j = (i: number) => (((i * 7919) % 13) / 13 - 0.5) * h * 0.07, n = 14;
    const a: number[][] = [];
    for (let i = 0; i <= n; i++) a.push([x + (w * i) / n, y + h * 0.12 + j(i + 1)]);
    a.push([x + w + h * 0.1, y + h * 0.45], [x + w - h * 0.05, y + h * 0.7]);
    for (let i = n; i >= 0; i--) a.push([x + (w * i) / n, y + h * 0.95 + j(i + 31)]);
    a.push([x - h * 0.08, y + h * 0.6], [x + h * 0.03, y + h * 0.35]);
    pts(a);
  } else g.rect(x, y, w, h);
}
/** 바탕 하나 — u = 크기 배율(선·모서리·그림자) */
export function drawCard(g: G, c: Card, x: number, y: number, w: number, h: number, u: number) {
  if (w <= 0 || h <= 0) return;
  g.save();
  if (c.shape === "ribbon") {
    const f = String(Array.isArray(c.fill) ? c.fill[0] : c.fill || "#D81F3A"), t = Math.min(h * 0.7, w * 0.09), d = h * 0.2;
    for (const s of [0, 1]) {
      const X = (v: number) => (s ? x + w - v : x + v);
      const tail = (a: number[][], col: string) => { g.fillStyle = col; g.beginPath(); a.forEach(([px, py], i) => (i ? g.lineTo(X(px), py) : g.moveTo(X(px), py))); g.closePath(); g.fill(); };
      tail([[0, y + d], [t * 1.35, y + d], [t * 1.35, y + h + d], [0, y + h + d], [t * 0.45, y + h / 2 + d]], dark(f, 0.78));
      tail([[t, y + h], [t * 1.35, y + h], [t * 1.35, y + h + d]], dark(f, 0.45));
    }
    g.fillStyle = f; g.fillRect(x + t, y, w - t * 2, h);
    g.restore();
    return;
  }
  if (c.off) { g.fillStyle = c.off; g.save(); g.translate(12 * u, 12 * u); path(g, c, x, y, w, h, u); g.fill(); g.restore(); }
  if (c.fill) {
    if (Array.isArray(c.fill)) { const gr = c.down ? g.createLinearGradient(0, y, 0, y + h) : g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, c.fill[0]); gr.addColorStop(1, c.fill[1]); g.fillStyle = gr; } else g.fillStyle = c.fill;
    if (c.shadow) { g.shadowColor = "rgba(0,0,0,0.35)"; g.shadowBlur = 18 * u; g.shadowOffsetY = 6 * u; }
    path(g, c, x, y, w, h, u); g.fill();
    g.shadowColor = "transparent"; g.shadowBlur = 0; g.shadowOffsetY = 0;
  }
  if (c.line) {
    const lw = (c.lw ?? 4) * u;
    g.strokeStyle = c.line; g.lineWidth = lw;
    path(g, c, x + lw / 2, y + lw / 2, w - lw, h - lw, u);
    if (c.glow) { g.shadowColor = c.glow; g.shadowBlur = 22 * u; g.stroke(); g.stroke(); }
    g.stroke();
    g.shadowColor = "transparent"; g.shadowBlur = 0;
  }
  if (c.bar) {
    const { at, c: col, w: bw0 } = c.bar, bw = bw0 * u;
    g.save();
    if (c.fill) { path(g, c, x, y, w, h, u); g.clip(); }
    g.fillStyle = col;
    if (at === "left") g.fillRect(x, y, bw, h);
    if (at === "right") g.fillRect(x + w - bw, y, bw, h);
    if (at === "top" || at === "both") g.fillRect(x, y, w, bw);
    if (at === "bottom" || at === "both") g.fillRect(x, y + h - bw, w, bw);
    g.restore();
  }
  if (c.corner) {
    const q = Math.min(h * 0.28, 44 * u), i = 8 * u;
    g.strokeStyle = c.corner; g.lineWidth = 6 * u;
    for (const [cx, cy, sx, sy] of [[x + i, y + i, 1, 1], [x + w - i, y + i, -1, 1], [x + i, y + h - i, 1, -1], [x + w - i, y + h - i, -1, -1]]) { g.beginPath(); g.moveTo(cx + q * sx, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + q * sy); g.stroke(); }
  }
  g.restore();
}
