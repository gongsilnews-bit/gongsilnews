// 여러 개 고르고 애니메이션 — 고른 것 모두에 같은 인·아웃 (2026-12-25 사장님 "클립을 중복으로 선택하고 인아웃하면 중복으로 적용")
//  메인 클립·올린 영상(fx.anim, clipAnim.ts)과 올린 사진·글자(anim, timeline.animAt)는 효과 목록이 달라 비슷한 것끼리 잇는다
import type { ClipFx } from "./clipFx";
import type { FxAnim } from "./clipAnim";
import type { AnimIn, LayerAnim } from "./types";

const L2F: Record<string, string> = { auto: "fade", fade: "fade", fly: "pushb", zoom: "grow", pop: "pop", spin: "spin", flip: "flipy", roll: "pushl", drop: "drop", slideL: "pushl", slideR: "pushr", big: "shrink", stretch: "squash", swing: "turnl", jelly: "jelly" };
const F2L: Record<string, AnimIn> = { fade: "fade", blur: "fade", dawn: "fade", pushb: "fly", grow: "zoom", fly: "zoom", pop: "pop", spin: "spin", flipy: "flip", drop: "drop", pushl: "slideL", pushr: "slideR", shrink: "big", squash: "stretch", turnl: "swing", turnr: "swing", jelly: "jelly" };

/** 바뀐 것만 — null = 뺐다 */
export type AnimDelta = { from: "fx" | "lay"; in?: string | null; out?: string | null; mix?: FxAnim["mix"] | null; di?: number; do?: number; lay?: (a: LayerAnim) => LayerAnim };

const ch = (a: string | undefined, b: string | undefined) => (a === b ? undefined : b ?? null);
export function fxDelta(a: FxAnim | undefined, b: FxAnim | undefined): AnimDelta {
  const d: AnimDelta = { from: "fx", in: ch(a?.in?.id, b?.in?.id), out: ch(a?.out?.id, b?.out?.id) };
  if (a?.mix?.id !== b?.mix?.id || a?.mix?.d !== b?.mix?.d) d.mix = b?.mix || null;
  if (b?.in && b.in.d !== a?.in?.d) d.di = b.in.d;
  if (b?.out && b.out.d !== a?.out?.d) d.do = b.out.d;
  return d;
}
export function layDelta(a: LayerAnim, b: LayerAnim, lay: AnimDelta["lay"]): AnimDelta {
  return { from: "lay", lay, in: ch(a.in, b.in), out: ch(a.out, b.out), ...(b.dur !== a.dur && b.dur ? { di: b.dur } : {}), ...(b.durOut !== a.durOut && b.durOut ? { do: b.durOut } : {}) };
}
/** 메인 클립·올린 영상에 — 이 종류에 없는 효과면 false (그것만 그대로 둔다) */
export function putFx(o: { fx?: ClipFx }, d: AnimDelta): boolean {
  const n: FxAnim = { ...(o.fx?.anim || {}) };
  let ok = true;
  if (d.mix) { delete n.in; delete n.out; n.mix = d.mix; } else if (d.mix === null) delete n.mix;
  for (const k of ["in", "out"] as const) {
    const v = d[k];
    if (v === undefined) continue;
    if (v === null) { delete n[k]; continue; }
    const id = d.from === "fx" ? v : L2F[v];
    if (!id) { ok = false; continue; }
    n[k] = { id, d: n[k]?.d ?? 0.5 };
    delete n.mix;
  }
  if (d.di && n.in) n.in = { ...n.in, d: d.di };
  if (d.do && n.out) n.out = { ...n.out, d: d.do };
  const fx = { ...(o.fx || {}) } as ClipFx;
  if (n.in || n.out || n.mix) fx.anim = n; else delete fx.anim;
  if (Object.keys(fx).length) o.fx = fx; else delete o.fx;
  return ok;
}
/** 올린 사진·글자·자막에 */
export function putLay(a0: LayerAnim | undefined, d: AnimDelta): { a?: LayerAnim; ok: boolean } {
  let a: LayerAnim = { ...(a0 || {}) }, ok = true;
  if (d.lay) a = d.lay(a);
  else {
    for (const k of ["in", "out"] as const) {
      const v = d[k];
      if (v === undefined) continue;
      if (v === null) { delete a[k]; continue; }
      if (F2L[v]) a[k] = F2L[v]; else ok = false;
    }
    if (d.mix) ok = false; // 조합은 메인 클립·올린 영상에만 있다
    if (d.do) { a.durOut = d.do; }
    if (d.di) { a.durOut ??= a.dur ?? 0.5; a.dur = d.di; }
  }
  const c = Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined)) as LayerAnim;
  return { a: Object.keys(c).length ? c : undefined, ok };
}
/** 메인 클립에만 있는 효과라 사진·글자엔 넣을 수 없는가 */
export const fxOnly = (d: AnimDelta) => d.from === "fx" && Boolean((d.in && !F2L[d.in]) || (d.out && !F2L[d.out]) || d.mix);
