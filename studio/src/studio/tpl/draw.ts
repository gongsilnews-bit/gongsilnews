/** 틀들이 같이 쓰는 그리기 도구 — 움직임 곡선 · 사진 꽉 채우기 · 글 줄바꿈 · 둥근 상자 */
import type { Media } from "./types";

/** 사진·동영상 크기 (아직 못 읽었으면 0) */
export const mediaSize = (m: Media | null) => {
  if (!m) return { w: 0, h: 0 };
  if (m instanceof HTMLVideoElement) return m.readyState >= 2 ? { w: m.videoWidth, h: m.videoHeight } : { w: 0, h: 0 };
  return { w: m.naturalWidth, h: m.naturalHeight };
};

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** t 를 [a, b] 구간의 0~1 로 */
export const prog = (t: number, a: number, b: number) => clamp((t - a) / Math.max(0.0001, b - a));
export const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
export const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** 사진을 칸에 꽉 채워 그림 — zoom 1 이상, px·py 는 -1~1 (움직일 방향) */
export function cover(g: CanvasRenderingContext2D, im: Media | null, x: number, y: number, w: number, h: number, zoom = 1, px = 0, py = 0, bg = "#d9dde4") {
  const sz = mediaSize(im);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  if (!im || !sz.w) {
    g.fillStyle = bg;
    g.fillRect(x, y, w, h);
    g.restore();
    return;
  }
  const s = Math.max(w / sz.w, h / sz.h) * zoom;
  const dw = sz.w * s, dh = sz.h * s;
  const dx = x + (w - dw) / 2 + ((dw - w) / 2) * px;
  const dy = y + (h - dh) / 2 + ((dh - h) / 2) * py;
  g.drawImage(im, dx, dy, dw, dh);
  g.restore();
}

export function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** 글을 너비에 맞춰 줄로 나눔 (한글은 글자 단위로도 끊김) — 최대 줄 수를 넘으면 … */
export function wrap(g: CanvasRenderingContext2D, text: string, maxW: number, maxLines = 3): string[] {
  const out: string[] = [];
  for (const para of text.replace(/\r/g, "").split("\n")) {
    let line = "";
    for (const word of para.split(/(\s+)/)) {
      const next = line + word;
      if (g.measureText(next).width <= maxW || !line.trim()) {
        if (g.measureText(next).width <= maxW) { line = next; continue; }
        // 한 단어가 너무 길면 글자 단위로
        for (const ch of word) {
          if (g.measureText(line + ch).width > maxW && line) { out.push(line); line = ""; }
          line += ch;
        }
        continue;
      }
      out.push(line.trimEnd());
      line = word.trimStart();
    }
    if (line.trim()) out.push(line.trimEnd());
  }
  if (out.length > maxLines) {
    const cut = out.slice(0, maxLines);
    let last = cut[maxLines - 1];
    while (last && g.measureText(last + "…").width > maxW) last = last.slice(0, -1);
    cut[maxLines - 1] = last + "…";
    return cut;
  }
  return out;
}

export const FONT = "'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif";
export const font = (size: number, weight = 600) => `${weight} ${size}px ${FONT}`;
