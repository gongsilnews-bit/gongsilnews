"use client";

// 카메라 보정 (2026-12-18 사장님 회의: 필터·밝기·대비·색 + 피부 보정 + 배경 흐림·바꾸기 — "아주 중요한 포인트")
//  카메라 영상 → 이 보정기(WebGL) → 보정된 영상. 녹화 화면은 보정된 영상만 받으므로 미리보기·녹화가 늘 같다 (보이는 그대로 녹화).
//  사람·배경 나누기는 구글 MediaPipe(무료·회원 PC 안에서만, 얼굴이 밖으로 나가지 않음) — 배경·피부를 켤 때만 불러온다.
//  색 보정은 편집기 [필터·조정]과 같은 색 행렬(adjMatrix)이라 이름·견본·결과가 같다.
import { useSyncExternalStore } from "react";
import type { Adjust } from "./types";
import { adjMatrix } from "./timeline";

export type CamBg = "none" | "blur" | "image";
export type CamFx = {
  adj?: Adjust; // 필터·밝기·대비·채도·색온도·색조 (편집기와 같은 값)
  skin?: number; // 피부 보정 0~1
  slim?: number; // 얼굴 갸름하게 0~1 (턱·볼 아래쪽만 안쪽으로)
  bg?: CamBg; // 배경
  blur?: number; // 배경 흐림 정도 0~1
  bgPick?: string; // 배경 사진 — BG_PRESETS id · "mine0"~"mine2"(내 사진) · "color"(내가 고른 색)
  bgColor?: string; // 내가 고른 색 (#rrggbb)
  edge?: number; // 가장자리 부드럽게 0~1 (오려내기 — 사람 둘레에 뒤 벽 색이 남지 않게 번지고 안쪽으로 좁힌다)
  bgWay?: "grad" | "cut"; // 배경 넣는 방식 — grad: 화면 가장자리에서 그라디언트로 번져 들어옴(기본) · cut: 사람만 오려내기
  fade?: number; // 그라디언트가 안쪽으로 들어오는 정도 0~1
  spread?: number; // 그라디언트 범위(번지는 폭) 0~1 — 작으면 또렷, 크면 넓고 부드럽게
  mirror?: boolean; // 좌우 반전 (카메라 놓는 방향에 따라 — 2026-12-18 사장님)
  flipV?: boolean; // 상하 반전 (카메라를 거꾸로 달았을 때 — 2026-12-21 사장님)
};
export const FADE_DEFAULT = 0.5;
export const SPREAD_DEFAULT = 0.5;
export const EDGE_DEFAULT = 0.5;

