"use client";
// 컷편집 [AI 음성 분석] — 받아쓴 문장 목록 (2026-12-25 사장님). 누르면 그 장면, 글은 그 자리에서 고치고, 휴지통은 그 말을 영상에서 잘라 낸다 (묶은 트랙도 같이)
import React, { useEffect, useRef, useState } from "react";
import { C, FONT, Icon } from "./ui";

export type SubRow = { key: string; clip: string; i: number; t: number; e: number; text: string };
const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

const Row = React.memo(function Row({ r, on, act }: { r: SubRow; on: boolean; act: React.RefObject<Acts> }) {
  const [v, setV] = useState(r.text);
  const [hov, setHov] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => setV(r.text), [r.text]);
  useEffect(() => { if (on) box.current?.scrollIntoView({ block: "nearest" }); }, [on]);
  const save = () => { const t = v.replace(/\s+/g, " ").trim(); if (!t) setV(r.text); else if (t !== r.text) act.current.edit(r, t); };
  return (
    <div ref={box} data-subrow={r.key} onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{ display: "flex", alignItems: "center", gap: 6, height: 30, padding: "0 4px 0 6px", borderRadius: 6, background: on ? "rgba(20,184,201,0.16)" : hov ? "#26262b" : "transparent" }}>
      <button type="button" onClick={() => act.current.go(r)} style={{ width: 34, flexShrink: 0, border: 0, padding: 0, background: "transparent", color: on ? "#14b8c9" : C.dim, fontSize: 11, fontFamily: FONT, textAlign: "left", cursor: "pointer" }}>{mmss(r.t)}</button>
      <input value={v} onChange={(e) => setV(e.target.value)} onFocus={() => act.current.go(r)} onBlur={save}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter" && !e.nativeEvent.isComposing) e.currentTarget.blur(); if (e.key === "Escape") { setV(r.text); } }}
        style={{ flex: 1, minWidth: 0, height: 24, border: 0, outline: "none", background: "transparent", color: C.text, fontSize: 12.5, fontFamily: FONT }} />
      <button type="button" title="이 말을 영상에서 잘라 내기" onClick={() => act.current.del(r)} style={{ width: 24, height: 24, flexShrink: 0, border: 0, borderRadius: 5, background: "transparent", color: C.sub, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", opacity: hov || on ? 1 : 0 }}><Icon name="trash" size={13} /></button>
    </div>
  );
});
type Acts = { go: (r: SubRow) => void; edit: (r: SubRow, t: string) => void; del: (r: SubRow) => void };
export default function SubList({ rows, time, ...acts }: { rows: SubRow[]; time: number } & Acts) {
  const act = useRef<Acts>(acts);
  act.current = acts;
  return <div data-sublist="" style={{ display: "flex", flexDirection: "column", gap: 1 }}>{rows.map((r) => <Row key={r.key} r={r} on={time >= r.t - 0.001 && time < r.e - 0.001} act={act} />)}</div>;
}
