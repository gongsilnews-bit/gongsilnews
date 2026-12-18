import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { parseRecipe, type Recipe } from "@/studio/recipe";

/** 레시피 목록 — studio/recipes/*.md (README 빼고). 나중에 서버에서 새 레시피를 받아 합친다 (계획서 2-10) */
export const dynamic = "force-dynamic";
export async function GET() {
  const dir = path.join(process.cwd(), "recipes");
  const names = (await fs.readdir(dir).catch(() => [] as string[])).filter((n) => n.endsWith(".md") && n.toLowerCase() !== "readme.md");
  const list: Recipe[] = [];
  for (const n of names) {
    const r = parseRecipe(await fs.readFile(path.join(dir, n), "utf8"), n);
    if (r) list.push(r);
  }
  list.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "ko"));
  return NextResponse.json({ recipes: list });
}