/* ── 설정 (다음 녹화 때도 그대로) ── */
const KEY = "gsv:camFx";
const KEY_IMG = "gsv:camFxImg";
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const loadFx = (): CamFx => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
};
// 설정은 창(window)에 하나 — 이 파일이 다시 불려도(개발 중 고침) 이미 켜진 카메라가 새 설정을 읽게 (2026-12-18: "없음"으로 해도 배경이 남던 것)
const G = globalThis as { __gsvCamFx?: CamFx };
export const getCamFx = (): CamFx => (G.__gsvCamFx ??= typeof window === "undefined" ? {} : loadFx());
export function setCamFx(n: CamFx) {
  G.__gsvCamFx = n;
  try {
    localStorage.setItem(KEY, JSON.stringify(n));
  } catch {}
  emit();
}
/* ── 내 배경 사진 — 3장까지 (2026-12-18 사장님) ── */
export const MY_MAX = 3;
const KEY_IMGS = "gsv:camFxImgs";
let myImgs: string[] | null = null;
export function getCamFxImages(): string[] {
  if (myImgs) return myImgs;
  if (typeof window === "undefined") return [];
  try {
    const v = JSON.parse(localStorage.getItem(KEY_IMGS) || "null");
    if (Array.isArray(v)) myImgs = v.filter((x): x is string => typeof x === "string" && x.startsWith("data:image/")).slice(0, MY_MAX);
    else {
      const old = localStorage.getItem(KEY_IMG); // 예전 1장짜리
      myImgs = old ? [old] : [];
    }
  } catch {
    myImgs = [];
  }
  return myImgs;
}
function saveImgs(a: string[]) {
  try {
    localStorage.setItem(KEY_IMGS, JSON.stringify(a));
    localStorage.removeItem(KEY_IMG);
  } catch {
    throw new Error("사진을 저장할 자리가 모자라요. 다른 사진을 지우고 다시 넣어 주세요.");
  }
  myImgs = a;
  emit();
}
/** 배경 사진 id ("mine0"~"mine2", 예전 "mine" = 첫 장) → 몇 번째 내 사진인지. 내 사진이 아니면 -1 */
export const mineIndex = (pick?: string): number => {
  const m = /^mine(\d?)$/.exec(pick || "");
  return m ? Number(m[1] || 0) : -1;
};
/** 내 사진 넣기 — 1280 너비로 줄여 저장. 넣은 자리(번호)를 돌려준다 */
export async function addCamFxImageFile(file: File): Promise<number> {
  const now = getCamFxImages();
  if (now.length >= MY_MAX) throw new Error(`내 사진은 ${MY_MAX}장까지예요. 하나를 지우고 넣어 주세요.`);
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImg(url);
    const k = Math.min(1, 1280 / img.naturalWidth);
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    saveImgs([...now, c.toDataURL("image/jpeg", 0.85)]);
    return now.length;
  } finally {
    URL.revokeObjectURL(url);
  }
}
export function removeCamFxImage(i: number) {
  saveImgs(getCamFxImages().filter((_, k) => k !== i));
}
/* ── 녹화 [뉴스] 배경 사진 — 카메라 보정 사진과 따로 (2026-12-18 사장님), 4장까지 ── */
export const NEWS_IMG_MAX = 4;
const KEY_NEWS_IMGS = "gsv:newsBgImgs";
let newsImgs: string[] | null = null;
export function getNewsBgImages(): string[] {
  if (newsImgs) return newsImgs;
  if (typeof window === "undefined") return [];
  try {
    const v = JSON.parse(localStorage.getItem(KEY_NEWS_IMGS) || "null");
    newsImgs = Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.startsWith("data:image/")).slice(0, NEWS_IMG_MAX) : [];
  } catch {
    newsImgs = [];
  }
  return newsImgs;
}
function saveNewsImgs(a: string[]) {
  try {
    localStorage.setItem(KEY_NEWS_IMGS, JSON.stringify(a));
  } catch {
    throw new Error("사진을 저장할 자리가 모자라요. 다른 사진을 지우고 다시 넣어 주세요.");
  }
  newsImgs = a;
  emit();
}
/** 뉴스 배경 사진 id ("news0"~) → 몇 번째인지, 아니면 -1 */
export const newsImgIndex = (pick?: string): number => {
  const m = /^news(\d)$/.exec(pick || "");
  return m ? Number(m[1]) : -1;
};
/** 뉴스 배경 사진 넣기 — 화면 전체에 깔리니 1600 너비로. 넣은 자리(번호)를 돌려준다 */
export async function addNewsBgImageFile(file: File): Promise<number> {
  const now = getNewsBgImages();
  if (now.length >= NEWS_IMG_MAX) throw new Error(`배경 사진은 ${NEWS_IMG_MAX}장까지예요. 하나를 지우고 넣어 주세요.`);
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImg(url);
    const k = Math.min(1, 1600 / img.naturalWidth);
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    saveNewsImgs([...now, c.toDataURL("image/jpeg", 0.82)]);
    return now.length;
  } finally {
    URL.revokeObjectURL(url);
  }
}
export function removeNewsBgImage(i: number) {
  saveNewsImgs(getNewsBgImages().filter((_, k) => k !== i));
}
const loadImg = (src: string) => new Promise<HTMLImageElement>((ok, no) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = () => no(new Error("사진을 열지 못했어요"));
  i.src = src;
});

/** 지금 켜져 있는 보정이 있나 */
export const camFxOn = (f: CamFx) => Boolean(adjMatrix(f.adj) || (f.skin || 0) > 0.001 || (f.slim || 0) > 0.001 || (f.bg && f.bg !== "none"));
const needSeg = (f: CamFx) => (f.skin || 0) > 0.001 || (f.bg && f.bg !== "none");
/** 켜진 것 이름 (단추 옆 짧은 글) */
export function camFxSummary(f: CamFx): string {
  const s: string[] = [];
  if (adjMatrix(f.adj)) s.push("색");
  if ((f.skin || 0) > 0.001) s.push("피부");
  if ((f.slim || 0) > 0.001) s.push("갸름");
  if (f.bg === "blur") s.push("배경 흐림");
  if (f.bg === "image") s.push("배경 사진");
  return s.join(" · ");
}

/* ── 배경 사진 기본 몇 장 (그려서 만든다) ── */
type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;
const radial = (inner: string, outer: string): Draw => (g, w, h) => {
  const r = g.createRadialGradient(w * 0.5, h * 0.42, h * 0.1, w * 0.5, h * 0.5, w * 0.75);
  r.addColorStop(0, inner);
  r.addColorStop(1, outer);
  g.fillStyle = r;
  g.fillRect(0, 0, w, h);
};
export const BG_PRESETS: { id: string; label: string; draw: Draw }[] = [
  { id: "white", label: "흰 벽", draw: radial("#ffffff", "#d9dce1") },
  { id: "gray", label: "회색 스튜디오", draw: radial("#8b9099", "#2f3238") },
  { id: "navy", label: "남색", draw: radial("#2b4a8a", "#0c1730") },
  { id: "beige", label: "따뜻한 베이지", draw: radial("#f3e6d3", "#c9ae8c") },
  { id: "black", label: "검정", draw: radial("#2a2a2a", "#000000") },
];
const presetCanvas = new Map<string, HTMLCanvasElement>();
function presetOf(id: string): HTMLCanvasElement | null {
  const p = BG_PRESETS.find((x) => x.id === id);
  if (!p) return null;
  let c = presetCanvas.get(id);
  if (!c) {
    c = document.createElement("canvas");
    c.width = 1280;
    c.height = 720;
    p.draw(c.getContext("2d")!, 1280, 720);
    presetCanvas.set(id, c);
  }
  return c;
}
/** 견본 그림 주소 (작게) */
const presetThumbs = new Map<string, string>();
export function bgPresetThumb(id: string): string {
  let u = presetThumbs.get(id);
  if (!u) {
    const p = BG_PRESETS.find((x) => x.id === id);
    if (!p) return "";
    const c = document.createElement("canvas");
    c.width = 160;
    c.height = 90;
    p.draw(c.getContext("2d")!, 160, 90);
    u = c.toDataURL("image/png");
    presetThumbs.set(id, u);
  }
  return u;
}

