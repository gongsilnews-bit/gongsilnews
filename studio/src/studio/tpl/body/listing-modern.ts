/**
 * 공실 영상 틀 — "럭셔리 화이트" (2026-12-19 사장님 "원래 영상과 똑같이, 사진이 다르니까")
 * 참고: 다운로드\LUXURY.mp4 — 배치·색·움직임을 그 영상 수치대로 (1920×1080 기준으로 잰 값).
 *  원본의 사진·로고 그림·사람 사진은 쓰지 않음 — 그 자리는 회원 사진·로고·사무소 정보.
 * 틀 하나 = 영상 한 편: 표지 → 매물 정보 → 방 사진(장면마다 사진 1~2장, 배치 5가지 번갈아) → 가격 → 끝(연락처)
 *  색: 청록 #305F66 · 노랑 #F8C328 · 흰 바탕. 아래 막대(문의·로고·위치)에 노란 블록이 장면마다 왼쪽·오른쪽을 오감.
 */
import { cover, easeInOut, easeOut, font, mediaSize, prog, roundRect, wrap } from "../draw";
import { W, H, type BodyTpl, type DrawCtx, type Media, type TplScene } from "../types";

const TEAL = "#305f66";
const YEL = "#f8c328";
const GREY = "#5f6b6e";
const BAR_Y = 948; // 아래 막대 위쪽 (막대 높이 132)

const enter = (t: number, a: number, len = 0.8) => easeInOut(prog(t, a, a + len));
/** 장면 끝에서 빠져나감 (0 → 1) */
const leave = (t: number, dur: number, lag = 0) => easeInOut(prog(t, dur - 0.8 + lag, dur - 0.2 + lag));
/** 한 자씩 써짐 — 참고 영상처럼 끝 글자는 흐리게 나타남 */
function typed(g: CanvasRenderingContext2D, s: string, x: number, y: number, t: number, a: number, len = 0.7) {
  const ch = Array.from(s);
  const k = prog(t, a, a + len) * ch.length;
  if (k <= 0) return;
  const n = Math.floor(k);
  const head = ch.slice(0, n).join("");
  g.fillText(head, x, y);
  if (n < ch.length) {
    const w = g.measureText(head).width;
    const keep = g.globalAlpha;
    g.globalAlpha = keep * (k - n);
    const al = g.textAlign;
    g.textAlign = "left";
    g.fillText(ch[n], al === "center" ? x - g.measureText(s).width / 2 + w : x + w, y);
    g.textAlign = al;
    g.globalAlpha = keep;
  }
}

