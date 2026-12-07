import React from "react";
import StudioSiteHeader from "@/components/studio-site/StudioSiteHeader";
import StudioVrewLanding from "@/components/studio-site/StudioVrewLanding";

export const metadata = {
  title: "공실스터디 | 공실뉴스부동산",
  description: "공실스터디 동영상 강의와 AI 매물보고서 · 디자인 편집 · 쇼츠 자동 발행으로 부동산 마케팅 실력을 키웁니다.",
};

// 혜택 세부 페이지 (2026-12-07 사장님: 첫 화면은 개요, 자세한 내용은 세부 페이지 3장으로) — 주소 /newsrealty/study
export default function Page() {
  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#ffffff" }}>
      <StudioSiteHeader />
      <StudioVrewLanding part="study" />
    </div>
  );
}
