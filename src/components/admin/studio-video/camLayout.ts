/**
 * 템플릿 › 화면 배치 (2026-12-23 사장님: "메인클립이 카메라 · 템플릿에 따라 자동으로 · 화면배치만 녹화 세팅 1~5처럼 · 카메라 자리에 메인영상")
 *  녹화 세팅 1~5 와 같은 다섯 배치 — 모니터 · 카메라 · 뉴스 · 좌우 반반 · 작은 원.
 *  메인 영상(메인 클립)이 카메라 자리, 그 위에 얹은 자료(화면 가득 사진·영상)가 모니터 자리. 자료가 없는 구간은 메인 영상이 화면 가득.
 *  자료가 있는 구간마다 메인 영상 조각(cam 레이어)을 맨 위에 깔고, 뉴스·좌우 반반이면 자료도 제 칸에 꽉 차게 자리를 맞춘다(camFit).
 *  영상 이어 깔기(layRolls)처럼 고칠 때마다 다시 깐다. 회원이 얼굴 화면을 옮기거나 키운 것은 다시 깔아도 그대로 둔다.
 */
import type { CamTplDef, Clip, Layer, Project, Ratio } from "./types";
import { flatten, layerRange, clipOrder, keepRanges, accToLoc, locToAcc, type FlatItem } from "./timeline";

/** 화면 칸 — 왼쪽 위(x·y)·폭·높이, 화면 비율 0~1 */
type Box = { x: number; y: number; w: number; h: number };
/** 배치 — 자료 칸(mat) · 메인 영상 칸(cam, 꽉 채워 자른다) · 작은 원(circle, d = 화면 짧은 쪽 비율). types.ts CamTplDef */
export type CamTpl = CamTplDef;

export const CAM_TPLS: CamTpl[] = [
  // 모니터·카메라는 뺌 (2026-12-23 사장님: "필요 없어") — 모니터는 [템플릿 없음]과 같다
  { id: "news", name: "뉴스", desc: "왼쪽에 자료 크게 · 오른쪽에 메인 영상", mat: { x: 0, y: 0, w: 0.66, h: 1 }, cam: { x: 0.66, y: 0, w: 0.34, h: 1 } },
  { id: "lr", name: "좌우 반반", desc: "왼쪽 자료 · 오른쪽 메인 영상 반씩", mat: { x: 0, y: 0, w: 0.5, h: 1 }, cam: { x: 0.5, y: 0, w: 0.5, h: 1 } },
  { id: "pip", name: "작은 원", desc: "자료 화면 가득 · 메인 영상은 오른쪽 아래 동그라미", circle: { x: 0.86, y: 0.8, d: 0.32, shape: "circle", line: 6, color: "#FFFFFF", shadow: true } },
];

export const camTplOf = (p: Pick<Project, "camTpl" | "camTplDef">) => (p.camTpl ? (p.camTplDef?.id === p.camTpl ? p.camTplDef : CAM_TPLS.find((t) => t.id === p.camTpl)) || null : null);

/* ── 내 템플릿 (2026-12-24 사장님 "내가 템플릿을 고정할 수 있게 · 16:9 9:16 이렇게 정할 수 있게") — 이 PC 에 둔다 ── */
const MY_KEY = "studioVideo.myCamTpls";
export function getMyTpls(): CamTpl[] { try { const a = JSON.parse(localStorage.getItem(MY_KEY) || "[]"); return Array.isArray(a) ? a : []; } catch { return []; } }
export function saveMyTpls(list: CamTpl[]) { try { localStorage.setItem(MY_KEY, JSON.stringify(list)); } catch {} }

const SCREEN: Record<Ratio, [number, number]> = { "16:9": [1920, 1080], "9:16": [1080, 1920], "1:1": [1080, 1080], "4:5": [1080, 1350], "4:3": [1440, 1080] };

/** 칸을 꽉 채우게 — 레이어 자리(x·y·w)와 자르기. 그림 비율 ar(폭/높이) */
function coverBox(b: Box, ar: number, W: number, H: number): { x: number; y: number; w: number; crop?: Layer["crop"] } {
  const rw = b.w * W, rh = b.h * H;
  let pw = Math.max(rw, rh * ar);
  if (pw > W) pw = W; // 굽기는 폭 1 까지 — 아주 넓은 그림은 칸 위아래가 조금 빌 수 있다
  const ph = pw / ar;
  const cx = Math.max(0, (pw - rw) / 2 / pw), cy = Math.max(0, (ph - rh) / 2 / ph);
  const crop = cx > 0.001 || cy > 0.001 ? { l: +cx.toFixed(4), r: +cx.toFixed(4), t: +cy.toFixed(4), b: +cy.toFixed(4) } : undefined;
  return { x: +((b.x + b.w / 2)).toFixed(4), y: +((b.y + b.h / 2)).toFixed(4), w: +(pw / W).toFixed(4), crop };
}
/** 작은 원 레이어 폭 — 지름이 화면 짧은 쪽의 d 가 되게 (원은 영상의 짧은 쪽 가운데) */
function circleW(d: number, W: number, H: number, ar: number) {
  const dW = (d * Math.min(W, H)) / W;
  return ar >= 1 ? dW * ar : dW;
}

