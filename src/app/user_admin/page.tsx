"use client";

import React, { useState, useEffect, lazy, Suspense, useRef, useCallback } from "react";
import { createClient } from "@/utils/supabase/client";
import NotificationBell from "@/components/common/NotificationBell";
import { computeTheme, MenuItem } from "@/components/admin/sections/types";
import { IconDashboard, IconBuilding, IconArticle, IconStudy, IconCustomer, IconComment, IconManual, IconSettings, IconPoint } from "@/components/admin/sections/AdminIcons";
import MemberRegisterForm from "@/components/admin/MemberRegisterForm";
import { getVacancies } from "@/app/actions/vacancy";
import { adminGetMemberDetail } from "@/app/admin/actions";
import AdminLoadingFallback from "@/components/admin/sections/AdminSkeletons";
import StudioSidebar from "@/components/admin/StudioSidebar";
import StudioHistoryNav from "@/components/admin/StudioHistoryNav";
import { getPointBalance } from "@/app/actions/point";

/* ── Lazy-loaded 섹션 ── */
const DashboardSection = lazy(() => import("@/components/admin/sections/DashboardSection"));
const VacancySection = lazy(() => import("@/components/admin/sections/VacancySection"));
const MemberArticleSection = lazy(() => import("@/components/admin/sections/MemberArticleSection"));
const MyPointSection = lazy(() => import("@/components/admin/sections/MyPointSection"));
const InquiryBoardSection = lazy(() => import("@/components/admin/sections/InquiryBoardSection"));
const StudySection = lazy(() => import("@/components/admin/sections/StudySection"));

/* ── 일반회원 관리자 메뉴 ──
   2026-12-10 사장님: 일반회원도 부동산회원과 같은 모양 — 왼쪽 글자 메뉴(StudioSidebar) · 남색 머리줄
   업무(홈·공실관리·기사관리) / 더보기(1:1문의·포인트) / 정보설정. 준비 중이던 고객관리·매뉴얼 칸은 뺐다 */
const USER_MAIN: MenuItem[] = [
  { key: "dashboard", label: "홈", icon: <IconDashboard /> },
  { key: "gongsil", label: "공실관리", icon: <IconBuilding /> },
  { key: "article", label: "기사관리", icon: <IconArticle /> },
];
const USER_MORE: MenuItem[] = [
  // 부동산특강은 아직 안 쓴다 (2026-10-26 사장님) — siteFlags SHOW_STUDY 를 켜면 다시 보인다
  ...(SHOW_STUDY ? [{ key: "study", label: "특강관리", icon: <IconStudy /> }] : []),
  { key: "inquiry_board", label: "1:1문의", icon: <IconCustomer /> },
  { key: "point", label: "포인트", icon: <IconPoint /> },
];
const USER_SETTINGS: MenuItem = { key: "settings", label: "정보설정", icon: <IconSettings />, separated: true };
const USER_MENU: MenuItem[] = [...USER_MAIN, ...USER_MORE, USER_SETTINGS];
void IconManual; void IconComment;

import { useRouter, useSearchParams } from "next/navigation";
import { SHOW_STUDY } from "@/utils/siteFlags";

export default function UserAdminPage() {
  return (
    <Suspense fallback={<AdminLoadingFallback />}>
      <UserAdminContent />
    </Suspense>
  );
}

function UserAdminContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const menuParam = searchParams.get("menu");

  let initialMenu = "dashboard";
  if (menuParam && USER_MENU.some(m => m.key === menuParam)) {
    initialMenu = menuParam;
  }
  const [activeMenu, setActiveMenu] = useState(initialMenu);

  useEffect(() => {
    if (menuParam && USER_MENU.some(m => m.key === menuParam)) {
      setActiveMenu(menuParam);
    } else {
      setActiveMenu("dashboard");
    }
  }, [menuParam]);
  const [hoveredMenu, setHoveredMenu] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState(false);
  // 왼쪽 메뉴의 [어두운 화면] 단추가 고른 값을 따른다 (부동산회원과 같은 gs-admin-theme)
  useEffect(() => {
    const load = () => { try { setDarkMode(localStorage.getItem("gs-admin-theme") === "dark"); } catch {} };
    load();
    window.addEventListener("gs-admin-theme-change", load);
    return () => window.removeEventListener("gs-admin-theme-change", load);
  }, []);
  const [memberId, setMemberId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>("로딩중...");
  const [userPhone, setUserPhone] = useState<string>("");
  const [agencyStatus, setAgencyStatus] = useState<string | null>(null);

  /* ── 프리페치 데이터 저장소 ── */
  const [prefetchedData, setPrefetchedData] = useState<Record<string, any[]>>({});
  const fetchingRef = useRef<Set<string>>(new Set());

  const prefetchSection = useCallback(async (key: string, ownerId?: string) => {
    if (prefetchedData[key] || fetchingRef.current.has(key)) return;
    fetchingRef.current.add(key);
    try {
      if (key === "gongsil" && ownerId) {
        const res = await getVacancies({ ownerId });
        if (res.success) setPrefetchedData(prev => ({ ...prev, gongsil: res.data || [] }));
      }
    } finally {
      fetchingRef.current.delete(key);
    }
  }, [prefetchedData]);

  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    async function fetchUser() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();

      // 🔐 비로그인 → 메인으로 리다이렉트
      if (!user) {
        window.location.href = "/";
        return;
      }

      setUserEmail(user.email || null);
      const res = await adminGetMemberDetail(user.id);
      if (res.success && res.member) {
        setMemberId(res.member.id);
        setUserName(res.member.name || "이름없음");
        setUserPhone(res.member.phone || "");
        prefetchSection("gongsil", res.member.id);
        if (res.agency?.status) {
          setAgencyStatus(res.agency.status);
        }
      } else {
        const { data } = await supabase.from("members").select("id, name, phone").eq("id", user.id).single();
        if (data) {
          setMemberId(data.id);
          setUserName(data.name || "이름없음");
          setUserPhone(data.phone || "");
          prefetchSection("gongsil", data.id);
        }
        const { data: agList } = await supabase.from("agencies").select("status").eq("owner_id", user.id).limit(1);
        if (agList && agList.length > 0 && agList[0].status) setAgencyStatus(agList[0].status);
      }

      setAuthChecked(true);
    }
    fetchUser();

    const handleStatusSync = (e: any) => {
      if (e.detail) setAgencyStatus(e.detail);
    };
    window.addEventListener("realty_agency_status_sync", handleStatusSync);
    return () => window.removeEventListener("realty_agency_status_sync", handleStatusSync);
  }, []);

  /* ── 사이드바 호버 시 프리페치 ── */
  const handleMenuHover = useCallback((key: string) => {
    setHoveredMenu(key);
    if (key === "gongsil" && memberId) {
      prefetchSection("gongsil", memberId);
    }
  }, [prefetchSection, memberId]);

  const selectMenu = (key: string) => { setActiveMenu(key); router.push(`?menu=${key}`, { scroll: false }); };
  // 머리줄 내 포인트 — 부동산회원과 같은 주황 단추, 누르면 포인트 화면
  const [myPoints, setMyPoints] = useState<number | null>(null);
  useEffect(() => {
    if (!memberId) return;
    let live = true;
    const load = () => { void getPointBalance(memberId).then((r) => { if (live && r.success) setMyPoints(Number(r.balance) || 0); }); };
    load();
    window.addEventListener("focus", load);
    return () => { live = false; window.removeEventListener("focus", load); };
  }, [memberId, activeMenu]);

  const theme = computeTheme(darkMode);
  const sidebarBg = darkMode ? "#1e2a42" : "#1a3a6b";

  // 🔐 인증 확인 전까지 빈 화면 (깜빡임 방지)
  if (!authChecked) {
    return (
      <div style={{ display: "flex", height: "100vh", width: "100vw", alignItems: "center", justifyContent: "center", background: "#f4f5f7", fontFamily: "'Pretendard Variable', -apple-system, sans-serif" }}>
        <div style={{ textAlign: "center", color: "#9ca3af" }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>🔐</div>
          <div style={{ fontSize: 16, fontWeight: 600 }}>권한을 확인하고 있습니다...</div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", height: "100vh", width: "100vw", fontFamily: "'Pretendard Variable', -apple-system, sans-serif", background: theme.bg, overflow: "hidden" }}>
      {/* ===== 왼쪽 메뉴 — 부동산회원과 같은 글자 메뉴 (2026-12-10 사장님) ===== */}
      <StudioSidebar
        main={USER_MAIN}
        more={USER_MORE}
        settings={USER_SETTINGS}
        activeMenu={activeMenu}
        onSelect={selectMenu}
        onHover={handleMenuHover}
        background={sidebarBg}
        isApp={false}
        appVersion={null}
        lite
      />

      {/* ===== 오른쪽 — 남색 머리줄 (부동산회원과 같은 모양) ===== */}
      <main style={{ flex: 1, display: "flex", flexDirection: "column", background: theme.bg, overflow: "hidden" }}>
        <header data-admin-head style={{ height: 64, background: sidebarBg, borderBottom: "1px solid rgba(255,255,255,0.12)", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 32px", boxShadow: "0 1px 3px rgba(0,0,0,0.02)", flexShrink: 0, zIndex: 5 }}>
          <div style={{ display: "flex", alignItems: "center", minWidth: 0, flexShrink: 1 }}>
            <StudioHistoryNav onHome={() => selectMenu("dashboard")} atHome={activeMenu === "dashboard" && !searchParams.get("action")} />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 16, flexShrink: 0, whiteSpace: "nowrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", padding: "6px 12px", borderRadius: 6, transition: "background 0.2s", minWidth: 0, overflow: "hidden", whiteSpace: "nowrap" }}
              onClick={() => selectMenu("settings")}
              onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.10)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
              <span style={{ fontWeight: 800, fontSize: 17, color: "#fff", flexShrink: 0 }}>{userName}</span>
              <span style={{ fontSize: 14, color: "rgba(255,255,255,0.7)", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{userEmail || "로딩중..."}</span>
              <span style={{ display: "inline-flex", alignItems: "center", fontSize: 12, fontWeight: 800, padding: "3px 10px", borderRadius: 999, marginLeft: 4, background: "rgba(255,255,255,0.16)", color: "#fff" }}>일반회원</span>
              {agencyStatus === "REJECTED" && <span style={{ fontSize: 12, fontWeight: 700, padding: "2px 8px", borderRadius: 4, marginLeft: 4, color: "#be123c", background: "#fee2e2", border: "1px solid #ef4444" }}>심사 반려 (서류보완)</span>}
              {agencyStatus === "PENDING" && <span style={{ fontSize: 12, fontWeight: 700, padding: "2px 8px", borderRadius: 4, marginLeft: 4, color: "#92400e", background: "#fef3c7", border: "1px solid #fde68a" }}>서류 검토중</span>}
            </div>
            {myPoints !== null && (
              <button type="button" onClick={() => selectMenu("point")} title="포인트 내역 보기"
                style={{ display: "flex", alignItems: "center", gap: 5, height: 30, padding: "0 12px", borderRadius: 999, border: 0, background: "#e8890c", color: "#fff", fontSize: 13, fontWeight: 800, cursor: "pointer", whiteSpace: "nowrap" }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M10 16V8h3a2.5 2.5 0 0 1 0 5h-3" /></svg>
                {myPoints.toLocaleString("ko-KR")} P
              </button>
            )}
            <NotificationBell color="#ffffff" />
            <button onClick={async () => { const supabase = createClient(); await supabase.auth.signOut({ scope: "local" }); window.location.href = "/"; }} style={{ padding: "8px 16px", fontSize: 13, fontWeight: 600, color: "#fff", border: "1px solid rgba(255,255,255,0.25)", borderRadius: 6, background: "rgba(255,255,255,0.12)", cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>로그아웃</button>
          </div>
        </header>

        <Suspense fallback={<AdminLoadingFallback />}>
          {activeMenu === "dashboard" && <DashboardSection theme={theme} role="user" memberId={memberId || undefined} onMenuChange={selectMenu} />}
          {activeMenu === "gongsil" && memberId && <VacancySection theme={theme} role="user" ownerId={memberId} ownerName={userName !== "로딩중..." ? userName : ""} ownerPhone={userPhone} initialData={prefetchedData["gongsil"]} />}
          {activeMenu === "article" && memberId && <MemberArticleSection theme={theme} memberId={memberId} memberName={userName} memberEmail={userEmail || undefined} role="user" />}
          {activeMenu === "point" && memberId && <MyPointSection theme={theme} memberId={memberId} role="user" />}
          {activeMenu === "inquiry_board" && memberId && <InquiryBoardSection theme={theme} memberId={memberId} replyAuthorId={memberId} replyAuthorName={userName} />}
          {activeMenu === "settings" && (
            <div style={{ flex: 1, padding: "20px 28px", overflowY: "auto", background: theme.cardBg, margin: 16, marginBottom: 0, borderTopLeftRadius: 12, borderTopRightRadius: 12, boxShadow: "0 4px 6px rgba(0,0,0,0.05)" }}>
              {memberId ? <MemberRegisterForm editMemberId={memberId} onBack={() => setActiveMenu("dashboard")} initialTab={searchParams.get("tab") === "agency" ? 1 : 0} /> : <div style={{ textAlign: "center", padding: 40, color: theme.textSecondary }}>사용자 정보를 불러오는 중입니다...</div>}
            </div>
          )}
          {activeMenu === "study" && memberId && <StudySection theme={theme} mode="member" />}
        </Suspense>
      </main>
    </div>
  );
}
