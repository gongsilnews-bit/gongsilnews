import React from "react";
import StudioSiteHeader from "@/components/studio-site/StudioSiteHeader";
import StudioVrewLanding from "@/components/studio-site/StudioVrewLanding";

export const metadata = {
  title: "SNS 마케팅 자동화 | 공실뉴스부동산",
  description: "공실 하나로 공실뉴스 기사 · 블로그 · 인스타그램 · 페이스북 · 스레드 · 유튜브 쇼츠까지, 내 AI 계정으로 복사 · 붙여넣기만 하면 끝.",
};

// 혜택 세부 페이지 (2026-12-07 사장님: 첫 화면은 개요, 자세한 내용은 세부 페이지 3장으로) — 주소 /newsrealty/sns
export default function Page() {
  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#ffffff" }}>
      <StudioSiteHeader />
      <StudioVrewLanding part="sns" />
    </div>
  );
}