/** 자료 = 화면 가득(또는 크게) 얹은 사진·영상 — 그래픽·글자·메인 영상 조각·앞당겨 채우기는 빼고 */
export function isMaterial(p: Project, l: Layer) {
  // 메인텍스트(뉴스 자막)는 자료가 아니다 — 자료 칸에 끼워 넣으면 못 옮기고 반이 잘렸다 (2026-12-24 사장님 "메인텍스트가 안 움직여")
  if (l.type !== "image" || l.cam || l.lead || l.stk || l.sticker || l.off || !l.asset || l.news) return false;
  const a = p.assets[l.asset];
  if (!a || (a.kind !== "image" && a.kind !== "video")) return false;
  return Boolean(l.camFit) || l.fit === "cover" || l.fit === "contain" || (Number(l.w) || 0) >= 0.6;
}

/** 메인 영상 = 그 클립 화면 (바꾼 화면이 있으면 그것, 없으면 찍은 영상) */
function mainOf(p: Project, c: Clip): { asset: string; at: (local: number) => number; pieces: (a: number, b: number) => { a: number; b: number; vs: number }[] } | null {
  if (c.blank) return null;
  if (c.visual && p.assets[c.visual.asset] && p.assets[c.visual.asset].kind !== "audio") {
    const s0 = c.visual.s || 0;
    return { asset: c.visual.asset, at: (t) => s0 + t, pieces: (a, b) => [{ a, b, vs: s0 + a }] };
  }
  if (c.type === "source" && c.src && p.assets[c.src.asset]?.kind === "video") {
    return {
      asset: c.src.asset, at: (t) => t,
      // 무음 줄이기로 건너뛴 곳마다 조각을 나눈다 (메인 영상과 말소리가 어긋나지 않게)
      pieces: (a, b) => {
        let local = 0, acc = 0;
        const out: { a: number; b: number; vs: number }[] = [];
        for (const r of keepRanges(c)) {
          const a0 = acc, len = accToLoc(c, (acc += r.e - r.s)) - local;
          const x = Math.max(local, a), y = Math.min(local + len, b);
          if (y - x > 0.05) out.push({ a: x, b: y, vs: r.s + locToAcc(c, x) - a0 });
          local += len;
        }
        return out;
      },
    };
  }
  return null;
}

