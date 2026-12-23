"use client";
/**
 * MD지침서 — [공실뉴스 지침서] 최고관리자가 넣고 모든 회원이 같이 씀 · [내 지침서] 회원이 넣고 이 PC 에만 (2026-12-22 사장님)
 *  번호: 지침 3 · 내1 (한 번 붙으면 그대로) · 속성: 진행 방식(스크립트 따라가기·큐시트 따라가기·직접쓰기) · 제목자막(직접쓰기·큐시트 적용)
 */
import React, { useState } from "react";
import { T, btn, field } from "./theme";
import { LayoutThumb } from "./Steps";
import { useGuides, reloadRecipes } from "./useRecipes";
import { CUE_COLS, MODE_NAME, TITLE_NAME, cueRows, cueTable, guideLabel, recipeMd, type CueRow, type GuideMode, type Recipe, type TitleMode } from "../recipe";
import { guideDelete, guideSave } from "@/app/actions/studioGuides";

type MyBridge = { myGuideSave?: (md: string, no?: string) => Promise<string>; myGuideDel?: (no: string) => Promise<boolean> };
const myBridge = (): MyBridge | null => (typeof window !== "undefined" ? (window as unknown as { gongsilStudio?: { hf?: MyBridge } }).gongsilStudio?.hf ?? null : null);
const errText = (e: unknown) => String((e as Error)?.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "");
/** 속성 칸에서 따로 고치는 칸 — 나머지는 "규칙" 글로 */
const OWN = ["대본 틀", "큐시트 표"];

type Draft = { tab: "admin" | "mine"; no?: string; base?: Recipe; name: string; desc: string; length: string; layout: string; mode: GuideMode; titleMode: TitleMode; script: string; rows: CueRow[]; rules: string };
const blankRow = (): CueRow => ({ time: "", screen: "", cap: "", title: "", tpl: "" });
function draftOf(r: Recipe | undefined, tab: Draft["tab"], keepNo: boolean): Draft {
  const rules = r ? Object.entries(r.sections).filter(([k]) => !OWN.includes(k)).map(([k, v]) => `## ${k}\n${v}`).join("\n\n") : "## 대본\n\n\n## 편집\n";
  const rows = r ? cueRows(r.sections["큐시트 표"] || "") : [];
  return {
    tab, no: keepNo ? r?.no : undefined, base: r,
    name: r?.name || "", desc: r?.desc || "", length: r?.length || "", layout: r?.layout || "news",
    mode: r?.mode || "free", titleMode: r?.titleMode || "free",
    script: r?.sections["대본 틀"] || "", rows: rows.length ? rows : [blankRow(), blankRow(), blankRow()], rules,
  };
}
function mdOf(d: Draft) {
  const sections: Record<string, string> = {};
  let cur = "";
  for (const line of d.rules.replace(/\r/g, "").split("\n")) {
    const h = /^##\s+(.+)$/.exec(line);
    if (h) { cur = h[1].trim(); sections[cur] = ""; } else if (cur) sections[cur] += line + "\n";
    else if (line.trim()) { cur = "규칙"; sections[cur] = (sections[cur] || "") + line + "\n"; }
  }
  for (const k of Object.keys(sections)) sections[k] = sections[k].trim();
  if (d.mode === "script" && d.script.trim()) sections["대본 틀"] = d.script.trim();
  const rows = d.rows.filter((r) => CUE_COLS.some((c) => r[c.k].trim()));
  if ((d.mode === "cue" || d.titleMode === "cue") && rows.length) sections["큐시트 표"] = cueTable(rows);
  const b = d.base;
  return recipeMd({
    id: b?.id || `g-${Date.now().toString(36)}`, no: d.no || "", name: d.name.trim(), desc: d.desc.trim(), layout: d.layout, length: d.length.trim(),
    version: (b?.version || 0) + 1, order: b?.order ?? 99, mode: d.mode, titleMode: d.titleMode, sections,
  });
}

