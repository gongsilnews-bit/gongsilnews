// 자료마다 찍어 둔 시작·끝 (프리미어 In/Out, 2026-12-25 사장님) — 타임라인 편집 미리보기에서 찍고, 자료를 끌거나 ＋ 할 때 그 구간만 넣는다
//  원본 파일은 건드리지 않는다. 프로젝트마다 따로, 이 PC 에만 기억
import { useSyncExternalStore } from "react";

export type SrcRange = { s: number; e: number };
const KEY = "gsv:srcMarks", MAX = 400;
let scope = "", ver = 0;
let all: Record<string, SrcRange> | null = null;
const subs = new Set<() => void>();
const read = () => {
  if (all) return all;
  try { all = (typeof window !== "undefined" && JSON.parse(localStorage.getItem(KEY) || "null")) || {}; } catch { all = {}; }
  return all!;
};
/** 지금 연 프로젝트 — 다른 프로젝트에서 찍은 것이 섞이지 않게 */
export const setMarkScope = (dir: string) => { scope = dir; };
export const markOf = (id: string): SrcRange | null => {
  const r = id ? read()[`${scope}|${id}`] : null;
  return r && r.e > r.s ? r : null;
};
export const setMark = (id: string, r: SrcRange | null) => {
  if (!id) return;
  const o = read(), k = `${scope}|${id}`;
  delete o[k]; // 새로 넣어 맨 뒤로 (오래된 것부터 지운다)
  if (r && r.e > r.s) o[k] = { s: +r.s.toFixed(3), e: +r.e.toFixed(3) };
  const ks = Object.keys(o);
  for (const x of ks.slice(0, Math.max(0, ks.length - MAX))) delete o[x];
  try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* 이번만 */ }
  ver++;
  subs.forEach((f) => f());
};
/** 끄는 동안 타임라인에 그릴 길이 — 찍은 구간이 있으면 그 길이 */
export const markLen = (id: string, len: number) => { const r = markOf(id); return r ? r.e - r.s : len; };
/** 찍은 것이 바뀌면 다시 그리기 */
export const useMarks = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => ver, () => 0);
