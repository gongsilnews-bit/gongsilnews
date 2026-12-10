// 공실등록 맨 아래 작은 회색 안내 + 법령 링크 (2026-12-10 사장님)
import { LAW_ACT_URL, LAW_RULE_URL, NOTICE_ACT, NOTICE_HEAD, NOTICE_INQ, NOTICE_INQ_POST, NOTICE_INQ_PRE, NOTICE_LINK, NOTICE_TAIL } from "@/utils/registerNotice";

/** mobile 이면 모바일 고객센터로 — 1:1 문의 창이 바로 열린다 */
export default function RegisterNotice({ style, mobile }: { style?: React.CSSProperties; mobile?: boolean }) {
  const a: React.CSSProperties = { color: "#6b7280", textDecoration: "underline" };
  return (
    <p style={{ fontSize: 12, lineHeight: 1.6, color: "#9ca3af", textAlign: "center", wordBreak: "keep-all", ...style }}>
      {NOTICE_HEAD}
      <a href={LAW_RULE_URL} target="_blank" rel="noopener noreferrer" style={a}>{NOTICE_LINK}</a>
      <a href={LAW_ACT_URL} target="_blank" rel="noopener noreferrer" style={a}>{NOTICE_ACT}</a>
      {NOTICE_TAIL}{NOTICE_INQ_PRE}
      <a href={mobile ? "/m/help?inquiry=1" : "/help?inquiry=1"} target="_blank" rel="noopener noreferrer" style={a}>{NOTICE_INQ}</a>
      {NOTICE_INQ_POST}
    </p>
  );
}
