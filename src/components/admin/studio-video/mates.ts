// [동기화]로 묶은 영상 — 1번 트랙(기준)을 자르면 위 트랙 영상·떼어 둔 소리도 똑같이 잘린다 (2026-12-25 사장님 "트랙2도 똑같이 컷이 되어야 함")
//  레이어에 sync { a: 기준 자료, o: 기준 영상 초 + o = 이 영상 초 } 와 mate 표시. 기준 클립이 바뀔 때마다 그 클립에 걸친 조각만 다시 깐다.
//  위 트랙 조각만 손댄 것(지우기·나누기)은 기준 클립이 그대로라 여기서 건드리지 않는다.
import type { Clip, Layer, Project } from "./types";
import { accToLoc, flatten, keepRanges, kfAt, layerItems, layerSpan, sourceTimeAt, srcSpeed, syncPieces, type FlatItem } from "./timeline";

const uid = () => Math.random().toString(36).slice(2, 10);
const r3 = (n: number) => +n.toFixed(3);
const EDGE = 0.03;

/** 기준 원본 s~e 초 가운데 이 클립에 남아 있는 곳 — 클립 안 시각 a~b, 그 처음의 기준 원본 초 src */
function windows(c: Clip, dur: number, s: number, e: number, join: boolean) {
  const sp = srcSpeed(c), out: { a: number; b: number; src: number }[] = [];
  for (const q of syncPieces(c, 0, dur)) {
    const x = Math.max(q.src, s), y = Math.min(q.src + (q.t1 - q.t0) * sp, e);
    if (y - x < 0.02) continue;
    const a = q.t0 + (x - q.src) / sp, b = Math.min(dur, a + (y - x) / sp), last = out[out.length - 1];
    if (join && last && a - last.b < 0.02) last.b = b; // 화면은 클립 안에서 건너뛴 곳(지운 말·무음)을 스스로 따라간다. 소리는 조각마다 따로
    else out.push({ a, b, src: x });
  }
  return out;
}

type Piece = Layer & { _src: number };
/** 레이어 하나를 기준 클립들 위에 다시 깐다 — cover: 클립마다 덮을 기준 원본 구간 */
function lay(p: Project, l: Layer, cover: { it: FlatItem; s: number; e: number }[]): Piece[] {
  const o = Number(l.sync!.o) || 0, music = l.type === "music";
  const as = l.asset ? p.assets[l.asset] : Object.values(p.assets).find((a) => a.path && a.path === l.file);
  const D = Number(as?.duration) || Infinity, out: Piece[] = [];
  for (const { it, s, e } of cover) for (const w of windows(it.clip, it.dur, Math.max(s, -o), Math.min(e, D - o), !music)) {
    const x = { ...structuredClone(l), id: uid(), from: it.clip.id, to: it.clip.id, _src: w.src } as Piece;
    if (w.a > EDGE) x.ts = r3(w.a); else delete x.ts;
    if (w.b < it.dur - EDGE) x.te = r3(w.b); else delete x.te;
    delete x.w0; delete x.w1;
    if (music) x.offset = r3(Math.max(0, w.src + o)); else x.vs = r3(Math.max(0, w.src + o));
    out.push(x);
  }
  if (!out.length) return out;
  out[0].id = l.id;
  out.forEach((x, i) => {
    if (x.anim) x.anim = { ...x.anim, ...(i ? { in: undefined } : {}), ...(i < out.length - 1 ? { out: undefined } : {}) }; // 잘린 곳에서 사라졌다 나타나지 않게
    if (music) { if (i) x.fadeIn = 0; if (i < out.length - 1) x.fadeOut = 0; }
  });
  return out;
}
/** 영상 조각 ↔ 떼어 둔 소리 조각 짝 다시 맺기 */
function pairUp(made: Map<string, Piece[]>, before: Layer[]) {
  for (const l of before) {
    if (!l.pair || !made.has(l.id)) continue;
    const other = made.get(l.pair);
    if (!other) continue;
    for (const x of made.get(l.id)!) { const m = other.find((q) => q.from === x.from); if (m) x.pair = m.id; else delete x.pair; }
  }
}
const clean = (x: Piece): Layer => { const { _src, ...l } = x; void _src; return l; };
function swap(p: Project, id: string, xs: Piece[]) {
  const ls = p.layers || [], i = ls.findIndex((x) => x.id === id), n = xs.map(clean);
  p.layers = i < 0 ? [...ls, ...n] : [...ls.slice(0, i), ...n, ...ls.slice(i + 1)];
}

