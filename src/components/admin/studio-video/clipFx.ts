// 화면 효과 — 크로마 키 · 마스크 · 피부 보정 · 혼합 모드 · 세로 배율 (2026-12-25 사장님 "동영상에서 기본 ~~ 이거 똑같이 해줘", 캡컷 [동영상])
//  클립 화면과 위에 얹은 사진·영상에 같은 이름(fx)으로. 미리보기(SVG 필터·CSS mask)·웹 굽기(캔버스)·앱 굽기(studio/desktop/src/video/fx.js)가 같은 계산을 쓴다.
import type { Adjust } from "./types";
import { adjMatrix, adjSvgValues } from "./timeline";
import { shapePath } from "./shapes";

import { animHas, type FxAnim } from "./clipAnim";
import { gradeOn, gradeTime, type Grade } from "./grade";
import { styleOf, type FxStyle } from "./styleFx";
export type MaskId = "split" | "mirror" | "circle" | "rect" | "star" | "heart" | "text" | "brush" | "pen";
export const MASKS: { id: MaskId; label: string }[] = [
  { id: "split", label: "분할" }, { id: "mirror", label: "필름 스트립" }, { id: "circle", label: "원" }, { id: "rect", label: "직사각형" },
  { id: "star", label: "별" }, { id: "heart", label: "하트" }, { id: "text", label: "텍스트" }, { id: "brush", label: "브러시" }, { id: "pen", label: "펜" },
];
/** 붓 자국 — p = 화면(원본) 비율 x,y,x,y… · s = 굵기(폭 비율) · e = 지우개 */
export type FxStroke = { p: number[]; s: number; e?: boolean };
/** 마스크 키프레임 — t = 나타난 때부터 초 */
export type FxMaskKey = { t: number; x: number; y: number; w: number; h: number; r: number; f: number; c: number };
/** x·y = 가운데에서 옮긴 비율(화면 폭·높이) · w·h = 크기 비율 · r = 도 · f = 가장자리 흐림 0~100 · c = 둥근 모서리 0~100 (직사각형) */
export type FxMask = { id: MaskId; x: number; y: number; w: number; h: number; r?: number; f?: number; c?: number; inv?: boolean; text?: string; off?: boolean; pts?: FxStroke[]; poly?: number[]; k?: FxMaskKey[] };
/** c = 지울 색 · k = 강도 0~100 · s = 가장자리 부드럽게 0~100 */
//  sh 그림자 남기기 · fe 테두리 페더 · cl 테두리 정리 · sp 물든 색 빼기 (0~100, 2026-12-25)
export type FxKey = { c: string; k: number; s: number; off?: boolean; sh?: number; fe?: number; cl?: number; sp?: number };
/** s 부드럽게 · w 밝게 · b 잡티 · r 주름 · e 고르게 · g 윤기 */
export type FxSkin = { s: number; w: number; off?: boolean; b?: number; r?: number; e?: number; g?: number };
export type LineId = "solid" | "paper" | "neon" | "glow" | "hand" | "dash";
export const LINES: { id: LineId; label: string }[] = [
  { id: "paper", label: "페이퍼컷" }, { id: "neon", label: "네온" }, { id: "glow", label: "발광" }, { id: "hand", label: "손으로 그림" }, { id: "solid", label: "직선" }, { id: "dash", label: "점선" },
];
export const HAIRS: { c: string; label: string }[] = [
  { c: "#D9467A", label: "베리 핑크" }, { c: "#5FC9A8", label: "민트" }, { c: "#2A3F9A", label: "다크 블루" }, { c: "#E0702A", label: "펌킨 오렌지" },
  { c: "#D9A54A", label: "허니 블론드" }, { c: "#B9AE9C", label: "애쉬 블론드" }, { c: "#5A3524", label: "초콜릿 브라운" }, { c: "#ECECEC", label: "퓨어 화이트" },
];
/** 재조명 — l = 빛 [색, x, y, 반지름, 세기] · amb = 전체 색 곱하기 · rim = 사람 가장자리 빛 [색, 방향x, 방향y, 세기] · face = 얼굴 따라감 · an = 움직임 */
export type LightDef = { id: string; label: string; grp: "face" | "amb" | "art"; l: [string, number, number, number, number][]; amb?: string; rim?: [string, number, number, number]; an?: "drift" | "swing" | "hue" | "blink" | "sweep" };
export const LIGHTS: LightDef[] = [
  { id: "warm", label: "따뜻한 분위기", grp: "face", l: [["#FFB066", 0, -0.05, 0.42, 0.42]], amb: "#FFF1E0" },
  { id: "soft", label: "부드러운 얼굴 빛", grp: "face", l: [["#FFF4EC", 0, 0, 0.36, 0.36]] },
  { id: "clear", label: "투명한 빛", grp: "face", l: [["#EAF4FF", 0.05, -0.08, 0.4, 0.4]], amb: "#F4F9FF" },
  { id: "morning", label: "아침 햇살", grp: "face", l: [["#FFD58A", 0.32, -0.25, 0.6, 0.5]], amb: "#FFF6E6" },
  { id: "neon2", label: "네온 2 컬러", grp: "amb", l: [["#FF2FA0", 0, 0.4, 0.75, 0.6], ["#2F6BFF", 1, 0.4, 0.75, 0.65]], amb: "#B9A8E0", rim: ["#FF5FC0", -1, 0, 0.6] },
  { id: "purple", label: "퍼플", grp: "amb", l: [["#B26BFF", 0.8, 0.2, 0.9, 0.5]], amb: "#D9C8FF" },
  { id: "greenback", label: "녹색 백라이트", grp: "amb", l: [["#18E08A", 0.9, 0.3, 0.6, 0.5]], amb: "#D0C4BE", rim: ["#30FFA0", 1, 0, 0.9] },
  { id: "blueback", label: "블루 백라이트", grp: "amb", l: [["#2FA8FF", 0.15, 0.2, 0.7, 0.55]], amb: "#A9BBD6", rim: ["#5FC4FF", -1, -0.3, 0.9] },
  { id: "sidegreen", label: "측면 녹색", grp: "amb", l: [["#7CFF9A", 0, 0.5, 0.55, 0.45]], rim: ["#9CFFB0", -1, 0, 0.6] },
  { id: "redside", label: "붉은 역광", grp: "amb", l: [["#FF4030", 1, 0.5, 0.6, 0.55]], amb: "#D8C2BE", rim: ["#FF6A50", 1, 0, 0.9] },
  { id: "violet", label: "신비한 보라색", grp: "amb", l: [["#6A3BFF", 0.2, 0.1, 0.9, 0.55], ["#C04BFF", 0.9, 0.9, 0.7, 0.4]], amb: "#A898E0" },
  { id: "teal", label: "청록", grp: "amb", l: [["#24D6D0", 0.7, 0.2, 0.9, 0.45]], amb: "#B8D4D2" },
  { id: "rainbow", label: "무지개 자리", grp: "art", l: [["#46FF7A", 0.25, 0.3, 0.35, 0.7], ["#5A7BFF", 0.75, 0.25, 0.35, 0.7], ["#FF9A3A", 0.6, 0.85, 0.35, 0.6]], amb: "#B0A8B4", an: "drift" },
  { id: "swing", label: "컬러 스윙", grp: "art", l: [["#7FA8FF", 0.5, 0.2, 0.55, 0.6]], amb: "#BCC4E0", an: "swing" },
  { id: "multi", label: "다색 전환", grp: "art", l: [["#A05BFF", 0.2, 0.3, 0.8, 0.55], ["#5B7BFF", 0.9, 0.7, 0.7, 0.45]], amb: "#B8A8D8", an: "hue" },
  { id: "laser", label: "금속 레이저", grp: "art", l: [["#FF4FB0", 0.5, 0.5, 0.16, 0.9]], amb: "#A898A8", an: "sweep" },
  { id: "spin", label: "색상 회전", grp: "art", l: [["#38F0B0", 0.75, 0.4, 0.8, 0.55]], amb: "#B4C8C0", an: "hue" },
  { id: "blink", label: "멀티 깜박임", grp: "art", l: [["#FF6A5A", 0.7, 0.4, 0.9, 0.6]], amb: "#D0B0A8", an: "blink" },
];
/** 영상 파일을 새로 만드는 처리 (앱) — stab 손떨림 · noise 노이즈 · q 선명하게 · flow 부드러운 움직임(fps) · flick 깜박임 · blur 모션 블러 · erase 지울 곳 */
export type ProcSet = { stab?: 1 | 2 | 3; noise?: 1 | 2; q?: number; flow?: 50 | 60; flick?: 1 | 2 | 3; blur?: number; mix?: number; erase?: FxStroke[];
  /** 소리 — 음량 노멀라이즈 · 음성 보정(강도) · 노이즈 제거 · 음성 분리 · 채널 · 음성 변조 (2026-12-25) */
  norm?: 1; vox?: number; nr?: 1; iso?: 1; ch?: "l" | "r" | "swap" | "mono"; vfx?: string };
