"use client";

import React, { useState } from "react";
import { submitViewRequest } from "@/app/actions/intake";
import { formatPhone } from "../theme"; // 숫자만 넣어도 010-0000-0000 으로 (2026-12-02)

/**
 * 부동산에게만 보이는 매물 — 손님용 홈페이지에서는 내용을 가리고 [물건열람신청]을 받는다 (2026-12-02 사장님)
 *  공실번호를 크게 · 문구 · 이름·연락처·동의 → 공실번호와 함께 그 부동산에 손님 접수
 *  홈페이지 주인 매물이든 다른 부동산·일반인 매물이든 "중개업소 공개"면 똑같이
 */
export default function ViewRequestGate({ subdomain, vacancyNo, accent, summary, onClose, compact, phone: callPhone }: {
  /** 바로 상담할 번호 — 전화·문자 단추 */
  phone?: string;
  subdomain: string;
  vacancyNo: number | string | null | undefined;
  accent: string;
  /** 가격·종류처럼 보여 줘도 되는 한 줄 (선택) */
  summary?: string;
  onClose?: () => void;
  compact?: boolean;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [agree, setAgree] = useState(true);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  const [openedAt] = useState(() => Date.now());
  const no = vacancyNo != null && vacancyNo !== "" ? String(vacancyNo) : "";

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    if (!name.trim()) return setErr("이름을 넣어 주세요.");
    if (phone.replace(/[^0-9]/g, "").length < 9) return setErr("연락처를 정확히 넣어 주세요.");
    if (!agree) return setErr("개인정보 수집·이용에 동의해 주세요.");
    setBusy(true);
    const res = await submitViewRequest(subdomain, { vacancyNo: no, name: name.trim(), phone: phone.trim(), openedAt }).catch(() => ({ success: false, message: "" }));
    setBusy(false);
    if ((res as any)?.success) setDone(true);
    else setErr((res as any)?.message || "잠시 뒤 다시 남겨 주세요.");
  };
  const field: React.CSSProperties = { width: "100%", height: 46, padding: "0 14px", borderRadius: 10, border: "1px solid #d1d5db", fontSize: 16, boxSizing: "border-box", outline: "none", fontFamily: "inherit" };

  return (
    <div style={{ width: "100%", maxWidth: 420, margin: "0 auto", padding: compact ? "8px 4px" : "28px 20px", textAlign: "center", boxSizing: "border-box", fontFamily: "'Pretendard Variable', Pretendard, -apple-system, sans-serif" }}>
      {no && (
        <div style={{ display: "inline-flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <span style={{ fontSize: 15, fontWeight: 800, color: "#6b7280" }}>공실번호</span>
          <span style={{ fontSize: 34, fontWeight: 900, color: accent, letterSpacing: "-0.5px" }}>{no}</span>
          <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(no); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* 복사 막힘 */ } }}
            style={{ padding: "4px 9px", borderRadius: 6, border: "1px solid #e5e7eb", background: "#fff", color: copied ? "#059669" : "#6b7280", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>{copied ? "복사됨" : "복사"}</button>
        </div>
      )}
      {summary && <div style={{ fontSize: 15, fontWeight: 800, color: "#111827", marginBottom: 12 }}>{summary}</div>}
      <p style={{ margin: "0 0 6px", fontSize: 16, fontWeight: 800, color: "#111827", lineHeight: 1.55, wordBreak: "keep-all" }}>위 공실은 부동산에게만 노출되는 매물입니다.</p>
      <p style={{ margin: "0 0 20px", fontSize: 14.5, color: "#4b5563", lineHeight: 1.65, wordBreak: "keep-all" }}>매물정보가 궁금한 분들은 물건열람신청을 남겨주시면,<br />문자로 내역을 보여드리겠습니다.</p>

      {done ? (
        <div style={{ padding: "18px 14px", borderRadius: 12, background: "#f0fdf4", color: "#047857", fontSize: 15, fontWeight: 800, lineHeight: 1.6 }}>
          물건열람신청이 접수되었습니다.<br /><span style={{ fontWeight: 600, fontSize: 14 }}>확인하는 대로 문자로 보내 드리겠습니다.</span>
        </div>
      ) : (
        <form onSubmit={send} style={{ display: "flex", flexDirection: "column", gap: 8, textAlign: "left" }}>
          <input style={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="이름" autoComplete="name" />
          <input style={field} value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} placeholder="연락처 (010-0000-0000)" maxLength={13} inputMode="tel" autoComplete="tel" />
          <label style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13, color: "#4b5563", margin: "2px 0 4px", cursor: "pointer" }}>
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} style={{ width: 16, height: 16, accentColor: accent }} />
            매물 안내를 위한 개인정보(이름·연락처) 수집·이용에 동의합니다
          </label>
          {err && <p style={{ margin: 0, fontSize: 13, color: "#ef4444", fontWeight: 700 }}>{err}</p>}
          <button type="submit" disabled={busy}
            style={{ height: 50, borderRadius: 12, border: "none", background: accent, color: "#fff", fontSize: 16, fontWeight: 900, cursor: "pointer", opacity: busy ? 0.6 : 1, fontFamily: "inherit" }}>
            {busy ? "보내는 중…" : "물건열람신청 남기기"}
          </button>
        </form>
      )}
      {/* 바로 상담하기 — 전화·문자 (2026-12-02 사장님: 특히 휴대폰은 바로 되게) */}
      {callPhone && (() => {
        const tel = callPhone.replace(/[^0-9+]/g, "");
        const body = encodeURIComponent(`[공실번호 ${no}] 매물 정보가 궁금합니다.`);
        const btn: React.CSSProperties = { flex: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, height: 46, borderRadius: 12, fontSize: 15, fontWeight: 800, textDecoration: "none" };
        return (
          <div style={{ marginTop: 18, paddingTop: 16, borderTop: "1px solid #eef0f3" }}>
            <div style={{ fontSize: 14, color: "#4b5563", fontWeight: 700, marginBottom: 10 }}>
              바로 상담하기 <a href={`tel:${tel}`} style={{ marginLeft: 4, fontSize: 19, fontWeight: 900, color: accent, textDecoration: "none" }}>{callPhone}</a>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <a href={`tel:${tel}`} style={{ ...btn, background: accent, color: "#fff" }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /></svg>전화
              </a>
              <a href={`sms:${tel}?body=${body}`} style={{ ...btn, background: "#fff", color: accent, border: `1.5px solid ${accent}` }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>문자
              </a>
            </div>
          </div>
        );
      })()}
      {onClose && <button type="button" onClick={onClose} style={{ marginTop: 14, border: 0, background: "transparent", color: "#6b7280", fontSize: 13.5, fontWeight: 700, cursor: "pointer" }}>닫기 (다른 매물 둘러보기)</button>}
    </div>
  );
}