/** [동기화] 직후 — 묶고, 이미 잘라 둔 기준 클립이면 거기 맞춰 나눈다. off = 이 레이어의 0초가 기준 원본의 몇 초인지 */
export function bindMates(p: Project, list: { id: string; a: string; off: number }[]) {
  const its = flatten(p).items, made = new Map<string, Piece[]>(), before: Layer[] = [];
  for (const g of list) {
    const l = (p.layers || []).find((x) => x.id === g.id);
    if (!l) continue;
    l.sync = { a: g.a, o: r3(-g.off) };
    l.mate = true;
    const cov = layerItems(p, l, its), sp = cov.length ? layerSpan(p, l, its, cov[0].clip.id, p.settings) : null;
    if (!sp) continue;
    const s = (l.type === "music" ? Number(l.offset) || 0 : Number(l.vs) || 0) + g.off;
    const xs = lay(p, l, its.filter((it) => it.clip.type === "source" && it.clip.src?.asset === g.a).map((it) => ({ it, s, e: s + sp.b - sp.a })));
    if (xs.length) { made.set(l.id, xs); before.push(l); }
  }
  pairUp(made, before);
  for (const [id, xs] of made) swap(p, id, xs);
}

const sig = (c: Clip) => JSON.stringify([c.src, c.cuts, (c.words || []).filter((w) => w.del).map((w) => [w.s, w.e]), c.speed, c.curve]);
/** 편집 한 번 뒤 — 바뀐 기준 클립에 걸친 묶은 조각을 다시 깐다. gone = 회원이 직접 지운 레이어 */
export function layMates(prev: Project, next: Project, gone: Set<string>) {
  const mates = (prev.layers || []).filter((l) => l.mate && l.sync && !gone.has(l.id));
  if (!mates.length) return;
  const pi = flatten(prev).items, ni = flatten(next).items;
  const old = new Map(pi.map((x) => [x.clip.id, x])), kids = new Map<string, FlatItem[]>();
  for (const it of ni) {
    const src = it.clip.type === "source" ? it.clip.src : undefined;
    if (!src) continue;
    let from = old.get(it.clip.id);
    if (!from) {
      // 새로 생긴 조각 — 같은 원본에서 가장 많이 겹치던 클립이 어미
      let bv = 0.01;
      for (const q of pi) { const s = q.clip.src; if (!s || s.asset !== src.asset) continue; const v = Math.min(s.e, src.e) - Math.max(s.s, src.s); if (v > bv) { bv = v; from = q; } }
    }
    if (from) kids.set(from.clip.id, [...(kids.get(from.clip.id) || []), it]);
  }
  const made = new Map<string, Piece[]>(), before: Layer[] = [];
  for (const l of mates) {
    const cov = layerItems(prev, l, pi).filter((x) => x.clip.src?.asset === l.sync!.a && x.clip.type === "source");
    if (!cov.some((x) => { const k = kids.get(x.clip.id); return !k || k.length !== 1 || k[0].clip.src!.asset !== l.sync!.a || sig(k[0].clip) !== sig(x.clip); })) continue;
    const cover: Parameters<typeof lay>[2] = [];
    let t0 = Infinity;
    for (const x of cov) {
      const sp = layerSpan(prev, l, pi, x.clip.id, prev.settings);
      if (!sp) continue;
      const a = Math.max(0, sp.a), b = Math.min(x.dur, sp.b);
      if (b - a < 0.02) continue;
      t0 = Math.min(t0, x.start + a);
      // 클립 끝까지 덮고 있었으면 — 기준 클립을 다시 늘릴 때 같이 늘어난다
      const s = a <= EDGE ? -1e9 : sourceTimeAt(x.clip, a), e = b >= x.dur - EDGE ? 1e9 : sourceTimeAt(x.clip, b);
      for (const k of kids.get(x.clip.id) || []) if (k.clip.src!.asset === l.sync!.a) cover.push({ it: k, s, e });
    }
    const cur = (next.layers || []).find((x) => x.id === l.id) || structuredClone(l);
    const xs = lay(next, { ...cur, sync: l.sync }, cover);
    if (l.kf?.length) for (const x of xs) {
      // 키프레임 — 이 조각 첫 장면이 예전에 나오던 때부터
      const q = cov.find((y) => x._src >= y.clip.src!.s - 0.01 && x._src <= y.clip.src!.e + 0.01);
      if (!q) continue;
      let acc = 0;
      for (const r of keepRanges(q.clip)) { if (x._src >= r.e) acc += r.e - r.s; else { acc += Math.max(0, x._src - r.s); break; } }
      const tau = q.start + accToLoc(q.clip, acc) - t0;
      if (Math.abs(tau) < EDGE) continue;
      const at = kfAt(l.kf, tau, null);
      x.kf = [...(at && tau > 0 ? [{ ...at, t: 0, only: l.kf[0].only }] : []), ...l.kf.filter((k) => k.t > tau + 0.02).map((k) => ({ ...k, t: r3(k.t - tau) }))];
    }
    made.set(l.id, xs);
    before.push(l);
  }
  pairUp(made, before);
  for (const [id, xs] of made) swap(next, id, xs);
}