export const AUDIO_KEYS = ["norm", "vox", "nr", "iso", "ch", "vfx"] as const;
/** 속도 효과 — 속도가 바뀌는 순간(at, 클립 안 초)에 잠깐 */
export type SpdId = "flash" | "shake" | "fade" | "retro" | "rainbow";
export const SPD_FX: { id: SpdId; label: string }[] = [{ id: "flash", label: "플래시" }, { id: "shake", label: "흐림 흔들기" }, { id: "fade", label: "페이드 흐림" }, { id: "retro", label: "레트로" }, { id: "rainbow", label: "무지개" }];
export const spdK = (at: number[] | undefined, t: number) => (at || []).reduce((m, a) => { const d = t - a; return Math.max(m, d < 0 ? 1 + d / 0.15 : 1 - d / 0.4); }, 0);
export type FxLight = { id: string; k: number; off?: boolean; c?: string; x?: number; y?: number; r?: number };
export type BlendId = "darken" | "multiply" | "lighten" | "screen" | "overlay" | "hard-light" | "difference" | "exclusion";
export const BLENDS: { id: BlendId; label: string }[] = [
  { id: "darken", label: "어둡게" }, { id: "multiply", label: "곱하기" }, { id: "lighten", label: "밝게" }, { id: "screen", label: "스크린" },
  { id: "overlay", label: "오버레이" }, { id: "hard-light", label: "하드 라이트" }, { id: "difference", label: "차이" }, { id: "exclusion", label: "제외" },
];
export type ClipFx = {
  key?: FxKey; mask?: FxMask; skin?: FxSkin; blend?: BlendId;
  /** 균일한 크기 조정을 끔 · 높이 배율 (폭에 대해) */
  free?: boolean; sy?: number;
  /** 마스크 2 부터 (겹치면 합쳐 보인다) */
  more?: FxMask[];
  /** 배경 제거 — 자동(사람만) · 붓으로 고치기 · 사람 둘레 획 */
  cut?: { off?: boolean }; fix?: { off?: boolean; p: FxStroke[] }; line?: { id: LineId; c: string; w: number; o: number; off?: boolean };
  body?: { s: number; w: number; off?: boolean }; hair?: { c: string; k: number; off?: boolean }; light?: FxLight;
  /** 애니메이션 — 인·아웃·조합 (clipAnim.ts) */
  anim?: FxAnim;
  spd?: { id: SpdId; off?: boolean; /** 그릴 때만 채운다 */ at?: number[] };
  /** 색 조정 (grade.ts) */
  grade?: Grade;
  /** AI 스타일 (styleFx.ts) */
  style?: FxStyle;
  /** 고른 움직임 이름 (키프레임은 kf 에) */
  move?: string; track?: string;
  /** 굽기 때만 — 투명이 들어 있는 화면 */
  al?: boolean;
  /** 굽기 때만 — 마스크 그림 */
  bake?: { dir: string; w: number; h: number };
};

