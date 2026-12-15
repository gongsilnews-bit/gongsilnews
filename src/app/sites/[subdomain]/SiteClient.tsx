"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import SiteHeader, { type NavItem } from "./sections/SiteHeader";
import HeroSection from "./sections/HeroSection";
import VacancySection from "./sections/VacancySection";
import ArticleSection from "./sections/ArticleSection";
import IntakeFormSection from "./sections/IntakeFormSection";
import IntakeCallSection from "./sections/IntakeCallSection";
import ContactSection from "./sections/ContactSection";
import NetworkMapSection from "./sections/NetworkMapSection";
import Theme2Home from "./sections/Theme2Home";
import SiteFooter from "./sections/SiteFooter";
import MobileQuickActions from "./sections/MobileQuickActions";
import IntakeModalHost from "./sections/IntakeModalHost";
import SitePopup from "./sections/SitePopup";
import { clampIntro, hasSiteNotice, pickTheme, scrollToSection, siteNavItems, siteKakaoKey } from "./theme";
import { networkKindShown } from "@/utils/networkKinds";
import { PreviewPhoneCtx } from "./previewDevice";
import SiteQuickMenu from "./sections/SiteQuickMenu";
import { isPermissionAlive, canUseHomepage } from "@/utils/planCheck";

interface Props {
  subdomain: string;
  settings: any;
  member: any;
  companyProfile: any;
  /** 공실등록에 올려둔 매물 (ACTIVE) */
  vacancies?: any[];
  /** 승인된 기사 */
  articles?: any[];
  /** 공실네트워크 — 다른 부동산·일반인 매물 (2026-12-01) */
  networkVacancies?: any[];
  /** 내가 등록한 매물 전체 수 (홈 카드는 50개까지만 받는다) */
  vacancyTotal?: number;
  /** 내 매물 전체의 종류별 수 (공실네트워크 타일 숫자) */
  mineKindCounts?: Record<string, number>;
  /** 테마 2 [THEME] 칸 최고관리자 기본 그림 (2026-12-14) */
  themeDefaults?: import("@/app/actions/themeTileDefaults").ThemeTileDefault[];
  /** 편집기 미리보기에서 렌더할 때. 화면에 붙는 요소를 틀 안에 가둔다 */
  preview?: "pc" | "mobile" | null;
  /** 편집기 미리보기에서 첫 화면 글자를 마우스로 고칠 때 (2026-12-01) */
  onHeroStyle?: (slideIndex: number, patch: Partial<import("./theme").HeroStyle> | null) => void;
  /** 편집기 미리보기에서 첫 화면 글자를 바로 고쳐 쓸 때 */
  onHeroText?: (slideIndex: number, field: "title" | "highlight" | "desc" | "cta", value: string) => void;
}

/**
 * 중개사 원페이지 홈페이지.
 *
 * 순서는 고정이다 — 히어로 → 매물 → 기사 → 접수 폼 → 연락처.
 * 믿을 재료를 먼저 보여주고 마지막에 접수를 받는다. 중개사가 순서를 고르게 두면
 * 보기 좋은 쪽을 고르지 접수가 잘 되는 쪽을 고르지 않는다.
 *
 * 대신 어느 위치에 있든 접수로 한 번에 갈 수 있게 세 군데(헤더·칩바·하단 고정바)에서
 * 같은 폼으로 보낸다. 매물·기사 상세는 새 창으로 띄워서, 이 탭에 폼이 그대로 남는다.
 */
const noopSubscribe = () => () => {};

