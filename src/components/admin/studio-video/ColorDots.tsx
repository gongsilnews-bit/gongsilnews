"use client";
/* 색 고르기 동그라미 줄 (2026-12-18 사장님 견본) — 고른 색은 테두리 + 가운데 점,
   마지막 동그라미는 [다른 색]: 목록에 없는 색을 고르면 그 색으로 채워 보인다 (안 골랐을 땐 흰 바탕 + 펜) */
import { C } from "./ui";

const light = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return (((n >> 16) & 255) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 170;
};

export function ColorDots({ colors, value, onPick, size = 26, title = "다른 색 고르기" }: { colors: string[]; value: string; onPick: (hex: string) => void; size?: number; title?: string }) {
  const v = (value || "").toLowerCase();
  const custom = Boolean(v) && !colors.some((c) => c.toLowerCase() === v);
  const dot = (hex: string, on: boolean): React.CSSProperties => ({
    position: "relative",
    width: size,
    height: size,
    padding: 0,
    borderRadius: "50%",
    background: hex,
    border: `1px solid ${light(hex) ? C.line2 : "transparent"}`,
    boxShadow: on ? `0 0 0 2px ${C.panel}, 0 0 0 4px ${C.accent}` : "none",
    cursor: "pointer",
    flexShrink: 0,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    boxSizing: "border-box",
  });
  const mid = (hex: string) => <span style={{ width: size * 0.3, height: size * 0.3, borderRadius: "50%", background: light(hex) ? "#111" : "#fff" }} />;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: Math.round(size * 0.35), flexWrap: "wrap", padding: 4 }}>
      {colors.map((c) => {
        const on = c.toLowerCase() === v;
        return (
          <button key={c} type="button" title={c} onClick={() => onPick(c)} style={dot(c, on)}>
            {on && mid(c)}
          </button>
        );
      })}
      <label title={title} style={{ ...dot(custom ? v : "#ffffff", custom), border: custom ? dot(v, true).border : `1px solid ${C.line2}` }}>
        {custom ? (
          mid(v)
        ) : (
          <svg width={size * 0.5} height={size * 0.5} viewBox="0 0 24 24" fill="none" stroke="#8a93a3" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
            <path d="M14.5 4.5l5 5L9 20H4v-5z" />
            <path d="M12.5 6.5l5 5" />
          </svg>
        )}
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(v) ? v : "#3b6fd8"} onChange={(e) => onPick(e.target.value)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer", border: "none", padding: 0 }} />
      </label>
    </div>
  );
}
