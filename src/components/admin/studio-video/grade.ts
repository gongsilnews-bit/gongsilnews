// 색 조정 (2026-12-25 사장님 "이것도 수정해줘", 캡컷 [조정]) — 자동 조정·색상 맞춤·색 보정·LUT·조정·HSL·곡선·컬러 휠
//  색→색 계산은 여기 gradeFn 한 벌. 그 결과표(3D LUT)를 미리보기(aiFx.ts)와 앱 굽기(ffmpeg lut3d)가 같이 쓴다 → 완성 영상 = 미리보기.
//  둘레 점이 필요한 것(선명하게·선명도·입자·비네트)과 키프레임·마스크는 aiFx.ts 가 칸마다 그린다.
import type { Adjust } from "./types";
import type { FxMask } from "./clipFx";
import { FILTERS } from "./timeline";

export type GradeSec = "auto" | "match" | "cc" | "lut" | "adj" | "hsl" | "curve" | "wheel";
export type CurveId = "y" | "r" | "g" | "b";
export type WheelId = "s" | "m" | "h" | "o";
type V3 = [number, number, number];
export type Grade = {
  /** 꺼 둔 묶음 (값은 남는다) */
  off?: Partial<Record<GradeSec, 1>>;
  /** 막대 값 — VALS 이름 · HSL 은 `${칸}h|s|l` */
  v?: Record<string, number>;
  /** 막대마다 키프레임 [초, 값] */
  kf?: Record<string, [number, number][]>;
  auto?: { lo: number; hi: number; g: number; s: number };
  cc?: V3;
  /** 색상 맞춤 — 원래 화면·따라 할 화면의 색 (가운데 3 · 퍼짐 3) */
  match?: { s: number[]; r: number[]; img: string };
  lut?: string; safe?: boolean;
  curve?: Partial<Record<CurveId, [number, number][]>>;
  wheel?: Partial<Record<WheelId, V3>>; wlog?: boolean;
  mask?: FxMask; more?: FxMask[];
};
/** 처음 값이 0 이 아닌 것 */
export const VDEF: Record<string, number> = { autoK: 80, matchK: 80, ccK: 80, lutK: 100, wheelK: 100 };
export const SPATIAL = ["sharp", "clar", "grain", "vig"] as const;
export const ADJ_KEYS = ["temp", "tint", "sat", "exp", "con", "hi", "sh", "wh", "bl", "lum", ...SPATIAL.slice(0, 3), "fade", "vig"];
/** HSL 칸 — 가운데 색상(도) */
export const BANDS: { deg: number; c: string; label: string }[] = [
  { deg: 0, c: "#e8413c", label: "빨강" }, { deg: 30, c: "#e8913c", label: "주황" }, { deg: 58, c: "#f0ea1e", label: "노랑" }, { deg: 120, c: "#3fdc3f", label: "초록" },
  { deg: 180, c: "#3fdfe0", label: "하늘" }, { deg: 215, c: "#3f8be8", label: "파랑" }, { deg: 265, c: "#8f3fe8", label: "보라" }, { deg: 310, c: "#e83fdc", label: "자홍" },
];
export const HSL_KEYS = BANDS.flatMap((_, i) => [`${i}h`, `${i}s`, `${i}l`]);
export const WHEELS: { id: WheelId; label: string }[] = [{ id: "s", label: "그림자" }, { id: "m", label: "중간 밝기" }, { id: "h", label: "하이라이트" }, { id: "o", label: "오프셋" }];

