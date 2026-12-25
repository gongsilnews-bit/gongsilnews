"use client";

// [동영상 › 기본] 아래쪽 — 움직임(동적·크기조정·흔들림·부드럽게) · 카메라 트래킹 · 자동 리프레임을 키프레임으로 (2026-12-25)
import type { Clip, Keyframe, Project } from "./types";
import { clipBaseRect, clipKeyBase, kfAt } from "./timeline";
import { RATIO_SIZE } from "./types";
import { clipSrcTime, loadPeople, openVideo, seekTo, segment } from "./aiFx";

const n4 = (v: number) => +v.toFixed(4);
export const MOVES = [{ id: "dyn", label: "동적" }, { id: "zoom", label: "크기조정" }, { id: "shake", label: "흔들림" }, { id: "smooth", label: "부드럽게" }] as const;
export type MoveId = (typeof MOVES)[number]["id"];

/** 고른 움직임 → 화면 키프레임 (점은 60개까지 — 굽기 식이 길어지지 않게) */
export function moveKeys(p: Project, c: Clip, id: MoveId, dur: number): Keyframe[] {
  const [W, H] = RATIO_SIZE[p.ratio] || RATIO_SIZE["16:9"], b = clipKeyBase(p, c, W, H), out: Keyframe[] = [];
  const put = (t: number, x: number, y: number, s: number) => out.push({ t: +Math.min(dur, t).toFixed(3), x: n4(b.x + x), y: n4(b.y + y), s: n4(b.s * s), r: b.r, o: b.o });
  if (id === "zoom") { const st = Math.max(3, dur / 28); for (let i = 0; i * st <= dur + st - 0.01; i++) put(i * st, 0, 0, i % 2 ? 1.22 : 1.02); }
  else if (id === "smooth") { const st = Math.max(0.8, dur / 56); for (let t = 0; t <= dur + st - 0.01; t += st) put(t, Math.sin(t * 0.7) * 0.018, Math.cos(t * 0.5) * 0.014, 1.09 + Math.sin(t * 0.4) * 0.02); }
  else if (id === "shake") { const st = Math.max(0.12, dur / 58); let i = 0; for (let t = 0; t <= dur + st - 0.01; t += st, i++) put(t, Math.sin(i * 12.9898) * 0.007, Math.cos(i * 7.233) * 0.007, 1.05); }
  else {
    const st = Math.max(1.4, dur / 18), at = [[0, 0, 1.03], [0.02, -0.015, 1.2], [-0.02, 0.01, 1.1], [0.01, 0.015, 1.24]];
    for (let i = 0; i * st < dur; i++) { const a = at[(i + 3) % 4], q = at[i % 4]; if (!i) put(0, a[0], a[1], a[2]); else put(i * st, a[0], a[1], a[2]); put(i * st + 0.28, q[0], q[1], q[2]); put(Math.max(i * st + 0.3, (i + 1) * st - 0.02), q[0], q[1], q[2] + 0.02); }
  }
  const m = new Map(out.map((k) => [k.t, k]));
  return [...m.values()].sort((a, b2) => a.t - b2.t);
}