/** 사진이 한쪽에서 펼쳐지며 드러남 + 천천히 확대·이동. r — 모서리 둥글기 */
function wipe(g: CanvasRenderingContext2D, im: Media | null, x: number, y: number, w: number, h: number, k: number, dir: "l" | "r" | "u" | "d", t: number, dur: number, pan = 0, r = 0) {
  if (k <= 0) return;
  g.save();
  g.beginPath();
  if (dir === "l") g.rect(x, y, w * k, h);
  else if (dir === "r") g.rect(x + w * (1 - k), y, w * k, h);
  else if (dir === "d") g.rect(x, y, w, h * k);
  else g.rect(x, y + h * (1 - k), w, h * k);
  g.clip();
  if (r) { roundRect(g, x, y, w, h, r); g.clip(); }
  const m = prog(t, 0, dur);
  cover(g, im, x, y, w, h, 1.12 - 0.08 * m, pan * (m * 2 - 1), 0, "#e9ecee");
  g.restore();
}
/** 사진 1~2장 — 두 번째 사진은 장면 가운데쯤 오른쪽에서 밀려 들어옴 */
function photos(g: CanvasRenderingContext2D, s: TplScene, c: DrawCtx, x: number, y: number, w: number, h: number, k: number, dir: "l" | "r" | "u" | "d", t: number, dur: number, r = 0) {
  wipe(g, c.img(s.media), x, y, w, h, k, dir, t, dur, 0.5, r);
  if (s.media2 === undefined) return;
  const half = dur / 2 - 0.3;
  const k2 = enter(t, half, 0.7) * k;
  wipe(g, c.img(s.media2), x, y, w, h, k2, "r", t - half, dur - half, -0.5, r);
}
/** 흰 카드 (그림자) — k 만큼 가로로 펼쳐지고, 안의 글은 카드와 같이 열리고 닫힌다 */
function card(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, k: number, fromRight: boolean, inner: () => void) {
  if (k <= 0) return;
  const cw = w * k, cx = fromRight ? x + w - cw : x;
  g.save();
  g.shadowColor = "rgba(20,40,45,0.12)";
  g.shadowBlur = 44;
  g.shadowOffsetY = 10;
  g.fillStyle = "#fff";
  g.fillRect(cx, y, cw, h);
  g.restore();
  g.save();
  g.beginPath();
  g.rect(cx, y, cw, h);
  g.clip();
  inner();
  g.restore();
}
/** 노란 동그라미 화살표 (가는 선) */
function dot(g: CanvasRenderingContext2D, cx: number, cy: number, k: number, left = false) {
  if (k <= 0) return;
  const r = 70 * easeOut(k);
  g.save();
  g.fillStyle = YEL;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#fff";
  g.lineWidth = 3.5;
  g.lineCap = "round";
  const s = r / 70, d = left ? -1 : 1;
  g.beginPath();
  g.moveTo(cx - 22 * s * d, cy);
  g.lineTo(cx + 22 * s * d, cy);
  g.moveTo(cx + 14 * s * d, cy - 7 * s);
  g.lineTo(cx + 22 * s * d, cy);
  g.lineTo(cx + 14 * s * d, cy + 7 * s);
  g.stroke();
  g.restore();
}
/** 로고 그림(없으면 사무소 이름) */
function logo(g: CanvasRenderingContext2D, c: DrawCtx, x: number, y: number, h: number, align: "left" | "center", color = TEAL) {
  const im = c.img(c.data.logo), sz = mediaSize(im);
  if (im && sz.w) {
    const w = (sz.w / sz.h) * h;
    g.drawImage(im, align === "center" ? x - w / 2 : x, y - h / 2, w, h);
    return;
  }
  if (!c.data.office) return;
  g.fillStyle = color;
  g.font = font(Math.round(h * 0.42), 700);
  g.textAlign = align;
  g.textBaseline = "middle";
  g.fillText(c.data.office, x, y);
  g.textAlign = "left";
}
/** 아래 막대 — 왼쪽 문의 · 가운데 로고 · 오른쪽 위치. 노란 블록이 한쪽에서 들어오고, 그 위 글은 흰색 */
function bar(g: CanvasRenderingContext2D, c: DrawCtx, t: number, dur: number, side: "l" | "r") {
  const d = c.data;
  const k = enter(t, 0.1, 0.7) * (1 - leave(t, dur, 0.1));
  const bw = 698 * k;
  g.fillStyle = YEL;
  if (side === "l") g.fillRect(0, BAR_Y, bw, H - BAR_Y);
  else g.fillRect(W - bw, BAR_Y, bw, H - BAR_Y);
  const cy = BAR_Y + (H - BAR_Y) / 2;
  const a = enter(t, 0.4, 0.5) * (1 - leave(t, dur));
  g.save();
  g.globalAlpha *= a;
  g.textBaseline = "middle";
  if (d.phone) {
    g.font = font(28, 700);
    g.fillStyle = side === "l" ? "#fff" : TEAL;
    g.fillText(`방문 예약 문의  ${d.phone}`, 88, cy);
  }
  logo(g, c, W / 2, cy, 56, "center");
  if (d.address) {
    g.font = font(28, 500);
    g.fillStyle = side === "r" ? "#fff" : TEAL;
    g.textAlign = "right";
    g.fillText(d.address, W - 128, cy);
    g.textAlign = "left";
  }
  g.restore();
}
/** 글 크기를 줄여 가며 maxLines 줄 안에 맞춤 */
function fit(g: CanvasRenderingContext2D, text: string, maxW: number, size: number, min: number, weight: number, maxLines: number) {
  let sz = size;
  for (; sz > min; sz -= 4) {
    g.font = font(sz, weight);
    if (wrap(g, text, maxW, 99).length <= maxLines) break;
  }
  g.font = font(sz, weight);
  return { size: sz, lines: wrap(g, text, maxW, maxLines) };
}
function para(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, lines: number, t: number, a: number, align: CanvasTextAlign = "left") {
  if (!text) return 0;
  g.font = font(size, 400);
  g.fillStyle = GREY;
  g.textBaseline = "alphabetic";
  g.textAlign = align;
  const ls = wrap(g, text, maxW, lines);
  ls.forEach((ln, i) => typed(g, ln, x, y + i * size * 1.3, t, a + i * 0.1, 0.5));
  g.textAlign = "left";
  return ls.length;
}

/* ── 장면들 ── */

