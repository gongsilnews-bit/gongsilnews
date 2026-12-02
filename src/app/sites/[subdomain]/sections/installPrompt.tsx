"use client";

import React from "react";
import { createPortal } from "react-dom";
import type { Theme } from "../theme";

/**
 * 홈페이지를 바탕화면(휴대폰 홈 화면·PC 바탕화면)에 깔기 — 휴대폰·PC 같이 쓴다 (2026-12-02 사장님: "모바일 PC 바탕화면에 추가 버튼")
 *
 * 크롬·엣지·삼성인터넷은 "이제 깔 수 있다"는 신호(beforeinstallprompt)를 줄 때만 설치창을 띄울 수 있다.
 *  신호가 페이지가 그려지기 전에 올 수 있어, 이 파일을 불러오는 순간부터 붙잡아 둔다.
 * 신호가 없을 때(아이폰·카톡 안 브라우저·이미 거절한 경우)는 단추를 숨기지 않고 "직접 하는 법"을 보여 준다.
 * 이미 깔아서 앱처럼 열린 화면에서는 단추를 보이지 않는다.
 */
let saved: any = null;
let installedNow = false;
const subs = new Set<() => void>();
const ping = () => subs.forEach((f) => f());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); saved = e; ping(); });
  window.addEventListener("appinstalled", () => { installedNow = true; saved = null; ping(); });
  // 설치 조건을 채우는 최소 서비스워커 (화면을 가로채지 않는다)
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
}

export type GuideKind = "ios" | "android" | "inapp" | "pc";

function guideKind(): GuideKind {
  const ua = navigator.userAgent;
  if (/KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|Line\//i.test(ua)) return "inapp";
  if (/iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "pc";
}

export function useInstall(preview?: boolean) {
  const [, force] = React.useReducer((n: number) => n + 1, 0);
  const [standalone, setStandalone] = React.useState(true);
  const [guide, setGuide] = React.useState<GuideKind | null>(null);

  React.useEffect(() => {
    subs.add(force);
    setStandalone(window.matchMedia("(display-mode: standalone)").matches || (window.navigator as any).standalone === true);
    return () => { subs.delete(force); };
  }, []);

  const show = !preview && !standalone && !installedNow;
  const install = async () => {
    if (saved) {
      const ev = saved;
      saved = null;
      ev.prompt();
      const res = await ev.userChoice.catch(() => null);
      if (res?.outcome === "accepted") installedNow = true;
      ping();
      return;
    }
    setGuide(guideKind());
  };
  // ready: 누르면 바로 설치 창이 뜨는 상태 (안드로이드 크롬·삼성인터넷 등이 신호를 준 뒤). 아이폰·카톡 안은 늘 false
  return { show, ready: show && !!saved, install, guide, closeGuide: () => setGuide(null) };
}

const STEPS: Record<GuideKind, { title: string; steps: React.ReactNode[] }> = {
  ios: {
    title: "아이폰 홈 화면에 추가하기",
    steps: [<>화면 아래(아이패드는 위) <strong>공유</strong> 버튼을 누르세요</>, <>목록을 내려 <strong>홈 화면에 추가</strong>를 고르세요</>, <>오른쪽 위 <strong>추가</strong>를 누르면 끝입니다</>],
  },
  android: {
    title: "휴대폰 홈 화면에 추가하기",
    steps: [<>오른쪽 위 <strong>⋮</strong>(삼성인터넷은 아래 <strong>≡</strong>) 메뉴를 누르세요</>, <><strong>홈 화면에 추가</strong>(또는 <strong>앱 설치</strong>)를 고르세요</>, <><strong>추가</strong>를 누르면 끝입니다</>],
  },
  inapp: {
    title: "바탕화면에 추가하기",
    steps: [<>지금은 카톡·SNS 안의 화면이라 바로 추가가 안 됩니다</>, <>오른쪽 위(또는 아래) <strong>⋮</strong> 메뉴에서 <strong>다른 브라우저로 열기</strong>를 누르세요</>, <>열린 화면에서 이 단추를 한 번 더 누르세요</>],
  },
  pc: {
    title: "PC 바탕화면에 추가하기",
    steps: [<>크롬·엣지 주소창 오른쪽의 <strong>설치</strong> 아이콘(모니터 모양)을 누르세요</>, <>아이콘이 없으면 오른쪽 위 <strong>⋮</strong> → <strong>저장 및 공유</strong>(엣지는 <strong>앱</strong>) → <strong>바로가기 만들기</strong></>, <><strong>창으로 열기</strong>에 체크하고 <strong>만들기</strong>를 누르면 바탕화면에 생깁니다</>],
  },
};

export function InstallGuide({ kind, theme, onClose }: { kind: GuideKind; theme: Theme; onClose: () => void }) {
  const g = STEPS[kind];
  const pc = kind === "pc";
  // 안내를 보는 동안 크롬이 "이제 깔 수 있다" 신호를 주면 맨 위에 [지금 바로 추가] 단추를 띄운다
  //  (크롬은 처음 온 손님이 화면을 한 번 누르고 30초쯤 지나야 신호를 준다)
  const [, force] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => { subs.add(force); return () => { subs.delete(force); }; }, []);
  const quick = async () => {
    const ev = saved;
    if (!ev) return;
    saved = null;
    ev.prompt();
    const res = await ev.userChoice.catch(() => null);
    if (res?.outcome === "accepted") installedNow = true;
    ping();
    onClose();
  };
  // 아래 메뉴(고정 막대) 안에서 그리면 그 막대 높이에 갇혀 메뉴 뒤로 숨는다 → 문서 맨 위(body)에 그린다 (2026-12-02 사장님)
  if (typeof document === "undefined") return null;
  return createPortal(
    <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 2147483000, background: "rgba(15,23,42,.45)", display: "flex", alignItems: pc ? "center" : "flex-end", justifyContent: "center" }}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ width: pc ? "min(440px, calc(100% - 32px))" : "100%", background: "#fff", borderRadius: pc ? 14 : "16px 16px 0 0", padding: pc ? "26px 24px 22px" : "22px 20px calc(22px + env(safe-area-inset-bottom))", textAlign: "left", boxShadow: "0 20px 50px rgba(0,0,0,.25)" }}>
        <p style={{ margin: "0 0 14px", fontSize: 17, fontWeight: 900, color: theme.dark }}>{g.title}</p>
        {saved && kind !== "ios" && kind !== "inapp" && (
          <button type="button" onClick={quick}
            style={{ width: "100%", marginBottom: 14, padding: "13px 0", border: "none", borderRadius: 10, background: theme.primary, color: "#fff", fontSize: 15.5, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>
            지금 바로 추가하기
          </button>
        )}
        <ol style={{ margin: 0, paddingLeft: 20, fontSize: 15, color: "#475569", lineHeight: 1.9 }}>
          {g.steps.map((s, i) => <li key={i} style={{ marginBottom: 4 }}>{s}</li>)}
        </ol>
        <button type="button" onClick={onClose}
          style={{ width: "100%", marginTop: 18, padding: "13px 0", border: "none", borderRadius: 10, background: theme.primary, color: "#fff", fontSize: 15.5, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>
          알겠습니다
        </button>
      </div>
    </div>,
    document.body
  );
}

/** 바탕화면 아이콘 (아래로 내려받기) */
export const InstallIcon = ({ size = 18, color = "currentColor" }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0 }}>
    <path d="M12 3v11M7.5 9.5 12 14l4.5-4.5M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
  </svg>
);
