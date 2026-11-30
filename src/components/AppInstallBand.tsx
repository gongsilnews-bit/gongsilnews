"use client";

/**
 * 모바일 기사 끝 · 모바일 홈 맨 아래 — 공실뉴스 앱 설치 띠 (2026-11-30 사장님: 모바일 기사 끝은 채널 추가 말고 "어플 설치")
 *  - 안드로이드: 앱이 있으면 앱의 이 기사, 없으면 플레이스토어 (AppOpenSheet 와 같은 intent 주소)
 *  - PC 등 그 밖: 플레이스토어 웹 화면
 *  - 아이폰·아이패드(아직 앱 없음)와 우리 앱 안 웹 화면에서는 안 보인다
 */

import React, { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

const PACKAGE = "com.gongsilnews.app";
const STORE_URL = `https://play.google.com/store/apps/details?id=${PACKAGE}`;
const LIVE = process.env.NEXT_PUBLIC_APP_STORE_LIVE !== "0";
const noopSubscribe = () => () => {};

function canShow() {
  const ua = navigator.userAgent || "";
  if (/GongsilNewsApp/.test(ua) || (window as unknown as { ReactNativeWebView?: unknown }).ReactNativeWebView) return false;
  if (/iPhone|iPad|iPod/i.test(ua)) return false;
  return true;
}

export default function AppInstallBand({ style }: { style?: React.CSSProperties } = {}) {
  const pathname = usePathname() || "";
  const show = useSyncExternalStore(noopSubscribe, () => LIVE && canShow(), () => false);
  if (!show) return null;

  const install = () => {
    if (/Android/i.test(navigator.userAgent)) {
      window.location.href = `intent://open?u=${encodeURIComponent(pathname)}#Intent;scheme=gongsilnews;package=${PACKAGE};S.browser_fallback_url=${encodeURIComponent(STORE_URL)};end`;
    } else {
      window.open(STORE_URL, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div style={{ margin: "20px 0 0", padding: "12px 14px", background: "#f3f6fb", border: "1px solid #dbe3f0", borderRadius: 12, display: "flex", alignItems: "center", gap: 12, ...style }}>
      <div aria-hidden="true" style={{ width: 44, height: 44, borderRadius: 11, background: "#fff", border: "1px solid #eef0f3", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/new_logo.png" alt="" width={32} height={32} style={{ width: 32, height: 32, objectFit: "contain" }} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: "#111827", wordBreak: "keep-all", lineHeight: 1.4 }}>공실뉴스 앱으로 더 편하게</div>
        <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2, wordBreak: "keep-all" }}>새 기사 알림 · 우리 동네 공실까지 한 곳에서</div>
      </div>
      <button type="button" onClick={install} style={{ flexShrink: 0, padding: "9px 14px", borderRadius: 8, border: "none", background: "#102c57", color: "#fff", fontSize: 13.5, fontWeight: 800, cursor: "pointer", whiteSpace: "nowrap" }}>앱 설치</button>
    </div>
  );
}
