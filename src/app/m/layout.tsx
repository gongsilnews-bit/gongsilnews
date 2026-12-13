import React from "react";
import MobileBottomNav from "./_components/MobileBottomNav";

import LocationPermissionInitializer from './_components/LocationPermissionInitializer';
import AppOpenSheet from './_components/AppOpenSheet';
import RealtorApprovalNotice from '@/components/RealtorApprovalNotice';
import ComingSoon from "@/components/common/ComingSoon";
import MobileNavTracker from "./_components/MobileNavTracker";

export const metadata = {
  title: "공실뉴스",
  description: "대한민국 대표 부동산 공실 플랫폼",
};

export default function MobileLayout({ children }: { children: React.ReactNode }) {
  // const isMaintenance = process.env.NEXT_PUBLIC_MAINTENANCE_MODE === "true";

  // if (isMaintenance) {
  //   return (
  //     <div style={{ position: 'relative', width: '100%', minHeight: '100vh', backgroundColor: '#fff' }}>
  //       <ComingSoon />
  //     </div>
  //   );
  // }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
        backgroundColor: '#F4F6F8',
        paddingBottom: '60px',
        fontFamily: "'Pretendard', -apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif",
        letterSpacing: '-0.3px',
        lineHeight: 1.6,
        color: '#333333',
        WebkitFontSmoothing: 'antialiased',
      }}
    >
      {/* 모바일 경로에서 데스크탑 전용 body min-width 강제 해제 */}
      <style>{`html { overscroll-behavior-y: contain; } body { min-width: auto !important; }`}</style>
      {/* 각 페이지의 layout.tsx 또는 page.tsx 에서 헤더를 담당합니다 */}
      <main
        style={{
          flex: 1,
          width: '100%',
          maxWidth: '448px',
          margin: '0 auto',
          backgroundColor: '#ffffff',
          overflowX: 'clip',
        }}
      >
        {children}
      </main>

      {/* 공통 하단 탭바 및 전역 드로어 */}
      <React.Suspense fallback={null}>
        <RealtorApprovalNotice />
      </React.Suspense>
      {/* 공유받은 공실·기사를 웹으로 열면 [공실뉴스 앱으로 보기] (앱 출시 전엔 꺼짐) */}
      <React.Suspense fallback={null}>
        <AppOpenSheet />
      </React.Suspense>
      <MobileNavTracker />
      <MobileBottomNav />
      <LocationPermissionInitializer />
    </div>
  );
}
