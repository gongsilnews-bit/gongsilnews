import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";

/** AI 연결 목록 — studio/ai/*.json (파일 하나 = AI 하나, 계획서 2-11) */
export const dynamic = "force-dynamic";
export async function GET() {
  const dir = path.join(process.cwd(), "ai");
  const names = (await fs.readdir(dir).catch(() => [] as string[])).filter((n) => n.endsWith(".json"));
  const list: unknown[] = [];
  for (const n of names) {
    try {
      list.push(JSON.parse(await fs.readFile(path.join(dir, n), "utf8")));
    } catch {}
  }
  // 고르는 칸 순서 — Codex · Claude Code · ChatGPT(새 탭) · Claude(새 탭) · Gemini(새 탭) (2026-12-21 사장님), 나머지는 뒤에
  const ORDER = ["codex", "claude-code", "chatgpt-web", "claude-web", "gemini-web"];
  const rank = (x: unknown) => { const i = ORDER.indexOf(String((x as { id?: string })?.id)); return i < 0 ? ORDER.length : i; };
  list.sort((a, b) => rank(a) - rank(b));
  return NextResponse.json({ ai: list });
}