export const keyOn = (fx?: ClipFx | null) => (fx?.key && !fx.key.off ? fx.key : null);
export const maskOn = (fx?: ClipFx | null) => (fx?.mask && !fx.mask.off ? fx.mask : null);
export const skinOn = (fx?: ClipFx | null) => (fx?.skin && !fx.skin.off && (fx.skin.s > 0 || fx.skin.w > 0) ? fx.skin : null);
const on = <T extends { off?: boolean }>(o?: T | null) => (o && !o.off ? o : null);
export const cutOn = (fx?: ClipFx | null) => on(fx?.cut);
export const fixOn = (fx?: ClipFx | null) => (on(fx?.fix)?.p.length ? fx!.fix! : null);
export const lineOn = (fx?: ClipFx | null) => on(fx?.line);
export const bodyOn = (fx?: ClipFx | null) => { const b = on(fx?.body); return b && (b.s > 0 || b.w > 0) ? b : null; };
export const hairOn = (fx?: ClipFx | null) => { const h = on(fx?.hair); return h && h.k > 0 ? h : null; };
export const lightOn = (fx?: ClipFx | null) => { const l = on(fx?.light); return l && l.k > 0 && (l.id === "custom" || LIGHTS.some((x) => x.id === l.id)) ? l : null; };
export const masksOf = (fx?: ClipFx | null): FxMask[] => (maskOn(fx) ? [fx!.mask!, ...(fx!.more || [])] : []);
export const spdOn = (fx?: ClipFx | null) => on(fx?.spd);
/** 사람·머리카락·피부를 나눠야 하는 효과 */
export const segOn = (fx?: ClipFx | null) => Boolean(cutOn(fx) || skinAi(fx) || bodyOn(fx) || hairOn(fx) || lightOn(fx) || styleOf(fx?.style)?.seg);
const skinAi = (fx?: ClipFx | null) => { const s = on(fx?.skin); return s && (s.s > 0 || s.w > 0 || s.b || s.r || s.e || s.g) ? s : null; };
export const skinAll = skinAi;
/** 화면을 칸마다 새로 그려야 하는 효과 (aiFx.ts) — 아니면 SVG 필터·CSS mask 로 충분하다 */
export const pxOn = (fx?: ClipFx | null) => {
  const k = keyOn(fx), ms = masksOf(fx);
  return Boolean(animHas(fx?.anim) || spdOn(fx) || gradeOn(fx?.grade) || styleOf(fx?.style) || segOn(fx) || fixOn(fx) || lineOn(fx) || (k && (k.sh || k.fe || k.cl || k.sp)) || ms.length > 1 || ms.some((m) => m.k?.length || m.id === "brush" || m.id === "pen"));
};
/** 비치는 곳이 생기는 효과 */
export const alphaOn = (fx?: ClipFx | null) => Boolean(keyOn(fx) || maskOn(fx) || cutOn(fx) || fixOn(fx));
/** 시각에 따라 바뀌는 효과 (사진이라도 칸마다 그려야 함) */
export const timeOn = (fx?: ClipFx | null) => Boolean(animHas(fx?.anim) || spdOn(fx) || gradeTime(fx?.grade) || styleOf(fx?.style)?.t || masksOf(fx).some((m) => m.k?.length) || LIGHTS.find((x) => x.id === lightOn(fx)?.id)?.an);
export const hasFx = (fx?: ClipFx | null) => Boolean(keyOn(fx) || maskOn(fx) || skinOn(fx) || pxOn(fx));
/** 마스크 키프레임 — 그 시각 값 */
export function maskAt(m: FxMask, t: number): FxMask {
  const k = m.k;
  if (!k?.length) return m;
  const s = [...k].sort((a, b) => a.t - b.t);
  let i = s.findIndex((x) => x.t >= t);
  if (i < 0) i = s.length - 1;
  const b = s[i], a = i > 0 && b.t > t ? s[i - 1] : b, u = b.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))) : 1;
  const L = (q: "x" | "y" | "w" | "h" | "r" | "f" | "c") => a[q] + (b[q] - a[q]) * u;
  return { ...m, x: L("x"), y: L("y"), w: L("w"), h: L("h"), r: L("r"), f: L("f"), c: L("c") };
}
/** 붓 자국 그리기 — 지우개는 지금 칠을 지운다 */
export function drawStrokes(g: CanvasRenderingContext2D, ps: FxStroke[], W: number, H: number, only?: "keep" | "erase") {
  g.save();
  g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "#fff";
  for (const q of ps) {
    g.globalCompositeOperation = (only === "erase") === Boolean(q.e) ? "source-over" : "destination-out";
    g.lineWidth = Math.max(1, q.s * W);
    g.beginPath();
    for (let i = 0; i + 1 < q.p.length; i += 2) { const x = q.p[i] * W, y = q.p[i + 1] * H; if (i) g.lineTo(x, y); else { g.moveTo(x, y); g.lineTo(x + 0.01, y); } }
    g.stroke();
  }
  g.restore();
}

