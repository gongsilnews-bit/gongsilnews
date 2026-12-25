// 굽기 전에 — 사진 올리기·스티커의 애니메이션을 칸(1/30초)마다 투명 PNG 로 그려 앱에 넘긴다 (2026-10-19, 회의 3-28 ①)
//  미리보기(Player.tsx lookOf → animCss)와 같은 계산(timeline.animAt)·같은 자리(render.js overlayImage)라 완성 영상 = 미리보기.
//  ffmpeg 만으로는 칸마다 크기를 바꿀 수 없어서, 움직이는 동안의 그림을 여기서 그리고 앱(render.js)은 그 그림을 그대로 얹는다.
//  화면 글자·메인텍스트 애니메이션은 앱이 자막 엔진으로 칸마다 그린다 (render.js animTextEvents).
import type { Layer, Project, VideoBridge } from "./types";
import { fxCanvas, hasFx, maskCanvas, maskOn, type ClipFx } from "./clipFx";
import { syOf, animAt, animOf, clipOrder, cropOf, flatten, imgRect, layerAtTime, layerSpan, layersAt, type FlatItem } from "./timeline";
import { drawTemplate, isMotionStyle, tplFonts } from "./Templates";
import { isStickerMotion, stickerFonts, stickerFrame, type Sticker } from "./Stickers";
import { gifAt, gifNow, isGif, loadGif } from "./gif";
import { drawShapeDeco, hasShape, hasShapeDeco, shapePath, shapePngs, shapeShadowPx } from "./shapes";

const FPS = 30;
const RATIOS: Record<string, [number, number]> = { "16:9": [1920, 1080], "9:16": [1080, 1920], "1:1": [1080, 1080], "4:5": [1080, 1350], "4:3": [1440, 1080] };

/** 굽기와 같은 클립 목록 (고른 클립·이 씬만이면 그것만, 시각은 0부터 다시) — render.js render() 와 같다 */
function itemsFor(p: Project, o: { scope?: string; sceneId?: string; clipIds?: string[] }): FlatItem[] {
  let { items } = flatten(p);
  if (o.scope === "scene" && o.sceneId) {
    const sc = p.scenes.find((s) => s.id === o.sceneId);
    const ids = new Set((sc ? sc.clips : []).map((c) => c.id));
    items = items.filter((x) => ids.has(x.clip.id));
  } else if (o.scope === "selected" && o.clipIds?.length) {
    const ids = new Set(o.clipIds);
    items = items.filter((x) => ids.has(x.clip.id));
  }
  let acc = 0;
  return items.map((x) => {
    const y = { ...x, start: acc };
    acc += x.dur;
    return y;
  });
}

function loadImg(url: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.onload = () => res(im);
    im.onerror = () => rej(new Error("그림을 읽지 못했어요"));
    im.src = url;
  });
}

/**
 * 애니메이션이 있는 사진·스티커 레이어마다 클립별로 칸 그림을 만들어 두고, 굽기에 넘길 프로젝트 사본(layers[].bake)을 돌려준다.
 *  옛 앱(animFrames 없음)이거나 그리다 실패하면 그 레이어는 그대로(움직임 없이) 굽는다.
 */