/* ── 내가 고른 색 배경 — 그 색으로 가운데는 밝게, 바깥은 어둡게 (기본 배경들과 같은 느낌) ── */
export const COLOR_DEFAULT = "#3b6fd8";
export const COLOR_SWATCHES = ["#c0392b", "#e67e22", "#f1c40f", "#27ae60", "#16a085", "#2980b9", "#8e44ad", "#e84393"];
const okHex = (h?: string) => (h && /^#[0-9a-f]{6}$/i.test(h) ? h : COLOR_DEFAULT);
const mixHex = (hex: string, to: number, t: number) => {
  const n = parseInt(okHex(hex).slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (to - v) * t));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
};
/** [가운데 색, 바깥 색] — 견본(CSS)과 배경 그림이 같은 값 */
export const colorStops = (hex?: string): [string, string] => [mixHex(okHex(hex), 255, 0.15), mixHex(okHex(hex), 0, 0.6)];
// 색마다 한 장씩 (카메라 배경과 녹화 뒷배경이 다른 색이어도 매번 다시 그리지 않게)
const colorCvs = new Map<string, HTMLCanvasElement>();
function colorCanvas(hex?: string): HTMLCanvasElement {
  const h = okHex(hex);
  let c = colorCvs.get(h);
  if (!c) {
    c = document.createElement("canvas");
    c.width = 1280;
    c.height = 720;
    const [a, b] = colorStops(h);
    radial(a, b)(c.getContext("2d")!, 1280, 720);
    if (colorCvs.size > 8) colorCvs.clear();
    colorCvs.set(h, c);
  }
  return c;
}

/* ── 녹화 [뉴스] 배치의 뒷배경 — 카메라 보정 배경과 같은 목록 (기본 배경 · 고른 색 · 내 사진) ── */
const mineImgs = new Map<string, HTMLImageElement>();
/** 녹화 판에 그릴 뒷배경 (내 사진은 처음 한 번 불러오는 동안 null) */
export function backdropOf(pick?: string, color?: string): CanvasImageSource | null {
  const p = pick || "navy";
  const mi = mineIndex(p), ni = newsImgIndex(p);
  if (mi >= 0 || ni >= 0) {
    const src = ni >= 0 ? getNewsBgImages()[ni] : getCamFxImages()[mi];
    if (!src) return presetOf("navy");
    let im = mineImgs.get(src);
    if (!im) {
      im = new Image();
      im.src = src;
      mineImgs.set(src, im);
    }
    return im.complete && im.naturalWidth ? im : null;
  }
  if (p === "color") return colorCanvas(color);
  return presetOf(p) || presetOf("navy");
}
/** 미리보기(CSS)용 뒷배경 주소 */
const backdropUrls = new Map<string, string>();
export function backdropUrl(pick?: string, color?: string): string {
  const p = pick || "navy";
  const mi = mineIndex(p), ni = newsImgIndex(p);
  if (ni >= 0) return getNewsBgImages()[ni] || backdropUrl("navy");
  if (mi >= 0) return getCamFxImages()[mi] || backdropUrl("navy");
  const key = p === "color" ? `color:${okHex(color)}` : p;
  let u = backdropUrls.get(key);
  if (!u) {
    const c = p === "color" ? colorCanvas(color) : presetOf(p) || presetOf("navy")!;
    u = c.toDataURL("image/jpeg", 0.9);
    if (backdropUrls.size > 20) backdropUrls.clear();
    backdropUrls.set(key, u);
  }
  return u;
}

/* ── 상태 (사람·배경 나누기 준비·느림) ── */
type Load = "off" | "loading" | "ready" | "failed";
export type CamFxStatus = { seg: Load; face: Load; slow: boolean };
let status: CamFxStatus = { seg: "off", face: "off", slow: false };
const setStatus = (p: Partial<CamFxStatus>) => {
  const n = { ...status, ...p };
  if (n.seg === status.seg && n.face === status.face && n.slow === status.slow) return;
  status = n;
  emit();
};
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
const snap = () => `${JSON.stringify(getCamFx())}|${status.seg}|${status.face}|${status.slow}|${getCamFxImages().map((x) => x.length).join(",")}`;
/** 화면에서 — [설정, 바꾸기, 상태] */
export function useCamFx(): [CamFx, (n: CamFx) => void, CamFxStatus] {
  useSyncExternalStore(subscribe, snap, () => "");
  return [getCamFx(), setCamFx, status];
}