export default function SiteClient({
  subdomain,
  settings,
  member,
  companyProfile,
  vacancies = [],
  articles = [],
  networkVacancies = [],
  vacancyTotal,
  mineKindCounts,
  themeDefaults,
  preview = null,
  onHeroStyle,
  onHeroText,
}: Props) {
  // 편집기가 저장하는 값은 settings.intake 에 모여 있다
  const cfg = settings?.intake || {};

  /*
   * 요금제가 여는 기능. 판정은 회원 칸을 보고, 요금제가 끝나면 같이 닫힌다.
   * 미리보기(편집기)에서는 회원 정보가 그대로 넘어오므로 같은 값이 쓰인다 —
   * 중개사가 자기 화면에서 유료 기능을 미리 보고 착각하는 일이 없다.
   */
  // 무료 공실뉴스부동산 홈페이지 (2026-10-30) — 기본색 하나·전화 연결만. 집주인 접수·로고·색상은 Pro 부터
  const pro = canUseHomepage(member, member?.can_homepage);
  const maxSlides = pro && isPermissionAlive(member, true) ? (member?.max_hero_slides ?? 1) : 1;
  const hideFooterBadge = pro && isPermissionAlive(member, member?.can_hide_footer_badge);
  const allowIntakePhoto = isPermissionAlive(member, member?.can_intake_photo);
  const allowLogo = pro && isPermissionAlive(member, member?.can_site_logo);
  const allowHeroVideo = pro && isPermissionAlive(member, member?.can_hero_video);
  const allowSns = isPermissionAlive(member, member?.can_sns_links);
  const theme = pickTheme(pro ? cfg.theme_color : undefined);

  const officeName =
    settings?.site_title ||
    companyProfile?.name ||
    companyProfile?.company_name ||
    member?.name ||
    "부동산";

  const address = [companyProfile?.address, companyProfile?.address_detail].filter(Boolean).join(" ");
  /*
   * 등록된 중개사무소 명칭.
   *
   * 홈페이지 제목(officeName)은 브랜드 이름으로 얼마든지 바꿀 수 있지만,
   * 표시·광고법상 밝혀야 하는 건 등록된 상호다. 그래서 부동산 정보(연락처의
   * 등록번호·소재지 줄)와 맨 아래 푸터에는 제목과 상관없이 늘 이 이름을 쓴다.
   */
  const legalName = companyProfile?.name || companyProfile?.company_name || officeName;
  /*
   * 두 번호는 성격이 다르다.
   *
   * 사무실 번호는 표시·광고법상 중개대상물 광고에 밝혀야 하는 중개사무소 연락처다.
   * 그래서 홈페이지에서 지울 수 없다 — 비워두면 [정보설정]에 등록된 번호가 나온다.
   *
   * 휴대폰은 중개사 개인 번호라 선택이다. 한 번이라도 정한 적 있으면 적힌 그대로 쓰고,
   * 지웠으면(빈 문자열) 안 나온다. 아직 정한 적 없을 때만(null) [정보설정]에서 채운다.
   */
  const phone = settings?.contact_phone || companyProfile?.phone || member?.phone || "";
  const agentMobile =
    cfg.contact_mobile != null
      ? cfg.contact_mobile
      : companyProfile?.cell || member?.phone || "";
  // 폰 하단 [전화] 버튼이 걸 번호. 중개사가 고른 쪽을 따르고, 그 번호가 없으면 남은 쪽으로.
  const callNumber =
    cfg.call_target === "office" ? phone || agentMobile : agentMobile || phone;
  const representative = companyProfile?.ceo_name ? `대표 공인중개사 ${companyProfile.ceo_name}` : "";
  // 편집기의 [사무소 소개]가 먼저다. 눈앞에서 고치는 칸이 화면을 이겨야 한다.
  // 비워두면 정보설정의 부동산 소개로 채운다 — 빈 자리를 남기지 않는다.
  const introText = clampIntro(settings?.company_intro || companyProfile?.intro);

  // 중개사가 끈 섹션과 내용이 없는 섹션은 아예 빼고 칩도 만들지 않는다.
  // 눌렀더니 빈 칸이 나오는 것보다 없는 편이 낫다.
  const showVacancy = cfg.show_vacancy !== false && vacancies.length > 0;
  const showArticle = cfg.show_article !== false && articles.length > 0;
  // 공실네트워크 지도 — 추천공실과 기사·칼럼 사이 (2026-12-01 사장님). 중개사가 끄면(show_network=false) 빠진다
  // 주인이 숨긴 종류 — 서버에서도 거르지만 편집기 미리보기는 저장 전 값으로 여기서 거른다
  const netShown = useMemo(() => networkVacancies.filter((v: any) => networkKindShown(v, cfg.network_kinds_off)), [networkVacancies, cfg.network_kinds_off]);
  const showNetwork = cfg.show_network !== false && netShown.length > 0;
  const showHero = cfg.show_hero !== false;
  const showIntake = cfg.show_intake !== false;
  const showContact = cfg.show_contact !== false;
  // 테마 2 (2026-12-14 사장님) — 큰 사진+추천물건 자리만 다른 배치, 나머지는 테마 1과 같다. 홈페이지 쓰는 회원 누구나
  const layout2 = cfg.layout === "t2";
  // 편집기 미리보기에서도 매물은 넓은 상세 팝업으로 — 주소가 아직 없으면(preview) 예전처럼 새 창
  const wideSubdomain = preview && subdomain && subdomain !== "preview" ? subdomain : undefined;

  const navItems = useMemo<NavItem[]>(() => {
    return siteNavItems(cfg, { vacancy: showVacancy, network: showNetwork || (cfg.show_network !== false && cfg.network_auction !== false), article: showArticle, notice: hasSiteNotice(cfg, pro) }) as NavItem[]; // 가져온 물건 또는 경매·공매 (2026-12-10)
  }, [showVacancy, showNetwork, showArticle, showIntake, showContact]); // eslint-disable-line react-hooks/exhaustive-deps

  const [activeId, setActiveId] = useState("top");
  const rootRef = useRef<HTMLDivElement>(null);

  /**
   * 새 창으로 열 주소를 만든다.
   *
   * 실제 서비스에서는 hong.gongsilnews.com/news/937 처럼 짧은 주소로 나가고
   * 미들웨어가 알아서 /sites/hong/... 으로 넘긴다.
   *
   * 그런데 서브도메인이 없는 자리 — 로컬(localhost:3000/sites/hong)과 관리자
   * 편집기 미리보기 — 에서는 미들웨어가 걸리지 않아 그 짧은 주소가 포털 화면으로
   * 떨어진다. 그 두 곳에서는 /sites/{주소} 를 앞에 붙여 같은 화면을 보게 한다.
   */
  // 링크 앞자리 — 로컬(localhost:3000/sites/{주소})에서만 /sites/{주소}. 서버 그림과 브라우저 그림이 달라도 화면이 다시 맞춰지게 (2026-12-01)
  const sitesBase = useSyncExternalStore(
    noopSubscribe,
    () => (window.location.pathname.startsWith(`/sites/${subdomain}`) ? `/sites/${subdomain}` : ""),
    () => ""
  );
  const hrefFor = useCallback(
    (path: string) => {
      const underSitesPath =
        typeof window !== "undefined" && window.location.pathname.startsWith(`/sites/${subdomain}`);
      return preview || underSitesPath ? `/sites/${subdomain}${path}` : path;
    },
    [subdomain, preview]
  );

  /**
   * 관리자 화면으로.
   *
   * 폰이면 모바일 관리자, PC면 PC 관리자로 간다. 둘은 화면이 아예 달라서 섞이면
   * 폰에서 1,000px 짜리 표를 보게 된다.
   *
   * 로그인 여부는 여기서 알 수 없다 — 서브도메인에는 포털 로그인 쿠키가 없다.
   * 그래서 판단은 도착한 관리자 화면에 맡긴다. 안 돼 있으면 로그인으로 보냈다가
   * 로그인 후 이 화면으로 되돌린다.
   */
  const goAdmin = useCallback((ev: React.MouseEvent) => {
    ev.preventDefault();
    const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
    const isPhone = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua) || window.innerWidth <= 768;
    // 관리자 안의 공실홈페이지 설정으로 바로 보낸다 (2026-12-06 사장님: admin 누르면 홈페이지 설정으로)
    const path = isPhone ? "/m/admin/homepage" : "/realty_admin?menu=homepage";
    // 로컬에서 볼 때는 같은 서버의 관리자를 연다. 운영 주소로 튀면 확인이 안 된다.
    const origin = window.location.hostname === "localhost" ? window.location.origin : "https://gongsilnews.com";
    window.open(`${origin}${path}`, "_blank", "noopener,noreferrer");
  }, []);

  /**
   * 섹션으로 보내는 링크.
   *
   * 예전에는 버튼 onClick 으로만 움직였다. 그러면 스크롤 명령이 막히는 곳에서
   * 아무 일도 일어나지 않는다 — 네이버 앱 인앱 브라우저가 그랬다. 자바스크립트는
   * 살아 있는데(사진은 넘어갔다) 스크롤만 안 먹었다.
   *
   * 그래서 진짜 링크(href="#vacancy")를 깔아두고, 부드러운 스크롤을 지원하는
   * 브라우저에서만 기본 동작을 가로챈다. 지원하지 않으면 손을 떼고 브라우저가
   * 직접 이동하게 둔다 — 덜컥 움직여도 움직이는 편이 낫다.
   *
   * 가로챌 때는 replaceState 로 주소만 바꾼다. pushState 면 메뉴를 누를 때마다
   * 방문 기록이 쌓여, 뒤로가기가 페이지를 벗어나지 못하고 섹션을 거슬러 오른다.
   */
  const anchor = useCallback((id: string) => ({
    // [공실네트워크]는 PC 에서 공실열람 같은 지도 페이지로, 폰은 모바일 공실네트워크로 (2026-12-01 사장님)
    href: id === "network" && !preview ? `${sitesBase}/network` : `#${id}`,
    onClick: (ev: React.MouseEvent) => {
      if (id === "network" && !preview && typeof window !== "undefined" && window.innerWidth >= 821) return;
      // 휴대폰은 모바일 공실네트워크(종류 칸 → 지도)로 (2026-12-01)
      if (id === "network" && !preview && typeof window !== "undefined" && window.innerWidth < 821) {
        ev.preventDefault();
        window.location.assign(`${sitesBase}/m/network`);
        return;
      }
      if (typeof document === "undefined") return;
      // 편집기 미리보기 — 화면이 아니라 미리보기 상자 안에서 그 칸으로 (주소창은 건드리지 않는다, 2026-12-02)
      if (preview) {
        ev.preventDefault();
        const root = rootRef.current;
        let el = id === "top" ? root : (root?.querySelector(`[id="${id}"]`) as HTMLElement | null);
        // PC 는 Contact Us 칸이 숨어 있고 바닥줄에 크게 있다 → 바닥줄로
        if (el && !el.offsetParent && id !== "top") el = (root?.querySelector("footer") as HTMLElement | null) || el;
        el?.scrollIntoView({ behavior: "smooth", block: "start" });
        setActiveId(id);
        return;
      }
      if (!document.getElementById(id)) return;
      ev.preventDefault();
      scrollToSection(id);
      window.history.replaceState(null, "", `#${id}`);
      setActiveId(id);
    },
  }), [sitesBase, preview]);

  // 머리줄 메뉴 — 추천물건·기사·칼럼·물건 접수·문의하기는 원페이지 이동이 아니라 각각의 페이지로 (2026-12-01 사장님)
  //  [홈]·로고는 지금처럼 맨 위로, 공실네트워크는 지도 페이지. 편집기 미리보기는 예전처럼 그 칸으로
  const navAnchor = useCallback((id: string) => {
    const page: Record<string, string> = { vacancy: "/listings", article: "/news", notice: "/notice", intake: "/intake", contact: "/contact" };
    if (preview || !page[id]) return anchor(id);
    return { href: `${sitesBase}${page[id]}`, onClick: () => {} };
  }, [anchor, preview, sitesBase]);

  // 보고 있는 섹션을 칩에 표시한다.
  // 미리보기는 스크롤 주체가 화면이 아니라 편집기 안쪽 상자라 관찰자를 걸지 않는다.
  useEffect(() => {
    if (preview) return;
    const targets = navItems
      .map((n) => document.getElementById(n.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!targets.length) return;

    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (hit?.target?.id) setActiveId(hit.target.id);
      },
      // 헤더 두 줄(104px) 아래로 들어온 섹션부터 '보고 있는 것'으로 친다
      { rootMargin: "-58px 0px -62% 0px", threshold: 0 }
    );
    targets.forEach((t) => io.observe(t));
    return () => io.disconnect();
  }, [navItems, preview]);

  return (
    <PreviewPhoneCtx.Provider value={preview ? preview === "mobile" : undefined}>
    <div
      ref={rootRef}
      style={{ fontFamily: "'Pretendard Variable', -apple-system, sans-serif", color: "#16202b", background: "#fff" }}
    >
      {/* 이 페이지에서만 쓰는 몇 줄. 가로 스크롤 막대를 감추고, 따라다니는 버튼을 폰에서만 띄운다 */}
      <style>{`
        /*
          전역 CSS 의 body { overflow-x: hidden } 은 세로 축까지 auto 로 바꿔 body 를
          스크롤 상자로 만든다. 그러면 브라우저에 따라 스크롤 주체가 문서가 아니라
          body 가 되고, 앵커 이동과 부드러운 스크롤이 통째로 먹히지 않는다.
          (데스크톱 크롬은 멀쩡한데 안드로이드 웹뷰에서만 안 움직이던 이유)
          clip 은 가로 넘침만 잘라내고 스크롤 주체는 건드리지 않는다.
        */
        html, body { overflow-x: clip; }
        /*
          scroll-behavior: smooth 는 여기 두면 안 된다. 메뉴 이동뿐 아니라
          브라우저의 "뒤로 가면 보던 자리로" 복원까지 애니메이션으로 만든다.
          폰에서 기사는 같은 창에서 열리므로, 닫고 돌아올 때마다 맨 위에서
          읽던 자리까지 굴러 내려가는 게 그대로 보인다.
          메뉴를 눌렀을 때의 부드러운 이동은 scrollToSection() 이 JS 로 한다.
          scroll-padding-top 은 남긴다 — 스크립트가 막힌 곳에서 #앵커 로 갈 때
          헤더에 글자가 가리는 걸 막는 줄이다.
        */
        html { scroll-padding-top: 104px; }
        /*
          목록에 마우스를 올리면 바탕이 살짝 밝아진다. 포털 기사 목록과 같은 톤이다.
          누를 수 있는 줄인지 손이 먼저 안다.
          손가락으로 쓰는 화면에서는 hover 가 눌린 뒤에도 남으므로, 마우스가
          있는 기기에서만 건다.
        */
        @media (hover: hover) {
          .gs-article-row { transition: background-color .18s ease; }
          .gs-article-row:hover { background-color: #f9f9f9; }
          .gs-vacancy-card { transition: box-shadow .18s ease, transform .18s ease; }
          .gs-vacancy-card:hover { box-shadow: 0 6px 18px rgba(16,24,40,.14); transform: translateY(-2px); }
        }
        .gs-scroll-x { overflow-x: auto; -webkit-overflow-scrolling: touch; scrollbar-width: none; }
        .gs-scroll-x::-webkit-scrollbar { display: none; }
        .gs-quickstack { display: flex; }
        .gs-hero-nav { display: none; }
        /* 폰·PC 같은 크기로 둔다. PC 에서 19px 까지 키워 보았으나 컸다. */
        .gs-nav-link { font-size: 17px; }
        .gs-desk-only { display: none; }
        /*
         * 추천공실 카드 줄 — PC 에서는 바둑판으로 편다.
         * 옆으로 미는 한 줄은 마우스로 넘기기 어렵고, 매물이 화면 폭을 넘으면
         * 첫 카드가 잘려 보였다. 덜 찬 마지막 줄은 가운데로 모은다.
         */
        @media (min-width: 821px) {
          .gs-quickstack { display: none; }
          .gs-hero-nav { display: flex; }
          .gs-desk-only { display: flex; }
          .gs-desk-hide { display: none !important; }
          .gs-carousel-grid-desktop { flex-wrap: wrap; justify-content: center; gap: 20px !important; max-width: 1200px; margin: 0 auto; padding: 4px 24px 8px !important; overflow: visible; scroll-snap-type: none !important; }
          .gs-carousel-grid-desktop > .gs-vacancy-card { width: calc((100% - 40px) / 3) !important; }
          .gs-carousel-grid-desktop > .gs-carousel-spacer, .gs-carousel-dots { display: none !important; }
        }
        @media (min-width: 1100px) {
          .gs-carousel-grid-desktop > .gs-vacancy-card { width: calc((100% - 60px) / 4) !important; }
        }
      `}</style>

      <SiteHeader
        phone={callNumber}
        search={{ subdomain, base: preview ? "" : sitesBase }}
        officeName={officeName}
        logoUrl={allowLogo ? settings?.logo_url : null}
        brandMode={cfg.brand_mode || "both"}
        logoSize={cfg.logo_size || "medium"}
        theme={theme}
        items={navItems}
        activeId={activeId}
        anchor={navAnchor}
        preview={Boolean(preview)}
      />

      {/* 편집기 미리보기 — 메뉴를 누르면 그 칸으로 내려가고, 그 메뉴 페이지를 새 탭으로 여는 단추가 뜬다 (2026-12-02 사장님) */}
      {preview && activeId !== "top" && (() => {
        const page: Record<string, string> = { vacancy: "/listings", network: preview === "mobile" ? "/m/network" : "/network", article: "/news", notice: "/notice", intake: "/intake", contact: "/contact" };
        const path = page[activeId];
        const name = navItems.find((n) => n.id === activeId)?.label;
        if (!path || !name) return null;
        const local = typeof window !== "undefined" && /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname);
        const href = local ? `/sites/${subdomain}${path}` : `https://${subdomain}.gongsilnews.com${path}`;
        return (
          <div style={{ position: "sticky", top: preview === "mobile" ? 112 : 88, height: 0, zIndex: 60 }}>
            <a href={href} target="_blank" rel="noopener noreferrer" title="저장한 내용으로 열립니다"
              style={{ position: "absolute", right: 14, top: 0, display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 999, background: "#111827", color: "#fff", fontSize: 13, fontWeight: 800, textDecoration: "none", boxShadow: "0 6px 18px rgba(0,0,0,.25)", whiteSpace: "nowrap" }}>
              {name} 페이지 열기 ↗
            </a>
          </div>
        );
      })()}

      {layout2 && (
        <Theme2Home
          officeName={officeName}
          address={address}
          theme={theme}
          cfg={cfg}
          vacancies={vacancies}
          total={vacancyTotal}
          maxSlides={maxSlides}
          allowVideo={allowHeroVideo}
          logoUrl={allowLogo ? settings?.logo_url : null}
          phone={callNumber}
          kakaoUrl={String(cfg.kakao_chat_url || "").trim()}
          subdomain={preview ? undefined : subdomain}
          hrefFor={hrefFor}
          listingsHref={preview ? undefined : `${sitesBase}/listings`}
          previewListingsHref={preview && typeof window !== "undefined" ? (/^(localhost|127\.0\.0\.1)$/.test(window.location.hostname) ? `/sites/${subdomain}/listings` : `https://${subdomain}.gongsilnews.com/listings`) : undefined}
          intakeLink={showIntake ? navAnchor("intake") : null}
          themeDefaults={themeDefaults}
          wideSubdomain={wideSubdomain}
        />
      )}

      {!layout2 && showHero &&<HeroSection officeName={officeName} address={address} listings={vacancies} theme={theme} cfg={cfg} anchor={anchor} hrefFor={hrefFor} maxSlides={maxSlides} allowVideo={allowHeroVideo} allowStyle={pro} onStyleEdit={preview ? onHeroStyle : undefined} onTextEdit={preview ? onHeroText : undefined} mobileView={preview ? preview === "mobile" : undefined} />}

      {!layout2 && showVacancy && <VacancySection logoUrl={allowLogo ? settings?.logo_url : null} subdomain={preview ? undefined : subdomain} officeName={officeName} theme={theme} vacancies={vacancies} total={vacancyTotal} hrefFor={hrefFor} phone={callNumber} anchor={anchor} moreHref={preview ? undefined : `${sitesBase}/listings`} wideSubdomain={wideSubdomain} />}

      {showNetwork && <NetworkMapSection officeName={officeName} theme={theme} address={address} mine={vacancies} network={netShown} tiles={{ off: cfg.network_kinds_off, photos: cfg.network_tile_photos, mineCounts: mineKindCounts }} kakaoKey={preview ? undefined : siteKakaoKey(cfg)} hrefFor={hrefFor} pageHref={preview ? "" : sitesBase} />}

      {showArticle && <ArticleSection officeName={officeName} theme={theme} articles={articles} hrefFor={hrefFor} moreHref={preview ? undefined : `${sitesBase}/news`} />}

      {showIntake && (pro ? (
        <IntakeFormSection subdomain={subdomain} theme={theme} cfg={cfg} phone={phone} allowPhoto={allowIntakePhoto} />
      ) : (
        <IntakeCallSection theme={theme} phone={callNumber} />
      ))}

      {/* 연락처 칸은 휴대폰만 — PC 는 바닥줄에 크게 (2026-12-01 사장님) */}
      {showContact && <div className="gs-mobile-only">
      <ContactSection
        officeName={officeName}
        theme={theme}
        phone={phone}
        agentMobile={agentMobile}
        representative={representative}
        intro={introText}
        address={address}
        regNum={companyProfile?.reg_num}
        legalName={legalName}
        snsLinks={member?.sns_links}
        allowSns={allowSns}
      />
      </div>}

      {/* 바닥줄 — 소개 · 연락처 · 매물 · 바로가기 · SNS · 법정 표시 (2026-12-01 사장님: 참고 homepress) */}
      <SiteFooter theme={theme} info={{
        officeName, legalName, logoUrl: allowLogo ? settings?.logo_url : null,
        intro: introText, ceo: companyProfile?.ceo_name, phone, mobile: agentMobile, address, regNum: companyProfile?.reg_num, bizNum: companyProfile?.biz_num,
        snsLinks: member?.sns_links, allowSns, hideBadge: hideFooterBadge,
        kinds: [...new Set(vacancies.map((v: any) => String(v.sub_category || "").trim() || String(v.property_type || "").split("·")[0].trim()).filter(Boolean))] as string[],
        listingsHref: preview ? "#vacancy" : `${sitesBase}/listings`,
        menu: navItems.map((n) => ({ label: n.label, href: navAnchor(n.id).href })),
        onAdmin: goAdmin,
      }} />

      {/* PC 오른쪽 빠른메뉴 — 공실뉴스와 같은 모양 (편집기 미리보기에는 넣지 않는다) */}
      {/* 테마 2는 양쪽 사이드가 빠른메뉴 몫을 한다 — 겹쳐 가리므로 뺀다 */}
      {!preview && !layout2 && <SiteQuickMenu theme={theme} nav={navAnchor} items={navItems} phone={callNumber} />}
      {/* PC 물건 접수는 페이지 이동 없이 창으로 (2026-12-06 사장님) */}
      {!preview && showIntake && <IntakeModalHost subdomain={subdomain} theme={theme} cfg={cfg} phone={callNumber} allowPhoto={allowIntakePhoto} />}

      {/* 첫 화면 팝업 — 공실뉴스부동산(유료)만 · 편집기 미리보기에는 띄우지 않는다 (2026-12-15 사장님) */}
      {!preview && pro && cfg.popup && <SitePopup cfg={cfg.popup} subdomain={subdomain} hrefFor={hrefFor} phone={callNumber} accent={theme.primary} />}

      {preview !== "pc" && (
        <MobileQuickActions
          theme={theme}
          phone={callNumber}
          anchor={anchor}
          preview={Boolean(preview)}
          showIntake={showIntake}
          nav={navAnchor}
          smsNumber={agentMobile || phone}
          kakaoUrl={String(cfg.kakao_chat_url || "").trim()}
          officeName={officeName}
        />
      )}
    </div>
    </PreviewPhoneCtx.Provider>
  );
}
