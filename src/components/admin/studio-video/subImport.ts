// 자막 파일 읽기 — SRT · LRC · ASS(SSA) (캡컷 [로컬 자막]처럼, 2026-12-25 사장님). 시각은 초
export type Cue = { s: number; e: number; text: string };

/** "01:02:03,450" · "02:03.45" → 초 */
const sec = (t: string) => {
  const p = t.trim().replace(",", ".").split(":").map(Number);
  return p.some((x) => !Number.isFinite(x)) ? NaN : p.reduce((a, x) => a * 60 + x, 0);
};
const clean = (t: string) => t.replace(/\{[^}]*\}/g, "").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").split("\n").map((x) => x.trim()).filter(Boolean).join("\n");

const srt = (raw: string): Cue[] => {
  const out: Cue[] = [], L = raw.split("\n");
  const T = /^\s*((?:\d+:)?\d{1,2}:\d{1,2}[,.]\d{1,3})\s*-->\s*((?:\d+:)?\d{1,2}:\d{1,2}[,.]\d{1,3})/;
  for (let i = 0; i < L.length; i++) {
    const m = T.exec(L[i]);
    if (!m) continue;
    const t: string[] = [];
    while (i + 1 < L.length && !T.test(L[i + 1])) {
      if (!L[i + 1].trim()) break;
      if (/^\s*\d+\s*$/.test(L[i + 1]) && T.test(L[i + 2] || "")) break; // 빈 줄 없이 붙은 다음 번호
      t.push(L[++i]);
    }
    out.push({ s: sec(m[1]), e: sec(m[2]), text: t.join("\n") });
  }
  return out;
};
const lrc = (raw: string): Cue[] => {
  const off = Number(/^\s*\[offset:\s*([+-]?\d+)\s*\]/im.exec(raw)?.[1] || 0) / 1000; // + 는 더 일찍
  const at: { s: number; text: string }[] = [];
  for (const line of raw.split("\n")) {
    const ts = [...line.matchAll(/\[(\d+:\d{1,2}(?:[.:]\d{1,3})?)\]/g)];
    if (!ts.length) continue;
    const text = line.replace(/\[[^\]]*\]/g, "").replace(/<\d+:\d+[.:]\d+>/g, "");
    for (const m of ts) at.push({ s: Math.max(0, sec(m[1].replace(/^(\d+:\d{1,2}):/, "$1.")) - off), text });
  }
  at.sort((a, b) => a.s - b.s);
  return at.map((x, i) => ({ s: x.s, e: at[i + 1] ? Math.min(at[i + 1].s, x.s + 8) : x.s + 4, text: x.text })); // 끝 시각이 없는 형식 — 다음 줄까지 (길어도 8초)
};
const ass = (raw: string): Cue[] => {
  let cols: string[] = [], on = false;
  const out: Cue[] = [];
  for (const line of raw.split("\n")) {
    if (/^\s*\[/.test(line)) { on = /^\s*\[events\]/i.test(line); continue; }
    if (!on) continue;
    const m = /^\s*(Format|Dialogue)\s*:\s*(.*)$/i.exec(line);
    if (!m) continue;
    if (/format/i.test(m[1])) { cols = m[2].split(",").map((x) => x.trim().toLowerCase()); continue; }
    if (!cols.length) cols = ["layer", "start", "end", "style", "name", "marginl", "marginr", "marginv", "effect", "text"];
    const v = m[2].split(","), n = cols.length;
    const get = (k: string) => { const i = cols.indexOf(k); return i < 0 ? "" : i === n - 1 ? v.slice(i).join(",") : v[i]; };
    const text = get("text");
    if (/\{[^}]*\\p[1-9]/.test(text)) continue; // 도형 그리기는 글이 아니다
    out.push({ s: sec(get("start")), e: sec(get("end")), text: text.replace(/\\N/gi, "\n").replace(/\\h/g, " ") });
  }
  return out;
};

export function parseSubs(name: string, body: string): Cue[] {
  const raw = body.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const ext = /\.(\w+)$/.exec(name)?.[1]?.toLowerCase() || "";
  const list = ext === "lrc" ? lrc(raw) : ext === "ass" || ext === "ssa" ? ass(raw) : srt(raw);
  return list.map((c) => ({ ...c, text: clean(c.text) })).filter((c) => c.text && Number.isFinite(c.s) && Number.isFinite(c.e) && c.e > c.s).sort((a, b) => a.s - b.s);
}
/** 파일 글자 — UTF-8 · UTF-16 · 예전 한글(EUC-KR) */
export function decodeSubs(buf: ArrayBuffer): string {
  const b = new Uint8Array(buf);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder("utf-16le").decode(buf);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder("utf-16be").decode(buf);
  try { return new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch { return new TextDecoder("euc-kr").decode(buf); }
}