/* ── MediaPipe 불러오기는 하나씩 차례로 — 불러올 때 공용 자리(ModuleFactory)를 잠깐 쓰고 비우므로,
   배경(나누기)과 얼굴(점 찾기)을 동시에 불러오면 한쪽이 "ModuleFactory not set" 으로 실패한다 (2026-12-18 배경 안 먹힘) ── */
let mpQueue: Promise<unknown> = Promise.resolve();
export function mpLoad<T>(make: () => Promise<T>): Promise<T> {
  const p = mpQueue.then(make, make);
  mpQueue = p.catch(() => {});
  return p;
}
export let camFxError = ""; // 마지막으로 못 불러온 까닭 (화면에 작게)

/* ── 사람·배경 나누기 (MediaPipe, 처음 켤 때 한 번만 불러온다) ── */
type Seg = import("@mediapipe/tasks-vision").ImageSegmenter;
let segP: Promise<Seg | null> | null = null;
function loadSeg(): Promise<Seg | null> {
  if (!segP) {
    setStatus({ seg: "loading" });
    segP = mpLoad(async () => {
      const { FilesetResolver, ImageSegmenter } = await import("@mediapipe/tasks-vision");
      const fs = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
      const make = (delegate: "GPU" | "CPU") => ImageSegmenter.createFromOptions(fs, {
        baseOptions: { modelAssetPath: "/mediapipe/selfie_segmenter_landscape.tflite", delegate },
        runningMode: "VIDEO",
        outputConfidenceMasks: true,
        outputCategoryMask: false,
      });
      return await make("GPU").catch(() => make("CPU"));
    }).then((s) => {
      setStatus({ seg: "ready" });
      return s;
    }, (e) => {
      console.warn("[camFx] 사람·배경 나누기를 불러오지 못함", e);
      camFxError = String((e as Error)?.message || e);
      setStatus({ seg: "failed" });
      return null;
    });
  }
  return segP;
}
let segTs = 0; // 같은 나누기를 여러 카메라가 써도 시각은 늘 늘어나게

/* ── 얼굴 점 찾기 (얼굴 갸름하게 — 켤 때만 불러온다) ── */
type Face = import("@mediapipe/tasks-vision").FaceLandmarker;
let faceP: Promise<Face | null> | null = null;
function loadFace(): Promise<Face | null> {
  if (!faceP) {
    setStatus({ face: "loading" });
    faceP = mpLoad(async () => {
      const { FilesetResolver, FaceLandmarker } = await import("@mediapipe/tasks-vision");
      const fs = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
      const make = (delegate: "GPU" | "CPU") => FaceLandmarker.createFromOptions(fs, {
        baseOptions: { modelAssetPath: "/mediapipe/face_landmarker.task", delegate },
        runningMode: "VIDEO",
        numFaces: 1,
      });
      return await make("GPU").catch(() => make("CPU"));
    }).then((f) => {
      setStatus({ face: "ready" });
      return f;
    }, (e) => {
      console.warn("[camFx] 얼굴 점 찾기를 불러오지 못함", e);
      camFxError = String((e as Error)?.message || e);
      setStatus({ face: "failed" });
      return null;
    });
  }
  return faceP;
}
let faceTs = 0;
// 얼굴 점 번호 (MediaPipe 얼굴 478점) — 코끝, 얼굴 양옆, 당길 자리(왼쪽 볼·턱 3, 오른쪽 3)와 세기
const NOSE = 1, SIDE_L = 234, SIDE_R = 454;
const PULL: [number, number][] = [[132, 0.8], [172, 1], [150, 0.7], [361, 0.8], [397, 1], [379, 0.7]];
const FACE_PTS = [NOSE, SIDE_L, SIDE_R, ...PULL.map((x) => x[0])];