/** 지울 색 → 닮은 정도 p = r·R+g·G+b·B+a (1 = 그 색). 색이 없는 회색·흰색·검정은 밝기로 */
export function keyRow(hex: string): [number, number, number, number] {
  const n = parseInt(String(hex || "").replace("#", "").padEnd(6, "0").slice(0, 6), 16) || 0;
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const m = (c[0] + c[1] + c[2]) / 3, u = c.map((v) => v - m), q = u.reduce((s, v) => s + v * v, 0);
  if (q < 0.05) return m > 0.5 ? [1 / 3, 1 / 3, 1 / 3, 0] : [-1 / 3, -1 / 3, -1 / 3, 1];
  return [u[0] / q, u[1] / q, u[2] / q, 0];
}
/** 투명도 = (T - p) / S 를 0~1 로 */
export const keyTS = (k: FxKey) => ({ T: 1 - 0.9 * Math.max(0, Math.min(1, k.k / 100)), S: 0.05 + 0.45 * Math.max(0, Math.min(1, k.s / 100)) });
/** 피부 — 흐림(화면 폭에 대한 비율) · 밝게 행렬 */
export const skinSigma = (s: FxSkin) => (s.s > 0 ? 0.0006 + 0.005 * (s.s / 100) : 0);
export const skinMat = (s: FxSkin) => { const w = s.w / 100; return [[1 + 0.1 * w, 0, 0, 0.03 * w], [0, 1 + 0.14 * w, 0, 0.03 * w], [0, 0, 1 + 0.18 * w, 0.03 * w]]; };

