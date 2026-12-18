"use client";

import React, { useState, useEffect, lazy, Suspense, useRef, useCallback } from "react";
import { createClient } from "@/utils/supabase/client";
import NotificationBell from "@/components/common/NotificationBell";
import HomepageHeaderBar from "@/components/admin/HomepageHeaderBar";
import { agencyKind, type AgencyKind } from "@/utils/agencyKind";
import { UpgradeModal, TIER_LABEL, type Tier } from "@/components/admin/UpgradeModal";
import { ProCover, ProLock, ProTag } from "@/components/admin/ProBadge";
import { computeTheme, MenuItem } from "@/components/admin/sections/types";
import { IconDashboard, IconBuilding, IconArticle, IconAd, IconStudy, IconCustomer, IconComment, IconManual, IconSettings, IconPoint, IconHomepage, IconSend, IconFilm, IconImage } from "@/components/admin/sections/AdminIcons";
import StudioSidebar, { useStudioApp } from "@/components/admin/StudioSidebar";
import StudioHistoryNav from "@/components/admin/StudioHistoryNav";
import { FACTORY_LAYOUT, normalizeLayout, menuItem, MenuLayoutEditor, type MenuLayout } from "@/components/admin/realtyMenu";
import { getRealtyMenu, saveMyRealtyMenu } from "@/app/actions/realtyMenu";
import MemberRegisterForm from "@/components/admin/MemberRegisterForm";
import ArticleAdUpgradeModal from "@/components/admin/ArticleAdUpgradeModal";
import { getVacancies } from "@/app/actions/vacancy";
import { getMyArticles } from "@/app/actions/article";
import { getPointBalance } from "@/app/actions/point";
import { shortEnd } from "@/utils/tier";
import { getAuthorArticlesAdSettingsMap } from "@/app/actions/articleAd";
import { adminApproveRealtorApplication, normalizePendingRealtorRole } from "@/app/admin/actions";
import AdminLoadingFallback from "@/components/admin/sections/AdminSkeletons";
import { getEffectiveMemberRole, isAdminRole } from "@/utils/permissionCheck";

/* ── Lazy-loaded 섹션 ── */
const DashboardSection = lazy(() => import("@/components/admin/sections/DashboardSection"));
const StudioHomeSection = lazy(() => import("@/components/admin/sections/StudioHomeSection")); // 공실마케팅 첫 화면 (2026-10-27)
const VacancySection = lazy(() => import("@/components/admin/sections/VacancySection"));
const MemberArticleSection = lazy(() => import("@/components/admin/sections/MemberArticleSection"));
const MemberArticleAdSection = lazy(() => import("@/components/admin/sections/MemberArticleAdSection"));
const MyPointSection = lazy(() => import("@/components/admin/sections/MyPointSection"));
const IntakeStudio = lazy(() => import("@/components/admin/sections/IntakeStudio"));
const NoticeBoard = lazy(() => import("@/components/admin/homepage/NoticeBoard"));
const CustomerSection = lazy(() => import("@/components/admin/sections/CustomerSection"));
const InquiryBoardSection = lazy(() => import("@/components/admin/sections/InquiryBoardSection"));
const StudySection = lazy(() => import("@/components/admin/sections/StudySection"));
const ManualFrame = lazy(() => import("@/components/admin/sections/ManualFrame"));
const ScriptSection = lazy(() => import("@/components/admin/writing/ScriptSection"));
const LiveScriptSection = lazy(() => import("@/components/admin/writing/LiveScriptSection")); // 라이브대본 (2026-12-18)
const StudioMarketingSection = lazy(() => import("@/components/admin/sections/StudioMarketingSection"));
const StudioSnsSection = lazy(() => import("@/components/admin/sections/StudioSnsSection"));
const VideoStudio = lazy(() => import("@/components/admin/studio-video/VideoStudio"));
const PhotoStudio = lazy(() => import("@/components/admin/studio-photo/PhotoStudio"));
import StudioMark from "@/components/StudioMark";
import { AppOnlyHost } from "@/components/admin/appOnly";
import StudioPromoSection from "@/components/admin/sections/StudioPromoSection";

/* ── 부동산관리자 메뉴 ── */
const REALTY_MENU: MenuItem[] = [
  { key: "dashboard", label: "대시보드", icon: <IconDashboard /> },
  { key: "gongsil", label: "공실관리", icon: <IconBuilding /> },
  { key: "article", label: "기사관리", icon: <IconArticle /> },
  { key: "homepage", label: "공실홈페이지", icon: <IconHomepage /> },
  // 보고서·홍보지(매물보고서·홍보지) — 웹에서도 (2026-11-04 사장님)
  { key: "marketing", label: "보고서·전단지", icon: <IconSend /> },
  // 뉴스·SNS자동화 — 앱의 공실뉴스 부분을 웹에서도 (2026-11-03 사장님: 기사관리 아래). 회원 AI 복사·붙여넣기 · 작업은 이 브라우저에
  { key: "sns", label: "뉴스·SNS자동화", icon: <IconSend /> },
  // 포토studio — 웹에서도 (2026-11-04 사장님). 앱과 같은 화면, 메뉴를 열 때만 불러온다(lazy). AI·PC 저장·전용 글꼴은 앱
  { key: "photo", label: "포토studio", icon: <IconImage /> },
  // 고객관리 — 웹에서도 (2026-11-04 사장님). 광고관리는 아직 스튜디오 메뉴에만 (2026-10-26)
  { key: "customer", label: "고객관리", icon: <IconCustomer /> },
  // 부동산특강은 아직 안 쓴다 (2026-10-26 사장님) — siteFlags SHOW_STUDY 를 켜면 다시 보인다
  ...(SHOW_STUDY ? [{ key: "study", label: "특강관리", icon: <IconStudy /> }] : []),
  { key: "inquiry_board", label: "1:1문의", icon: <IconCustomer /> },
  { key: "point", label: "포인트", icon: <IconPoint /> },
  { key: "manual", label: "매뉴얼", icon: <IconManual /> },
  // 공실마케팅 소개 메뉴는 뺐다 (2026-10-26 사장님) — 소개는 위쪽 [공실마케팅] 버튼 → /studio
  { key: "settings", label: "정보설정", icon: <IconSettings />, separated: true },
];

/* ── 공실마케팅 텍스트 메뉴 ──
   업무 메뉴 6개만 위에 두고 나머지는 [더보기]에 접는다.
   2026-10-15 앱에서 먼저 써 보고 웹에도 켰다. 예전 아이콘 메뉴로 돌리려면 STUDIO_MENU_ON_WEB 을 false 로.
   2026-10-26 사장님: 웹은 일반회원과 같은 아이콘 메뉴(무료 관리 기능만) — 지금 모양은 공실마케팅 앱에서만 */