/* ── WebGL ── */
const VS = `#version 300 es
in vec2 p; out vec2 uv; uniform float flip;
void main(){ uv = vec2((p.x + 1.0) * 0.5, flip > 0.5 ? (1.0 - p.y) * 0.5 : (p.y + 1.0) * 0.5); gl_Position = vec4(p, 0.0, 1.0); }`;
// 가우스 흐림 한 방향 (9칸을 5번 읽기)
const FS_BLUR = `#version 300 es
precision mediump float; in vec2 uv; out vec4 o; uniform sampler2D src; uniform vec2 dir;
void main(){
  vec4 c = texture(src, uv) * 0.2270270270;
  c += (texture(src, uv + dir * 1.3846153846) + texture(src, uv - dir * 1.3846153846)) * 0.3162162162;
  c += (texture(src, uv + dir * 3.2307692308) + texture(src, uv - dir * 3.2307692308)) * 0.0702702703;
  o = c;
}`;
// 마무리: 피부 보정 → 색 보정 → 배경 합치기
const FS_MAIN = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D cam; uniform sampler2D mask; uniform sampler2D bgBlur; uniform sampler2D bgImg;
uniform vec2 texel; uniform float skin; uniform float hasMask; uniform int bgMode;
uniform mat3 M; uniform vec3 Moff; uniform float useM; uniform vec4 imgFit; uniform float edge; uniform vec2 maskTexel;
uniform int gradMode; uniform float fade; uniform float spread;
uniform vec4 ctrl[6]; uniform float ctrlR; uniform int nCtrl; uniform vec2 res; uniform float mirror; uniform float flipY;
// 얼굴 갸름하게 — 당길 자리 둘레를 안쪽으로 (가운데일수록 많이, 둘레 밖은 그대로)
vec2 warp(vec2 q){
  if (nCtrl == 0) return q;
  vec2 p = q * res; vec2 s = p;
  for (int i = 0; i < 6; i++) {
    if (i >= nCtrl) break;
    float r = length(p - ctrl[i].xy) / ctrlR;
    if (r < 1.0) { float w = 1.0 - r * r; s -= ctrl[i].zw * w * w; }
  }
  return s / res;
}
vec3 grade(vec3 c){ return useM > 0.5 ? clamp(M * c + Moff, 0.0, 1.0) : c; }
float skinOf(vec3 c){
  float y = dot(c, vec3(0.299, 0.587, 0.114));
  float cb = 0.5 + dot(c, vec3(-0.168736, -0.331264, 0.5));
  float cr = 0.5 + dot(c, vec3(0.5, -0.418688, -0.081312));
  float a = smoothstep(0.50, 0.54, cr) * (1.0 - smoothstep(0.66, 0.70, cr));
  float b = smoothstep(0.34, 0.38, cb) * (1.0 - smoothstep(0.50, 0.54, cb));
  return a * b * smoothstep(0.12, 0.22, y);
}
void main(){
  vec2 cuv = vec2(mirror > 0.5 ? 1.0 - uv.x : uv.x, flipY > 0.5 ? 1.0 - uv.y : uv.y); // 좌우·상하 반전 — 카메라(·흐린 배경)만, 배경 사진은 그대로
  vec2 wuv = warp(cuv); // 사람(카메라·나누기)만 당기고 배경 사진·흐림은 그대로
  vec3 c = texture(cam, wuv).rgb;
  float pm = hasMask > 0.5 ? texture(mask, wuv).r : 1.0;
  if (skin > 0.001) {
    // 결은 지우고 선(눈·입·머리카락)은 살리는 흐림 — 색이 비슷한 이웃만 섞는다
    vec3 acc = c; float wsum = 1.0;
    for (int ring = 1; ring <= 2; ring++) {
      float r = float(ring) * (2.5 + 3.5 * skin);
      for (int i = 0; i < 8; i++) {
        float a = (float(i) + (ring == 2 ? 0.5 : 0.0)) * 0.7853981634;
        vec3 s = texture(cam, wuv + vec2(cos(a), sin(a)) * r * texel).rgb;
        vec3 d = s - c;
        float w = exp(-dot(d, d) * 180.0) * (ring == 1 ? 1.0 : 0.7);
        acc += s * w; wsum += w;
      }
    }
    vec3 sm = acc / wsum;
    float k = skinOf(c) * (hasMask > 0.5 ? smoothstep(0.4, 0.8, pm) : 1.0);
    c = mix(c, sm, clamp(skin * 1.1, 0.0, 0.95) * k);
    c += skin * k * 0.035; // 살짝 화사하게
  }
  vec3 fg = grade(c);
  if (bgMode == 0 || (hasMask < 0.5 && gradMode == 0)) { o = vec4(fg, 1.0); return; }
  vec3 bg = bgMode == 1 ? grade(texture(bgBlur, cuv).rgb) : texture(bgImg, uv * imgFit.xy + imgFit.zw).rgb;
  // 그라디언트 — 가운데는 실제 카메라, 화면 가장자리로 갈수록 배경 (사람을 따라다니지 않는 고정 모양)
  float ac = 1.0;
  if (gradMode == 1) {
    float d = length((uv - 0.5) * 2.0);
    float hi = 1.3 - 0.55 * fade; // 여기부터 바깥은 배경만
    float lo = max(0.0, hi - (0.1 + 0.9 * spread)); // 여기부터 안쪽은 실제 화면만 — 그 사이가 그라디언트
    ac = 1.0 - smoothstep(lo, hi, d);
    if (hasMask < 0.5) { o = vec4(mix(bg, fg, ac), 1.0); return; }
  }
  // 가장자리 — 경계를 번지게(주변 평균) 하고 사람 안쪽으로 조금 좁혀서, 뒤 벽 색(흰 테두리)이 남지 않게
  float r = 1.0 + 3.0 * edge;
  float mb = pm * 0.2;
  for (int i = 0; i < 8; i++) {
    float an = float(i) * 0.7853981634;
    mb += texture(mask, wuv + vec2(cos(an), sin(an)) * r * maskTexel).r * 0.1;
  }
  float mid = 0.5 + 0.22 * edge, wid = 0.12 + 0.18 * edge;
  float a = smoothstep(mid - wid, mid + wid, mb);
  if (gradMode == 1) a = max(ac, smoothstep(0.35, 0.8, mb)); // 사람이 화면 끝에 걸쳐도(어깨·몸) 사진에 덮이지 않게
  o = vec4(mix(bg, fg, a), 1.0);
}`;

function compile(gl: WebGL2RenderingContext, fs: string): WebGLProgram {
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader");
    return s;
  };
  const p = gl.createProgram()!;
  gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(p, 0, "p");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link");
  return p;
}
function newTex(gl: WebGL2RenderingContext): WebGLTexture {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

/** 지금 보정 중인 카메라 (견본 그림용) */
let liveVideo: HTMLVideoElement | null = null;
/** 필터 견본에 쓸 지금 카메라 한 장 (작게). 카메라가 없으면 "" */
export function camFxThumb(): string {
  const v = liveVideo;
  if (!v || v.readyState < 2 || !v.videoWidth) return "";
  const c = document.createElement("canvas");
  c.width = 192;
  c.height = Math.round((192 * v.videoHeight) / v.videoWidth);
  c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8);
}

const SEG_W = 256, SEG_H = 144;

/**
 * 카메라 영상 → 보정된 영상. 보정을 다 꺼도 그대로 지나가므로 녹화 중에 켜고 꺼도 된다.
 *  돌려준 영상을 끄면(stop) 원래 카메라도 꺼진다. WebGL 이 안 되는 PC면 원래 카메라 그대로.
 */
export function fxStream(raw: MediaStream): MediaStream {
  const track = raw.getVideoTracks()[0];
  if (!track || typeof document === "undefined") return raw;
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 720;
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
  if (!gl) return raw;
  let progMain: WebGLProgram, progBlur: WebGLProgram;
  try {
    progMain = compile(gl, FS_MAIN);
    progBlur = compile(gl, FS_BLUR);
  } catch (e) {
    console.warn("[camFx] WebGL 준비 실패 — 보정 없이", e);
    return raw;
  }
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.srcObject = raw;
  v.play().catch(() => {});
  liveVideo = v;

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

  const tCam = newTex(gl), tMask = newTex(gl), tImg = newTex(gl);
  // 배경 흐림용 작은 화판 두 장 (주고받기)
  const small = [0, 1].map(() => {
    const t = newTex(gl);
    const f = gl.createFramebuffer()!;
    return { t, f, w: 0, h: 0 };
  });
  const sizeSmall = (w: number, h: number) => {
    for (const s of small) {
      if (s.w === w && s.h === h) continue;
      s.w = w;
      s.h = h;
      gl.bindTexture(gl.TEXTURE_2D, s.t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.t, 0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  const U = (p: WebGLProgram, n: string) => gl.getUniformLocation(p, n);
  const uB = { src: U(progBlur, "src"), dir: U(progBlur, "dir"), flip: U(progBlur, "flip") };
  const uM = {
    cam: U(progMain, "cam"), mask: U(progMain, "mask"), bgBlur: U(progMain, "bgBlur"), bgImg: U(progMain, "bgImg"),
    texel: U(progMain, "texel"), skin: U(progMain, "skin"), hasMask: U(progMain, "hasMask"), bgMode: U(progMain, "bgMode"),
    gradMode: U(progMain, "gradMode"), fade: U(progMain, "fade"), spread: U(progMain, "spread"),
    edge: U(progMain, "edge"), mirror: U(progMain, "mirror"), flipY: U(progMain, "flipY"), maskTexel: U(progMain, "maskTexel"),
    ctrl: U(progMain, "ctrl"), ctrlR: U(progMain, "ctrlR"), nCtrl: U(progMain, "nCtrl"), res: U(progMain, "res"),
    M: U(progMain, "M"), Moff: U(progMain, "Moff"), useM: U(progMain, "useM"), imgFit: U(progMain, "imgFit"), flip: U(progMain, "flip"),
  };

  // 사람·배경 나누기 — 작은 그림으로 (빠르게), 앞뒤 칸을 섞어 가장자리가 떨리지 않게
  const segCv = document.createElement("canvas");
  segCv.width = SEG_W;
  segCv.height = SEG_H;
  const segG = segCv.getContext("2d", { willReadFrequently: false })!;
  let seg: Seg | null = null;
  let segAsked = false;
  let prevMask: Float32Array | null = null;
  const mask8 = new Uint8Array(SEG_W * SEG_H);
  let hasMask = false;
  let segCost = 0; // 나누기에 걸린 시간 (평균, ms)
  let segRuns = 0;
  let segErrs = 0, faceErrs = 0;
  let n = 0;

  // 얼굴 점 찾기 — 중간 크기 그림으로, 점은 앞뒤 칸을 섞어 떨리지 않게
  const faceCv = document.createElement("canvas");
  faceCv.width = 640;
  faceCv.height = 360;
  const faceG = faceCv.getContext("2d")!;
  let face: Face | null = null;
  let faceAsked = false;
  let facePts: Map<number, [number, number]> | null = null; // 0~1 자리
  let faceMiss = 0;
  let faceCost = 0;
  let faceRuns = 0;

  // 배경 사진
  let imgKey = "";
  let imgW = 1280, imgH = 720;
  const pickImage = (f: CamFx) => {
    const pick = f.bgPick || BG_PRESETS[0].id;
    const mi = mineIndex(pick);
    const mine = mi >= 0 ? getCamFxImages()[mi] || "" : "";
    const key = mi >= 0 ? `mine${mi}:${mine.length}:${mine.slice(-32)}` : pick === "color" ? `color:${okHex(f.bgColor)}` : pick;
    if (key === imgKey) return;
    imgKey = key;
    const put = (src: TexImageSource, w: number, h: number) => {
      if (imgKey !== key || dead) return;
      gl.bindTexture(gl.TEXTURE_2D, tImg);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      imgW = w;
      imgH = h;
    };
    if (mine) loadImg(mine).then((i) => put(i, i.naturalWidth, i.naturalHeight)).catch(() => {});
    else if (pick === "color") {
      const c = colorCanvas(f.bgColor);
      put(c, c.width, c.height);
    } else {
      const c = presetOf(pick) || presetOf(BG_PRESETS[0].id)!; // 지운 내 사진이면 첫 기본 배경
      put(c, c.width, c.height);
    }
  };

  let dead = false;
  const frame = () => {
    if (dead || v.readyState < 2 || !v.videoWidth) return;
    if (!ot.enabled) return; // 미리 켜 둔 카메라가 화면에 안 나오는 동안은 쉰다 (보정·배경 지우기를 돌리지 않게, 2026-12-24)
    const f = getCamFx();
    const W = v.videoWidth, H = v.videoHeight;
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tCam);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v);

    // 사람·배경 나누기
    const wantSeg = needSeg(f);
    if (wantSeg && !segAsked) {
      segAsked = true;
      loadSeg().then((s) => {
        seg = s;
      });
    }
    if (!wantSeg) {
      hasMask = false;
      prevMask = null;
    } else if (seg && n % (segCost > 30 ? 3 : segCost > 18 ? 2 : 1) === 0) {
      const t0 = performance.now();
      segG.drawImage(v, 0, 0, SEG_W, SEG_H);
      segTs = Math.max(segTs + 1, Math.round(t0));
      try {
        seg.segmentForVideo(segCv, segTs, (res) => {
          const ms = res.confidenceMasks;
          const m = ms && (ms.length > 1 ? ms[ms.length - 1] : ms[0]);
          if (!m) return;
          const a = m.getAsFloat32Array();
          if (a.length !== SEG_W * SEG_H) return;
          const p = prevMask && prevMask.length === a.length ? prevMask : null;
          const nx = new Float32Array(a.length);
          for (let i = 0; i < a.length; i++) {
            const x = p ? a[i] * 0.65 + p[i] * 0.35 : a[i];
            nx[i] = x;
            mask8[i] = x <= 0 ? 0 : x >= 1 ? 255 : (x * 255) | 0;
          }
          prevMask = nx;
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, tMask);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, SEG_W, SEG_H, 0, gl.RED, gl.UNSIGNED_BYTE, mask8);
          hasMask = true;
        });
      } catch (e) {
        console.warn("[camFx] 나누기 실패", e);
        if (++segErrs === 15) {
          camFxError = String((e as Error)?.message || e);
          setStatus({ seg: "failed" });
        }
      }
      const cost = performance.now() - t0;
      if (++segRuns > 5) segCost = segCost ? segCost * 0.9 + cost * 0.1 : cost;
      setStatus({ slow: segCost + faceCost > 45 });
    }
    // 얼굴 점 찾기
    const slim = Math.max(0, Math.min(1, f.slim || 0));
    if (slim > 0.001 && !faceAsked) {
      faceAsked = true;
      loadFace().then((x) => {
        face = x;
      });
    }
    if (slim <= 0.001) facePts = null;
    else if (face && n % (faceCost > 30 ? 3 : faceCost > 18 ? 2 : 1) === 0) {
      const t0 = performance.now();
      faceG.drawImage(v, 0, 0, faceCv.width, faceCv.height);
      faceTs = Math.max(faceTs + 1, Math.round(t0));
      try {
        const lm = face.detectForVideo(faceCv, faceTs).faceLandmarks?.[0];
        if (lm && lm.length > SIDE_R) {
          faceMiss = 0;
          const nx = new Map<number, [number, number]>();
          for (const i of FACE_PTS) {
            const p = facePts?.get(i);
            nx.set(i, p ? [p[0] * 0.5 + lm[i].x * 0.5, p[1] * 0.5 + lm[i].y * 0.5] : [lm[i].x, lm[i].y]);
          }
          facePts = nx;
        } else if (++faceMiss > 8) facePts = null;
      } catch (e) {
        console.warn("[camFx] 얼굴 찾기 실패", e);
        if (++faceErrs === 15) {
          camFxError = String((e as Error)?.message || e);
          setStatus({ face: "failed" });
        }
      }
      const cost = performance.now() - t0;
      if (++faceRuns > 5) faceCost = faceCost ? faceCost * 0.9 + cost * 0.1 : cost; // 처음 몇 번은 AI 데우는 시간이라 빼고 잰다
      setStatus({ slow: segCost + faceCost > 45 });
    }
    n++;

    // 배경 흐림 — 1/4 크기에서 여러 번
    const bgMode = f.bg === "blur" ? 1 : f.bg === "image" ? 2 : 0;
    const grad = f.bgWay !== "cut";
    if (bgMode === 1 && (hasMask || grad)) {
      const sw = Math.max(2, Math.round(W / 4)), sh = Math.max(2, Math.round(H / 4));
      sizeSmall(sw, sh);
      gl.useProgram(progBlur);
      gl.uniform1f(uB.flip, 0);
      gl.uniform1i(uB.src, 0);
      gl.viewport(0, 0, sw, sh);
      const amt = 0.6 + 2.4 * Math.max(0, Math.min(1, f.blur ?? 0.6));
      const pass = (from: WebGLTexture, to: number, dx: number, dy: number) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, small[to].f);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, from);
        gl.uniform2f(uB.dir, dx, dy);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
      pass(tCam, 0, 0, 0);
      for (let i = 0; i < 3; i++) {
        pass(small[0].t, 1, amt / sw, 0);
        pass(small[1].t, 0, 0, amt / sh);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    if (bgMode === 2) pickImage(f);

    // 마무리
    gl.useProgram(progMain);
    gl.viewport(0, 0, W, H);
    gl.uniform1f(uM.flip, 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tCam);
    gl.uniform1i(uM.cam, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, tMask);
    gl.uniform1i(uM.mask, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, small[0].t);
    gl.uniform1i(uM.bgBlur, 2);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, tImg);
    gl.uniform1i(uM.bgImg, 3);
    gl.uniform2f(uM.texel, 1 / W, 1 / H);
    gl.uniform1f(uM.skin, Math.max(0, Math.min(1, f.skin || 0)));
    gl.uniform1f(uM.hasMask, hasMask ? 1 : 0);
    gl.uniform1f(uM.edge, grad ? 0.5 : Math.max(0, Math.min(1, f.edge ?? EDGE_DEFAULT)));
    gl.uniform1i(uM.gradMode, grad ? 1 : 0);
    gl.uniform1f(uM.fade, Math.max(0, Math.min(1, f.fade ?? FADE_DEFAULT)));
    gl.uniform1f(uM.spread, Math.max(0, Math.min(1, f.spread ?? SPREAD_DEFAULT)));
    gl.uniform2f(uM.maskTexel, 1 / SEG_W, 1 / SEG_H);
    gl.uniform2f(uM.res, W, H);
    if (slim > 0.001 && facePts) {
      const P = (i: number) => {
        const q = facePts!.get(i)!;
        return [q[0] * W, q[1] * H];
      };
      const [cx] = P(NOSE);
      const [lx, ly] = P(SIDE_L), [rx, ry] = P(SIDE_R);
      const faceW = Math.hypot(rx - lx, ry - ly);
      const arr: number[] = [];
      for (const [i, k] of PULL) {
        const [px, py] = P(i);
        const dx = cx - px;
        const m = slim * 0.2 * k; // 최대(100)도 자연스러운 정도까지만 — 턱 자리가 얼굴 너비의 8% 안팎 안쪽으로
        arr.push(px, py, dx * m, -Math.abs(dx) * 0.1 * m);
      }
      gl.uniform4fv(uM.ctrl, arr);
      gl.uniform1f(uM.ctrlR, Math.max(8, faceW * 0.32));
      gl.uniform1i(uM.nCtrl, PULL.length);
    } else gl.uniform1i(uM.nCtrl, 0);
    gl.uniform1i(uM.bgMode, bgMode === 1 && !small[0].w ? 0 : bgMode);
    gl.uniform1f(uM.mirror, f.mirror ? 1 : 0);
    gl.uniform1f(uM.flipY, f.flipV ? 1 : 0);
    const Mx = adjMatrix(f.adj);
    gl.uniform1f(uM.useM, Mx ? 1 : 0);
    if (Mx) {
      gl.uniformMatrix3fv(uM.M, false, [Mx[0][0], Mx[1][0], Mx[2][0], Mx[0][1], Mx[1][1], Mx[2][1], Mx[0][2], Mx[1][2], Mx[2][2]]);
      gl.uniform3f(uM.Moff, Mx[0][3], Mx[1][3], Mx[2][3]);
    }
    // 배경 사진은 화면을 꽉 채우게 (넘치는 쪽은 가운데만)
    const ai = imgW / imgH, ao = W / H;
    if (ai > ao) gl.uniform4f(uM.imgFit, ao / ai, 1, (1 - ao / ai) / 2, 0);
    else gl.uniform4f(uM.imgFit, 1, ai / ao, 0, (1 - ai / ao) / 2);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  // 그리기 신호(requestAnimationFrame)는 창을 내리면 멈춘다 — 시계로 그린다 (녹화 조정실과 같게)
  const timer = window.setInterval(frame, 1000 / 30);

  const out = canvas.captureStream(30);
  const ot = out.getVideoTracks()[0];
  const stopAll = () => {
    if (dead) return;
    dead = true;
    clearInterval(timer);
    raw.getTracks().forEach((t) => t.stop());
    v.srcObject = null;
    if (liveVideo === v) liveVideo = null;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
  const origStop = ot.stop.bind(ot);
  ot.stop = () => {
    origStop();
    stopAll();
  };
  // 카메라가 빠지면 보정된 영상도 끝 (다시 열기가 알아서 돈다)
  track.addEventListener("ended", () => {
    origStop();
    stopAll();
    ot.dispatchEvent(new Event("ended"));
  });
  return out;
}
