"use client";

// 타임라인 편집 왼쪽 [미디어 › 가져오기 › 타임라인] — 다른 편집기에서 만든 타임라인을 실제로 연다 (2026-12-25 사장님, 캡컷처럼)
//  - XML(프리미어·다빈치) · FCPXML(파이널컷·다빈치) · 이 PC 캡컷 프로젝트. 읽는 일은 앱(desktop video/import.js · xml.js)
//  - 새 프로젝트로 만든다 — 지금 편집하던 타임라인은 건드리지 않는다
import React, { useEffect, useState } from "react";
import type { Project } from "./types";
import { errText, videoBridge } from "./types";
import { Btn, C, FONT, Icon } from "./ui";

type CapCut = { dir: string; name: string; at: number; cover: string };

export function TimelineImport({ onWork, onOpen }: { /** 가져오는 동안 가림막 글 ("" = 끝) */ onWork: (t: string) => void; onOpen: (p: Project) => void }) {
  const b = videoBridge();
  const [over, setOver] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<{ project: Project; skipped: string[] } | null>(null);
  const [caps, setCaps] = useState<CapCut[]>([]);
  useEffect(() => { void b?.project.importList?.().then((r) => setCaps(r.capcut)).catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (target: string) => {
    if (!target || !b?.project.importAny) return;
    setErr("");
    setDone(null);
    onWork("타임라인을 읽는 중…");
    const off = b.onProgress((t) => onWork(t));
    let r: { project: Project; skipped: string[] } | null = null;
    try {
      r = await b.project.importAny(target);
    } catch (e) {
      setErr(errText(e));
    } finally {
      off();
      onWork("");
    }
    if (!r) return;
    setDone(r);
    if (!r.skipped.length) onOpen(r.project); // 빠진 것이 있으면 먼저 읽고 [열기]
  };
  const pick = async () => {
    try { await run((await b?.project.importPick?.()) || ""); } catch (e) { setErr(errText(e)); }
  };
  const drop = (e: React.DragEvent) => {
    e.preventDefault();
    setOver(false);
    const f = e.dataTransfer.files[0];
    if (!f) return;
    if (!b?.project.filePath) return setErr("앱을 껐다 켜 주세요 (끌어다 놓기를 새로 연결해요). 눌러서 고르기는 지금도 돼요.");
    void run(b.project.filePath(f));
  };
  const small: React.CSSProperties = { fontSize: 11.5, lineHeight: 1.6, color: C.dim, wordBreak: "keep-all" };

  return (
    <div style={{ flex: 1, minWidth: 0, overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 12, color: C.text, fontFamily: FONT }}>
      <button type="button" onClick={() => void pick()} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}
        style={{ flexShrink: 0, minHeight: 120, padding: 14, borderRadius: 8, border: `1px dashed ${over ? C.sel : C.line2}`, background: C.panel2, color: C.text, fontFamily: FONT, cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 9 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 700 }}>
          <span style={{ width: 20, height: 20, borderRadius: 10, background: C.sel, color: C.selText, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="plus" size={13} /></span>가져오기
        </span>
        <span style={{ fontSize: 12, color: C.sub, wordBreak: "keep-all" }}>여기로 XML, FCPXML 파일 끌어다 놓기</span>
      </button>
      {err && <div style={{ fontSize: 12, lineHeight: 1.6, color: "#f87171", wordBreak: "keep-all" }}>{err}</div>}
      {done && (
        <div style={{ border: `1px solid ${C.line2}`, borderRadius: 8, padding: 10, display: "flex", flexDirection: "column", gap: 8, fontSize: 12.5, lineHeight: 1.6 }}>
          <b style={{ wordBreak: "break-all" }}>가져왔어요: {done.project.name}</b>
          {done.skipped.length > 0 && <div style={{ color: C.sub }}>옮기지 못한 것{done.skipped.map((x) => <div key={x} style={{ wordBreak: "break-word" }}>· {x}</div>)}</div>}
          <div><Btn small primary onClick={() => onOpen(done.project)}>열기</Btn></div>
        </div>
      )}
      <div style={small}>새 프로젝트로 열려요. 지금 편집하던 것은 그대로 남아요. 영상·사진 원본은 이 PC에 있거나 XML과 같은 폴더에 있어야 해요.</div>
      {caps.length > 0 && (<>
        <div style={{ fontSize: 12.5, fontWeight: 700 }}>이 PC의 캡컷 프로젝트</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {caps.map((x) => (
            <button key={x.dir} type="button" title={x.name} onClick={() => void run(x.dir)} style={{ display: "flex", alignItems: "center", gap: 9, padding: 6, borderRadius: 6, border: `1px solid ${C.line}`, background: "transparent", color: C.text, fontFamily: FONT, cursor: "pointer", textAlign: "left" }}>
              <span style={{ width: 52, height: 34, flexShrink: 0, borderRadius: 4, background: x.cover ? `center / cover no-repeat url("${x.cover}")` : C.panel2 }} />
              <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.name}</span>
            </button>
          ))}
        </div>
      </>)}
    </div>
  );
}
