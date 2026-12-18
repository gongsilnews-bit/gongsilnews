/** 레시피 MD 읽기 — 맨 위 --- 칸(이름 등) + "## 대본 / 큐시트 / 편집 / SNS" 칸 (studio/recipes/README.md) */
export type Recipe = { id: string; name: string; desc: string; layout: string; length: string; version: number; order: number; sections: Record<string, string>; file: string };
export function parseRecipe(md: string, file = ""): Recipe | null {
  const m = /^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/.exec(md.replace(/\r/g, ""));
  if (!m) return null;
  const meta: Record<string, string> = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  if (!meta.id || !meta.name) return null;
  const sections: Record<string, string> = {};
  let cur = "";
  for (const line of m[2].split("\n")) {
    const h = /^##\s+(.+)$/.exec(line);
    if (h) {
      cur = h[1].trim();
      sections[cur] = "";
    } else if (cur) sections[cur] += line + "\n";
  }
  for (const k of Object.keys(sections)) sections[k] = sections[k].trim();
  return { id: meta.id, name: meta.name, desc: meta.desc || "", layout: meta.layout || "news", length: meta.length || "", version: Number(meta.version) || 1, order: Number(meta.order) || 99, sections, file };
}