/** 불러온 LUT(.cube) — 프로젝트에 담긴 것(luts)을 올려 두고 이름으로 찾는다 */
export type Lut3 = { name: string; n: number; d: string };
const reg = new Map<string, { n: number; d: Float32Array }>();
export function regLuts(l?: Record<string, Lut3>) {
  for (const [id, x] of Object.entries(l || {})) if (!reg.has(id)) { const b = atob(x.d), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); reg.set(id, { n: x.n, d: Float32Array.from(new Uint16Array(u.buffer), (v) => v / 65535) }); }
}
const tri = (n: number, d: Float32Array, c: number[]): V3 => {
  const p = c.map((v) => Math.max(0, Math.min(1, v)) * (n - 1)), i = p.map((v) => Math.min(n - 2, Math.floor(v))), f = p.map((v, k) => v - i[k]), o: V3 = [0, 0, 0];
  for (let k = 0; k < 8; k++) { const x = k & 1, y = (k >> 1) & 1, z = k >> 2, w = (x ? f[0] : 1 - f[0]) * (y ? f[1] : 1 - f[1]) * (z ? f[2] : 1 - f[2]); if (!w) continue; const q = ((i[2] + z) * n * n + (i[1] + y) * n + i[0] + x) * 3; o[0] += d[q] * w; o[1] += d[q + 1] * w; o[2] += d[q + 2] * w; }
  return o;
};
/** .cube 파일 읽기 — 33 칸보다 촘촘하면 33 으로 줄인다 */
export function parseCube(text: string, name: string): Lut3 {
  let n = 0, one = 0; const lo = [0, 0, 0], hi = [1, 1, 1], v: number[] = [];
  for (const ln of text.split(/\r?\n/)) {
    const t = ln.trim(); if (!t || t[0] === "#") continue;
    const p = t.split(/\s+/);
    if (/^LUT_3D_SIZE$/i.test(p[0])) n = Number(p[1]); else if (/^LUT_1D_SIZE$/i.test(p[0])) one = Number(p[1]);
    else if (/^DOMAIN_MIN$/i.test(p[0])) p.slice(1, 4).forEach((x, i) => (lo[i] = Number(x))); else if (/^DOMAIN_MAX$/i.test(p[0])) p.slice(1, 4).forEach((x, i) => (hi[i] = Number(x)));
    else if (/^[-+.\d]/.test(p[0]) && p.length >= 3) v.push(Number(p[0]), Number(p[1]), Number(p[2]));
  }
  if (one && !n) throw new Error("1D LUT는 쓸 수 없어요. 3D LUT(.cube)를 골라 주세요.");
  if (!(n >= 2 && n <= 129) || v.length < n ** 3 * 3 || v.some((x) => !Number.isFinite(x))) throw new Error("LUT 파일을 읽지 못했어요. 3D LUT(.cube)를 골라 주세요.");
  const src = Float32Array.from(v), m = Math.min(33, n), out = new Uint16Array(m ** 3 * 3);
  for (let z = 0, q = 0; z < m; z++) for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const c = tri(n, src, [x, y, z].map((k, i) => (k / (m - 1) - lo[i]) / Math.max(1e-6, hi[i] - lo[i]))); for (let i = 0; i < 3; i++) out[q++] = Math.round(Math.max(0, Math.min(1, c[i])) * 65535); }
  const u = new Uint8Array(out.buffer); let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
  return { name, n: m, d: btoa(s) };
}

