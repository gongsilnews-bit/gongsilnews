/** 새 studio 화면 느낌 — 클로드·챗GPT처럼 가볍고 조용하게 (계획서 2-6). 색은 하나(BRAND.color 남색)만 */
import { BRAND } from "../brand";
export const T = {
  bg: "#faf9f7",
  side: "#f3f1ec",
  card: "#ffffff",
  text: "#2b2a28",
  sub: "#6f6c66",
  dim: "#a19d95",
  line: "#e8e5df",
  hover: "#ebe8e2",
  accent: BRAND.color,
  accentSoft: "#eef2f8",
  danger: "#c2410c",
  serif: "'MaruBuri', 'Noto Serif KR', serif",
  sans: "'Pretendard Variable', Pretendard, -apple-system, 'Segoe UI', sans-serif",
};
export const btn = (primary = false): React.CSSProperties => ({
  padding: "9px 16px",
  borderRadius: 10,
  border: `1px solid ${primary ? T.accent : T.line}`,
  background: primary ? T.accent : T.card,
  color: primary ? "#fff" : T.text,
  fontSize: 14.5,
  fontWeight: 500,
  fontFamily: T.sans,
  cursor: "pointer",
});
export const field: React.CSSProperties = { width: "100%", padding: "9px 11px", border: `1px solid ${T.line}`, borderRadius: 10, fontSize: 15, fontFamily: T.sans, color: T.text, background: T.card, boxSizing: "border-box", outline: "none" };
