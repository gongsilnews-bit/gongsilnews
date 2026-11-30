"use client";

/**
 * 카카오톡 채널 「공실뉴스」 = 고객센터 (2026-11-30 사장님: "웬만하면 전화 안 받고 싶어", "친구가 많으면 좋아")
 *  - [카톡 상담] 카카오톡 1:1 채팅 (PC 는 카카오 로그인 한 번)
 *  - [채널 추가] 카카오 SDK 간편 추가(followChannel) — 확인 창 하나로 친구. 안 되면 채널 화면을 연다
 *    친구가 되면 그 브라우저에서는 단추를 숨긴다
 *  - 전화번호는 사업자 정보로 작게만
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { KAKAO_CHANNEL_ID, KAKAO_CHANNEL_URL, openKakaoChat } from "@/utils/kakaoChat";

const SDK_URL = "https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js"; // 다른 화면(공유)과 같은 판
const JS_KEY = process.env.NEXT_PUBLIC_KAKAO_JS_KEY || process.env.NEXT_PUBLIC_KAKAO_APP_KEY || "435d3602201a49ea712e5f5a36fe6efc";
const FRIEND_KEY = "gsn_kakao_friend";

type KakaoSdk = {
  init: (k: string) => void;
  isInitialized: () => boolean;
  Channel?: { followChannel?: (o: { channelPublicId: string }) => Promise<{ status?: string }> };
};
const sdk = () => (window as unknown as { Kakao?: KakaoSdk }).Kakao;
const inApp = () => /GongsilNewsApp/.test(navigator.userAgent) || !!(window as unknown as { ReactNativeWebView?: unknown }).ReactNativeWebView;

let loading: Promise<void> | null = null;
/** 단추가 화면에 나올 때 미리 실어 둔다 — 누른 순간 바로 확인 창을 띄워야 팝업 차단에 안 걸린다 */
function preloadSdk() {
  if (typeof window === "undefined" || inApp()) return;
  if (sdk()) { try { if (!sdk()!.isInitialized()) sdk()!.init(JS_KEY); } catch { /* 무시 */ } return; }
  if (loading) return;
  loading = new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = SDK_URL;
    s.async = true;
    s.onload = () => { try { if (!sdk()!.isInitialized()) sdk()!.init(JS_KEY); } catch { /* 무시 */ } resolve(); };
    s.onerror = () => resolve();
    document.head.appendChild(s);
  });
}

const openChannelPage = () => { const w = window.open(KAKAO_CHANNEL_URL, "_blank", "noopener,noreferrer"); if (!w) window.location.href = KAKAO_CHANNEL_URL; };

/** 채널 추가 — 성공하면 true */
async function addFriend(): Promise<boolean> {
  const k = sdk();
  if (inApp() || !k?.Channel?.followChannel) { openChannelPage(); return false; }
  try {
    const r = await k.Channel.followChannel({ channelPublicId: KAKAO_CHANNEL_ID });
    if (r?.status === "success") return true;
    return false; // 손님이 닫음
  } catch {
    openChannelPage(); // 개발자 사이트에 채널 연결이 안 되어 있는 경우 등
    return false;
  }
}

/** 이미 친구가 되었는지 (이 브라우저 기준) + 채널 추가 동작 */
function useKakaoFriend() {
  const [friend, setFriend] = useState(true); // 서버 그림에는 단추를 안 그린다
  useEffect(() => {
    let f = false;
    try { f = localStorage.getItem(FRIEND_KEY) === "1"; } catch { /* 무시 */ }
    setFriend(f);
    if (!f) preloadSdk();
  }, []);
  const add = async () => {
    if (await addFriend()) {
      try { localStorage.setItem(FRIEND_KEY, "1"); } catch { /* 무시 */ }
      setFriend(true);
      alert("공실뉴스 카카오톡 채널 친구가 되었어요.\n궁금한 점은 카카오톡으로 편하게 물어보세요.");
    }
  };
  return { friend, add };
}

const YELLOW = "#FEE500";
const KAKAO_TEXT = "#191919";

