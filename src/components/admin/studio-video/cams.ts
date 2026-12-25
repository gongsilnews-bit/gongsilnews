// 컷편집 — 동기화한 영상 A·B·C… 번갈아 보이기 (2026-12-25 사장님 "A B 번갈아가면서 편집", "ABC가 될 수도 있음")
//  A = 1번 트랙(소리도 늘 이것), B·C… = [동기화]로 묶은 위 트랙 영상. 지우지 않고 안 보일 조각만 꺼(off) 둔다 — 굽기·미리보기 모두 off 를 뺀다
import type { Layer, Project } from "./types";
import { flatten, layerRange, type FlatItem } from "./timeline";

export type Cam = { asset: string; name: string; letter: string };
type Rg = { l: Layer; s: number; e: number; k: number };
const TOL = 0.08; // 이만큼 모자란 것은 덮은 것으로 (조각 끝 어림)
const MIN = 4, MAX = 10; // 한 화면 최소 · 문장이 안 끝나도 바꿔도 되는 길이 (초)

export const isMate = (p: Project, l: Layer) => Boolean(l.mate && l.sync && l.type === "image" && l.asset && p.assets[l.asset]?.kind === "video");
/** 화면들 — A 먼저, 그다음 아래 트랙부터. 묶은 영상이 없으면 빈 목록 */
export function camsOf(p: Project): Cam[] {
  const ms = (p.layers || []).filter((l) => isMate(p, l));
  if (!ms.length) return [];
  const tr = new Map<string, number>();
  for (const l of ms) tr.set(l.asset!, Math.min(tr.get(l.asset!) ?? 99, l.track ?? 2));
  const ids = [ms[0].sync!.a, ...[...tr].sort((a, b) => a[1] - b[1]).map((x) => x[0]).filter((id) => id !== ms[0].sync!.a)];
  return ids.map((asset, i) => ({ asset, name: p.assets[asset]?.name || "영상", letter: String.fromCharCode(65 + i) }));
}
function rangesOf(p: Project, cams: Cam[], items: FlatItem[]): Rg[] {
  return (p.layers || []).filter((l) => isMate(p, l)).flatMap((l) => {
    const r = layerRange(p, l, items), k = cams.findIndex((c) => c.asset === l.asset);
    return r && k > 0 ? [{ l, s: r.s, e: r.e, k }] : [];
  });
}
const topAt = (rs: Rg[], t: number) => rs.filter((r) => !r.l.off && t >= r.s && t < r.e).sort((a, b) => (b.l.track ?? 2) - (a.l.track ?? 2))[0]?.k ?? 0;
/** 그 시각에 보이는 화면 번호 (0 = A) */
export function camAt(p: Project, t: number, cams = camsOf(p), items = flatten(p).items) {
  return cams.length ? topAt(rangesOf(p, cams, items), t) : 0;
}
/** 지금 화면이 끝나는 시각 — 재생하면서 바꿀 때 여기까지만 */
export function camUntil(p: Project, t: number, cams = camsOf(p)) {
  const f = flatten(p), rs = rangesOf(p, cams, f.items), k = topAt(rs, t);
  const at = [...new Set(rs.flatMap((r) => [r.s, r.e]))].filter((x) => x > t + 0.05).sort((a, b) => a - b);
  for (const x of at) if (topAt(rs, x + 0.02) !== k) return x;
  return f.total;
}
const covers = (rs: Rg[], k: number, s: number, e: number) => {
  if (!k) return true;
  let at = s;
  for (const r of rs.filter((x) => x.k === k).sort((a, b) => a.s - b.s)) { if (r.s > at + TOL) break; at = Math.max(at, r.e); }
  return at >= e - TOL;
};
/** s~e 초를 k 번 화면으로. 조각 가운데면 위 트랙 조각만 나눈다 (1번 트랙·자막은 그대로). false = 그 화면이 그 자리에 없음 */
export function setCam(p: Project, s: number, e: number, k: number, split: (p: Project, id: string, t: number) => boolean) {
  const cams = camsOf(p);
  let rs = rangesOf(p, cams, flatten(p).items);
  if (k && !rs.some((r) => r.k === k && Math.min(r.e, e) - Math.max(r.s, s) > Math.min(1, (e - s) / 2))) return false;
  let cut = false;
  for (const t of [s, e]) for (const r of rs) if (t > r.s + TOL && t < r.e - TOL && split(p, r.l.id, t)) cut = true;
  if (cut) rs = rangesOf(p, cams, flatten(p).items);
  for (const r of rs) {
    const m = (r.s + r.e) / 2;
    if (m <= s || m >= e) continue;
    if (r.k === k) delete r.l.off; else r.l.off = true;
  }
  return true;
}
/** 번갈아 넣기 — 문장이 끝나는 곳에서, 한 화면이 4초 이상. 돌려주는 값 = 바뀐 자리 수 */
export function alternate(p: Project) {
  const cams = camsOf(p), items = flatten(p).items, rs = rangesOf(p, cams, items);
  const shots: { s: number; e: number }[] = [];
  let s = -1;
  items.forEach((it, i) => {
    const e = it.start + it.dur, w = (it.clip.words || []).filter((x) => !x.del);
    if (s < 0) s = it.start;
    const end = !w.length || /[.?!…]["'”’)]*$/.test(w[w.length - 1].w.trim());
    if (i === items.length - 1 || (end && e - s >= MIN) || e - s >= MAX) { shots.push({ s, e }); s = -1; }
  });
  const z = shots[shots.length - 1];
  if (shots.length > 1 && z.e - z.s < MIN) { shots.pop(); shots[shots.length - 1].e = z.e; }
  let k = -1, n = 0;
  for (const q of shots) {
    const was = k;
    for (let j = 1; j <= cams.length; j++) { const c = (was + j + cams.length) % cams.length; if (covers(rs, c, q.s, q.e)) { k = c; break; } }
    if (was >= 0 && k !== was) n++;
    for (const r of rs) { const m = (r.s + r.e) / 2; if (m > q.s && m < q.e) { if (r.k === k) delete r.l.off; else r.l.off = true; } }
  }
  return n;
}