/** 따라갈 영상 — at = 나타난 때부터 초 → 영상 안의 초 */
export type PathSrc = { url: string; at: (tau: number) => number };
const clipPath = (p: Project, c: Clip): PathSrc => { const as = p.assets[c.visual?.asset || c.src?.asset || ""]; if (!as || as.kind !== "video") throw new Error("영상에서만 따라갈 수 있어요"); return { url: as.url, at: (t) => clipSrcTime(p, c, t) }; };
export type PathPt = { t: number; u: number; v: number };
/** 누른 곳(원본 화면 0~1)을 앞뒤로 따라가며 자리를 잰다 — t = 클립 안 초, a~b 구간 */
export async function pointPath(src: PathSrc, a: number, b: number, point: [number, number], at: number, onProgress: (f: number) => void): Promise<PathPt[]> {
  const v = await openVideo(src.url), n = Math.max(2, Math.min(400, Math.ceil((b - a) * 10))), tOf = (i: number) => a + (i / (n - 1)) * (b - a), out: PathPt[] = Array(n);
  try {
    const w = 192, h = Math.max(8, Math.round((w * (v.videoHeight || 9)) / (v.videoWidth || 16))), cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const g = cv.getContext("2d", { willReadFrequently: true })!, R = 7;
    const read = async (t: number) => { await seekTo(v, src.at(Math.max(0, Math.min(b - 0.02, t)))); g.drawImage(v, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, y = new Float32Array(w * h); for (let i = 0; i < y.length; i++) y[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11; return y; };
    const cut = (y: Float32Array, x0: number, y0: number) => { const q = new Float32Array((2 * R + 1) ** 2); let k = 0; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) q[k++] = y[Math.max(0, Math.min(h - 1, y0 + j)) * w + Math.max(0, Math.min(w - 1, x0 + i))]; return q; };
    const s0 = Math.max(0, Math.min(n - 1, Math.round(((at - a) / Math.max(0.01, b - a)) * (n - 1)))), p0: [number, number] = [Math.min(w - 1, Math.round(point[0] * w)), Math.min(h - 1, Math.round(point[1] * h))];
    // 누른 그 순간의 화면으로 본을 뜬다 (칸 시각과 조금 달라도 엉뚱한 곳을 따라가지 않게)
    const first = cut(await read(at), p0[0], p0[1]), dx0 = point[0] - p0[0] / w, dy0 = point[1] - p0[1] / h; let done = 0;
    for (const dir of [1, -1]) {
      let q0 = [...p0] as [number, number], tpl = Float32Array.from(first);
      for (let i = dir > 0 ? s0 : s0 - 1; i >= 0 && i < n; i += dir) {
        const y = await read(tOf(i)); let best = Infinity, bx = q0[0], by = q0[1];
        const E = (x0: number, y0: number, lim: number) => { const q = cut(y, x0, y0), dx = x0 - q0[0], dy = y0 - q0[1]; let s = (dx * dx + dy * dy) * 1.2; for (let k = 0; k < q.length && s < lim; k += 2) { const e = q[k] - tpl[k]; s += e * e; } return s; };
        for (let dy = -22; dy <= 22; dy++) for (let dx = -22; dx <= 22; dx++) { const x0 = q0[0] + dx, y0 = q0[1] + dy; if (x0 < 0 || y0 < 0 || x0 >= w || y0 >= h) continue; const s = E(x0, y0, best); if (s < best) { best = s; bx = x0; by = y0; } }
        // 점과 점 사이 자리까지 (포물선) — 글자가 덜덜 떨리지 않게
        const sub = (m: number, z: number) => { const d = m + z - 2 * best; return d > 1e-6 && isFinite(d) ? Math.max(-0.5, Math.min(0.5, (0.5 * (m - z)) / d)) : 0; };
        const fx = sub(E(bx - 1, by, 1e12), E(bx + 1, by, 1e12)), fy = sub(E(bx, by - 1, 1e12), E(bx, by + 1, 1e12));
        q0 = [bx, by]; const q = cut(y, bx, by); tpl = tpl.map((z, k) => z * 0.85 + q[k] * 0.15);
        out[i] = { t: tOf(i), u: (bx + fx) / w + dx0, v: (by + fy) / h + dy0 }; onProgress(++done / n);
      }
    }
  } finally { v.removeAttribute("src"); v.load(); }
  return out;
}
export const pathAt = (q: PathPt[], t: number): [number, number] => { let i = 0; while (i < q.length - 2 && q[i + 1].t < t) i++; const a = q[i], b = q[i + 1], k = Math.max(0, Math.min(1, (t - a.t) / Math.max(1e-6, b.t - a.t))); return [a.u + (b.u - a.u) * k, a.v + (b.v - a.v) * k]; };

/** 모션 추적 — 글자·스티커·사진·자막이 누른 곳을 따라다니게. 돌려주는 값 = 누른 순간에서 얼마나 움직였는지 (화면 0~1, t = 클립 안 초, 60점까지) */
export async function followPath(p: Project, c: Clip, a: number, b: number, point: [number, number], at: number, onProgress: (f: number) => void): Promise<{ t: number; x: number; y: number }[]> {
  const [W, H] = RATIO_SIZE[p.ratio] || RATIO_SIZE["16:9"], r = clipBaseRect(p, c, W, H), base = clipKeyBase(p, c, W, H);
  const path = await pointPath(clipPath(p, c), a, b, point, at, onProgress);
  const scr = (t: number, u: number, v: number) => { const k = c.kf?.length ? kfAt(c.kf, t, base)! : base, dx = (u - 0.5) * r.w * k.s * W * (c.flipX ? -1 : 1), dy = (v - 0.5) * r.h * k.s * H * (c.flipY ? -1 : 1), z = ((k.r || 0) * Math.PI) / 180; return [k.x + (dx * Math.cos(z) - dy * Math.sin(z)) / W, k.y + (dx * Math.sin(z) + dy * Math.cos(z)) / H]; };
  const o = scr(at, point[0], point[1]), q = path.map((z) => { const s = scr(z.t, z.u, z.v); return { t: +z.t.toFixed(3), x: s[0] - o[0], y: s[1] - o[1] }; });
  return thin(q);
}
/** 한 칸 떨림만 눅이고, 곧게 가는 곳의 점은 뺀다 (60점까지) */
export function thin(q: { t: number; x: number; y: number }[]) {
  const sm = q.map((z, i) => (i && i < q.length - 1 ? { t: z.t, x: (q[i - 1].x + 2 * z.x + q[i + 1].x) / 4, y: (q[i - 1].y + 2 * z.y + q[i + 1].y) / 4 } : z));
  if (sm.length < 3) return sm;
  for (let eps = 0.0015; ; eps *= 1.5) {
    const keep = new Set([0, sm.length - 1]), st: [number, number][] = [[0, sm.length - 1]];
    while (st.length) { const [i, j] = st.pop()!; let m = -1, far = eps; for (let k = i + 1; k < j; k++) { const f = (sm[k].t - sm[i].t) / (sm[j].t - sm[i].t), d = Math.max(Math.abs(sm[k].x - sm[i].x - (sm[j].x - sm[i].x) * f), Math.abs(sm[k].y - sm[i].y - (sm[j].y - sm[i].y) * f)); if (d > far) { far = d; m = k; } } if (m > 0) { keep.add(m); st.push([i, m], [m, j]); } }
    if (keep.size <= 60) return sm.filter((_, i) => keep.has(i));
  }
}

export type TrackTarget = "face" | "body" | "point";
/**
 * 대상을 따라가는 화면 — 클립을 훑어 대상 자리를 재고, 그 자리가 가운데에 오게 화면을 옮긴다 (빈 곳은 보이지 않게)
 *  zoom = 당겨 보는 정도 (1 = 그대로) · slow 0 빠르게 ~ 2 느리게
 */
export async function trackKeys(p: Project, c: Clip, dur: number, o: { target: TrackTarget; point?: [number, number]; at?: number; zoom: number; slow: number }, onProgress: (f: number) => void): Promise<Keyframe[]> {
  const aid = c.visual?.asset || c.src?.asset || "", a = p.assets[aid];
  if (!a || a.kind !== "video") throw new Error("영상에서만 따라갈 수 있어요");
  const [W, H] = RATIO_SIZE[p.ratio] || RATIO_SIZE["16:9"], r = clipBaseRect(p, c, W, H), b = clipKeyBase(p, c, W, H);
  if (o.target !== "point" && !(await loadPeople())) throw new Error("사람 나누기를 불러오지 못했어요");
  const v = await openVideo(a.url), n = Math.max(2, Math.min(60, Math.ceil(dur * 4))), pts: ([number, number] | null)[] = Array(n).fill(null), tOf = (i: number) => (i / (n - 1)) * dur;
  try {
    if (o.target === "point") {
      const path = await pointPath(clipPath(p, c), 0, dur, o.point!, o.at || 0, onProgress);
      for (let i = 0; i < n; i++) pts[i] = pathAt(path, tOf(i));
    } else for (let i = 0; i < n; i++) {
      await seekTo(v, clipSrcTime(p, c, Math.min(dur - 0.02, tOf(i))));
      const s = segment(v), q = o.target === "face" ? s?.face : s?.body; pts[i] = q ? [q[0], q[1]] : null; onProgress((i + 1) / n);
    }
  } finally { v.removeAttribute("src"); v.load(); }
  const found = pts.filter(Boolean) as [number, number][];
  if (found.length < Math.max(1, n * 0.15)) throw new Error(o.target === "face" ? "이 영상에서 얼굴을 찾지 못했어요" : "이 영상에서 사람을 찾지 못했어요");
  // 못 찾은 칸은 가까운 값으로, 그다음 앞뒤로 부드럽게
  let last = found[0]; const f = pts.map((q) => (last = q || last)), k = [0.6, 0.35, 0.18][o.slow] ?? 0.35;
  const sm = f.map((q) => [...q]);
  for (let i = 1; i < n; i++) for (const z of [0, 1]) sm[i][z] = sm[i - 1][z] + (sm[i][z] - sm[i - 1][z]) * k;
  for (let i = n - 2; i >= 0; i--) for (const z of [0, 1]) sm[i][z] = sm[i + 1][z] + (sm[i][z] - sm[i + 1][z]) * k;
  const s = b.s * o.zoom, bw = r.w * o.zoom, bh = r.h * o.zoom;
  const fit = (u: number, size: number, want: number) => { const x = want - (u - 0.5) * size, m = (size - 1) / 2; return m <= 0.001 ? 0.5 : Math.max(0.5 - m, Math.min(0.5 + m, x)); };
  return sm.map((q, i) => ({ t: +tOf(i).toFixed(3), x: n4(fit(c.flipX ? 1 - q[0] : q[0], bw, 0.5)), y: n4(fit(c.flipY ? 1 - q[1] : q[1], bh, o.target === "face" ? 0.42 : 0.5)), s: n4(s), r: b.r, o: b.o }));
}
