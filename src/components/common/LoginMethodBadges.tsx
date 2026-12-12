"use client";

import React, { useEffect, useState } from "react";
import { getLoginMethods } from "@/app/actions/emailAuth";

/**
 * 정보설정 이메일 옆 — 어떤 방법으로 가입했는지 (2026-12-12 사장님)
 *  가입한 방법은 "○○ 가입", 나중에 비밀번호를 정해 이메일로도 들어올 수 있으면 "이메일 로그인 가능"을 덧붙인다
 *  memberId 를 주면 그 회원(관리자만), 안 주면 본인
 */
const LABEL: Record<string, string> = { email: "이메일", google: "구글", kakao: "카카오톡" };
const COLOR: Record<string, React.CSSProperties> = {
  google: { background: "#eff6ff", color: "#1d4ed8", border: "1px solid #bfdbfe" },
  kakao: { background: "#FEE500", color: "#3C1E1E", border: "1px solid #f5dc00" },
  email: { background: "#f1f5f9", color: "#334155", border: "1px solid #cbd5e1" },
};

export default function LoginMethodBadges({ memberId }: { memberId?: string | null }) {
  const [v, setV] = useState<{ signup: string; methods: string[] } | null>(null);
  useEffect(() => {
    let off = false;
    void getLoginMethods(memberId || undefined).then((r) => { if (!off && r.methods.length) setV(r); }).catch(() => {});
    return () => { off = true; };
  }, [memberId]);
  if (!v) return null;
  const extra = v.methods.filter((p) => p !== v.signup);
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap", flexShrink: 0 }}>
      {v.signup && LABEL[v.signup] && (
        <span style={{ fontSize: 12, fontWeight: 700, padding: "3px 9px", borderRadius: 12, whiteSpace: "nowrap", ...COLOR[v.signup] }}>{LABEL[v.signup]} 가입</span>
      )}
      {extra.map((p) => (
        <span key={p} style={{ fontSize: 11.5, fontWeight: 600, padding: "2px 8px", borderRadius: 12, whiteSpace: "nowrap", ...COLOR[p], opacity: 0.85 }}>{LABEL[p]} 로그인 가능</span>
      ))}
    </span>
  );
}