/** 자료를 얹은 구간마다 메인 영상을 제 칸에 깐다 — Editor change() 에서 고칠 때마다 */
export function layCam(p: Project) {
  const all = p.layers || [];
  const t = camTplOf(p);
  const [W, H] = SCREEN[p.ratio] || SCREEN["16:9"];
  // 자료 자리 — 칸이 있는 배치면 제 칸에 맞추고, 아니면 맞추기 전 자리로 되돌린다
  const others = all.filter((l) => !l.cam).map((l) => {
    if (!isMaterial(p, l)) {
      // 예전에 자료로 잘못 맞춰진 메인텍스트 — 원래 자리로 되돌린다
      if (l.camFit && l.news) {
        const n: Layer = { ...l, ...(l.camOrig || {}) };
        delete n.camFit; delete n.camOrig;
        if (!l.camOrig?.crop) delete n.crop;
        return n;
      }
      return l;
    }
    if (t?.mat) {
      const a = p.assets[l.asset!];
      const ar = a.width && a.height ? a.width / a.height : 16 / 9;
      const orig = l.camFit ? l.camOrig : { x: l.x, y: l.y, w: l.w, fit: l.fit, crop: l.crop };
      const f = coverBox(t.mat, ar, W, H);
      const n: Layer = { ...l, camFit: true, camOrig: orig, fit: "free", x: f.x, y: f.y, w: f.w };
      if (f.crop) n.crop = f.crop; else delete n.crop;
      return n;
    }
    if (l.camFit) {
      const n: Layer = { ...l, ...(l.camOrig || {}) };
      delete n.camFit; delete n.camOrig;
      if (!l.camOrig?.crop) delete n.crop;
      return n;
    }
    return l;
  });
  if (!t || (!t.cam && !t.circle)) { p.layers = others; return; }
  const { items } = flatten(p);
  const order = clipOrder({ ...p, layers: others });
  // 자료 구간을 합친다 (겹치면 하나로)
  const spans = others.filter((l) => isMaterial(p, l)).map((l) => layerRange(p, l, items, order)).filter((r): r is { s: number; e: number } => Boolean(r && r.e - r.s > 0.05)).sort((a, b) => a.s - b.s);
  const merged: { s: number; e: number }[] = [];
  for (const r of spans) { const m = merged[merged.length - 1]; if (m && r.s <= m.e + 0.01) m.e = Math.max(m.e, r.e); else merged.push({ ...r }); }
  const gen: Layer[] = [];
  for (const m of merged) {
    for (const it of items as FlatItem[]) {
      if (it.start + it.dur <= m.s + 1e-6 || it.start >= m.e - 1e-6) continue;
      const main = mainOf(p, it.clip);
      if (!main) continue;
      const a = p.assets[main.asset];
      const ar = a.width && a.height ? a.width / a.height : 16 / 9;
      main.pieces(Math.max(0, m.s - it.start), Math.min(it.dur, m.e - it.start)).forEach((pc, k) => {
        const id = `cam-${it.clip.id}-${Math.round(pc.a * 100)}-${k}`;
        const old = all.find((l) => l.id === id && l.cam);
        const geo = t.circle
          ? { x: t.circle.x, y: t.circle.y, w: +circleW(t.circle.d, W, H, ar).toFixed(4), shape: t.circle.shape, shapeLine: t.circle.line, shapeColor: t.circle.color, shapeShadow: t.circle.shadow }
          : coverBox(t.cam!, ar, W, H);
        // 회원이 옮기거나 키운 것은 그대로 (같은 배치일 때만)
        const keep = old && old.name === `메인 영상 · ${t.name}` ? { x: old.x, y: old.y, w: old.w, ...(old.crop ? { crop: old.crop } : {}), shape: old.shape, shapeLine: old.shapeLine, shapeColor: old.shapeColor, shapeShadow: old.shapeShadow } : null;
        gen.push({
          ...geo, ...(keep || {}),
          id, type: "image", cam: it.clip.id, asset: a.id, name: `메인 영상 · ${t.name}`, vs: +pc.vs.toFixed(3), muted: true, volume: 0,
          from: it.clip.id, to: it.clip.id, ...(pc.a > 0.005 ? { ts: +pc.a.toFixed(3) } : {}), ...(pc.b < it.dur - 0.005 ? { te: +pc.b.toFixed(3) } : {}),
          fit: "free", opacity: 1, track: 9,
          ...(old?.lock ? { lock: true } : {}), ...(old?.off ? { off: true } : {}), ...(old?.flipX ? { flipX: true } : {}),
        } as Layer);
      });
    }
  }
  // 맨 위 자료 바로 위 — 메인텍스트·글자·그래픽은 그 위에 그대로 (2026-12-24 "템플릿이 있으면 안되네": 맨 위에 깔린 메인 영상이 메인텍스트를 덮어 잡히지 않았다)
  let at = -1;
  others.forEach((l, i) => { if (isMaterial(p, l)) at = i; });
  p.layers = [...others.slice(0, at + 1), ...gen, ...others.slice(at + 1)];
}

/** 템플릿(배치) 고르기 — 없음 = 끄기. 예전에 넣은 제목 칸은 뺀다 */
export function applyCamTpl(p: Project, id: string | null, def?: CamTpl | null) {
  p.layers = (p.layers || []).filter((l) => !l.camTitle);
  const t = id ? (def && def.id === id ? def : CAM_TPLS.find((x) => x.id === id)) : null;
  if (!t) { delete p.camTpl; delete p.camTplDef; return; }
  p.camTpl = t.id;
  if (def && def.id === id) p.camTplDef = JSON.parse(JSON.stringify(def)); else delete p.camTplDef;
}

/** 영상 만들기(사진 + 대본)에서 배치 템플릿을 골랐을 때 — 저절로 채운 사진·영상을 자료 칸으로 옮기고 메인 영상 자리는 비운다
 *  (2026-12-23 사장님: "자동영상 채워지는 것은 자료 · 메인영상 자리는 빈 공간으로"). 끝 장면·인트로 같은 칸 클립은 그대로 */
export function visualsToMaterial(p: Project) {
  const add: Layer[] = [];
  for (const sc of p.scenes || []) for (const c of sc.clips || []) {
    if (c.card || !c.visual) continue;
    const a = p.assets[c.visual.asset];
    if (!a || (a.kind !== "image" && a.kind !== "video")) continue;
    add.push({
      id: `mat-${c.id}`, type: "image", asset: a.id, name: a.name, from: c.id, to: c.id,
      ...(a.kind === "video" ? { vs: c.visual.s || 0, volume: c.visualVolume || 0, muted: !c.visualVolume } : {}),
      fit: "cover", x: 0.5, y: 0.5, w: 1, opacity: 1, track: 2,
    } as Layer);
    c.visual = null;
    delete c.visualHold; delete c.visualCont; delete c.visualLead; delete c.fillFrom;
  }
  p.layers = [...add, ...(p.layers || [])]; // 맨 아래 (글자·그래픽은 그 위)
}