function drawCover(g: CanvasRenderingContext2D, s: TplScene, t: number, dur: number, c: DrawCtx) {
  const d = c.data, o = leave(t, dur);
  // 청록 블록 (오른쪽, 위아래 꽉)
  const bk = enter(t, 0, 0.8) * (1 - leave(t, dur, 0.1));
  g.fillStyle = TEAL;
  g.fillRect(W - 698 * bk, 0, 698 * bk, H);
  // 큰 사진
  photos(g, s, c, 522, 0, 1300, 940, enter(t, 0.15, 0.9) * (1 - leave(t, dur, 0.05)), "d", t, dur);
  // 흰 카드 + 두 줄 제목 (첫 줄 노랑, 둘째 줄 청록)
  const ck = enter(t, 0.5, 0.6) * (1 - leave(t, dur, -0.1));
  card(g, 96, 326, 796, 498, ck, false, () => {
    const { size, lines } = fit(g, s.head || d.title || "", 560, 120, 64, 700, 2);
    g.textBaseline = "alphabetic";
    const top = 575 - (lines.length - 1) * size * 0.5;
    lines.forEach((ln, i) => { g.fillStyle = i === 0 && lines.length > 1 ? YEL : TEAL; typed(g, ln, 252, top + i * size * 0.97, t, 0.8 + i * 0.3, 0.6); });
    g.font = font(24, 400);
    g.fillStyle = GREY;
    const sub = s.line || d.address || "";
    typed(g, sub, 252, top + (lines.length - 1) * size * 0.97 + 68, t, 1.5, 0.6);
  });
  dot(g, 892, 574, prog(t, 1.0, 1.4) * (1 - o));
  // 위 왼쪽 로고 · 청록 블록 아래 연락처
  g.save();
  g.globalAlpha *= enter(t, 0.7, 0.6) * (1 - o);
  logo(g, c, 216, 115, 60, "center");
  if (d.phone) {
    g.font = font(28, 500);
    g.fillStyle = "#fff";
    g.textAlign = "right";
    g.textBaseline = "middle";
    g.fillText(d.phone, 1792, 1010);
    g.textAlign = "left";
  }
  g.restore();
}

function drawInfo(g: CanvasRenderingContext2D, s: TplScene, t: number, dur: number, c: DrawCtx) {
  const d = c.data, o = leave(t, dur);
  photos(g, s, c, 96, 174, 844, 906, enter(t, 0, 0.9) * (1 - leave(t, dur, 0.05)), "u", t, dur);
  const rows = ([
    ["거래", d.deal],
    ["가격", d.price],
    ["위치", d.address],
    ["전용면적", d.area ? `${d.area}㎡` : ""],
    ["층", d.floor],
    ["방 · 욕실", [d.rooms && `방 ${d.rooms}`, d.baths && `욕실 ${d.baths}`].filter(Boolean).join(" · ")],
  ] as [string, string | undefined][]).filter(([, v]) => v);
  const desc = s.line || d.desc || "";
  g.font = font(28, 400);
  const dl = desc ? wrap(g, desc, 900, 5).length : 0;
  const bottom = 398 + (rows.length - 1) * 46 + (dl ? 72 + (dl - 1) * 36 : 0) + 90;
  const ch = Math.max(560, bottom - 224);
  const ck = enter(t, 0.35, 0.7) * (1 - leave(t, dur, -0.1));
  card(g, 666, 224, 1194, ch, ck, true, () => {
    g.font = font(66, 700);
    g.fillStyle = TEAL;
    g.textBaseline = "alphabetic";
    typed(g, s.head || "매물 정보", 766, 330, t, 0.75, 0.5);
    rows.forEach(([k, v], i) => {
      const y = 398 + i * 46;
      const rk = prog(t, 1.0 + i * 0.1, 1.3 + i * 0.1);
      if (rk <= 0) return;
      g.save();
      g.globalAlpha *= rk;
      g.fillStyle = YEL;
      g.beginPath();
      g.arc(784, y - 8, 12, 0, Math.PI * 2);
      g.fill();
      g.font = font(24, 700);
      g.fillStyle = TEAL;
      g.fillText(k, 808, y);
      g.font = font(24, 400);
      g.fillStyle = GREY;
      g.fillText(v!, 1042, y);
      g.restore();
    });
    para(g, desc, 766, 398 + (rows.length - 1) * 46 + 72, 900, 28, 5, t, 1.7);
  });
  dot(g, 666, 580, prog(t, 0.9, 1.3) * (1 - o), true);
  g.save();
  g.globalAlpha *= enter(t, 0.6, 0.6) * (1 - o);
  logo(g, c, 216, 115, 60, "center");
  if (d.phone) {
    g.font = font(28, 500);
    g.fillStyle = TEAL;
    g.textAlign = "right";
    g.textBaseline = "middle";
    g.fillText(d.phone, 1792, 1010);
    g.textAlign = "left";
  }
  g.restore();
}

