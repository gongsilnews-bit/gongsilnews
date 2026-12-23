/**
 * 틀형 영상 그리기 · MP4 만들기 — 미리보기와 MP4 가 같은 함수로 그린다.
 * MP4: 크롬 영상 압축(WebCodecs H.264) → mp4-muxer (동영상studio webExport 와 같은 방식). 회원 PC 에서만, 서버로 보내지 않음.
 */
import { Muxer, ArrayBufferTarget } from "mp4-muxer";
import { bodyOf, secOf, type TplPick } from "./index";
import { FADE, FPS, H, W, type DrawCtx, type ListingData, type MediaMap, type TplScene } from "./types";

export type Timeline = { scene: TplScene; start: number; dur: number }[];

const durOf = (s: TplScene, pk: TplPick) => secOf(bodyOf(pk.body), s);
/** 장면마다 시작·길이 — 다음 장면은 FADE 초 겹쳐 시작 */
export function timeline(seq: TplScene[], pk: TplPick): Timeline {
  let t = 0;
  return seq.map((scene, i) => {
    const dur = durOf(scene, pk);
    const row = { scene, start: t, dur };
    t += dur - (i < seq.length - 1 ? FADE : 0);
    return row;
  });
}
export const totalOf = (tl: Timeline) => (tl.length ? tl[tl.length - 1].start + tl[tl.length - 1].dur : 0);

/** 사진·동영상 읽기 — 자료 번호 → 그림(사진) 또는 video(동영상, 소리 없이) */
export async function loadMedia(items: { slot: number; kind?: "image" | "video" }[], get: (slot: number) => Promise<Blob | null>): Promise<MediaMap> {
  const map: MediaMap = new Map();
  const seen = new Set<number>();
  await Promise.all(items.filter((x) => !seen.has(x.slot) && seen.add(x.slot)).map(async ({ slot, kind }) => {
    const b = await get(slot).catch(() => null);
    if (!b) return;
    const url = URL.createObjectURL(b);
    if (kind === "video") {
      const v = document.createElement("video");
      v.muted = true;
      v.playsInline = true;
      v.preload = "auto";
      v.src = url;
      const ok = await new Promise<boolean>((res) => {
        v.addEventListener("loadeddata", () => res(true), { once: true });
        v.addEventListener("error", () => res(false), { once: true });
        setTimeout(() => res(v.readyState >= 2), 15000);
      });
      if (ok) map.set(slot, v);
      return;
    }
    const im = new Image();
    await new Promise<void>((ok) => { im.onload = () => ok(); im.onerror = () => ok(); im.src = url; });
    if (im.naturalWidth) map.set(slot, im);
  }));
  return map;
}
/** 다 쓴 동영상 멈추고 놓기 */
export const stopMedia = (m: MediaMap | null) => m?.forEach((v) => { if (v instanceof HTMLVideoElement) { v.pause(); v.removeAttribute("src"); v.load(); } });

/** t초에 동영상마다 보여야 할 시각 — 그 장면이 시작한 뒤 흐른 시간 (두 번째 자리는 장면 가운데쯤부터) */
export function mediaTimes(tl: Timeline, t: number): Map<number, number> {
  const out = new Map<number, number>();
  tl.forEach((r, i) => {
    if (t < r.start || t >= r.start + r.dur + (i === tl.length - 1 ? 1 : 0)) return;
    const lt = Math.min(r.dur, t - r.start);
    if (r.scene.media !== undefined && !out.has(r.scene.media)) out.set(r.scene.media, lt);
    if (r.scene.media2 !== undefined && !out.has(r.scene.media2)) out.set(r.scene.media2, Math.max(0, lt - (r.dur / 2 - 0.3)));
  });
  return out;
}
const clampV = (v: HTMLVideoElement, at: number) => Math.max(0, Math.min(at, (v.duration || 0) - 0.05));
/** 미리보기 — 재생 중이면 틀어 두고 많이 어긋날 때만 맞춤, 멈춰 있으면 그 자리로 */
export function syncMedia(m: MediaMap | null, tl: Timeline, t: number, playing: boolean) {
  if (!m) return;
  const want = mediaTimes(tl, t);
  m.forEach((v, slot) => {
    if (!(v instanceof HTMLVideoElement)) return;
    const at = want.get(slot);
    if (at === undefined) { if (!v.paused) v.pause(); return; }
    const c = clampV(v, at);
    if (playing) {
      if (v.paused && c < (v.duration || 0) - 0.06) void v.play().catch(() => {});
      if (Math.abs(v.currentTime - c) > 0.3) v.currentTime = c;
    } else {
      if (!v.paused) v.pause();
      if (Math.abs(v.currentTime - c) > 0.04) v.currentTime = c;
    }
  });
}
/** 동영상 하나를 정확한 시각으로 (MP4 만들 때 — 같은 t 면 같은 그림) */
function seekVideo(v: HTMLVideoElement, at: number) {
  return new Promise<void>((res) => {
    if (Math.abs(v.currentTime - at) < 0.001) return res();
    const done = () => { v.removeEventListener("seeked", done); res(); };
    v.addEventListener("seeked", done);
    setTimeout(done, 1500);
    v.currentTime = at;
  });
}