export async function bakeAnim(p: Project, o: { scope?: string; sceneId?: string; clipIds?: string[] }, b: VideoBridge, onProgress: (text: string, frac: number) => void): Promise<Project> {
  if (!b.animFrames) return p;
  const [W, H] = RATIOS[p.ratio] || RATIOS["16:9"];
  const items = itemsFor(p, o);
  const order = clipOrder(p);
  const out: Project = structuredClone(p);
  // 움직이는 템플릿(경로·카운트다운·슬롯머신 …)은 애니메이션이 없어도 칸마다 다시 그린다
  const gifOf = (l: Layer) => { const a = l.asset ? p.assets[l.asset] : null; return a && isGif(a) ? gifNow(a.url) : null; };
  await Promise.all((p.layers || []).filter((l) => l.type === "image" && !l.off && l.asset && isGif(p.assets[l.asset])).map((l) => loadGif(p.assets[l.asset!].url)));
  const motion = (l: Layer) => Boolean(gifOf(l)) || Boolean(l.stk && (isMotionStyle(l.stk.style) || isStickerMotion(l.stk)));
  // 키프레임 (2026-10-20) — 자리·크기·돌림·진하기가 칸마다 바뀌어서 같이 그린다 (채우기 사진은 키프레임 없음)
  const keyed = (l: Layer) => Boolean(l.kf?.length) && l.fit !== "cover" && l.fit !== "contain";
  const layers = (out.layers || []).filter((l) => l.type === "image" && !l.off && l.asset && p.assets[l.asset]?.kind === "image" && (animOf(p, l) || motion(l) || keyed(l)));
  if (layers.some(motion)) { await tplFonts(); await stickerFonts(); }
  // 할 일 (레이어 × 클립)
  const jobs: { l: Layer; it: FlatItem; a: number; b: number; s0: number; s1: number }[] = [];
  for (const it of items) {
    const here = new Set(layersAt(p, it.clip.id, order).map((x) => x.id));
    for (const l of layers) {
      if (!here.has(l.id)) continue;
      const sp = layerSpan(p, l, items, it.clip.id, p.settings, order);
      if (!sp) continue;
      const s0 = Math.max(0, sp.a), s1 = Math.min(it.dur, sp.b);
      if (s1 - s0 > 0.01) jobs.push({ l, it, a: sp.a, b: sp.b, s0, s1 });
    }
  }
  if (!jobs.length) return p;
  const imgs = new Map<string, HTMLImageElement>();
  let done = 0;
  for (const j of jobs) {
    done++;
    onProgress(`그래픽·사진 움직임을 그리는 중… (${done}/${jobs.length})`, 0);
    const l = j.l;
    const a = p.assets[l.asset!];
    try {
      let img = imgs.get(a.id);
      if (!img) {
        img = await loadImg(a.url);
        imgs.set(a.id, img);
      }
      // 크로마 키·마스크·피부 보정 — 입힌 그림으로 (2026-12-25)
      const art: CanvasImageSource & { width: number; height: number } = hasFx(l.fx) ? fxCanvas(img, img.naturalWidth, img.naturalHeight, l.fx) : img;
      const an = animOf(p, l) || { dur: 0.5 };
      const n = Math.max(1, Math.ceil((j.s1 - j.s0) * FPS));
      // 자리 — render.js overlayImage·미리보기 Player 와 같은 계산 (채우기면 화면 전체)
      const full = l.fit === "cover" || l.fit === "contain";
      let pw = W, ph = H, x0 = 0, y0 = 0;
      if (!full) {
        const r0 = imgRect(l, a, W, H);
        pw = Math.max(8, Math.round(r0.width / 2) * 2);
        ph = Math.max(2, Math.round(((a.width && a.height ? (pw * a.height) / a.width : pw) * syOf(l.fx)) / 2) * 2);
        x0 = Math.round(r0.left + (r0.width - pw) / 2);
        y0 = Math.round(r0.top + (r0.height - ph) / 2);
      }
      const looks = Array.from({ length: n }, (_, k) => {
        const tt = j.s0 + k / FPS;
        const r = animAt(an, tt, j.a, j.b);
        if (keyed(l)) {
          // 그 시각 모습 (미리보기 layerAtTime·imgRect 와 같다) → 처음 자리에서 옮김·크기·돌림·진하기
          const L = layerAtTime(l, tt - j.a);
          const rr = imgRect(L, a, W, H);
          r.dx += (rr.left + rr.width / 2 - (x0 + pw / 2)) / W;
          r.dy += (rr.top + rr.height / 2 - (y0 + ph / 2)) / H;
          r.sc *= rr.width / Math.max(1, pw);
          r.rot += (Number(L.rot) || 0) - (Number(l.rot) || 0);
          r.op *= (L.opacity ?? 1) / Math.max(0.01, l.opacity ?? 1);
        }
        return r;
      });
      const mo = motion(l), gif = gifOf(l);
      if (!mo && looks.every((r) => r.op === 1 && r.sc === 1 && r.sx === 1 && r.rot === 0 && r.dx === 0 && r.dy === 0)) continue; // 이 클립에선 안 움직인다 (돌린 것은 굽기가 그대로 돌린다)
      // 움직이는 동안 차지하는 넓이 (모든 칸을 합친 상자, 화면 안으로)
      let minX = W, minY = H, maxX = 0, maxY = 0;
      for (const r of looks) {
        if (r.op <= 0.004) continue;
        const cx = x0 + pw / 2 + r.dx * W, cy = y0 + ph / 2 + r.dy * H;
        const hw = (pw / 2) * Math.abs(r.sc * r.sx), hh = (ph / 2) * Math.abs(r.sc);
        const t = ((r.rot + (Number(l.rot) || 0)) * Math.PI) / 180, c = Math.abs(Math.cos(t)), s = Math.abs(Math.sin(t));
        const ex = hw * c + hh * s, ey = hw * s + hh * c;
        minX = Math.min(minX, cx - ex); maxX = Math.max(maxX, cx + ex);
        minY = Math.min(minY, cy - ey); maxY = Math.max(maxY, cy + ey);
      }
      const bx = Math.max(0, Math.floor(minX)), by = Math.max(0, Math.floor(minY));
      const bw = Math.max(2, Math.min(W, Math.ceil(maxX)) - bx), bh = Math.max(2, Math.min(H, Math.ceil(maxY)) - by);
      if (maxX <= minX || maxY <= minY) continue;
      const cv = document.createElement("canvas");
      cv.width = bw;
      cv.height = bh;
      const g = cv.getContext("2d")!;
      g.imageSmoothingQuality = "high";
      const op0 = Math.max(0.05, Math.min(1, l.opacity ?? 1));
      const key = `${l.id}_${j.it.clip.id}`.replace(/[^A-Za-z0-9_-]/g, "");
      let dir = "";
      let batch: string[] = [];
      let sent = 0;
      for (let k = 0; k < n; k++) {
        const r = looks[k];
        g.clearRect(0, 0, bw, bh);
        if (r.op > 0.004 && r.sc > 0.004) {
          g.save();
          g.globalAlpha = op0 * Math.min(1, r.op);
          g.translate(x0 + pw / 2 + r.dx * W - bx, y0 + ph / 2 + r.dy * H - by);
          g.rotate(((r.rot + (Number(l.rot) || 0)) * Math.PI) / 180);
          g.scale(r.sc * r.sx * (l.flipX ? -1 : 1), r.sc * (l.flipY ? -1 : 1));
          if (full) {
            // 채우기 — 화면 크기 칸 안에 비율 유지(맞추기) / 잘라서(채우기)
            const kk = l.fit === "cover" ? Math.max(W / img.width, H / img.height) : Math.min(W / img.width, H / img.height);
            g.beginPath();
            g.rect(-W / 2, -H / 2, W, H);
            g.clip();
            g.drawImage(gif ? gifAt(gif, j.s0 + k / FPS - j.a) : art, (-img.width * kk) / 2, (-img.height * kk) / 2, img.width * kk, img.height * kk);
          } else {
            const src: CanvasImageSource & { width: number; height: number } = gif ? gifAt(gif, j.s0 + k / FPS - j.a) : mo ? (isStickerMotion(l.stk) ? stickerFrame(l.stk as Sticker, Math.max(0, j.s0 + k / FPS - j.a)) : drawTemplate(l.stk!.style, l.stk!.text, l.stk!.color, Math.max(0, j.s0 + k / FPS - j.a))) : art;
            const cr = cropOf(l.crop); // 자르기 — 원본 가장자리 (미리보기 clip-path·굽기 crop 과 같은 값)
            const shaped = !l.stk && hasShape(l); // 모양 (2026-12-23) — 미리보기 clip-path 와 같은 경로
            if (shaped) { g.save(); g.translate(-pw / 2, -ph / 2); g.clip(new Path2D(shapePath(l.shape, pw, ph))); g.translate(pw / 2, ph / 2); }
            if (cr) g.drawImage(src, src.width * cr.l, src.height * cr.t, src.width * (1 - cr.l - cr.r), src.height * (1 - cr.t - cr.b), -pw / 2 + pw * cr.l, -ph / 2 + ph * cr.t, pw * (1 - cr.l - cr.r), ph * (1 - cr.t - cr.b));
            else g.drawImage(src, -pw / 2, -ph / 2, pw, ph);
            if (shaped) g.restore();
            if (!l.stk && hasShapeDeco(l)) { const pad = l.shapeShadow ? shapeShadowPx(W, H) * 3 : 2; g.save(); g.translate(-pw / 2 - pad, -ph / 2 - pad); drawShapeDeco(g, l, pw, ph, pad, W, H); g.restore(); }
          }
          g.restore();
        }
        batch.push(cv.toDataURL("image/png"));
        if (batch.length >= 24 || k === n - 1) {
          dir = await b.animFrames(p.dir, key, sent, batch);
          sent += batch.length;
          batch = [];
        }
      }
      const L = (out.layers || []).find((x) => x.id === l.id);
      if (L && dir) L.bake = { ...(L.bake || {}), [j.it.clip.id]: { dir, s0: j.s0, n, x: bx, y: by } };
    } catch {
      // 이 레이어는 움직임 없이 그대로
    }
  }
  return out;
}