function TalkIcon({ size = 13 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3C6.48 3 2 6.5 2 10.8c0 2.78 1.86 5.22 4.66 6.6l-.95 3.48c-.08.3.26.54.52.37l4.1-2.72c.55.07 1.1.1 1.67.1 5.52 0 10-3.5 10-7.83S17.52 3 12 3z" /></svg>;
}

/**
 * 아래쪽 고객센터 줄 — PC·스튜디오(dark) · 모바일(light)
 *  고객센터 카카오톡 「공실뉴스」 [카톡 상담] [채널 추가] · 1:1 문의 남기기
 *  전화 1555-5343 (평일 10:00~17:00)  ← 작고 흐리게
 */
export function KakaoCenterLine({ tone = "dark", helpHref = "/help" }: { tone?: "dark" | "light"; helpHref?: string }) {
  const { friend, add } = useKakaoFriend();
  const dark = tone === "dark";
  const label = dark ? "#cbd5e1" : "#555";
  const btn: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 4, padding: "5px 11px", borderRadius: 999, fontSize: 12, fontWeight: 800, cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap", lineHeight: 1.3 };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
        <span style={{ color: label, fontSize: 12.5 }}>고객센터 <strong style={{ color: dark ? "#fff" : "#222" }}>카카오톡 「공실뉴스」</strong></span>
        <button type="button" onClick={openKakaoChat} style={{ ...btn, background: YELLOW, color: KAKAO_TEXT, border: "none" }}><TalkIcon />카톡 상담</button>
        {!friend && <button type="button" onClick={add} style={{ ...btn, background: "transparent", color: dark ? "#fde68a" : "#7a5c00", border: `1px solid ${dark ? "rgba(254,229,0,0.6)" : "#e6cf00"}` }}>＋ 채널 추가</button>}
        <Link href={helpHref} style={{ color: label, fontSize: 12, textDecoration: "underline", whiteSpace: "nowrap" }}>1:1 문의 남기기</Link>
      </div>
      <span style={{ color: dark ? "#64748b" : "#aaa", fontSize: 11 }}>전화 1555-5343 (평일 10:00~17:00)</span>
    </div>
  );
}

/** 고객센터 화면 — 채널 추가 권하는 칸 */
export function KakaoFriendBox({ mobile }: { mobile?: boolean }) {
  const { friend, add } = useKakaoFriend();
  if (friend) return null;
  return (
    <div style={{ margin: mobile ? "14px 16px 0" : "14px 0 0", padding: mobile ? "14px 16px" : "16px 24px", background: "#FFFBD6", border: "1px solid #F5E27A", borderRadius: 12, display: "flex", flexDirection: mobile ? "column" : "row", alignItems: mobile ? "stretch" : "center", justifyContent: "space-between", gap: 10 }}>
      <span style={{ fontSize: mobile ? 14 : 15, fontWeight: 700, color: "#3b2f00", wordBreak: "keep-all" }}>공실뉴스 카카오톡 채널을 친구로 추가하면 상담이 더 빨라요</span>
      <button type="button" onClick={add} style={{ padding: "10px 18px", borderRadius: 8, border: "none", background: YELLOW, color: KAKAO_TEXT, fontSize: 14, fontWeight: 800, cursor: "pointer", whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}><TalkIcon size={15} />채널 추가</button>
    </div>
  );
}

/** 기사 끝 한 줄 띠 — 공실뉴스 새 소식 카카오톡으로 받기 */
export function KakaoArticleBand() {
  const { friend, add } = useKakaoFriend();
  if (friend) return null;
  return (
    <div style={{ margin: "20px 0 0", padding: "13px 16px", background: "#FFFBD6", border: "1px solid #F5E27A", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
      <span style={{ fontSize: 14, fontWeight: 700, color: "#3b2f00", wordBreak: "keep-all", lineHeight: 1.45 }}>공실뉴스 새 소식, 카카오톡으로 받아 보세요</span>
      <button type="button" onClick={add} style={{ flexShrink: 0, padding: "9px 14px", borderRadius: 8, border: "none", background: YELLOW, color: KAKAO_TEXT, fontSize: 13.5, fontWeight: 800, cursor: "pointer", whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", gap: 5 }}><TalkIcon size={14} />채널 추가</button>
    </div>
  );
}