export const val = (g: Grade | undefined | null, k: string, t = 0) => {
  const q = g?.kf?.[k];
  if (!q?.length) return g?.v?.[k] ?? VDEF[k] ?? 0;
  if (t <= q[0][0]) return q[0][1];
  for (let i = 1; i < q.length; i++) if (t <= q[i][0]) return q[i - 1][1] + ((q[i][1] - q[i - 1][1]) * (t - q[i - 1][0])) / Math.max(1e-6, q[i][0] - q[i - 1][0]);
  return q[q.length - 1][1];
};
const live = (g: Grade, k: string) => Boolean(g.kf?.[k]?.length || g.v?.[k]);
const curved = (q?: [number, number][]) => Boolean(q?.length && !(q.length === 2 && q.every(([x, y]) => Math.abs(x - y) < 1e-4) && q[0][0] === 0 && q[1][0] === 1));
export const secOn = (g: Grade | undefined | null, s: GradeSec): boolean => {
  if (!g || g.off?.[s]) return false;
  if (s === "auto") return Boolean(g.auto); if (s === "cc") return Boolean(g.cc); if (s === "match") return Boolean(g.match);
  if (s === "lut") return Boolean(g.lut && (g.lut.startsWith("f:") ? FILTERS.some((f) => f.id === g.lut!.slice(2)) : reg.has(g.lut)));
  if (s === "adj") return ADJ_KEYS.some((k) => live(g, k)); if (s === "hsl") return HSL_KEYS.some((k) => live(g, k));
  if (s === "curve") return Object.values(g.curve || {}).some(curved);
  return Object.values(g.wheel || {}).some((w) => w?.some(Boolean));
};
const SECS: GradeSec[] = ["auto", "match", "cc", "lut", "adj", "hsl", "curve", "wheel"];
export const gradeOn = (g?: Grade | null) => Boolean(g && SECS.some((s) => secOn(g, s)));
const keysOf = (g: Grade) => Object.keys(g.kf || {}).filter((k) => g.kf![k].length && !(g.off?.adj && ADJ_KEYS.includes(k)) && !(g.off?.hsl && HSL_KEYS.includes(k)));
export const gradeMask = (g?: Grade | null) => (g?.mask && !g.mask.off ? [g.mask, ...(g.more || [])] : []);
/** 시각에 따라 바뀌는지 */
export const gradeTime = (g?: Grade | null) => Boolean(g && gradeOn(g) && (keysOf(g).length || gradeMask(g).some((m) => m.k?.length)));
/** 색표(LUT) 하나로 끝나는지 — 아니면 칸마다 그린다 */
export const gradeFlat = (g: Grade) => !gradeTime(g) && !gradeMask(g).length && (Boolean(g.off?.adj) || !SPATIAL.some((k) => live(g, k)));
export const spatialAt = (g: Grade, t: number) => SPATIAL.map((k) => (g.off?.adj ? 0 : val(g, k, t) / 100));

const c1 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x), ss = (a: number, b: number, x: number) => { const t = c1((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 곡선 → 256 칸 (출렁이지 않는 세제곱) */
export function curveTable(q: [number, number][]): Float32Array {
  const p = [...q].sort((a, b) => a[0] - b[0]), n = p.length, o = new Float32Array(256);
  if (n < 2) return o.map((_, i) => (n ? p[0][1] : i / 255));
  const d = p.slice(1).map((b, i) => (b[1] - p[i][1]) / Math.max(1e-5, b[0] - p[i][0])), m = p.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
  for (let i = 0; i < n - 1; i++) { if (!d[i]) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], r = a * a + b * b; if (r > 9) { const t = 3 / Math.sqrt(r); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; } }
  for (let i = 0; i < 256; i++) {
    const x = i / 255; let k = 0; while (k < n - 2 && x > p[k + 1][0]) k++;
    const a = p[k], b = p[k + 1], h = Math.max(1e-5, b[0] - a[0]), t = (x - a[0]) / h;
    o[i] = x <= p[0][0] ? p[0][1] : x >= p[n - 1][0] ? p[n - 1][1] : c1((2 * t ** 3 - 3 * t * t + 1) * a[1] + (t ** 3 - 2 * t * t + t) * h * m[k] + (-2 * t ** 3 + 3 * t * t) * b[1] + (t ** 3 - t * t) * h * m[k + 1]);
  }
  return o;
}
const look = (t: Float32Array, x: number) => { const p = c1(x) * 255, i = Math.min(254, Math.floor(p)); return t[i] + (t[i + 1] - t[i]) * (p - i); };
/** 휠 점(x 오른쪽·y 위)·밝기 → 더할 빨강·초록·파랑. 빨강이 위, 왼쪽으로 돌며 노랑·초록·파랑 */
const TH = [90, 210, 330].map((d) => (d * Math.PI) / 180);
export const wheelRgb = (w?: V3): V3 => TH.map((a) => (w ? w[0] * Math.cos(a) + w[1] * Math.sin(a) + w[2] : 0)) as V3;
export const rgbWheel = (c: V3): V3 => { const l = (c[0] + c[1] + c[2]) / 3; return [(2 / 3) * TH.reduce((s, a, i) => s + c[i] * Math.cos(a), 0), (2 / 3) * TH.reduce((s, a, i) => s + c[i] * Math.sin(a), 0), l]; };

// 색상 맞춤은 밝기·색을 나눠 보는 자리(oklab)에서
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), gam = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const toLab = (c: number[]): V3 => { const [r, g, b] = c.map(lin), l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b); return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]; };
const fromLab = (q: number[]): V3 => { const l = (q[0] + 0.3963 * q[1] + 0.2158 * q[2]) ** 3, m = (q[0] - 0.1056 * q[1] - 0.0639 * q[2]) ** 3, s = (q[0] - 0.0895 * q[1] - 1.2915 * q[2]) ** 3; return [4.0767 * l - 3.3077 * m + 0.231 * s, -1.2685 * l + 2.6098 * m - 0.3413 * s, -0.0042 * l - 0.7034 * m + 1.7076 * s].map((v) => c1(gam(Math.max(0, v)))) as V3; };