/** 방 사진 — 참고 영상의 다섯 배치가 차례로 (거실형 · 주방형 · 안방형 · 침실형 · 기타형) */
const LAYS = [
  // 사진 위치, 카드(위치·크기), 카드가 펼쳐지는 쪽, 글 가운데 정렬, 노란 블록 쪽
  { p: [0, 0, 1734, 940], c: [1182, 520, 658, 350], right: true, center: false, bar: "l", title: 70 },
  { p: [0, 0, 1920, 940], c: [112, 560, 600, 340], right: false, center: false, bar: "r", title: 66 },
  { p: [0, 0, 1734, 946], c: [1296, 36, 510, 678], right: true, center: false, bar: "l", title: 76 },
  { p: [450, 0, 1470, 940], c: [96, 36, 504, 678], right: false, center: false, bar: "r", title: 76 },
  { p: [96, 0, 1754, 940], c: [640, 525, 670, 335], right: false, center: true, bar: "l", title: 66 },
] as const;
function drawPhoto(g: CanvasRenderingContext2D, s: TplScene, t: number, dur: number, c: DrawCtx) {
  const L = LAYS[(c.photoNo - 1) % LAYS.length];
  const pk = enter(t, 0, 0.9) * (1 - leave(t, dur, 0.05));
  const ck = enter(t, 0.45, 0.6) * (1 - leave(t, dur, -0.1));
  const [px, py, pw, ph] = L.p;
  photos(g, s, c, px, py, pw, ph, pk, px > 0 ? "r" : "l", t, dur, 24);
  if (s.head || s.line) {
    let [cx, cy, cw, ch] = L.c as unknown as number[];
    const tall = ch > 500;
    const pad = 60;
    const tw = cw - pad * 2;
    const { size, lines } = fit(g, s.head || "", tw, L.title, 44, 700, tall ? 3 : 2);
    g.font = font(tall ? 30 : 24, 400);
    const pl = s.line ? wrap(g, s.line, tw, tall ? 9 : 4).length : 0;
    const lh = tall ? 36 : 30;
    const need = (s.head ? 70 + (lines.length - 1) * size * 1.15 + size * 0.3 : 30) + (pl ? 40 + pl * lh : 0) + 60;
    if (!tall && need < ch) { cy += ch - need; ch = need; } // 낮은 카드는 아래쪽을 맞춰 줄임
    if (tall) ch = Math.max(Math.min(ch, need + 60), 360);
    card(g, cx, cy, cw, ch, ck, L.right, () => {
      g.font = font(size, 700);
      g.fillStyle = TEAL;
      g.textBaseline = "alphabetic";
      const x = L.center ? cx + cw / 2 : cx + pad;
      g.textAlign = L.center ? "center" : "left";
      const y0 = cy + (tall ? 114 : 92);
      lines.forEach((ln, i) => typed(g, ln, x, y0 + i * size * 1.15, t, 0.75 + i * 0.25, 0.55));
      g.textAlign = "left";
      para(g, s.line || "", x, y0 + (lines.length ? (lines.length - 1) * size * 1.15 + (tall ? 72 : 52) : 0), tw, tall ? 30 : 24, tall ? 9 : 4, t, 1.25, L.center ? "center" : "left");
    });
  }
  bar(g, c, t, dur, L.bar);
}