// 2026-11-04 사장님: "웹메인을 앱과 같이 · 디자인을 똑같이 · 웹에 없는 기능은 넣지 마 (단추도)" — 웹도 이 메뉴. 앱은 앞으로 안 쓴다
const STUDIO_MENU_ON_WEB = true;
// 웹 메뉴 — 웹에서 되는 것만 (대본 작성·동영상studio·광고관리는 빼고), 순서 고정 · 메뉴 편집 없음 (편집기에 앱 메뉴가 섞여 있다)
// 2026-12-17 사장님: 웹·앱 메뉴 하나로 — 둘 다 [중개사 메뉴 기본값](또는 회원 메뉴 편집) 한 벌을 따른다. 이름도 같게(동영상studio)
const STUDIO_MAIN_MENU: MenuItem[] = [
  { key: "dashboard", label: "홈", icon: <IconDashboard /> },
  { key: "gongsil", label: "공실관리", icon: <IconBuilding /> },
  { key: "article", label: "기사관리", icon: <IconArticle /> },
  { key: "homepage", label: "공실홈페이지", icon: <IconHomepage /> }, // 2026-12-17 사장님: 앱도 웹 관리자 메뉴처럼 기사관리 아래
  { key: "marketing", label: "보고서·전단지", icon: <IconSend /> },
  { key: "sns", label: "뉴스·SNS자동화", icon: <IconSend /> },
  { key: "photo", label: "포토studio", icon: <IconImage /> },
  { key: "video", label: "동영상studio", icon: <IconFilm /> },
  { key: "customer", label: "고객관리", icon: <IconCustomer /> },
];
const STUDIO_MORE_KEYS = ["article_ad", "study", "inquiry_board", "point", "manual"];
const STUDIO_ONLY_MENU: MenuItem[] = [{ key: "article_ad", label: "광고관리", icon: <IconAd /> }];
// 순서는 STUDIO_MORE_KEYS 대로 — 웹 메뉴 순서를 바꿔도 앱 [더보기]는 그대로 (2026-11-04)
const STUDIO_MORE_MENU = STUDIO_MORE_KEYS.map((k) => [...STUDIO_ONLY_MENU, ...REALTY_MENU].find((m) => m.key === k)).filter((m): m is MenuItem => Boolean(m));
const STUDIO_SETTINGS_MENU = REALTY_MENU.find((m) => m.key === "settings")!;
// 메뉴 오른쪽 파일 표시 — 그 메뉴가 만드는 파일 (.gsn·.gsm·.gss·.psd, 글자 + 동그라미 픽토그램 — StudioSidebar FileBadge) — 2026-10-23 사장님: NEW 대신
// 앱에서만 잠시 숨기는 메뉴 — 공실마케팅은 미완성이라 앱 배포에서 뺀다 (2026-10-23 사장님). 다시 보이려면 [] 로 (코드·작업은 그대로)
const HIDDEN_IN_APP: string[] = []; // 공실마케팅 공개 (2026-10-23 사장님 — AI 매물보고서만, 나머지는 메뉴 안에서 "작업중")
// 메뉴 옆 파일 표시(GSM·GSN·GSS·PSD)는 뺐다 (2026-10-27 사장님)
const STUDIO_BADGES: Record<string, string> = {};
/** 주소 ?menu= 로 열 수 있는 메뉴 (스튜디오 메뉴 포함) */
const isMenuKey = (key: string | null) => !!key && (REALTY_MENU.some((m) => m.key === key) || key === "sns" || key === "write" || key === "live" || key === "video" || key === "photo" || key === "marketing" || key === "customer" || key === "article_ad" || key === "notice"); // notice = 홈페이지 공지 게시판 — 왼쪽 메뉴엔 없고 편집기·홈페이지 단추로만 (2026-12-15 사장님)

import { useRouter, useSearchParams } from "next/navigation";
import { getPlanLabel, isStudioMember, studioPlan, formatPlanEnd, isPlanEndingSoon, isNewsAdminButton, NEWS_ADMIN_BUTTON_ORANGE } from "@/utils/permissionCheck";
import { SHOW_STUDY } from "@/utils/siteFlags";

export default function RealtyAdminPage() {
  return (
    <Suspense fallback={<AdminLoadingFallback />}>
      <RealtyAdminContent />
    </Suspense>
  );
}

function RealtyAdminContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const menuParam = searchParams.get("menu");

  let initialMenu = "dashboard";
  if (isMenuKey(menuParam)) {
    initialMenu = menuParam!;
  }

  const [activeMenu, setActiveMenu] = useState(initialMenu);

  useEffect(() => {
    if (isMenuKey(menuParam)) {
      setActiveMenu(menuParam!);
    } else {
      setActiveMenu("dashboard");
    }
  }, [menuParam]);
  const [hoveredMenu, setHoveredMenu] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false); // 머리줄 [업그레이드하기] → 가격표 (2026-10-30)
  // 스튜디오 메뉴의 [밝은/어두운 화면] 단추가 고른 값을 관리 화면도 따른다 (한 번 고른 적이 있을 때만 — 처음엔 지금처럼 밝게)
  useEffect(() => {
    // 관리 메뉴(홈~뉴스·SNS자동화)는 모두 하나로 (기본 밝게, 2026-10-30 사장님) — 동영상앱·포토앱은 각자 gs-studio-theme · gs-photo-theme (기본 어둡게)
    const load = () => { try { setDarkMode(localStorage.getItem("gs-admin-theme") === "dark"); } catch {} };
    load();
    window.addEventListener("gs-admin-theme-change", load);
    return () => window.removeEventListener("gs-admin-theme-change", load);
  }, [activeMenu]);
  // 영상 편집에서 왼쪽 메뉴 줄 숨기기 — 편집 화면 맨 위 [»]가 'studio:rail' 신호로 다시 보이게 한다 (이 기기에 기억)
  const [railHidden, setRailHidden] = useState(false);
  const [videoEditing, setVideoEditing] = useState(false); // 편집 화면이 열려 있을 때만 숨긴다 (처음 화면에는 메뉴가 늘 보이게)
  useEffect(() => {
    const ed = (e: Event) => setVideoEditing(Boolean((e as CustomEvent<boolean>).detail));
    window.addEventListener("studio:editor", ed);
    return () => window.removeEventListener("studio:editor", ed);
  }, []);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (localStorage.getItem("studio.railHidden") === "1") setRailHidden(true);
    } catch {}
    const on = (e: Event) => setRailHidden(Boolean((e as CustomEvent<boolean>).detail));
    window.addEventListener("studio:rail", on);
    return () => window.removeEventListener("studio:rail", on);
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem("studio.railHidden", railHidden ? "1" : "0");
    } catch {}
    (window as unknown as { __studioRailHidden?: boolean }).__studioRailHidden = railHidden;
    window.dispatchEvent(new CustomEvent("studio:rail-state", { detail: railHidden }));
  }, [railHidden]);
  const [memberId, setMemberId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>("로딩중...");
  const [agencyStatus, setAgencyStatus] = useState<string>("");
  const [bizKind, setBizKind] = useState<AgencyKind>("general"); // 결제 요금 구분 (2026-10-30)
  const [rejectionReason, setRejectionReason] = useState<string>("");
  const [showDocWarning, setShowDocWarning] = useState(false);
  const [planType, setPlanType] = useState<string>("free");
  const [planEndDate, setPlanEndDate] = useState<string | null>(null);
  const [studioEndDate, setStudioEndDate] = useState<string | null>(null); // 공실마케팅 이용 기간 (2026-10-26)
  const [userRole, setUserRole] = useState<string>("");
  const [showUpgradeModal, setShowUpgradeModal] = useState<boolean>(false);
  const studioApp = useStudioApp();
  // 동영상제작·이미지제작 편집 화면에서 [«]로 메뉴를 완전히 숨긴 상태 — 위 머리줄도 같이 숨긴다
  const railGone = (activeMenu === "video" || activeMenu === "photo") && videoEditing && railHidden;

  /* 메뉴 구성: 최고관리자 기본값 위에 회원 각자의 구성 (realtyMenu.tsx) */
  const [defaultLayout, setDefaultLayout] = useState<MenuLayout>(FACTORY_LAYOUT);
  const [menuLayout, setMenuLayout] = useState<MenuLayout>(FACTORY_LAYOUT);
  const [canSaveMenu, setCanSaveMenu] = useState(true);
  const [menuDraft, setMenuDraft] = useState<MenuLayout | null>(null);
  const [menuSaving, setMenuSaving] = useState(false);
  const [menuError, setMenuError] = useState("");
  const [hasMine, setHasMine] = useState(false); // 회원이 메뉴를 고쳐 저장한 적이 있는지 — 없으면 웹은 웹 기본 순서
  useEffect(() => {
    getRealtyMenu().then((r) => {
      const def = normalizeLayout(r.defaultLayout);
      setDefaultLayout(def);
      setMenuLayout(normalizeLayout(r.mine, def));
      setHasMine(Boolean(r.mine));
      setCanSaveMenu(r.canSaveMine);
    }).catch(() => {});
  }, []);
  const saveMenu = async (layout: MenuLayout | null) => {
    setMenuSaving(true);
    setMenuError("");
    const res = await saveMyRealtyMenu(layout);
    setMenuSaving(false);
    if (!res.success) return setMenuError(res.error || "저장하지 못했습니다.");
    setMenuLayout(layout ? normalizeLayout(layout, defaultLayout) : defaultLayout);
    setHasMine(Boolean(layout));
    setMenuDraft(null);
  };
  const appLayout = menuLayout;
  // 2026-10-29 사장님: 웹은 공실마케팅 회원이라도 예전 아이콘 메뉴 — 바뀐 화면(심플한 글자 메뉴)은 공실마케팅 앱에서만
  const useStudioMenu = studioApp.isApp || STUDIO_MENU_ON_WEB;
  // 최고관리자는 앱에서도 숨긴 메뉴까지 모두 본다 — 숨긴 메뉴에는 [개발중] 표시 (2026-10-23 사장님)
  const isSuperAdmin = isAdminRole(userRole);
  const shown = (k: string) => !(studioApp.isApp && HIDDEN_IN_APP.includes(k) && !isSuperAdmin);
  const badges = studioApp.isApp && isSuperAdmin ? { ...STUDIO_BADGES, ...Object.fromEntries(HIDDEN_IN_APP.map((k) => [k, "dev:개발중"])) } : STUDIO_BADGES;
  // 앱에서 숨긴 메뉴로 들어오면 (주소·기억된 메뉴) 대시보드로
  useEffect(() => {
    if (studioApp.isApp && !isAdminRole(userRole) && userRole && HIDDEN_IN_APP.includes(activeMenu)) { setActiveMenu("dashboard"); router.replace("?menu=dashboard", { scroll: false }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studioApp.isApp, activeMenu, userRole]);

  // 보고서·홍보지 화면(틀 안)이 무료 잠금을 알도록 — 등급을 아직 모르면 비워 둔다 (marketing/*/webLimit.tsx, 2026-11-04)
  useEffect(() => {
    const w = window as unknown as { __gsTierPro?: boolean; __gsAskUpgrade?: () => void };
    if (!userRole) return;
    w.__gsTierPro = isAdminRole(userRole) || (userRole !== "BIZ" && isStudioMember({ role: userRole, plan_type: planType, plan_end_date: planEndDate, studio_end_date: studioEndDate })); // 비즈니스회원은 빠짐 (2026-11-11)
    w.__gsAskUpgrade = () => setUpgradeOpen(true);
    // 도우미 확장에 등급 알리기 — 유튜브 [캡쳐]·[녹화]는 공실뉴스부동산(유료)만 (2026-12-17 사장님)
    window.postMessage({ gsHelperReq: true, id: `plan-${Date.now()}`, msg: { op: "setPlan", paid: Boolean(w.__gsTierPro) } }, location.origin);
  }, [userRole, planType, planEndDate, studioEndDate]);

  // 도우미가 맡아 둔 유튜브 캡쳐·녹화 받기 → 저장 폴더(07 녹화파일)·동영상studio 내 자료 (2026-12-17 사장님: "녹화하면 공실뉴스 화면녹화로")
  useEffect(() => {
    if (studioApp.isApp) return; // 앱은 앱 창구가 바로 받는다
    const pull = () => { import("@/components/admin/studio-video/webBridge").then((m) => m.pullYtInbox()).catch(() => {}); };
    const t = setTimeout(pull, 2000);
    const onMsg = (e: MessageEvent) => { if (e.source === window && e.data?.gsYtInbox) pull(); };
    window.addEventListener("message", onMsg);
    return () => { clearTimeout(t); window.removeEventListener("message", onMsg); };
  }, [studioApp.isApp]);

  // 공실뉴스기자(유료회원/최고관리자) 자격 판별
  // 2026-11-04: PRO(이용 기간 안)·비즈니스·최고관리자 — 예전엔 등급 값(plan_type)만 봐서 기간이 끝나도 열렸다
  const isReporterEligible = userRole === "ADMIN" || userRole === "BIZ" || isStudioMember({ role: userRole, plan_type: planType, plan_end_date: planEndDate, studio_end_date: studioEndDate });

  /* ── 프리페치 데이터 저장소 ── */
  const [prefetchedData, setPrefetchedData] = useState<Record<string, any>>({});
  const fetchingRef = useRef<Set<string>>(new Set());

  const prefetchSection = useCallback(async (key: string, ownerId?: string) => {
    if (prefetchedData[key] || fetchingRef.current.has(key)) return;
    fetchingRef.current.add(key);
    try {
      if (key === "gongsil" && ownerId) {
        const res = await getVacancies({ ownerId });
        if (res.success) setPrefetchedData(prev => ({ ...prev, gongsil: res.data || [] }));
      } else if (key === "article" && ownerId) {
        const [artRes, adRes] = await Promise.all([
          getMyArticles(ownerId),
          getAuthorArticlesAdSettingsMap(ownerId),
        ]);
        if (artRes.success) {
          setPrefetchedData(prev => ({
            ...prev,
            article: artRes.data || [],
            article_ads: adRes.settingsMap || {},
            article_banners: adRes.banners || [],
          }));
        }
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

      // 🔐 비로그인 → 로그인 화면으로 보내고, 끝나면 보던 화면으로 되돌린다.
      //    메인으로 떨구면 물건접수홈페이지를 고치러 온 사람이 다시 메뉴를 찾아 들어와야 한다.
      if (!user) {
        const returnTo = window.location.pathname + window.location.search;
        window.location.href = `/login?returnTo=${encodeURIComponent(returnTo)}`;
        return;
      }

      // 🔐 회원정보 조회 (로그인 필수)
      const { data: member } = await supabase
        .from("members")
        .select("id, name, role, plan_type, plan_end_date, studio_end_date")
        .eq("id", user.id)
        .single();

      if (!member) {
        alert("⚠️ 회원정보를 찾을 수 없습니다. 다시 로그인해 주세요.");
        window.location.href = "/";
        return;
      }

      // 🔐 최고관리자는 /admin으로 리다이렉트 — 단 공실마케팅 앱 안에서는 그대로 두고 모든 메뉴를 쓴다 (2026-10-23 사장님)
      const inStudioApp = /gongsil-studio|GongsilStudio|공실마케팅|Electron\//i.test(navigator.userAgent);
      if (isAdminRole(member.role) && !inStudioApp) {
        window.location.href = "/admin";
        return;
      }

      setUserEmail(user.email || null);
      setMemberId(member.id);
      setUserName(member.name || "이름없음");
      setPlanType(member.plan_type || "free");
      setPlanEndDate(member.plan_end_date || null);
      setStudioEndDate((member as { studio_end_date?: string | null }).studio_end_date || null);
      setUserRole(member.role || "USER");

      // * — biz_kind 칸(2026-10-30 SQL)이 아직 없어도 깨지지 않게
      const { data: agencyList } = await supabase.from("agencies").select("*").eq("owner_id", member.id).limit(1);
      const agencyData = agencyList && agencyList.length > 0 ? agencyList[0] : null;
      if (agencyData && agencyData.status) {
        if (agencyData.status === "APPROVED" && !isAdminRole(member.role) && member.role !== "REALTOR") {
          await adminApproveRealtorApplication(member.id);
        } else if (!isAdminRole(member.role) && member.role === "REALTOR" && agencyData.status !== "APPROVED") {
          await normalizePendingRealtorRole(member.id);
        }
        setUserRole(getEffectiveMemberRole(member.role, agencyData.status));
        setAgencyStatus(agencyData.status);
        setBizKind(agencyKind(agencyData as { biz_kind?: string | null; biz_num?: string | null })); // 일반 중개사무소 / 중개법인
        if (agencyData.reject_reason) setRejectionReason(agencyData.reject_reason);
        if (!agencyData.biz_cert_url && agencyData.status !== 'APPROVED' && member.role === 'REALTOR') setShowDocWarning(true);
      } else {
        // 등록증 심사가 완료되지 않은 부동산회원은 서류 검토중 상태로 기본 노출 (최고관리자는 서류가 없으니 검토중을 띄우지 않는다 — 앱에서도 쓴다)
        // 일반회원은 신청한 적이 없으니 아무 표시도 하지 않는다
        setAgencyStatus(isAdminRole(member.role) ? "APPROVED" : member.role === "REALTOR" ? "PENDING" : "");
        setUserRole(getEffectiveMemberRole(member.role, null));
      }

      // 데이터 프리페치 (현재 진입한 메뉴가 article이면 article 우선, 아니면 gongsil)
      if (menuParam === "article") {
        prefetchSection("article", member.id);
      } else {
        prefetchSection("gongsil", member.id);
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
    if ((key === "gongsil" || key === "article") && memberId) {
      prefetchSection(key, memberId);
    }
  }, [memberId, prefetchSection]);

  const selectMenu = useCallback((key: string) => {
    if (key === "article_ad" && !isReporterEligible) {
      setShowUpgradeModal(true);
      return;
    }
    const go = () => {
      setActiveMenu(key);
      router.push(`?menu=${key}`, { scroll: false });
      if (key === "sns") window.dispatchEvent(new CustomEvent("gs-sns-home")); // 뉴스·SNS자동화는 늘 [내 물건]부터 (2026-12-06)
    };
    // 동영상제작에 저장 안 한 내용이 있으면 [저장 / 다른 이름으로 / 저장 안 함 / 취소] 를 먼저 묻는다 (편집 화면이 걸어 둔다)
    // 기사쓰기 등에 저장 안 한 글이 있으면 먼저 묻는다 (__leaveGuard, 2026-11-16)
    const leave = (window as unknown as { __leaveGuard?: (next: () => void) => void }).__leaveGuard;
    if (leave) return leave(go);
    const guard = (window as unknown as { __gsvGuard?: (next: () => void) => void }).__gsvGuard;
    if (key !== "video" && guard) return guard(go);
    go();
  }, [isReporterEligible, router]);
  // 머리줄 내 포인트 (2026-11-06 사장님: "포인트 오렌지색으로, 클릭하면 포인트관리로") — 화면을 옮길 때·창으로 돌아올 때 다시 읽는다 (목소리를 만들면 바로 줄어 보이게)
  const [myPoints, setMyPoints] = useState<number | null>(null);
  useEffect(() => {
    if (!memberId) return;
    let live = true;
    const load = () => { void getPointBalance(memberId).then((r) => { if (live && r.success) setMyPoints(Number(r.balance) || 0); }); };
    load();
    window.addEventListener("focus", load);
    return () => { live = false; window.removeEventListener("focus", load); };
  }, [memberId, activeMenu]);
  // 화면캡처 알림의 [이미지제작에서 열기] — 이미지제작으로 가서 그 그림을 연다 (PhotoStudio 가 __gsSnapPhoto 를 받아 감)
  useEffect(() => {
    const snap = (window as unknown as { gongsilStudio?: { snap?: { onPhoto: (fn: (file: string) => void) => () => void } } }).gongsilStudio?.snap;
    return snap?.onPhoto((file) => {
      (window as unknown as { __gsSnapPhoto?: string }).__gsSnapPhoto = file;
      selectMenu("photo");
      window.dispatchEvent(new Event("gs-snap-photo"));
    });
  }, [selectMenu]);

  const [saving] = useState(false);

  const theme = computeTheme(darkMode);
  // 메뉴 바·위쪽 바 색 — 최고관리자는 검정 (사이트 관리자 화면 /admin 과 같게, 2026-10-23 사장님), 회원은 파랑
  // 앱 밝은 화면은 ChatGPT 처럼 흰 틀 (2026-12-17 사장님: "어플은 GPT와 같이 깔끔한 흰색" — PC 웹과 헛갈리지 않게, 웹은 남색 그대로)
  const appLight = studioApp.isApp && !darkMode;
  const sidebarBg = appLight ? "#171717" /* 왼쪽 메뉴 = 위 막대와 같은 검정 (2026-12-17 사장님: "위 막대와 같은 검정으로") */ : isSuperAdmin ? "#111827" : darkMode ? "#1e2a42" : "#1a3a6b";
  /** 위 막대 — 앱 밝은 화면은 검정 바탕 (2026-12-17 사장님: "위에는 검정색"), 글씨는 늘 흰색 */
  const topBg = appLight ? "#171717" : sidebarBg;
  const H = { fg: "#ffffff", sub: "rgba(255,255,255,0.7)", hover: "rgba(255,255,255,0.10)", line: "rgba(255,255,255,0.35)", chip: "rgba(255,255,255,0.16)", chipFg: "#ffffff", btnBg: "rgba(255,255,255,0.12)" };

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

  // 지금 등급 — 무료 · 프로 · 스튜디오 · 비즈니스 (permissionCheck studioPlan 과 같은 판정)
  // 중개법인이 Studio 를 쓰면 Studio(중개법인)
  const myTier: Tier = userRole === 'BIZ' ? "biz" : ((p) => (p === "studio" && bizKind === "corp" ? "corp" : p || "free"))(studioPlan({ role: userRole, plan_type: planType, plan_end_date: planEndDate, studio_end_date: studioEndDate }));
  // 스튜디오회원 기능을 쓸 수 있나 (2026-10-31 사장님 권한표) — 스튜디오회원 · 최고관리자. 공실뉴스부동산(무료)은 잠금 → 금액안내
  // 비즈니스회원은 광고하는 일반 업체라 부동산용 기능이 없다 (2026-11-11 사장님: "빼줘")
  const studioPaid = isSuperAdmin || (myTier !== "free" && myTier !== "biz");
  const askUpgrade = () => setUpgradeOpen(true);
  /* 이름 · 이메일 · 등급 칸 — 앱(공실마케팅 메뉴)에서는 머리줄 오른쪽, 웹 간단 화면에서는 왼쪽 */
  const userBlock = (
  <div style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", padding: "6px 12px", borderRadius: 6, transition: "background 0.2s", minWidth: 0, flexShrink: 1, overflow: "hidden", whiteSpace: "nowrap" }}
    onClick={() => { setActiveMenu("settings"); router.push('?menu=settings'); }}
    onMouseEnter={(e) => { e.currentTarget.style.background = useStudioMenu ? H.hover : darkMode ? "#2c2d31" : "#f3f4f6"; }}
    onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
    <span style={{ fontWeight: 800, fontSize: 17, color: useStudioMenu ? H.fg : theme.textPrimary, flexShrink: 0 }}>{userName}</span>
    <span style={{ fontSize: 14, color: useStudioMenu ? H.sub : darkMode ? "#aaa" : "#666", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{userEmail || "로딩중..."}</span>
    {useStudioMenu ? (
      /* 앱 머리줄 — 캔바처럼 지금 등급 + [업그레이드하기] (2026-10-30 사장님) */
      userRole === 'ADMIN' ? (
        <span style={{ fontSize: 12, fontWeight: 700, padding: "2px 8px", borderRadius: 4, marginLeft: 4, background: "#111827", color: "#fff" }}>최고관리자</span>
      ) : (() => {
        const until = formatPlanEnd(userRole === 'BIZ' ? planEndDate : studioEndDate);
        // 공실뉴스부동산 · 공실뉴스부동산 PRO(주황 딱지) · 비즈니스회원 (2026-11-04 사장님)
        const tone: Record<Tier, { bg: string; fg: string }> = { free: { bg: H.chip, fg: H.chipFg }, pro: { bg: H.chip, fg: H.chipFg }, studio: { bg: H.chip, fg: H.chipFg }, corp: { bg: H.chip, fg: H.chipFg }, biz: { bg: "#7c3aed", fg: "#fff" } };
        const proOn = myTier === "pro" || myTier === "studio" || myTier === "corp";
        return (
          <span title={myTier !== "free" && until ? `이용 기간 ~${until}` : undefined}
            style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 800, padding: "3px 10px", borderRadius: 999, marginLeft: 4, background: tone[myTier].bg, color: tone[myTier].fg }}>
            {myTier === "free" ? "부동산회원(무료)" : TIER_LABEL[myTier]}{proOn && <ProTag />}
            {/* 종료일 짧게 — ~261130 (2026-11-06 사장님) */}
            {myTier !== "free" && shortEnd(userRole === 'BIZ' ? planEndDate : studioEndDate) && <span style={{ fontWeight: 700, opacity: 0.9 }}>~{shortEnd(userRole === 'BIZ' ? planEndDate : studioEndDate)}</span>}
          </span>
        );
      })()
    ) : (
    userRole === 'ADMIN' ? (
      <span style={{ fontSize: 12, fontWeight: 700, padding: "2px 8px", borderRadius: 4, marginLeft: 4, background: "#111827", color: "#fff" }}>최고관리자</span>
    ) : (
      /*
       * 등급 이름과 만료일을 한 자리에서 보여준다. 전에는 "공실뉴스" 처럼
       * 줄여 부르고 만료일은 오른쪽 [종료] 칸에만 있어, 자기 요금제가
       * 언제 끝나는지 상단에서 알 수 없었다.
       */
      (() => {
        // 부동산회원은 공실마케팅 이용기간 하나로 (2026-10-26) — 끝나는 날도 그 기간
        const studioOnTag = isStudioMember({ role: userRole, plan_type: planType, plan_end_date: planEndDate, studio_end_date: studioEndDate });
        const paid = userRole === 'BIZ' || (userRole === 'REALTOR' && studioOnTag);
        const endDate = userRole === 'REALTOR' ? studioEndDate : planEndDate;
        const soon = paid && isPlanEndingSoon(endDate);
        // 사이트 위쪽 [○○ admin >>] 버튼과 같은 회원별 색 (공실스터디부동산 녹색, 무료부동산 파랑 등)
        const tone = soon
          ? { bg: "#f59e0b", fg: "#fff" }
            : isNewsAdminButton({ role: userRole, plan_type: planType }, agencyStatus)
            ? { bg: NEWS_ADMIN_BUTTON_ORANGE, fg: "#fff" }
            : userRole === 'BIZ'
              ? { bg: "#7c3aed", fg: "#fff" }
              : userRole === 'REALTOR'
                ? { bg: "#2563eb", fg: "#fff" }
                : { bg: "#6b7280", fg: "#fff" };
        const until = paid ? formatPlanEnd(endDate) : "";
        return (
          <span
            title={soon ? "요금제 만료가 얼마 남지 않았습니다" : undefined}
            style={{ fontSize: 12, fontWeight: 700, padding: "2px 8px", borderRadius: 4, marginLeft: 4, background: tone.bg, color: tone.fg }}
          >
            {(() => { const l = getPlanLabel({ role: userRole, plan_type: planType }); return l === "공실뉴스부동산" && !isStudioMember({ role: userRole, plan_type: planType, plan_end_date: planEndDate, studio_end_date: studioEndDate }) ? "부동산회원(무료)" : l; })()}{until ? ` ${until}` : ""}{studioOnTag && <StudioMark small plan={studioPlan({ role: userRole, plan_type: planType, plan_end_date: planEndDate, studio_end_date: studioEndDate })} />}
          </span>
        );
      })()
    )
    )}
    {!useStudioMenu && agencyStatus === "APPROVED" && <span style={{ fontSize: 12, fontWeight: 700, padding: "2px 8px", borderRadius: 4, marginLeft: 4, color: "#166534", background: "#dcfce7", border: "1px solid #bbf7d0" }}>✅ 정상승인</span>}
    {agencyStatus === "REJECTED" && <span style={{ fontSize: 12, fontWeight: 700, padding: "2px 8px", borderRadius: 4, marginLeft: 4, color: "#be123c", background: "#fee2e2", border: "1px solid #ef4444", display: "inline-flex", alignItems: "center", gap: 4 }}>🚨 심사 반려 (서류보완)</span>}
    {agencyStatus === "PENDING" && <span style={{ fontSize: 12, fontWeight: 700, padding: "2px 8px", borderRadius: 4, marginLeft: 4, color: "#92400e", background: "#fef3c7", border: "1px solid #fde68a" }}>⏳ 서류 검토중</span>}
    {agencyStatus !== "APPROVED" && showDocWarning && <span onClick={() => { setActiveMenu("settings"); router.push('?menu=settings&tab=agency'); }} style={{ cursor: "pointer", fontSize: 13, fontWeight: 700, padding: "4px 12px", borderRadius: 20, marginLeft: 8, color: "#c53030", background: "#fff5f5", border: "1px solid #fed7d7" }}>⚠️ 소장님! 아직 필수 서류(사업자등록증)를 내시지 않았어요! 👉 (여기를 클릭해서 서류를 제출해주세요)</span>}
  </div>
  );

  return (
    <div style={{ display: "flex", height: "100vh", width: "100vw", fontFamily: "'Pretendard Variable', -apple-system, sans-serif", background: theme.bg, overflow: "hidden" }}>
      {useStudioMenu ? (
        <StudioSidebar
          main={appLayout.main.filter(shown).map(menuItem)}
          more={appLayout.more.filter(shown).map(menuItem)}
          onEditMenu={() => { setMenuError(""); setMenuDraft(menuLayout); }}
          settings={STUDIO_SETTINGS_MENU}
          activeMenu={activeMenu}
          onSelect={selectMenu}
          onHover={handleMenuHover}
          background={sidebarBg}
          light={false} /* 왼쪽 메뉴는 위 막대와 같은 검정이라 흰 글씨 (2026-12-17) */
          topBg={topBg}
          isApp={studioApp.isApp}
          appVersion={studioApp.version}
          // 무료 회원 — PRO 전용 메뉴에 주황 PRO 딱지 (2026-11-04)
          pro={myTier === "pro" || myTier === "studio" || myTier === "corp"} // PRO 회원 — 로고 옆 PRO 딱지 (2026-11-04)
          badges={{ ...badges, article: "pro", homepage: "pro", photo: "pro", video: "pro", customer: "pro" }} // PRO 기능 메뉴 — 무료·PRO 모두 딱지 (2026-11-04 사장님: "프로 마크는 그냥 보여줘")
          autoCollapse={activeMenu === "marketing" || activeMenu === "video" || activeMenu === "photo"} // 매물보고서 미리보기(860px)·영상 편집기가 잘리지 않게
          // 영상 편집·이미지 편집 화면에서는 왼쪽 메뉴를 숨길 수 있다 (이미지 편집도 같게 — 2026-10-19 사장님)
          hidden={railGone}
          onHide={(activeMenu === "video" || activeMenu === "photo") && videoEditing ? () => setRailHidden(true) : undefined}
        />
      ) : (
      /* ===== 좌측 사이드바 (80px, 블루 테마) ===== */
      <aside style={{ width: 80, background: sidebarBg, display: "flex", flexDirection: "column", zIndex: 10, boxShadow: "2px 0 8px rgba(0,0,0,0.12)" }}>
        <div style={{ height: 64, display: "flex", alignItems: "center", justifyContent: "center", borderBottom: "1px solid rgba(255,255,255,0.15)", cursor: "pointer", flexShrink: 0 }}>
          <img src="/new_logo.png" alt="공실뉴스 로고" style={{ width: 38, height: 38, borderRadius: "50%", objectFit: "cover", cursor: "pointer" }} onClick={() => window.location.href = "/"} />
        </div>
        <ul style={{ listStyle: "none", margin: 0, padding: "16px 0", flex: 1, overflowY: "auto", scrollbarWidth: "none" as const }}>
          {/* 물건접수홈페이지 — 웹 아이콘 메뉴에도 보인다 (2026-11-04 사장님. 10-29 에는 앱 메뉴에만 두었다) */}
          {REALTY_MENU.map((item) => (
            <li key={item.key} style={{ margin: 0, position: "relative", ...(item.separated ? { marginTop: 20, borderTop: "1px solid rgba(255,255,255,0.15)" } : {}) }}
              onMouseEnter={() => handleMenuHover(item.key)} onMouseLeave={() => setHoveredMenu(null)}>
              <button onClick={() => selectMenu(item.key)}
                style={{
                  display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                  padding: "18px 0", textDecoration: "none", width: "100%", border: "none", cursor: "pointer",
                  color: activeMenu === item.key ? "#ffffff" : "rgba(255,255,255,0.65)",
                  background: activeMenu === item.key ? "rgba(255,255,255,0.18)" : hoveredMenu === item.key ? "rgba(255,255,255,0.12)" : "none",
                  borderLeft: activeMenu === item.key ? "3px solid #ffffff" : "3px solid transparent",
                  fontSize: 11, fontWeight: activeMenu === item.key ? 700 : 600, gap: 6, fontFamily: "inherit", transition: "all 0.2s ease",
                }}>
                <span style={{ width: 22, height: 22, display: "flex", alignItems: "center", justifyContent: "center", transition: "all 0.2s", transform: hoveredMenu === item.key ? "translateY(-2px)" : "none" }}>
                  <span style={{ width: 22, height: 22, display: "block" }}>
                    {React.cloneElement(item.icon as React.ReactElement<any>, { style: { width: 22, height: 22, stroke: activeMenu === item.key || hoveredMenu === item.key ? "#ffffff" : "rgba(255,255,255,0.65)" } })}
                  </span>
                </span>
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </aside>
      )}

      {/* ===== 우측 메인 영역 ===== */}
      <main style={{ flex: 1, display: "flex", flexDirection: "column", background: theme.bg, overflow: "hidden" }}>
        <header data-admin-head style={{ height: 64, background: useStudioMenu ? topBg : theme.headerBg, borderBottom: useStudioMenu ? "1px solid rgba(255,255,255,0.12)" : `1px solid ${theme.border}`, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 32px", boxShadow: "0 1px 3px rgba(0,0,0,0.02)", flexShrink: 0, zIndex: 5, ...(railGone ? { display: "none" } : {}) /* 왼쪽 메뉴를 완전히 숨기면 위 머리줄도 함께 (2026-10-24 사장님) */ }}>
          {/* 뒤로·앞으로 (2026-10-28 사장님 — 앱엔 뒤로가기가 없다) + 이름·등급 */}
          <div style={{ display: "flex", alignItems: "center", minWidth: 0, flexShrink: 1 }}>
          {useStudioMenu && <StudioHistoryNav onHome={() => selectMenu("dashboard")} atHome={activeMenu === "dashboard" && !searchParams.get("action")} />}
          {/* 물건접수홈페이지 줄은 왼쪽, 사용자 칸은 오른쪽으로 (2026-10-30 사장님) · 웹 아이콘 메뉴(간단한 화면)에는 이 줄을 뺀다 (2026-10-29) */}
          {memberId && useStudioMenu && studioPaid && <HomepageHeaderBar memberId={memberId} darkMode={darkMode} onDark={useStudioMenu} />}
          {!useStudioMenu && userBlock}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 16, flexShrink: 0, whiteSpace: "nowrap" }}>
            {useStudioMenu && userBlock}
            {/* 내 포인트 — 주황, 누르면 포인트 화면 (2026-11-06 사장님) */}
            {useStudioMenu && myPoints !== null && (
              <button type="button" onClick={() => selectMenu("point")} title="포인트 내역 보기"
                style={{ display: "flex", alignItems: "center", gap: 5, height: 30, padding: "0 12px", borderRadius: 999, border: 0, background: "#e8890c", color: "#fff", fontSize: 13, fontWeight: 800, cursor: "pointer", whiteSpace: "nowrap" }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M10 16V8h3a2.5 2.5 0 0 1 0 5h-3" /></svg>
                {myPoints.toLocaleString("ko-KR")} P
              </button>
            )}
            {useStudioMenu && userRole !== 'ADMIN' && myTier === "free" && ( /* 유료는 스튜디오회원 하나 — 이미 유료면 더 올라갈 요금제가 없어 숨긴다 (2026-10-31) */
              <button type="button" onClick={() => setUpgradeOpen(true)}
                style={{ display: "flex", alignItems: "center", gap: 6, height: 36, padding: "0 16px", borderRadius: 999, border: 0, background: "#fff", color: "#111827", fontSize: 13.5, fontWeight: 800, cursor: "pointer", boxShadow: "0 1px 4px rgba(0,0,0,0.15)" }}>
                {/* 왕관 — 우리 주황 (그림 글자 👑 대신, 2026-10-30 사장님) */}
                <svg width="16" height="16" viewBox="0 0 24 24" fill="#e8890c" aria-hidden><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-1.8 10.5H4.8z" /><rect x="4.8" y="19.5" width="14.4" height="1.8" rx="0.9" /></svg>
                금액안내{/* "업그레이드하기" → "금액안내" (2026-11-04 사장님) */}
              </button>
            )}
            {/* 금액안내 — 등급과 상관없이 늘 (2026-10-31 사장님: 스튜디오회원은 업그레이드 단추가 없어 금액을 볼 곳이 없었다) */}
            {/* 무료는 위 흰 [금액안내]가 있으니 이 단추는 숨긴다 — 같은 단추 두 개가 되지 않게 (2026-11-04) */}
            {useStudioMenu && !(userRole !== 'ADMIN' && myTier === "free") && (
              <button type="button" onClick={() => setUpgradeOpen(true)}
                style={{ display: "flex", alignItems: "center", gap: 6, height: 36, padding: "0 14px", borderRadius: 999, border: `1px solid ${H.line}`, background: "transparent", color: H.fg, fontSize: 13.5, fontWeight: 700, cursor: "pointer" }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M8 9.5h8M8 13h8M12 9.5V18" /></svg>
                금액안내
              </button>
            )}
            <NotificationBell color={useStudioMenu ? "#ffffff" : darkMode ? "#e1e4e8" : "#333"} />
            {!useStudioMenu && <button onClick={() => setDarkMode(!darkMode)} style={{ background: useStudioMenu ? "rgba(255,255,255,0.08)" : darkMode ? "#2c2d31" : "none", border: `1px solid ${useStudioMenu ? "rgba(255,255,255,0.25)" : darkMode ? "#444" : "#e5e7eb"}`, borderRadius: 8, width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", fontSize: 18, color: darkMode ? "#e1e4e8" : "#555" }} title="다크모드 전환">{darkMode ? "☀️" : "🌙"}</button>}
            <button onClick={async () => { const supabase = createClient(); await supabase.auth.signOut({ scope: "local" }); window.location.href = "/"; }} style={{ padding: "8px 16px", fontSize: 13, fontWeight: 600, color: "#fff", border: useStudioMenu ? "1px solid rgba(255,255,255,0.25)" : "none", borderRadius: 6, background: useStudioMenu ? H.btnBg : darkMode ? "#374151" : "#4b5563", cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>로그아웃</button>
          </div>
        </header>

        {upgradeOpen && <UpgradeModal current={myTier} kind={userRole === 'BIZ' ? "biz" : bizKind} onClose={() => setUpgradeOpen(false)} />}
        <Suspense fallback={<AdminLoadingFallback />}>
          {activeMenu === "dashboard" && useStudioMenu && <StudioHomeSection theme={theme} memberId={memberId || undefined} onMenuChange={selectMenu} />}
          {activeMenu === "dashboard" && !useStudioMenu && <DashboardSection theme={theme} role={userRole === "ADMIN" ? "admin" : userRole === "REALTOR" ? "realtor" : "user"} agencyStatus={agencyStatus} rejectionReason={rejectionReason} memberId={memberId || undefined} onMenuChange={(menu) => { setActiveMenu(menu); router.push(`?menu=${menu}`, { scroll: false }); }} />}
          {activeMenu === "gongsil" && memberId && <VacancySection theme={theme} role={userRole === "ADMIN" ? "admin" : userRole === "REALTOR" ? "realtor" : "user"} ownerId={memberId} ownerName={userName} initialData={prefetchedData["gongsil"]} />}
          {activeMenu === "article" && memberId && !studioPaid && searchParams.get("action") === "write" && <ProLock what="기사 작성" detail="공실뉴스에 내 기사를 올려요 (한 달에 4건)" dark={darkMode} onUpgrade={askUpgrade} />}
          {activeMenu === "article" && memberId && (studioPaid || searchParams.get("action") !== "write") && (
            <MemberArticleSection
              theme={theme}
              memberId={memberId}
              memberName={userName}
              memberEmail={userEmail || undefined}
              role={userRole === "ADMIN" ? "admin" : userRole === "REALTOR" ? "realtor" : "user"}
              initialData={prefetchedData["article"]}
              initialAdSettings={prefetchedData["article_ads"]}
              initialBanners={prefetchedData["article_banners"]}
            />
          )}
          {activeMenu === "article_ad" && memberId && (
            isReporterEligible ? (
              <MemberArticleAdSection theme={theme} memberId={memberId} memberName={userName} memberEmail={userEmail || undefined} role={userRole === "ADMIN" ? "admin" : userRole === "REALTOR" ? "realtor" : "user"} />
            ) : (
              <div style={{ flex: 1, margin: 16, background: theme.cardBg, borderRadius: 12, padding: 40, textAlign: "center" }}>
                <div style={{ fontSize: 40, marginBottom: 12 }}>📰</div>
                <h2 style={{ fontSize: 18, fontWeight: 800, color: theme.textPrimary, marginBottom: 8 }}>공실뉴스기자 전용 페이지입니다</h2>
                <p style={{ fontSize: 14, color: theme.textSecondary, marginBottom: 20 }}>기사 하단에 맞춤 광고 및 홍보 배너를 등록하여 강력한 마케팅 효과를 누려보세요!</p>
                <button onClick={() => setShowUpgradeModal(true)} style={{ padding: "10px 20px", background: "#2563eb", color: "#fff", border: "none", borderRadius: 8, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>멤버십 안내 보기</button>
              </div>
            )
          )}
          {activeMenu === "point" && memberId && <MyPointSection theme={theme} memberId={memberId} role={userRole === "ADMIN" ? "admin" : userRole === "REALTOR" ? "realtor" : "user"} />}
          {activeMenu === "settings" && (
            <div style={{ flex: 1, padding: "20px 28px", overflowY: "auto", background: theme.cardBg, margin: 16, marginBottom: 0, borderTopLeftRadius: 12, borderTopRightRadius: 12, boxShadow: "0 4px 6px rgba(0,0,0,0.05)" }}>
              {memberId ? <MemberRegisterForm editMemberId={memberId} onBack={() => setActiveMenu("dashboard")} initialTab={searchParams.get("tab") === "agency" ? 1 : 0} /> : <div style={{ textAlign: "center", padding: 40, color: theme.textSecondary }}>사용자 정보를 불러오는 중입니다...</div>}
            </div>
          )}
          {/* 물건접수홈페이지 · 고객관리 · 포토studio · 기사 작성은 PRO 전용 (2026-11-04 사장님 등급 회의) */}
          {activeMenu === "homepage" && memberId && (studioPaid ? <IntakeStudio theme={theme} memberId={memberId} planType={planType} /> : <ProCover what="공실홈페이지!" message={<>내가 등록한 공실·기사가 자동으로 업데이트되는<br />공실뉴스부동산 홈페이지!</>} button="공실뉴스부동산 신청하기 >>" onUpgrade={askUpgrade}><IntakeStudio theme={theme} memberId={memberId} planType={planType} /></ProCover>)}
          {activeMenu === "notice" && memberId && (studioPaid
            // 본문은 바깥이 스크롤되지 않는다 — 게시판이 스스로 스크롤 (2026-12-15 사장님: "아래로 안 내려가")
            ? <div style={{ flex: 1, minHeight: 0, overflowY: "auto" }}><NoticeBoard ownerId={memberId} dark={darkMode} startWrite={searchParams.get("write") === "1"} editId={searchParams.get("edit")} deleteId={searchParams.get("del")} backHref="/realty_admin?menu=homepage" /></div>
            : <ProCover what="공지사항" message={<>공실뉴스부동산이 되시면 내 홈페이지에<br />새 소식·휴무·이전 안내를 올리실 수 있습니다.</>} onUpgrade={askUpgrade}><NoticeBoard ownerId={memberId} dark={darkMode} /></ProCover>)}
          {activeMenu === "inquiry_board" && memberId && <InquiryBoardSection theme={theme} memberId={memberId} replyAuthorId={memberId} replyAuthorName={userName} />}
          {activeMenu === "customer" && memberId && (() => { const cs = <CustomerSection theme={theme} role={userRole === "ADMIN" ? "admin" : userRole === "REALTOR" ? "realtor" : "user"} memberId={memberId} />;
            return studioPaid ? cs : <ProCover what="고객관리" message="공실뉴스부동산이 되시면 손님 연락처 · 찾는 물건 · 메모를 한곳에서 관리하실 수 있습니다." onUpgrade={askUpgrade}>{cs}</ProCover>; })()}
          {SHOW_STUDY && activeMenu === "study" && memberId && <StudySection theme={theme} mode="member" />}
          {activeMenu === "manual" && <ManualFrame kind="realtor" />}
          {/* 뉴스·SNS자동화 — 웹도 (2026-11-03 사장님: 앱의 공실뉴스 부분, 회원 AI 복사·붙여넣기 · 도우미로 채우기) */}
          {activeMenu === "sns" && memberId && <StudioSnsSection theme={theme} memberId={memberId} />}
          {/* 대본 작성 — 앱 전용 (회원 AI · 내 PC 저장, 2026-11-03) */}
          {activeMenu === "live" && memberId && <LiveScriptSection />} {/* 라이브대본 — 녹화만 앱, 나머지는 웹도 (2026-12-18) */}
          {activeMenu === "write" && memberId && <ScriptSection />} {/* 웹도 같은 화면 — AI 는 회원 AI 새 탭 (2026-12-17) */}
          {activeMenu === "marketing" && shown("marketing") && <StudioMarketingSection theme={theme} dev={isSuperAdmin} />}
          {activeMenu === "video" && !studioApp.isApp && (studioPaid ? <VideoStudio /> : <ProCover what="동영상studio" message="공실뉴스부동산이 되시면 영상을 만드실 수 있습니다." onUpgrade={askUpgrade}><VideoStudio /></ProCover>)} {/* 웹 체험판 — 공실로 자동 만들기 · 1분 내외 (2026-11-05) */}
          {activeMenu === "video" && studioApp.isApp && (studioPaid ? <VideoStudio /> : <StudioOnlyLock theme={theme} what="동영상studio" detail="영상 편집 · AI 성우 · 자동 자막은 공실뉴스부동산부터 쓸 수 있어요." onUpgrade={askUpgrade} />)}
          {activeMenu === "photo" && (studioPaid ? <PhotoStudio menu={null} /> : <ProCover what="포토studio" message="공실뉴스부동산이 되시면 공실 사진 편집 · 홍보 이미지 디자인 · AI 편집을 쓰실 수 있습니다." onUpgrade={askUpgrade}><PhotoStudio menu={null} /></ProCover>)}
          {activeMenu === "studio" && <StudioPromoSection theme={theme} onTryPhoto={() => selectMenu("photo")} />}
        </Suspense>

        {/* 메뉴 편집: 업무·더보기와 순서 (회원 각자) */}
        {menuDraft && (
          <div onClick={() => !menuSaving && setMenuDraft(null)} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.45)", zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
            <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 680, maxHeight: "90vh", overflowY: "auto", background: theme.cardBg, borderRadius: 14, padding: "22px 24px", boxShadow: "0 20px 50px rgba(0,0,0,0.25)" }}>
              <h3 style={{ margin: "0 0 4px", fontSize: 19, fontWeight: 800, color: theme.textPrimary }}>메뉴 편집</h3>
              <p style={{ margin: "0 0 16px", fontSize: 13, color: theme.textSecondary, lineHeight: 1.6 }}>
                끌어서 옮기거나 ▲▼·[업무로]/[더보기로] 버튼을 쓰세요. 웹과 PC 앱에 똑같이 적용됩니다. 정보설정은 늘 맨 아래에 있습니다.
              </p>
              <MenuLayoutEditor theme={theme} value={menuDraft} onChange={setMenuDraft} />
              {!canSaveMenu && <div style={{ marginTop: 12, fontSize: 13, color: "#b45309" }}>메뉴 저장 준비 중입니다. 지금 바꾼 구성은 저장되지 않습니다.</div>}
              {menuError && <div style={{ marginTop: 12, fontSize: 13, color: "#c53030" }}>{menuError}</div>}
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginTop: 18 }}>
                <button onClick={() => saveMenu(null)} disabled={menuSaving || !canSaveMenu}
                  style={{ padding: "10px 14px", borderRadius: 8, border: `1px solid ${theme.border}`, background: "transparent", color: theme.textSecondary, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
                  기본값으로 되돌리기
                </button>
                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={() => setMenuDraft(null)} disabled={menuSaving}
                    style={{ padding: "10px 16px", borderRadius: 8, border: `1px solid ${theme.border}`, background: "transparent", color: theme.textPrimary, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
                    취소
                  </button>
                  <button onClick={() => saveMenu(menuDraft)} disabled={menuSaving || !canSaveMenu}
                    style={{ padding: "10px 18px", borderRadius: 8, border: 0, background: "#1a3a6b", color: "#fff", fontSize: 14, fontWeight: 800, cursor: "pointer", opacity: menuSaving || !canSaveMenu ? 0.6 : 1 }}>
                    {menuSaving ? "저장 중…" : "저장"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 웹에서 PC 앱 전용 기능을 눌렀을 때 안내 (appOnly.tsx, 2026-12-17) */}
        <AppOnlyHost />

        {/* 공실뉴스기자 멤버십 안내 모달 */}
        <ArticleAdUpgradeModal
          isOpen={showUpgradeModal}
          onClose={() => setShowUpgradeModal(false)}
        />
      </main>
    </div>
  );
}

/** 스튜디오회원 전용 기능 잠금 화면 (2026-10-31 사장님 권한표) — 무엇이 열리는지 말하고 금액안내 창으로 */
function StudioOnlyLock({ theme, what, detail, onUpgrade }: { theme: { cardBg: string; textPrimary: string; textSecondary: string }; what: string; detail: string; onUpgrade: () => void }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "60vh", padding: 24 }}>
      <div style={{ maxWidth: 460, width: "100%", textAlign: "center", background: theme.cardBg, borderRadius: 16, padding: "40px 32px", boxShadow: "0 10px 30px rgba(0,0,0,0.08)" }}>
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#e8890c" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
        <h3 style={{ margin: "14px 0 8px", fontSize: 20, fontWeight: 800, color: theme.textPrimary }}>{what}는 스튜디오회원 전용이에요</h3>
        <p style={{ margin: "0 0 24px", fontSize: 14, lineHeight: 1.7, color: theme.textSecondary }}>{detail}</p>
        <button type="button" onClick={onUpgrade}
          style={{ height: 46, padding: "0 28px", borderRadius: 10, border: 0, background: "#e8890c", color: "#fff", fontSize: 15, fontWeight: 800, cursor: "pointer" }}>
          스튜디오회원 알아보기
        </button>
      </div>
    </div>
  );
}