/** 원본 색 → 고친 색 (0~1). stop 을 주면 그 묶음 앞까지만 (스포이트가 지금 보이는 색을 읽을 때) */
export function gradeFn(g: Grade, t = 0, stop?: GradeSec): (c: number[]) => V3 {
  const steps: ((c: V3) => V3)[] = [], V = (k: string) => val(g, k, t) / 100, till = stop ? SECS.indexOf(stop) : 99, on = (s: GradeSec) => SECS.indexOf(s) < till && secOn(g, s);
  const mix = (k: number, f: (c: V3) => V3) => (c: V3): V3 => { const q = f(c); return [c[0] + (q[0] - c[0]) * k, c[1] + (q[1] - c[1]) * k, c[2] + (q[2] - c[2]) * k]; };
  const Y = (c: V3) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], toY = (c: V3, y0: number, y1: number): V3 => { if (y0 < 0.004) return c.map((v) => v + y1 - y0) as V3; const k = y1 / y0; return [c[0] * k, c[1] * k, c[2] * k]; };
  if (on("match")) { const { s, r } = g.match!, k = [0, 1, 2].map((i) => Math.max(0.4, Math.min(2.2, r[i + 3] / Math.max(0.004, s[i + 3])))); steps.push(mix(V("matchK"), (c) => { const q = toLab(c); return fromLab([c1((q[0] - s[0]) * k[0] + r[0]), (q[1] - s[1]) * k[1] + r[1], (q[2] - s[2]) * k[2] + r[2]]); })); }
  if (on("cc")) { const m = g.cc!; steps.push(mix(V("ccK"), (c) => [c1(c[0] * m[0]), c1(c[1] * m[1]), c1(c[2] * m[2])])); }
  if (on("auto")) { const a = g.auto!; steps.push(mix(V("autoK"), (c) => { const q = c.map((v) => c1((v - a.lo) / Math.max(0.05, a.hi - a.lo))) as V3, y = Y(q), z = toY(q, y, y ** a.g), y2 = Y(z); return z.map((v) => c1(y2 + (v - y2) * a.s)) as V3; })); }
  if (on("lut")) {
    const f = g.lut!.startsWith("f:") ? FILTERS.find((x) => x.id === g.lut!.slice(2))!.m : null, u = f ? null : reg.get(g.lut!)!, k = V("lutK");
    steps.push((c) => {
      const q = f ? (f.map((r) => r[0] * c[0] + r[1] * c[1] + r[2] * c[2] + r[3]) as V3) : tri(u!.n, u!.d, c);
      let w = k; if (g.safe) { const mx = Math.max(...c), mn = Math.min(...c), d = mx - mn, h = d < 1e-4 ? -99 : c[0] === mx ? (60 * (c[1] - c[2])) / d : -99, s = mx > 0 ? d / mx : 0; w *= 1 - 0.75 * ss(-4, 8, h) * (1 - ss(38, 52, h)) * ss(0.1, 0.2, s) * (1 - ss(0.65, 0.82, s)) * ss(0.12, 0.3, mx); }
      return c.map((v, i) => c1(v + (q[i] - v) * w)) as V3;
    });
  }
  if (on("adj")) {
    const e = 1 + 0.6 * V("exp"), co = 1 + 0.6 * V("con"), s = 1 + V("sat"), te = V("temp"), ti = V("tint"), gn = [(1 + 0.2 * te) * (1 + 0.05 * ti), (1 + 0.03 * te) * (1 - 0.15 * ti), (1 - 0.2 * te) * (1 + 0.05 * ti)];
    const hi = V("hi"), sh = V("sh"), wh = V("wh"), bl = V("bl"), lu = 2 ** (-0.7 * V("lum")), fa = V("fade");
    steps.push((c) => {
      let q = c.map((v) => (v * e - 0.5) * co + 0.5) as V3; const y = Y(q); q = q.map((v, i) => (y + (v - y) * s) * gn[i]) as V3;
      const a = c1(Y(q)); let b = a + 1.5 * hi * a * a * (1 - a) + 1.5 * sh * a * (1 - a) ** 2 + 0.3 * wh * a ** 4;
      if (lu !== 1) b = Math.max(0, b) ** lu;
      if (b !== a) q = toY(q, a, Math.max(0, b));
      if (bl) { const d = 0.2 * bl * (1 - a) ** 4; q = q.map((v) => v + d) as V3; }
      if (fa) { const z = Y(q); q = q.map((v) => (z + (v - z) * (1 - 0.2 * fa)) * (1 - 0.25 * fa) + 0.14 * fa) as V3; }
      return q.map(c1) as V3;
    });
  }
  if (on("hsl")) {
    const B = BANDS.map((b, i) => [b.deg, V(`${i}h`), V(`${i}s`), V(`${i}l`)]);
    steps.push((c) => {
      const mx = Math.max(...c), mn = Math.min(...c), d = mx - mn; if (d < 0.004) return c;
      let h = (c[0] === mx ? (c[1] - c[2]) / d : c[1] === mx ? 2 + (c[2] - c[0]) / d : 4 + (c[0] - c[1]) / d) * 60; if (h < 0) h += 360;
      let i = B.length - 1; while (i > 0 && h < B[i][0]) i--;
      const a = B[i], b = B[(i + 1) % B.length], w = ss(0, 1, (h - a[0]) / ((b[0] || 360) - a[0])), z = [1, 2, 3].map((k) => a[k] + (b[k] - a[k]) * w); if (!z[0] && !z[1] && !z[2]) return c;
      const g0 = ss(0.02, 0.14, d), l0 = (mx + mn) / 2, s0 = d / Math.max(1e-4, 1 - Math.abs(2 * l0 - 1));
      const H = (h + z[0] * 30 * g0 + 360) % 360, S = c1(s0 * (1 + z[1] * g0 * (z[1] > 0 ? 1.2 : 1))), L = c1(l0 + z[2] * 0.3 * g0 * Math.min(1, s0 * 1.5) * (z[2] > 0 ? 1 - l0 : l0) * 2), C = (1 - Math.abs(2 * L - 1)) * S;
      return [0, 8, 4].map((n) => { const k = (n + H / 30) % 12; return c1(L - (C / 2) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }) as V3;
    });
  }
  if (on("curve")) { const T = (["y", "r", "g", "b"] as const).map((k) => (curved(g.curve![k]) ? curveTable(g.curve![k]!) : null)); steps.push((c) => c.map((v, i) => { const a = T[0] ? look(T[0], v) : v; return T[i + 1] ? look(T[i + 1]!, a) : a; }) as V3); }
  if (on("wheel")) {
    const [s, m, h, o] = WHEELS.map((w) => wheelRgb(g.wheel?.[w.id])), lg = g.wlog;
    steps.push(mix(V("wheelK"), (c) => {
      const y = Y(c), ws = lg ? 1 - ss(0.12, 0.38, y) : (1 - y) ** 2, wh = lg ? ss(0.6, 0.86, y) : y * y, wm = lg ? 1 - ws - wh : 3 * y * (1 - y);
      return c.map((v, i) => c1(v + (s[i] * ws + m[i] * wm + h[i] * wh + o[i]) * 0.35)) as V3;
    }));
  }
  return (c) => { let q = [c[0], c[1], c[2]] as V3; for (const f of steps) q = f(q); return q; };
}
/** 색표 — n³ × 3 (빨강이 가장 빨리 바뀐다). cube 파일·WebGL 3D 그림이 같은 차례 */
export function gradeLut(g: Grade, t: number, n: number): Float32Array {
  const f = gradeFn(g, t), o = new Float32Array(n ** 3 * 3);
  for (let z = 0, q = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const c = f([x / (n - 1), y / (n - 1), z / (n - 1)]); o[q++] = c[0]; o[q++] = c[1]; o[q++] = c[2]; }
  return o;
}
export function cubeText(g: Grade) { const n = 33, d = gradeLut(g, 0, n), L = [`LUT_3D_SIZE ${n}`]; for (let i = 0; i < d.length; i += 3) L.push(`${d[i].toFixed(5)} ${d[i + 1].toFixed(5)} ${d[i + 2].toFixed(5)}`); return L.join("\n") + "\n"; }