const n5 = (v: number) => +v.toFixed(5);
/** SVG 필터 안쪽 — mw = 화면에 보이는 폭(px) */
export function fxSvg(fx: ClipFx | undefined | null, adj: Adjust | undefined | null, mw: number): string {
  let out = "", cur = "SourceGraphic";
  const sk = skinOn(fx), M = adjMatrix(adj), k = keyOn(fx);
  if (sk) {
    out += `<feGaussianBlur in="SourceGraphic" stdDeviation="${n5(skinSigma(sk) * mw)}" result="b"/><feColorMatrix in="b" type="matrix" values="${adjSvgValues(skinMat(sk) as never)}" result="bw"/>`
      + `<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${n5(1 / 0.12)} ${n5(-0.5 / 0.12)} ${n5(-0.5 / 0.12)} 0 ${n5(-0.05 / 0.12)}" result="m0"/>`
      + `<feComponentTransfer in="m0" result="m"><feFuncA type="linear" slope="0.85"/></feComponentTransfer><feComposite in="bw" in2="m" operator="in" result="bm"/><feMerge result="c1"><feMergeNode in="SourceGraphic"/><feMergeNode in="bm"/></feMerge>`;
    cur = "c1";
  }
  if (M) { out += `<feColorMatrix in="${cur}" type="matrix" values="${adjSvgValues(M)}" result="c2"/>`; cur = "c2"; }
  if (k) {
    const r = keyRow(k.c), { T, S } = keyTS(k);
    out += `<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${n5(-r[0] / S)} ${n5(-r[1] / S)} ${n5(-r[2] / S)} 0 ${n5((T - r[3]) / S)}" result="k"/><feComposite in="${cur}" in2="k" operator="in"/>`;
  }
  return out;
}

/** 새 마스크의 처음 크기 — ar = 화면 가로/세로 */
export function newMask(id: MaskId, ar: number): FxMask {
  const sq = 0.7, w = ar > 1 ? sq / ar : sq, h = ar > 1 ? sq : sq * ar;
  if (id === "split") return { id, x: 0, y: 0, w: 1, h: 1 };
  if (id === "mirror") return { id, x: 0, y: 0, w: 1, h: 0.4 };
  if (id === "rect") return { id, x: 0, y: 0, w: 0.6, h: 0.6 };
  if (id === "brush") return { id, x: 0, y: 0, w: 1, h: 1, pts: [] };
  if (id === "pen") return { id, x: 0, y: 0, w: 1, h: 1, poly: [] };
  if (id === "text") return { id, x: 0, y: 0, w: 0.8, h: 0.5, text: "텍스트" };
  return { id, x: 0, y: 0, w: +w.toFixed(3), h: +h.toFixed(3) };
}

