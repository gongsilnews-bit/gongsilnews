"use client";
/** 영상 길이 고르기 — 자동(내용에 맞게) · 정해진 길이 · 직접 입력. 값은 "" = 자동, 그 밖은 "3분" 같은 글 */
import { useState } from "react";
import { field } from "./theme";

const PRESETS = ["30초", "1분", "3분", "5분", "10분"];

export default function LengthPick({ value, onChange, round }: { value: string; onChange: (v: string) => void; round?: boolean }) {
  const custom = !!value && !PRESETS.includes(value);
  const [typing, setTyping] = useState(custom);
  const style = { ...field, width: "auto", padding: "6px 10px", fontSize: 13.5, ...(round ? { borderRadius: 999 } : {}) };
  return (
    <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
      <select title="영상 길이" value={typing || custom ? "custom" : value} style={style}
        onChange={(e) => {
          const v = e.target.value;
          if (v === "custom") { setTyping(true); return; }
          setTyping(false);
          onChange(v);
        }}>
        <option value="">길이 자동 (내용에 맞게)</option>
        {PRESETS.map((p) => <option key={p} value={p}>{p}</option>)}
        <option value="custom">직접 입력…</option>
      </select>
      {(typing || custom) && (
        <input autoFocus={typing && !custom} value={value} onChange={(e) => onChange(e.target.value)} placeholder="예) 2분 30초" style={{ ...style, width: 110 }} />
      )}
    </span>
  );
}
