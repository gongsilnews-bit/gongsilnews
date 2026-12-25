/** 떼어 낸 자막을 메인텍스트 줄로 다시 넣기 (2026-12-25 사장님 "다시 넣을 수도 있게 해줘") */
import { capLines } from "./newsSub";
import { clipText, noSp, type FlatItem, type SubLine } from "./timeline";
import type { Clip, Layer, Project } from "./types";

const rawOf = (c: Clip) => (typeof c.subText === "string" ? c.subText : clipText(c));
/** 글에서 (띄어쓰기 뺀 자리) a 가까이에 있는 t 를 새 글로 — 없으면 그대로 */
const swap = (raw: string, q: { a: number; t: string }, text: string) => {
  const at: number[] = [];
  let all = "";
  for (let i = 0; i < raw.length; i++) if (!/\s/.test(raw[i])) { at.push(i); all += raw[i]; }
  let best = -1;
  for (let i = all.indexOf(q.t); q.t && i >= 0; i = all.indexOf(q.t, i + 1)) if (best < 0 || Math.abs(i - q.a) < Math.abs(best - q.a)) best = i;
  return best < 0 ? raw : raw.slice(0, at[best]) + text + raw.slice(at[best + q.t.length - 1] + 1);
};

export type SubBack = { clip: string; /** 돌아갈 자리 (영상 시각) */ s: number; e: number; /** 돌아온 자막 칸 */ lines: number[]; apply: (c: Clip) => void };
/**
 * 이 텍스트가 돌아갈 자막 칸 — ① 떼어 낸 제자리(시각을 옮겼어도 말소리에 맞춰 제자리로) ② at(놓은 시각)의 빈 자막 자리. 없으면 null
 *  글을 고쳤으면 고친 글로 들어간다. 모양은 메인텍스트 모양을 따른다
 */
export function subBack(p: Project, items: FlatItem[], l: Layer, W: number, H: number, at?: number): SubBack | null {
  const text = (l.text || "").replace(/\s+/g, " ").trim();
  if (l.type !== "text" || !text || !p.settings.subtitle.on) return null;
  const same = noSp(text), lines = (it: FlatItem, c: Clip): SubLine[] => capLines(p, c, it.dur, W, H);
  /** 떼어 낸 칸 q 를 되살린다 */
  const cut = (it: FlatItem, k: number): SubBack | null => {
    const q = it.clip.subCut![k];
    const apply = (c: Clip) => {
      if (same !== q.t) c.subText = swap(rawOf(c), q, text);
      const m = (c.subCut || []).filter((x) => !(x.a === q.a && x.t === q.t));
      if (m.length) c.subCut = m; else delete c.subCut;
    };
    const c1 = { ...it.clip }, was = lines(it, it.clip); // 자리는 원래 글로 잰다
    c1.subCut = it.clip.subCut!.filter((_, i) => i !== k);
    const idx = lines(it, c1).map((x, i) => (!x.cut && was[i]?.cut ? i : -1)).filter((i) => i >= 0);
    return idx.length ? { clip: it.clip.id, s: it.start + was[idx[0]].s, e: it.start + was[idx[idx.length - 1]].e, lines: idx, apply } : null;
  };
  /** 자막이 통째로 빠진 클립 */
  const whole = (it: FlatItem): SubBack => ({ clip: it.clip.id, s: it.start, e: it.start + it.dur, lines: [0], apply: (c) => { delete c.sub; delete c.subCut; if (c.type !== "silence" && noSp(clipText(c)) === same) delete c.subText; else c.subText = text; } });
  const near = items.filter((x) => x.clip.id === l.cutOf?.clip || x.clip.id === l.from || x.clip.id === l.to);
  for (const it of [...near, ...items.filter((x) => !near.includes(x))]) {
    const ks = (it.clip.subCut || []).map((q, i) => ({ q, i })).filter(({ q }) => (l.cutOf ? q.t === l.cutOf.t : q.t === same)).sort((x, y) => Math.abs(x.q.a - (l.cutOf?.a ?? 0)) - Math.abs(y.q.a - (l.cutOf?.a ?? 0)));
    for (const { i } of ks) { const r = cut(it, i); if (r) return r; }
  }
  const home = near.find((x) => x.clip.subText === "" && noSp(clipText(x.clip)) === (l.cutOf?.t ?? same));
  if (home) return whole(home);
  if (at === undefined) return null;
  const it = items.find((x) => at >= x.start && at < x.start + x.dur);
  if (!it) return null;
  const ls = lines(it, it.clip);
  if (!ls.length) return whole(it);
  const li = ls.findIndex((x) => x.cut && at - it.start >= x.s && at - it.start < x.e);
  if (li < 0) return null;
  for (let k = 0; k < it.clip.subCut!.length; k++) { const r = cut(it, k); if (r?.lines.includes(li)) return r; }
  return null;
}
