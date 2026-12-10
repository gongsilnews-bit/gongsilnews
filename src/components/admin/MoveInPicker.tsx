"use client";
/**
 * 입주가능일(사용가능일) 고르기 — [즉시입주] [날짜 지정] [시기 지정] (2026-12-10 사장님, 표시·광고 세부기준)
 * PC 공실등록 · 모바일 공실등록이 같이 쓴다. 앱은 gongsilnews-app/src/components/MoveInPicker.tsx (같은 모양).
 * 값은 문자열 하나: "즉시입주(공실)"·"즉시사용" / "2027-03-15" / "2027년 3월 초순"
 */
import React, { useEffect, useState } from "react";
import { MOVE_IN_PARTS, moveInMonths, parseMoveIn, todayYmd, type MoveInPart } from "@/utils/moveIn";

type Mode = "now" | "date" | "period" | null;

export default function MoveInPicker({ value, onChange, nowLabel, inputStyle, accent = "#1a73e8" }: {
  value: string;
  onChange: (v: string) => void;
  /** "즉시입주(공실)" 또는 "즉시사용" */
  nowLabel: string;
  inputStyle?: React.CSSProperties;
  accent?: string;
}) {
  const parsed = parseMoveIn(value);
  const fromValue: Mode = parsed.kind === "now" ? "now" : parsed.kind === "date" ? "date" : parsed.kind === "period" ? "period" : null;
  const [mode, setMode] = useState<Mode>(fromValue);
  const months = moveInMonths();
  const [ym, setYm] = useState(parsed.kind === "period" ? `${parsed.y}-${parsed.m}` : `${months[0].y}-${months[0].m}`);

  // 수정 화면에서 값을 나중에 불러오면 단추도 따라간다
  useEffect(() => {
    if (fromValue) setMode(fromValue);
    if (parsed.kind === "period") setYm(`${parsed.y}-${parsed.m}`);
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  // 즉시 글자는 거래 종류에 따라 바뀐다 (즉시입주(공실) ↔ 즉시사용)
  useEffect(() => {
    if (mode === "now" && value !== nowLabel) onChange(nowLabel);
  }, [nowLabel]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (m: Mode) => {
    setMode(m);
    if (m === "now") onChange(nowLabel);
    else if (m === "date") onChange(parsed.kind === "date" ? value : "");
    else if (m === "period") onChange(parsed.kind === "period" ? value : "");
  };

  const btn = (m: Exclude<Mode, null>, label: string) => (
    <button key={m} type="button" onClick={() => pick(m)}
      style={{ flex: 1, height: 40, borderRadius: 8, border: `1.5px solid ${mode === m ? accent : "#d1d5db"}`, background: mode === m ? `${accent}12` : "#fff", color: mode === m ? accent : "#374151", fontSize: 13.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap" }}>
      {label}
    </button>
  );

  const curPart = parsed.kind === "period" ? parsed.part : undefined;
  const [py, pm] = ym.split("-").map(Number);

  return (
    <div>
      <div style={{ display: "flex", gap: 6 }}>
        {btn("now", nowLabel.startsWith("즉시사용") ? "즉시사용" : "즉시입주")}
        {btn("date", "날짜 지정")}
        {btn("period", "시기 지정")}
      </div>

      {mode === "date" && (
        <input type="date" value={parsed.kind === "date" ? value : ""} min={todayYmd()} onChange={(e) => onChange(e.target.value)}
          style={{ ...inputStyle, marginTop: 8, cursor: "pointer" }} />
      )}

      {mode === "period" && (
        <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
          <select value={ym} onChange={(e) => { setYm(e.target.value); if (curPart) { const [y, m] = e.target.value.split("-"); onChange(`${y}년 ${m}월 ${curPart}`); } }}
            style={{ ...inputStyle, flex: 1.3, cursor: "pointer" }}>
            {months.map((x) => <option key={x.label} value={`${x.y}-${x.m}`}>{x.label}</option>)}
          </select>
          {MOVE_IN_PARTS.map((p: MoveInPart) => (
            <button key={p} type="button" onClick={() => onChange(`${py}년 ${pm}월 ${p}`)}
              style={{ flex: 1, height: 40, borderRadius: 8, border: `1.5px solid ${curPart === p ? accent : "#d1d5db"}`, background: curPart === p ? accent : "#fff", color: curPart === p ? "#fff" : "#374151", fontSize: 13.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
              {p}
            </button>
          ))}
        </div>
      )}

      {parsed.kind === "legacy" && (
        <div style={{ marginTop: 6, fontSize: 12.5, color: "#dc2626", lineHeight: 1.5 }}>
          예전 값 &quot;{value}&quot;은 표시·광고 기준에 맞지 않아요. 위에서 다시 골라 주세요.
        </div>
      )}
      {mode === "date" && parsed.kind !== "date" && <div style={{ marginTop: 6, fontSize: 12.5, color: "#6b7280" }}>입주할 수 있는 날짜를 골라 주세요.</div>}
      {mode === "period" && parsed.kind !== "period" && <div style={{ marginTop: 6, fontSize: 12.5, color: "#6b7280" }}>달을 고르고 초순·중순·하순 중 하나를 눌러 주세요.</div>}
    </div>
  );
}
