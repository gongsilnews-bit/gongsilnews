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
  return NextResponse.json({ ai: list });
}
