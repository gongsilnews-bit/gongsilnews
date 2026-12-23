"use client";
import { useEffect, useState } from "react";
import { parseRecipe, type Recipe } from "../recipe";
import { guidesLoad } from "@/app/actions/studioGuides";

/**
 * 지침서 목록 = 공실뉴스 지침서(서버, 최고관리자가 넣음) + 내 지침서(이 PC) — 2026-12-22 사장님
 *  한 번 받아 두고 같이 쓴다. 고친 뒤엔 reloadRecipes() 로 다시.
 */
type MyBridge = { myGuides?: () => Promise<{ file: string; md: string }[]> };
const myBridge = (): MyBridge | null => (typeof window !== "undefined" ? (window as unknown as { gongsilStudio?: { hf?: MyBridge } }).gongsilStudio?.hf ?? null : null);

export type Guides = { all: Recipe[]; admin: Recipe[]; mine: Recipe[]; isAdmin: boolean; server: boolean };
let cache: Guides | null = null;
let loading: Promise<Guides> | null = null;
const subs = new Set<(g: Guides) => void>();

async function fetchAll(): Promise<Guides> {
  const [srv, my] = await Promise.all([
    guidesLoad().catch(() => ({ list: [] as Recipe[], admin: false, server: false })),
    (myBridge()?.myGuides?.() || Promise.resolve([])).catch(() => [] as { file: string; md: string }[]),
  ]);
  const mine = my.map((x) => parseRecipe(x.md, x.file)).filter((r): r is Recipe => !!r).map((r) => ({ ...r, mine: true }))
    .sort((a, b) => (Number(a.no.replace(/\D/g, "")) || 999) - (Number(b.no.replace(/\D/g, "")) || 999));
  return { all: [...srv.list, ...mine], admin: srv.list, mine, isAdmin: srv.admin, server: srv.server };
}
export function reloadRecipes() {
  loading = fetchAll().then((g) => { cache = g; subs.forEach((f) => f(g)); return g; }).finally(() => { loading = null; });
  return loading;
}
/** 전체 + 칸별 + 최고관리자인가 */
export function useGuides(): Guides {
  const [g, setG] = useState<Guides>(cache || { all: [], admin: [], mine: [], isAdmin: false, server: false });
  useEffect(() => {
    subs.add(setG);
    if (!cache && !loading) void reloadRecipes();
    return () => { subs.delete(setG); };
  }, []);
  return g;
}
/** 예전처럼 목록만 */
export function useRecipes() {
  return useGuides().all;
}