export default function GuidesPage() {
  const g = useGuides();
  const my = myBridge();
  const [tab, setTab] = useState<"admin" | "mine">("admin");
  const [open, setOpen] = useState("");
  const [ed, setEd] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const list = tab === "admin" ? g.admin : g.mine;
  const canEdit = tab === "admin" ? g.isAdmin : !!my?.myGuideSave;

  const save = async () => {
    if (!ed) return;
    if (!ed.name.trim()) { setErr("이름을 써 주세요."); return; }
    setBusy(true); setErr("");
    try {
      const md = mdOf(ed);
      if (ed.tab === "admin") await guideSave(md, ed.no);
      else await my!.myGuideSave!(md, ed.no);
      await reloadRecipes();
      setEd(null);
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };
  const del = async (r: Recipe) => {
    if (!window.confirm(`${guideLabel(r)} "${r.name}" 을(를) 지울까요?${r.mine ? "\n윈도우 휴지통으로 가요." : "\n모든 회원 목록에서 빠져요. 번호는 다시 쓰지 않아요."}`)) return;
    try {
      if (r.mine) await my?.myGuideDel?.(r.no);
      else await guideDelete(r.no);
      await reloadRecipes();
    } catch (e) { window.alert(errText(e)); }
  };
  const copyMine = (r: Recipe) => { setTab("mine"); setErr(""); setEd({ ...draftOf(r, "mine", false), base: { ...r, id: "", version: 0 } as Recipe }); };

  return (
    <div style={{ maxWidth: 860, width: "100%", margin: "0 auto", padding: "30px 28px" }}>
      <div style={{ fontFamily: T.serif, fontSize: 26, marginBottom: 6 }}>MD지침서</div>
      <div style={{ fontSize: 14, color: T.sub, marginBottom: 16, lineHeight: 1.7 }}>
        AI는 고른 지침서대로 대본·큐시트·편집을 만들어요. 대화에서 <b>&quot;지침 3으로 만들어 줘&quot;</b>, <b>&quot;내1로 해 줘&quot;</b>처럼 번호나 이름으로 불러도 돼요.
      </div>
      <div style={{ display: "flex", gap: 6, marginBottom: 14, alignItems: "center", flexWrap: "wrap" }}>
        {([["admin", `공실뉴스 지침서 ${g.admin.length}`], ["mine", `내 지침서 ${g.mine.length}`]] as const).map(([k, l]) => (
          <button key={k} type="button" onClick={() => { setTab(k); setEd(null); }} style={{ ...btn(tab === k), borderRadius: 999, padding: "7px 16px" }}>{l}</button>
        ))}
        <div style={{ flex: 1 }} />
        {canEdit && !ed && <button type="button" onClick={() => { setErr(""); setEd(draftOf(undefined, tab, false)); }} style={btn(true)}>＋ 새 지침서</button>}
      </div>
      <div style={{ fontSize: 13, color: T.sub, marginBottom: 14, lineHeight: 1.7 }}>
        {tab === "admin"
          ? <>공실뉴스가 만들어 두는 지침서예요. 모든 회원이 같이 써요.{g.isAdmin ? (g.server ? " (최고관리자 — 고치면 모든 회원 앱에 바로 바뀌어요)" : " (최고관리자 — 아직 서버에 올리지 않은 기본판이에요. 처음 저장할 때 올라가요)") : " 고쳐 쓰고 싶으면 [내 지침서로 복사]를 누르세요."}</>
          : <>내가 만든 지침서예요. 이 PC 에만 있어요 (문서\공실스튜디오\05 동영상제작\스타일). 대화에서 &quot;이 스타일 저장해 줘&quot;라고 해도 여기에 생겨요.</>}
      </div>

      {ed && <Editor d={ed} set={setEd} busy={busy} err={err} onSave={() => void save()} onCancel={() => setEd(null)} />}

      {!ed && !list.length && <div style={{ fontSize: 14, color: T.dim, padding: "20px 4px" }}>{tab === "mine" ? (my ? "아직 내 지침서가 없어요. [＋ 새 지침서] 또는 공실뉴스 지침서의 [내 지침서로 복사]로 만들어요." : "내 지침서는 데스크톱 앱에서 돼요.") : "지침서가 없어요."}</div>}
      {!ed && list.map((r) => (
        <div key={`${r.mine ? "m" : "a"}${r.no}`} style={{ border: `1px solid ${T.line}`, borderRadius: 14, background: T.card, marginBottom: 10 }}>
          <button type="button" onClick={() => setOpen(open === r.no ? "" : r.no)} style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", border: 0, background: "none", cursor: "pointer", textAlign: "left", fontFamily: T.sans }}>
            <span style={{ minWidth: 58, textAlign: "center", fontSize: 13, fontWeight: 700, color: T.accent, background: T.accentSoft, borderRadius: 8, padding: "5px 8px" }}>{guideLabel(r)}</span>
            <div style={{ width: 80 }}><LayoutThumb id={r.layout} /></div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 15.5, fontWeight: 600, color: T.text }}>{r.name} <span style={{ fontSize: 12, color: T.dim, fontWeight: 400 }}>v{r.version}</span></div>
              <div style={{ fontSize: 13, color: T.sub, marginTop: 3 }}>{r.desc}</div>
              <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
                <Chip k="진행" v={MODE_NAME[r.mode]} />
                <Chip k="제목자막" v={TITLE_NAME[r.titleMode]} />
              </div>
            </div>
            <span style={{ color: T.dim }}>{open === r.no ? "▾" : "▸"}</span>
          </button>
          {open === r.no && (
            <div style={{ padding: "0 16px 14px" }}>
              <div style={{ display: "flex", gap: 6, justifyContent: "flex-end", marginBottom: 6 }}>
                {!r.mine && <button type="button" onClick={() => copyMine(r)} disabled={!my?.myGuideSave} style={{ ...btn(), padding: "5px 12px", fontSize: 13 }}>내 지침서로 복사</button>}
                {canEdit && <button type="button" onClick={() => { setErr(""); setEd(draftOf(r, tab, true)); }} style={{ ...btn(), padding: "5px 12px", fontSize: 13 }}>고치기</button>}
                {canEdit && <button type="button" onClick={() => void del(r)} style={{ ...btn(), padding: "5px 12px", fontSize: 13, color: T.danger }}>지우기</button>}
              </div>
              {Object.entries(r.sections).map(([k, s]) => (
                <div key={k} style={{ marginTop: 10 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>{k}</div>
                  {k === "큐시트 표" ? <CueView rows={cueRows(s)} /> : <div style={{ fontSize: 13, color: T.sub, whiteSpace: "pre-wrap", lineHeight: 1.7, marginTop: 4 }}>{s}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function Chip({ k, v }: { k: string; v: string }) {
  return <span style={{ fontSize: 12, color: T.sub, border: `1px solid ${T.line}`, borderRadius: 999, padding: "2px 9px" }}>{k} · <b style={{ color: T.text, fontWeight: 600 }}>{v}</b></span>;
}
function CueView({ rows }: { rows: CueRow[] }) {
  return (
    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5, marginTop: 6 }}>
      <thead><tr>{["클립", ...CUE_COLS.map((c) => c.label)].map((h) => <th key={h} style={{ textAlign: "left", padding: "5px 6px", borderBottom: `1px solid ${T.line}`, color: T.sub, fontWeight: 600 }}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}><td style={td}>{i + 1}</td>{CUE_COLS.map((c) => <td key={c.k} style={td}>{r[c.k]}</td>)}</tr>)}</tbody>
    </table>
  );
}
const td: React.CSSProperties = { padding: "5px 6px", borderBottom: `1px solid ${T.line}`, verticalAlign: "top" };

function Radio<V extends string>({ label, value, opts, onChange }: { label: string; value: V; opts: [V, string, string][]; onChange: (v: V) => void }) {
  return (
    <div style={{ marginTop: 12 }}>
      <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>{label}</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {opts.map(([v, n, tip]) => (
          <button key={v} type="button" title={tip} onClick={() => onChange(v)} style={{ ...btn(value === v), padding: "7px 14px", fontSize: 13.5 }}>{n}</button>
        ))}
      </div>
      <div style={{ fontSize: 12.5, color: T.sub, marginTop: 5 }}>{opts.find(([v]) => v === value)?.[2]}</div>
    </div>
  );
}

function Editor({ d, set, busy, err, onSave, onCancel }: { d: Draft; set: (d: Draft) => void; busy: boolean; err: string; onSave: () => void; onCancel: () => void }) {
  const up = (o: Partial<Draft>) => set({ ...d, ...o });
  const row = (i: number, o: Partial<CueRow>) => up({ rows: d.rows.map((r, k) => (k === i ? { ...r, ...o } : r)) });
  const showCue = d.mode === "cue" || d.titleMode === "cue";
  const lab: React.CSSProperties = { fontSize: 13.5, fontWeight: 600, marginBottom: 6, marginTop: 12 };
  return (
    <div style={{ border: `1px solid ${T.accent}`, borderRadius: 14, background: T.card, padding: "16px 18px", marginBottom: 14 }}>
      <div style={{ fontSize: 16, fontWeight: 700 }}>
        {d.no ? `${guideLabel({ no: d.no })} 고치기` : d.tab === "admin" ? "새 공실뉴스 지침서" : "새 내 지침서"}
        <span style={{ fontSize: 12.5, color: T.sub, fontWeight: 400, marginLeft: 8 }}>{d.no ? "번호는 그대로예요" : "저장하면 번호가 붙어요"}</span>
      </div>
      <div style={lab}>이름</div>
      <input value={d.name} onChange={(e) => up({ name: e.target.value })} placeholder="예) 뉴스 브리핑" style={field} />
      <div style={lab}>한 줄 설명</div>
      <input value={d.desc} onChange={(e) => up({ desc: e.target.value })} placeholder="예) 한 가지 소식을 정리해 전하는 영상" style={field} />
      <div style={lab}>기본 길이</div>
      <input value={d.length} onChange={(e) => up({ length: e.target.value })} placeholder="예) 1~3분 · 비우면 내용에 맞게" style={{ ...field, maxWidth: 260 }} />

      <Radio label="진행 방식" value={d.mode} onChange={(v) => up({ mode: v })} opts={[
        ["script", MODE_NAME.script, "아래 대본 틀의 순서·말투를 그대로 따라, 내용만 이번 주제로 바꿔 써요."],
        ["cue", MODE_NAME.cue, "아래 큐시트 표대로 클립을 하나씩 만들어요 (클립 수·순서·화면·템플릿 그대로)."],
        ["free", MODE_NAME.free, "아래 규칙 글을 읽고 AI가 알아서 짜요."],
      ]} />
      <Radio label="제목자막" value={d.titleMode} onChange={(v) => up({ titleMode: v })} opts={[
        ["free", TITLE_NAME.free, "클립마다 내용을 보고 AI가 제목자막을 써요."],
        ["cue", TITLE_NAME.cue, "큐시트 표의 \"제목자막\" 칸 글을 그대로 써요. 빈 칸이면 그 클립엔 안 넣어요."],
      ]} />

      {d.mode === "script" && (<>
        <div style={lab}>대본 틀</div>
        <textarea value={d.script} onChange={(e) => up({ script: e.target.value })} rows={10} placeholder={"이 순서·말투대로 써요. 바뀌는 곳은 [ ]로 표시하면 좋아요.\n\n안녕하세요, [지역] 소식입니다.\n\n오늘은 [주제]를 알아볼게요."} style={{ ...field, fontSize: 14, lineHeight: 1.7, resize: "vertical" }} />
      </>)}

      {showCue && (<>
        <div style={lab}>큐시트 표 <span style={{ fontWeight: 400, color: T.sub, fontSize: 12.5 }}>템플릿은 [템플릿보기] 번호 (예: 1-2)</span></div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead><tr><th style={{ ...td, width: 36, color: T.sub }}>클립</th>{CUE_COLS.map((c) => <th key={c.k} style={{ ...td, textAlign: "left", color: T.sub, fontWeight: 600, width: c.k === "time" || c.k === "tpl" ? 80 : undefined }}>{c.label}</th>)}<th style={{ ...td, width: 30 }} /></tr></thead>
            <tbody>
              {d.rows.map((r, i) => (
                <tr key={i}>
                  <td style={{ ...td, color: T.sub, textAlign: "center" }}>{i + 1}</td>
                  {CUE_COLS.map((c) => <td key={c.k} style={td}><input value={r[c.k]} onChange={(e) => row(i, { [c.k]: e.target.value })} placeholder={c.k === "time" ? "0:05" : c.k === "tpl" ? "1-2" : ""} style={{ ...field, padding: "5px 7px", fontSize: 13 }} /></td>)}
                  <td style={td}><button type="button" title="이 클립 빼기" onClick={() => up({ rows: d.rows.filter((_, k) => k !== i) })} style={{ border: 0, background: "none", color: T.dim, cursor: "pointer", fontSize: 14 }}>✕</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button type="button" onClick={() => up({ rows: [...d.rows, blankRow()] })} style={{ ...btn(), marginTop: 8, padding: "5px 12px", fontSize: 13 }}>＋ 클립 추가</button>
      </>)}

      <div style={lab}>규칙 <span style={{ fontWeight: 400, color: T.sub, fontSize: 12.5 }}>&quot;## 대본&quot;, &quot;## 편집&quot;, &quot;## SNS&quot; 처럼 칸 이름을 앞에 두고 써요</span></div>
      <textarea value={d.rules} onChange={(e) => up({ rules: e.target.value })} rows={12} style={{ ...field, fontSize: 13.5, lineHeight: 1.7, resize: "vertical", fontFamily: T.sans }} />

      {err && <div style={{ color: T.danger, fontSize: 13.5, marginTop: 10 }}>{err}</div>}
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 14 }}>
        <button type="button" onClick={onCancel} style={btn()}>그만</button>
        <button type="button" disabled={busy} onClick={onSave} style={btn(true)}>{busy ? "저장 중…" : "저장"}</button>
      </div>
    </div>
  );
}
