"use client";
import { useEffect, useState } from "react";
import type { Recipe } from "../recipe";

let cache: Recipe[] | null = null;
/** 레시피 목록 (studio/recipes/*.md) — 한 번 받아 두고 같이 쓴다 */
export function useRecipes() {
  const [list, setList] = useState<Recipe[]>(cache || []);
  useEffect(() => {
    if (cache) return;
    fetch("/api/recipes").then((r) => r.json()).then((j) => {
      cache = (j.recipes || []) as Recipe[];
      setList(cache);
    }).catch(() => {});
  }, []);
  return list;
}
