// 편집 번호표 (2026-12-25 사장님 "번호표를 먼저 만들자고") — 전환 T-001 · 말풍선 B-001 … 자동편집이 이 번호로 고른다
//  번호는 codes.json 한 곳. 고치지 말고 `node scripts/edit-codes.mjs` 로 갱신한다
//  규칙: 한 번 준 번호는 안 바꾼다 · 없앤 번호는 다시 안 쓴다(off) · 새 것은 늘 끝 번호
import data from "./codes.json";

export type CodeItem = { code: string; kind: string; id: string; name: string; group: string; off?: boolean };
export const CODE_KINDS = data.kinds as [string, string][];
export const CODES: CodeItem[] = Object.entries(data.items as unknown as Record<string, [string, string, string, number?]>).map(([code, [id, name, group, off]]) => ({ code, kind: code.slice(0, 1), id, name, group, ...(off ? { off: true } : {}) }));
const BY_ID = new Map(CODES.map((x) => [`${x.kind}|${x.id}`, x])), BY_CODE = new Map(CODES.map((x) => [x.code, x]));
/** 이름 → 번호 */
export const codeOf = (kind: string, id: string) => BY_ID.get(`${kind}|${id}`)?.code;
/** 번호 → 무엇인지. "t12"·"T-12"·"T-012" 모두 */
export const byCode = (s: string) => { const m = /^\s*([a-z])\s*-?\s*(\d{1,4})\s*$/i.exec(s); return m ? BY_CODE.get(`${m[1].toUpperCase()}-${m[2].padStart(3, "0")}`) : undefined; };

/** 고르는 칸(화면 요소)의 번호 — 칸마다 이미 있는 data-… 이름으로 찾는다 */
const TILE: [string, string, string][] = [["st-h#", "E", "hair:#"], ["hair-", "E", "hair:"], ["st-", "E", "style:"], ["light-", "E", "light:"], ["line-", "E", "line:"], ["mask-", "E", "mask:"], ["s-", "E", "spd:"], ["an-", "A", "io:"], ["mx-", "A", "mix:"]];
export const CODE_SEL = "[data-code],[data-trans],[data-tile],[data-bub],[data-stk],[data-txt],[data-news],[data-tpl]";
export function codeOfEl(el: HTMLElement): string | undefined {
  const d = el.dataset;
  if (d.code) { const i = d.code.indexOf("|"); return codeOf(d.code.slice(0, i), d.code.slice(i + 1)); }
  if (d.trans) return codeOf("T", d.trans);
  if (d.tile) { const t = TILE.find(([p]) => d.tile!.startsWith(p)); return t && codeOf(t[1], t[2] + d.tile.slice(t[0].length)); }
  if (d.bub) return codeOf("B", d.bub);
  if (d.stk) return codeOf("S", d.stk) || codeOf("K", d.stk);
  if (d.txt) { const id = d.txt.slice(d.txt.indexOf(":") + 1); return codeOf("X", id) || codeOf("P", id); }
  if (d.news) { const i = d.news.indexOf(":"), k = d.news.slice(0, i) === "top" ? "H" : "N", b = d.news.slice(i + 1); return b.startsWith("t:") ? codeOf(k, `tpl:${b.slice(2)}`) : codeOf(k, `band:${b || "s:dark"}`); }
  if (d.tpl) return codeOf("N", `tpl:${d.tpl}`) || codeOf("H", `tpl:${d.tpl}`);
}