/** 효과 영상 읽기 (public/tpl-fx) — play 면 미리보기용으로 계속 돌린다, 아니면 MP4 만들 때 장면마다 시각을 맞춘다 */
export type FxMap = Map<string, HTMLVideoElement>;
export async function loadFx(pk: TplPick, play: boolean): Promise<FxMap> {
  const map: FxMap = new Map();
  await Promise.all((bodyOf(pk.body).fx || []).map(async (f) => {
    if (map.has(f.src)) return;
    const v = document.createElement("video");
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = f.src;
    const ok = await new Promise<boolean>((res) => {
      v.addEventListener("loadeddata", () => res(true), { once: true });
      v.addEventListener("error", () => res(false), { once: true });
      setTimeout(() => res(v.readyState >= 2), 8000);
    });
    if (!ok) return;
    if (play) void v.play().catch(() => {});
    map.set(f.src, v);
  }));
  return map;
}
export const stopFx = (fx: FxMap | null) => fx?.forEach((v) => { v.pause(); v.removeAttribute("src"); v.load(); });
/** 효과 영상을 t초 자리로 (MP4 만들 때 — 같은 t 면 같은 그림) */
async function seekFx(fx: FxMap, t: number) {
  await Promise.all(Array.from(fx.values()).map((v) => new Promise<void>((res) => {
    const at = v.duration ? t % v.duration : 0;
    if (Math.abs(v.currentTime - at) < 0.001) return res();
    const done = () => { v.removeEventListener("seeked", done); res(); };
    v.addEventListener("seeked", done);
    setTimeout(done, 800);
    v.currentTime = at;
  })));
}

/** 글꼴이 다 읽힌 뒤에 그려야 첫 장면 글자가 기본 글꼴로 찍히지 않는다 */
export async function fontsReady() {
  try {
    await Promise.all([document.fonts.load("800 40px 'Pretendard Variable'"), document.fonts.load("500 40px 'Pretendard Variable'")]);
    await document.fonts.ready;
  } catch {}
}

/** t초 화면 한 장 */
export function drawAt(g: CanvasRenderingContext2D, tl: Timeline, t: number, data: ListingData, pk: TplPick, imgs: MediaMap, fx?: FxMap | null) {
  const body = bodyOf(pk.body);
  const photos = tl.filter((r) => r.scene.kind === "photo");
  const firstPhoto = tl.find((r) => r.scene.kind === "cover")?.scene.media ?? photos[0]?.scene.media;
  const all = Array.from(new Set(tl.flatMap((r) => [r.scene.media, r.scene.media2]).filter((x): x is number => typeof x === "number")));
  g.fillStyle = "#000";
  g.fillRect(0, 0, W, H);
  const fxA = (body.fx || []).map(() => 0); // 효과 영상 세기 — 보이는 장면 중 가장 센 것
  tl.forEach((r, i) => {
    if (t < r.start || t >= r.start + r.dur + (i === tl.length - 1 ? 1 : 0)) return;
    const lt = Math.min(r.dur, t - r.start);
    const c: DrawCtx = {
      data, accent: body.accent, index: i, total: tl.length, firstPhoto, photos: all,
      img: (n) => (n === undefined ? null : imgs.get(n) || null),
      photoNo: photos.findIndex((x) => x === r) + 1, photoTotal: photos.length,
    };
    // 앞 장면 위로 서서히 나타남
    g.save();
    g.globalAlpha = i > 0 && lt < FADE ? lt / FADE : 1;
    (body.fx || []).forEach((f, j) => { fxA[j] = Math.max(fxA[j], f.alpha(r.scene, lt, r.dur) * g.globalAlpha); });
    body.draw(g, r.scene, lt, r.dur, c);
    g.restore();
  });
  // 효과 영상 — 검은 바탕은 사라지고 빛만 남게 (screen)
  (body.fx || []).forEach((f, j) => {
    const v = fx?.get(f.src);
    if (!v || v.readyState < 2 || fxA[j] <= 0.001) return;
    g.save();
    g.globalCompositeOperation = "screen";
    g.globalAlpha = Math.min(1, fxA[j]);
    g.drawImage(v, 0, 0, W, H);
    g.restore();
  });
}

