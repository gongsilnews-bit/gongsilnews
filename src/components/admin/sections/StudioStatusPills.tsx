"use client";

/**
 * [AI · Gemini] · [도우미 연결됨] 두 칸 — 한 줄에 둘 (2026-12-10 사장님) — 홈 위쪽과 같은 모양 (웹)
 * 2026-12-10 사장님: 뉴스·SNS자동화 메뉴 위에도. 누르면 AI 고르기 · 도우미 설치 안내
 */
import React, { useEffect, useState } from "react";
import { openHelperStore } from "@/components/admin/studioLight";

type Theme = { cardBg: string; textPrimary: string; border: string; darkMode?: boolean };

export default function StudioStatusPills({ theme }: { theme: Theme }) {
  const dark = Boolean(theme.darkMode);
  const [ai, setAi] = useState<string | null>(null);
  const [helperOn, setHelperOn] = useState<boolean | null>(null);

  useEffect(() => {
    // 크롬 확장(공실뉴스 작성기)에게 바로 묻는다 — 홈과 같다
    const tick = () => {
      import("@/components/admin/studio-web/core")
        .then((m) => m.helper({ op: "ping" }, 1200))
        .then((r) => setHelperOn(Boolean(r && r.ok)))
        .catch(() => setHelperOn(false));
    };
    tick();
    const t = window.setInterval(tick, 30000);
    window.addEventListener("focus", tick);
    return () => { window.clearInterval(t); window.removeEventListener("focus", tick); };
  }, []);

  useEffect(() => {
    const load = () => { void import("@/components/admin/studio-web/ai-ask").then((m) => setAi(m.webAi().name)); };
    load();
    window.addEventListener("focus", load);
    window.addEventListener("gs-web-ai", load);
    return () => { window.removeEventListener("focus", load); window.removeEventListener("gs-web-ai", load); };
  }, []);

  const pill = (good: boolean, warn = false): React.CSSProperties => ({
    // 흰 네모 + 작은 점만 — 색 칸·알약 없이 (2026-12-10 사장님: 깔끔하게)
    display: "flex", alignItems: "center", justifyContent: "center", gap: 6, minWidth: 0, height: 34, padding: "0 6px", borderRadius: 6, cursor: "pointer",
    fontSize: 13, fontWeight: 600, letterSpacing: -0.2, fontFamily: "inherit", whiteSpace: "nowrap", overflow: "hidden",
    background: theme.cardBg, border: `1px solid ${theme.border}`, color: warn ? "#c2410c" : good ? theme.textPrimary : theme.textPrimary,
  });
  const dot = (color: string) => <span style={{ width: 8, height: 8, flexShrink: 0, borderRadius: "50%", background: color }} />;

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
      {ai !== null && (
        <button onClick={() => void import("@/components/admin/studio-web/ai-ask").then((m) => m.chooseWebAi())} title={ai ? `AI 설정 · ${ai} (누르면 바꾸기)` : "AI 설정 (내 AI 연결)"} style={pill(Boolean(ai))}>
          {dot(ai ? "#22c55e" : "#cbd5e1")}
          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{ai || "AI 설정"}</span>
        </button>
      )}
      {helperOn !== null && (
        <button onClick={() => openHelperStore()} title={helperOn ? "자동화 도우미가 연결돼 있어요 — 블로그·SNS 칸을 자동으로 채워요 (누르면 설치 안내)" : "자동화 도우미를 설치해요 — 크롬 · 엣지 · 웨일 (블로그·SNS 자동 채우기)"} style={pill(helperOn, !helperOn)}>
          {dot(helperOn ? "#22c55e" : "#f97316")}
          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{helperOn ? "도우미 연결" : "도우미 설치"}</span>
        </button>
      )}
    </div>
  );
}