/** 예전 [조정](필터·밝기·대비·채도·색온도·색조) 값을 새 칸으로 옮긴다 — 모습은 그대로 */
export function withAdj(g: Grade | undefined, a?: Adjust | null): Grade {
  if (!a) return g || {};
  const v = { ...(g?.v || {}) };
  for (const [k, q] of [["exp", a.b], ["con", a.c], ["sat", a.s], ["temp", a.t], ["tint", a.g]] as const) if (q && v[k] === undefined) v[k] = Math.round(q * 100);
  if (a.f && !g?.lut) v.lutK = Math.round((a.fi ?? 1) * 100);
  return { ...(g || {}), v, ...(a.f && !g?.lut ? { lut: `f:${a.f}` } : {}) };
}

/* ── 화면 재기 ── */
type Px = Uint8ClampedArray | Uint8Array;
/** 자동 조정 — 어두운 끝·밝은 끝을 펴고 가운데 밝기와 진하기를 맞춘다 */
export function autoOf(d: Px): NonNullable<Grade["auto"]> {
  const H = new Float32Array(256); let n = 0, ch = 0;
  for (let i = 0; i < d.length; i += 4) { H[Math.round(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2])]++; ch += (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])) / 255; n++; }
  const at = (q: number) => { let s = 0; for (let i = 0; i < 256; i++) { s += H[i]; if (s >= q * n) return i / 255; } return 1; };
  const lo = Math.min(0.16, at(0.006) * 0.9), hi = Math.max(0.72, at(0.994)), mid = c1((at(0.5) - lo) / (hi - lo)), g = Math.max(0.7, Math.min(1.25, Math.log(0.47) / Math.log(Math.max(0.06, Math.min(0.94, mid))))); ch /= n;
  return { lo: +lo.toFixed(4), hi: +hi.toFixed(4), g: +(1 + (g - 1) * 0.7).toFixed(4), s: +(1 + Math.max(0, Math.min(0.22, (0.26 - ch) * 1.2)) * Math.min(1, ch / 0.05)).toFixed(4) };
}
/** 색 보정 — 물든 색을 빼 흰색이 희게 (밝은 쪽에 더 무게를 둔 평균) */
export function ccOf(d: Px): V3 {
  const s = [0, 0, 0]; let n = 0;
  for (let i = 0; i < d.length; i += 4) { if (Math.max(d[i], d[i + 1], d[i + 2]) > 250) continue; for (let c = 0; c < 3; c++) s[c] += (d[i + c] / 255) ** 5; n++; }
  if (!n) return [1, 1, 1];
  const m = s.map((v) => Math.max(0.02, (v / n) ** 0.2)), y = 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2];
  return m.map((v) => +Math.max(0.72, Math.min(1.4, y / v)).toFixed(4)) as V3;
}
/** 색상 맞춤에 쓸 색 (가운데·퍼짐) */
export function statOf(d: Px): number[] {
  const a = [0, 0, 0], b = [0, 0, 0]; let n = 0;
  for (let i = 0; i < d.length; i += 4) { const q = toLab([d[i] / 255, d[i + 1] / 255, d[i + 2] / 255]); for (let c = 0; c < 3; c++) { a[c] += q[c]; b[c] += q[c] * q[c]; } n++; }
  return [...a.map((v) => +(v / n).toFixed(5)), ...b.map((v, i) => +Math.sqrt(Math.max(0, v / n - (a[i] / n) ** 2)).toFixed(5))];
}