/**
 * 모양 (2026-12-23) — 앱 굽기(render.js)는 ffmpeg 라 모양을 그리지 못해서, 굽기 직전에 가림 PNG(00000.png)·테두리 그림자 PNG(00001.png)를 그려 넘긴다
 *  클립 화면(직접 크기 box 가 있을 때)과 사진 레이어. 크기는 render.js 와 같은 계산(짝수 반올림)
 */
export async function bakeShapes(p: Project, b: VideoBridge): Promise<Project> {
  if (!b.animFrames) return p;
  const [W, H] = RATIOS[p.ratio] || RATIOS["16:9"];
  const out: Project = structuredClone(p);
  const want = (o: { shape?: string; shapeLine?: number; shapeShadow?: boolean }) => hasShape(o as never) || hasShapeDeco(o as never);
  // 마스크 (2026-12-25) — 원본 화면 비율 그대로의 가림 그림
  const bakeMask = async (id: string, o: { fx?: ClipFx }, aid?: string) => {
    const m = maskOn(o.fx), a = aid ? p.assets[aid] : null;
    if (o.fx?.bake) o.fx = { ...o.fx, bake: undefined };
    if (!m || !a) return;
    const aw = a.width || W, ah = a.height || H, k = Math.min(1, 1920 / Math.max(aw, ah)), w = Math.max(2, Math.round((aw * k) / 2) * 2), h = Math.max(2, Math.round((ah * k) / 2) * 2);
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const g = cv.getContext("2d")!; g.fillStyle = "#000"; g.fillRect(0, 0, w, h); g.drawImage(maskCanvas(m, w, h), 0, 0);
    const dir = await b.animFrames!(p.dir, `mask_${id}`.replace(/[^A-Za-z0-9_-]/g, ""), 0, [cv.toDataURL("image/png")]);
    if (dir) o.fx = { ...o.fx, bake: { dir, w, h } };
  };
  await document.fonts?.load("900 100px Pretendard").catch(() => []);
  for (const sc of out.scenes) for (const c of sc.clips) await bakeMask(c.id, c, c.visual?.asset || (c.type !== "voice" ? c.src?.asset : ""));
  for (const l of out.layers || []) if (l.type === "image") await bakeMask(l.id, l, l.asset);
  for (const sc of out.scenes) for (const c of sc.clips) {
    delete c.shapeBake;
    if (!c.box || !want(c)) continue;
    const aid = c.visual?.asset || (c.type !== "voice" ? c.src?.asset : "");
    const a = aid ? p.assets[aid] : null;
    if (!a) continue;
    const ar = a.width && a.height ? a.width / a.height : W / H;
    const pw = Math.max(2, Math.round((W * Number(c.box.w)) / 2) * 2);
    const ph = Math.max(2, Math.round(pw / ar / 2) * 2);
    try {
      const g = shapePngs(c, pw, ph, W, H);
      const dir = await b.animFrames(p.dir, `shape_${c.id}`.replace(/[^A-Za-z0-9_-]/g, ""), 0, [g.mask, g.deco]);
      if (dir) c.shapeBake = { dir, pad: g.pad, w: pw, h: ph };
    } catch { /* 모양 없이 */ }
  }
  for (const l of out.layers || []) {
    delete l.shapeBake;
    if (l.type !== "image" || l.stk || !l.asset || !want(l) || l.fit === "cover" || l.fit === "contain") continue;
    const a = p.assets[l.asset];
    if (!a) continue;
    // render.js 와 같은 크기 — 사진은 overlayImage, 영상(카메라 등)은 overlayVideo 계산
    const rv = a.kind === "video" ? imgRect(l, a, W, H) : null;
    const pw = rv ? Math.max(2, Math.round(rv.width / 2) * 2) : Math.max(8, Math.round((W * Math.max(0.03, Math.min(1, Number(l.w ?? 0.35)))) / 2) * 2);
    const ph = rv ? Math.max(2, Math.round(rv.height / 2) * 2) : Math.round((a.width && a.height ? (pw * a.height) / a.width : pw) * syOf(l.fx));
    try {
      const g = shapePngs(l, pw, ph, W, H);
      const dir = await b.animFrames(p.dir, `shape_${l.id}`.replace(/[^A-Za-z0-9_-]/g, ""), 0, [g.mask, g.deco]);
      if (dir) l.shapeBake = { dir, pad: g.pad, w: pw, h: ph };
    } catch { /* 모양 없이 */ }
  }
  return out;
}
