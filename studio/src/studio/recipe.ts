/** 지침서(MD) 읽기 — 맨 위 --- 칸(번호·이름·속성 등) + "## 대본 / 큐시트 / 편집 / SNS" 칸 (studio/recipes/README.md)
 *  2026-12-22 사장님: 공실뉴스 지침서(최고관리자가 넣음, 모든 회원 공통) + 내 지침서(회원이 넣음, 이 PC) · 번호 · 속성
 *   no: 공실뉴스 지침서 "3" · 내 지침서 "내1" — 한 번 붙으면 바뀌지 않는다
 *   mode: 진행 방식 — script(스크립트 따라가기) · cue(큐시트 따라가기) · free(직접쓰기)
 *   title: 제목자막 — free(직접쓰기: AI가 내용 보고 씀) · cue(큐시트 적용: 큐시트 제목자막 칸 그대로) */
export type GuideMode = "script" | "cue" | "free";
export type TitleMode = "free" | "cue";
export type Recipe = {
  id: string; name: string; desc: string; layout: string; length: string; version: number; order: number;
  sections: Record<string, string>; file: string;
  no: string; mode: GuideMode; titleMode: TitleMode; mine?: boolean; md: string;
};
export const MODE_NAME: Record<GuideMode, string> = { script: "스크립트 따라가기", cue: "큐시트 따라가기", free: "직접쓰기" };
export const TITLE_NAME: Record<TitleMode, string> = { free: "직접쓰기", cue: "큐시트 적용" };
/** 화면에 보이는 번호 — "지침 3" · "내1" */
export const guideLabel = (r: { no: string }) => (r.no ? (/^\d+$/.test(r.no) ? `지침 ${r.no}` : r.no) : "");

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
  const mode = (["script", "cue", "free"].includes(meta.mode) ? meta.mode : "free") as GuideMode;
  const titleMode = (meta.title === "cue" ? "cue" : "free") as TitleMode;
  return {
    id: meta.id, name: meta.name, desc: meta.desc || "", layout: meta.layout || "news", length: meta.length || "",
    version: Number(meta.version) || 1, order: Number(meta.order) || 99, sections, file,
    no: meta.no || "", mode, titleMode, md: md.replace(/\r/g, ""),
  };
}

/** 지침서 → MD (고친 것 저장) */
export function recipeMd(r: Pick<Recipe, "id" | "name" | "desc" | "layout" | "length" | "version" | "order" | "no" | "mode" | "titleMode" | "sections">) {
  const one = (s: string) => String(s || "").replace(/[\r\n]+/g, " ").trim();
  const head = [
    "---",
    `id: ${one(r.id)}`,
    `no: ${one(r.no)}`,
    `name: ${one(r.name)}`,
    `desc: ${one(r.desc)}`,
    `mode: ${r.mode}`,
    `title: ${r.titleMode}`,
    `layout: ${one(r.layout) || "news"}`,
    `length: ${one(r.length)}`,
    `version: ${r.version || 1}`,
    `order: ${r.order ?? 99}`,
    "---",
  ].join("\n");
  const body = Object.entries(r.sections).filter(([k]) => k.trim()).map(([k, v]) => `## ${k.trim()}\n${String(v || "").trim()}`).join("\n\n");
  return `${head}\n\n${body}\n`;
}

/** 큐시트 표 — "## 큐시트" 칸의 | 클립 | 시간 | 화면 | 자막 | 제목자막 | 템플릿 | */
export type CueRow = { time: string; screen: string; cap: string; title: string; tpl: string };
export const CUE_COLS: { k: keyof CueRow; label: string }[] = [
  { k: "time", label: "시간" }, { k: "screen", label: "화면" }, { k: "cap", label: "자막" }, { k: "title", label: "제목자막" }, { k: "tpl", label: "템플릿" },
];
export function cueRows(s: string): CueRow[] {
  const rows: CueRow[] = [];
  for (const line of String(s || "").split("\n")) {
    if (!/^\s*\|/.test(line) || /^\s*\|\s*:?-{2,}/.test(line)) continue;
    const c = line.trim().replace(/^\||\|$/g, "").split("|").map((x) => x.trim());
    if (c[0] === "클립") continue;
    rows.push({ time: c[1] || "", screen: c[2] || "", cap: c[3] || "", title: c[4] || "", tpl: c[5] || "" });
  }
  return rows;
}
export function cueTable(rows: CueRow[]) {
  const esc = (x: string) => String(x || "").replace(/\|/g, "/").replace(/[\r\n]+/g, " ").trim();
  return [
    `| 클립 | ${CUE_COLS.map((c) => c.label).join(" | ")} |`,
    `|---|${CUE_COLS.map(() => "---").join("|")}|`,
    ...rows.map((r, i) => `| ${i + 1} | ${CUE_COLS.map((c) => esc(r[c.k])).join(" | ")} |`),
  ].join("\n");
}