/** 가격 — 사진 세 장 모음 + 오른쪽 가격 */
function drawGallery(g: CanvasRenderingContext2D, s: TplScene, t: number, dur: number, c: DrawCtx) {
  const d = c.data;
  const ph = [s.media, ...c.photos.filter((n) => n !== s.media)].slice(0, 3);
  const ex = (lag: number) => 1 - leave(t, dur, lag);
  wipe(g, c.img(ph[0]), 96, 96, 540, 400, enter(t, 0, 0.8) * ex(0), "d", t, dur, 0.4, 20);
  wipe(g, c.img(ph[1]), 666, 96, 540, 400, enter(t, 0.15, 0.8) * ex(0.03), "d", t, dur, -0.4, 20);
  wipe(g, c.img(ph[2]), 96, 526, 1110, 380, enter(t, 0.3, 0.8) * ex(0.06), "u", t, dur, 0.3, 20);
  const a = ex(-0.1);
  g.save();
  g.textBaseline = "alphabetic";
  g.font = font(40, 700);
  g.fillStyle = TEAL;
  g.globalAlpha *= a;
  typed(g, s.head || "가격", 1310, 250, t, 0.6, 0.3);
  if (d.deal) {
    g.font = font(30, 500);
    g.fillStyle = GREY;
    typed(g, d.deal, 1310, 312, t, 0.8, 0.3);
  }
  const { size, lines } = fit(g, d.price || "", 520, 96, 56, 700, 2);
  g.fillStyle = YEL;
  lines.forEach((ln, i) => typed(g, ln, 1310, 410 + i * size * 1.1, t, 0.95, 0.6));
  let y = 410 + (lines.length - 1) * size * 1.1 + 76;
  g.font = font(26, 500);
  for (const v of [d.area && `전용 ${d.area}㎡`, d.floor, [d.rooms && `방 ${d.rooms}`, d.baths && `욕실 ${d.baths}`].filter(Boolean).join(" · ")].filter(Boolean) as string[]) {
    g.fillStyle = TEAL;
    typed(g, v, 1310, y, t, 1.4, 0.4);
    y += 44;
  }
  para(g, s.line || "", 1310, y + 30, 520, 24, 5, t, 1.7);
  g.restore();
  bar(g, c, t, dur, "r");
}

/** 끝 — 오른쪽 청록 판 · 왼쪽 사무소 카드 · 방문 예약 문의 상자 */
function drawEnd(g: CanvasRenderingContext2D, s: TplScene, t: number, dur: number, c: DrawCtx) {
  const d = c.data;
  const bk = enter(t, 0, 0.8);
  g.fillStyle = TEAL;
  g.fillRect(W - 710 * bk, 0, 710 * bk, H);
  wipe(g, c.img(s.media ?? c.firstPhoto), 1290, 110, 550, 660, enter(t, 0.3, 0.9), "u", t, dur + 2, 0.3, 20);
  const ck = enter(t, 0.5, 0.6);
  card(g, 96, 380, 1154, 440, ck, false, () => {
    g.font = font(30, 500);
    g.fillStyle = GREY;
    g.textBaseline = "alphabetic";
    const name = s.head || d.office || d.title || "";
    const { size, lines } = fit(g, name, 880, 110, 60, 700, 2);
    const top = 640 - (lines.length - 1) * size * 0.5;
    g.font = font(30, 500);
    typed(g, s.line || "상담 · 방문 예약", 250, top - size - 20, t, 0.8, 0.4);
    g.font = font(size, 700);
    lines.forEach((ln, i) => { g.fillStyle = i === 0 ? TEAL : YEL; typed(g, ln, 250, top + i * size * 1.0, t, 1 + i * 0.3, 0.6); });
  });
  dot(g, 1250, 600, prog(t, 1.1, 1.5));
  if (d.phone) {
    const pk = enter(t, 1.2, 0.6);
    card(g, 1330, 880, 510, 130, pk, true, () => {
      g.textAlign = "center";
      g.textBaseline = "alphabetic";
      g.font = font(26, 500);
      g.fillStyle = TEAL;
      g.fillText("방문 예약 문의", 1585, 928);
      g.font = font(48, 700);
      typed(g, d.phone || "", 1585, 984, t, 1.5, 0.6);
      g.textAlign = "left";
    });
  }
  g.save();
  g.globalAlpha *= enter(t, 0.8, 0.6);
  logo(g, c, 216, 115, 60, "center");
  if (d.address) {
    g.font = font(26, 500);
    g.fillStyle = TEAL;
    g.textBaseline = "middle";
    g.fillText(d.address, 96, 1010);
  }
  g.restore();
}

const tpl: BodyTpl = {
  id: "listing-modern",
  group: "listing",
  name: "럭셔리 화이트",
  desc: "흰 바탕 · 청록과 노랑 · 사진 위에 겹친 카드",
  accent: YEL,
  sec: { cover: 6, info: 7, photo: 4.5, gallery: 6, end: 6 },
  sec2: 2.5,
  draw: (g, s, t, dur, c) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, W, H);
    g.textAlign = "left";
    if (s.kind === "cover") drawCover(g, s, t, dur, c);
    else if (s.kind === "info") drawInfo(g, s, t, dur, c);
    else if (s.kind === "gallery") drawGallery(g, s, t, dur, c);
    else if (s.kind === "end") drawEnd(g, s, t, dur, c);
    else drawPhoto(g, s, t, dur, c);
  },
};
export default tpl;