/** 마스크 그리기 — 보이는 곳만 칠한 투명 그림 */
export function maskCanvas(m: FxMask, W: number, H: number): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = Math.max(2, Math.round(W)); cv.height = Math.max(2, Math.round(H));
  W = cv.width; H = cv.height;
  const g = cv.getContext("2d")!, big = (W + H) * 2;
  const blur = ((m.f || 0) / 100) * Math.min(W, H) * 0.2;
  g.save();
  if (m.inv) { g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "destination-out"; }
  if (blur > 0.2) g.filter = `blur(${blur.toFixed(2)}px)`;
  g.translate(W / 2 + m.x * W, H / 2 + m.y * H);
  g.rotate(((m.r || 0) * Math.PI) / 180);
  g.fillStyle = "#fff";
  const w = Math.max(1, m.w * W), h = Math.max(1, m.h * H);
  if (m.id === "brush" || m.id === "pen") {
    g.scale(m.w, m.h); g.translate(-W / 2, -H / 2);
    if (m.id === "pen") { const q = m.poly || []; if (q.length >= 6) { g.beginPath(); for (let i = 0; i + 1 < q.length; i += 2) g[i ? "lineTo" : "moveTo"](q[i] * W, q[i + 1] * H); g.closePath(); g.fill(); } }
    else { const b = document.createElement("canvas"); b.width = W; b.height = H; drawStrokes(b.getContext("2d")!, m.pts || [], W, H); g.drawImage(b, 0, 0); }
  } else if (m.id === "split") g.fillRect(-big, -big, big * 2, big);
  else if (m.id === "mirror") g.fillRect(-big, -h / 2, big * 2, h);
  else if (m.id === "rect") { g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, ((m.c || 0) / 100) * Math.min(w, h) * 0.5); g.fill(); }
  else if (m.id === "circle") { g.beginPath(); g.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); g.fill(); }
  else if (m.id === "text") {
    const t = String(m.text || " ").split("\n");
    g.font = "900 100px Pretendard, 'Malgun Gothic', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    const tw = Math.max(1, ...t.map((x) => g.measureText(x).width)), s = Math.min(w / tw, h / (t.length * 115));
    g.scale(s, s);
    t.forEach((x, i) => g.fillText(x, 0, (i - (t.length - 1) / 2) * 115));
  } else { g.scale(w / 100, h / 100); g.translate(-50, -50); g.fill(new Path2D(shapePath(m.id, 100, 100))); }
  g.restore();
  return cv;
}
const urls = new Map<string, string>();
/** 미리보기 CSS mask 그림 주소 */
export function maskUrl(m: FxMask, ar: number): string {
  const W = ar >= 1 ? 640 : Math.round(640 * ar), H = Math.round(W / ar), k = JSON.stringify([m, W, H]);
  let u = urls.get(k);
  if (!u) { u = `url(${maskCanvas(m, W, H).toDataURL("image/png")})`; if (urls.size > 40) urls.delete(urls.keys().next().value!); urls.set(k, u); }
  return u;
}

let svgEl: SVGSVGElement | null = null, seq = 0;
/** 효과를 입힌 그림 한 장 (웹 굽기 · 사진 애니메이션 굽기) — 색 보정(adj)까지 */
export function fxCanvas(src: CanvasImageSource, w: number, h: number, fx?: ClipFx | null, adj?: Adjust | null, into?: HTMLCanvasElement): HTMLCanvasElement {
  const cv = into || document.createElement("canvas");
  cv.width = Math.max(2, Math.round(w)); cv.height = Math.max(2, Math.round(h));
  const g = cv.getContext("2d")!, inner = fxSvg(fx, adj, cv.width);
  g.save();
  if (inner) {
    if (!svgEl) { svgEl = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svgEl.setAttribute("style", "position:absolute;width:0;height:0"); document.body.appendChild(svgEl); }
    if (svgEl.dataset.k !== inner) { svgEl.dataset.k = inner; svgEl.innerHTML = `<filter id="gsfxcv${++seq}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">${inner}</filter>`; }
    g.filter = `url(#gsfxcv${seq})`;
  }
  g.drawImage(src, 0, 0, cv.width, cv.height);
  g.restore();
  const m = maskOn(fx);
  if (m) { g.globalCompositeOperation = "destination-in"; g.drawImage(maskCanvas(m, cv.width, cv.height), 0, 0); g.globalCompositeOperation = "source-over"; }
  return cv;
}
