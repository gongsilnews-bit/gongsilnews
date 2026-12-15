"use client";

/**
 * AI 연결 허락 화면 (공실뉴스 MCP, 2026-12-15)
 *  회원이 ChatGPT·Claude 에서 공실뉴스를 처음 연결하면 Supabase OAuth 서버가 이 화면으로 보낸다
 *  (/oauth/consent?authorization_id=…). 로그인 안 했으면 로그인 → 돌아와서 [허락하기] → AI 로 돌아간다.
 *  비밀번호는 AI 에게 가지 않는다. 연결은 공실뉴스에서 언제든 끊을 수 있다.
 *  Supabase 대시보드: Authentication › OAuth Server › Authorization Path = /oauth/consent
 */

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

const NAVY = "#1a2e5a";

type Details = { client?: { name?: string; uri?: string; logo_uri?: string } | null; user?: { email?: string } | null; redirect_uri?: string; scope?: string };

function Consent() {
  const router = useRouter();
  const sp = useSearchParams();
  const id = sp.get("authorization_id") || "";
  const [state, setState] = useState<"loading" | "ask" | "busy" | "error">("loading");
  const [msg, setMsg] = useState("");
  const [d, setD] = useState<Details | null>(null);
  const [name, setName] = useState("");

  useEffect(() => {
    if (!id) { setState("error"); setMsg("연결 요청 정보가 없습니다. AI 에서 다시 연결해 주세요."); return; }
    const sb = createClient();
    (async () => {
      const { data: u } = await sb.auth.getUser();
      if (!u?.user) {
        router.replace(`/login?returnTo=${encodeURIComponent(`/oauth/consent?authorization_id=${id}`)}`);
        return;
      }
      const { data: m } = await sb.from("members").select("name").eq("id", u.user.id).maybeSingle();
      setName(m?.name || u.user.email || "");
      const { data, error } = await sb.auth.oauth.getAuthorizationDetails(id);
      if (error || !data) { setState("error"); setMsg(error?.message || "연결 요청을 찾지 못했습니다. 시간이 지났을 수 있으니 AI 에서 다시 연결해 주세요."); return; }
      if (!("authorization_id" in data) && "redirect_url" in data && data.redirect_url) { window.location.href = data.redirect_url; return; } // 이미 허락한 AI
      setD(data as Details);
      setState("ask");
    })();
  }, [id, router]);

  const decide = async (yes: boolean) => {
    setState("busy");
    const sb = createClient();
    const { data, error } = yes
      ? await sb.auth.oauth.approveAuthorization(id, { skipBrowserRedirect: true })
      : await sb.auth.oauth.denyAuthorization(id, { skipBrowserRedirect: true });
    if (error || !data?.redirect_url) { setState("error"); setMsg(error?.message || "처리하지 못했습니다. 다시 시도해 주세요."); return; }
    window.location.href = data.redirect_url;
  };

  const app = d?.client?.name || "AI";
  const card: React.CSSProperties = { width: "100%", maxWidth: 420, background: "#fff", border: "1px solid #e5e7eb", borderRadius: 16, padding: "28px 24px", boxShadow: "0 4px 16px rgba(16,24,40,.06)" };

  return (
    <div style={{ minHeight: "100dvh", background: "#f6f7f9", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, fontFamily: "'Pretendard Variable', -apple-system, sans-serif" }}>
      <div style={card}>
        <div style={{ fontSize: 13, fontWeight: 800, color: NAVY, letterSpacing: "-.2px" }}>공실뉴스</div>

        {state === "loading" && <p style={{ margin: "18px 0 0", color: "#6b7280", fontSize: 15 }}>확인하는 중…</p>}

        {state === "error" && <>
          <h1 style={{ margin: "10px 0 8px", fontSize: 20, fontWeight: 800, color: "#111827" }}>연결하지 못했습니다</h1>
          <p style={{ margin: 0, color: "#4b5563", fontSize: 14.5, lineHeight: 1.7 }}>{msg}</p>
        </>}

        {(state === "ask" || state === "busy") && <>
          <h1 style={{ margin: "10px 0 6px", fontSize: 21, fontWeight: 800, color: "#111827", lineHeight: 1.4, wordBreak: "keep-all" }}>
            {app}에서 내 공실뉴스 계정을 쓰도록 허락할까요?
          </h1>
          {name && <p style={{ margin: "0 0 18px", color: "#6b7280", fontSize: 13.5 }}>{name} 님 계정으로 연결됩니다</p>}

          <div style={{ border: "1px solid #eef0f3", borderRadius: 12, padding: "14px 16px", marginBottom: 18 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: NAVY, marginBottom: 8 }}>{app}가 할 수 있는 일</div>
            {[
              "내 공실 목록 보기",
              "말씀하신 내용으로 공실 등록 · 수정 · 광고 끄기 (저장 전 회원 확인)",
              "주소 찾기 · 아파트 실거래가 보기",
            ].map((t, i) => (
              <div key={t} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "5px 0", fontSize: 14, color: "#374151", lineHeight: 1.55 }}>
                <span style={{ flexShrink: 0, width: 20, height: 20, borderRadius: "50%", background: NAVY, color: "#fff", fontSize: 11.5, fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center", marginTop: 1 }}>{i + 1}</span>
                {t}
              </div>
            ))}
          </div>

          <p style={{ margin: "0 0 18px", color: "#6b7280", fontSize: 12.5, lineHeight: 1.6 }}>
            비밀번호는 {app}에 전달되지 않습니다. 내 공실만 다룰 수 있고, 연결은 언제든 끊을 수 있습니다.
          </p>

          <button type="button" disabled={state === "busy"} onClick={() => decide(true)}
            style={{ width: "100%", height: 50, border: "none", borderRadius: 10, background: NAVY, color: "#fff", fontSize: 16, fontWeight: 800, cursor: "pointer", opacity: state === "busy" ? 0.6 : 1, fontFamily: "inherit" }}>
            {state === "busy" ? "처리 중…" : "허락하기"}
          </button>
          <button type="button" disabled={state === "busy"} onClick={() => decide(false)}
            style={{ width: "100%", height: 44, marginTop: 8, border: "none", background: "transparent", color: "#6b7280", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
            거절
          </button>
        </>}
      </div>
    </div>
  );
}

export default function OAuthConsentPage() {
  return <Suspense fallback={null}><Consent /></Suspense>;
}