/** MP4 만들기 (소리 없음 — 배경 음악은 다음 판) — 효과 영상은 장면마다 시각을 맞춰 그린다 */
export async function renderMp4(tl: Timeline, data: ListingData, pk: TplPick, imgs: MediaMap, onProgress: (f: number) => void, cancelled: () => boolean): Promise<Blob> {
  const VE = (window as unknown as { VideoEncoder?: any }).VideoEncoder; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!VE) throw new Error("이 PC에서는 영상 만들기를 쓸 수 없어요. 공실뉴스studio 앱에서 해 주세요.");
  await fontsReady();
  const fx = await loadFx(pk, false);
  imgs.forEach((v) => { if (v instanceof HTMLVideoElement) v.pause(); }); // 미리보기에서 돌던 동영상 멈춤 — 장면마다 시각을 맞춰 그린다
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d")!;
  const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: "avc", width: W, height: H, frameRate: FPS }, fastStart: "in-memory" });
  let encErr: unknown = null;
  const venc = new VE({ output: (chunk: unknown, meta: unknown) => muxer.addVideoChunk(chunk as never, meta as never), error: (e: unknown) => { encErr = e; } });
  let codec = "";
  for (const c of ["avc1.640028", "avc1.4D0028", "avc1.42E028", "avc1.640033"]) {
    const ok = await VE.isConfigSupported({ codec: c, width: W, height: H, bitrate: 8_000_000, framerate: FPS }).then((r: { supported: boolean }) => r.supported).catch(() => false);
    if (ok) { codec = c; break; }
  }
  if (!codec) throw new Error("이 PC에서는 H.264 영상 압축을 쓸 수 없어요.");
  venc.configure({ codec, width: W, height: H, bitrate: 8_000_000, framerate: FPS, avc: { format: "avc" } });
  const frames = Math.ceil(totalOf(tl) * FPS);
  const VF = (window as unknown as { VideoFrame: any }).VideoFrame; // eslint-disable-line @typescript-eslint/no-explicit-any
  for (let f = 0; f < frames; f++) {
    if (cancelled()) { try { venc.close(); } catch {} stopFx(fx); throw new Error("그만뒀어요"); }
    if (encErr) throw encErr;
    if (fx.size) await seekFx(fx, f / FPS);
    // 동영상 — 이 장면에서 흐른 시간 자리로 맞춘 뒤 그린다
    for (const [slot, at] of mediaTimes(tl, f / FPS)) {
      const v = imgs.get(slot);
      if (v instanceof HTMLVideoElement) await seekVideo(v, clampV(v, at));
    }
    drawAt(g, tl, f / FPS, data, pk, imgs, fx);
    const frame = new VF(cv, { timestamp: Math.round((f * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
    venc.encode(frame, { keyFrame: f % (FPS * 2) === 0 });
    frame.close();
    // 압축이 밀리면 잠깐 기다림 (메모리 안 넘치게)
    while (venc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 5));
    if (f % 10 === 0) { onProgress(f / frames); await new Promise((r) => setTimeout(r, 0)); }
  }
  await venc.flush();
  stopFx(fx);
  if (encErr) throw encErr;
  muxer.finalize();
  onProgress(1);
  return new Blob([(muxer.target as ArrayBufferTarget).buffer], { type: "video/mp4" });
}
