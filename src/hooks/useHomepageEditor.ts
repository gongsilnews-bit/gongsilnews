"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  getHomepageSettings,
  saveHomepageSettings,
  checkSubdomainAvailable,
  changeHomepageSubdomain,
  uploadHomepageFile,
} from "@/app/actions/homepage";
import {
  heroSlides,
  safeExt,
  shrinkToWebp,
  HERO_DEFAULTS,
  HERO_DEFAULT_SLIDES,
  MAX_HERO_SLIDES,
  type HeroSlide,
} from "@/app/sites/[subdomain]/theme";
import { adminGetMemberDetail } from "@/app/admin/actions";
import { getVacanciesByOwnerId, getNetworkVacancies } from "@/app/actions/vacancy";
import { getMyArticles } from "@/app/actions/article";
import { isPermissionAlive, canUseHomepage, canOpenHomepage } from "@/utils/planCheck";

/** 관리자 상단 바와 편집기가 "사용 중" 저장값을 서로 맞추는 이벤트. detail 은 저장된 is_active */
export const HOMEPAGE_ACTIVE_EVENT = "homepage-active-change";

/**
 * 물건접수홈페이지 주소 공유. 공유창이 있으면 띄우고, 없으면 주소를 복사한다.
 * 사용자가 공유창을 닫으면 "aborted" 를 돌려준다.
 */
export async function shareHomepageUrl(url: string, title: string): Promise<"shared" | "copied" | "aborted"> {
  try {
    if (navigator.share) {
      await navigator.share({ title, text: `${title} 웹페이지`, url });
      return "shared";
    }
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch (shareError) {
    if (shareError instanceof DOMException && shareError.name === "AbortError") return "aborted";
    await navigator.clipboard.writeText(url);
    return "copied";
  }
}

/**
 * 홈페이지(물건접수홈페이지) 편집기의 속.
 *
 * 불러오기·저장·사진 업로드·슬라이드 다루기·주소 변경은 PC 편집기와 폰 편집기가
 * 똑같이 한다. 화면만 다르다. 두 벌로 짜두면 칸을 하나 늘릴 때마다 두 곳을 고쳐야
 * 하고, 한쪽은 반드시 낡는다. 그래서 속은 여기 한 군데에 둔다.
 */
export function useHomepageEditor(memberId: string) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string>("");
  const [shareNotice, setShareNotice] = useState("");
  const [error, setError] = useState("");
  const [member, setMember] = useState<any>(null);
  const [agency, setAgency] = useState<any>(null);
  // 미리보기에도 실제 매물·기사를 넣는다. 빈 화면을 보고 "안 나온다"는 문의가 온다.
  const [vacancies, setVacancies] = useState<any[]>([]);
  // 내 공실 전부 — 테마 2 [THEME] 칸의 테마별 매물 수 (미리보기는 12개만 쓴다, 2026-12-14)
  const [allVacancies, setAllVacancies] = useState<any[]>([]);
  // 공실네트워크 매물 — 미리보기와 [공실네트워크] 칸의 종류별 수 (숨긴 종류도 다 받아 둔다)
  const [networkVacancies, setNetworkVacancies] = useState<any[]>([]);
  const [articles, setArticles] = useState<any[]>([]);

  const [subdomain, setSubdomain] = useState("");
  const [initialSubdomain, setInitialSubdomain] = useState("");
  const [requestingAddress, setRequestingAddress] = useState(false);
  const [addressMessage, setAddressMessage] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [subStatus, setSubStatus] = useState<"idle" | "checking" | "ok" | "taken" | "invalid">("idle");
  const subTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [siteTitle, setSiteTitle] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [companyIntro, setCompanyIntro] = useState("");

  const [intake, setIntake] = useState<Record<string, any>>({
    theme_color: "teal",
    brand_mode: "both",
    logo_size: "medium",
    // 첫 화면은 한 장으로 시작하고 필요하면 최대 세 장까지 늘린다. 빈 칸을 세 개
    // 세워두면 안 쓰는 칸까지 채워야 할 것처럼 보인다.
    // 기본 문구는 여기 적어만 두고 화면에서 되살리지 않는다 — 지우면 그대로 사라진다.
    hero_slides: HERO_DEFAULT_SLIDES.map((x) => ({ ...x })), // 기본 3장 (2026-12-02)
    cta_label: "",
    call_target: "mobile",
    show_seeking: true,
    show_photos: true,
    show_budget: true,
    show_notes: true,
  });

  // 상단 바에서 "사용 중"을 바꿔 저장하면 편집기 스위치도 따라간다
  useEffect(() => {
    const onActive = (e: Event) => setIsActive((e as CustomEvent<boolean>).detail);
    window.addEventListener(HOMEPAGE_ACTIVE_EVENT, onActive);
    return () => window.removeEventListener(HOMEPAGE_ACTIVE_EVENT, onActive);
  }, []);

  // ── 불러오기 ──
  useEffect(() => {
    (async () => {
      const res = await getHomepageSettings(memberId);
      // 한 번이라도 저장했는지 본다. 저장한 적 있으면 빈 칸도 그 사람의 뜻이다.
      const savedPhone = res.success && res.data ? (res.data as any).contact_phone : undefined;
      if (res.success && res.data) {
        const d: any = res.data;
        setSubdomain(d.subdomain || "");
        setInitialSubdomain(d.subdomain || "");
        setIsActive(d.is_active !== false);
        setLogoUrl(d.logo_url || null);
        setSiteTitle(d.site_title || "");
        setContactPhone(d.contact_phone || "");
        setCompanyIntro(d.company_intro || "");
        if (d.intake) {
          // 슬라이드가 생기기 전에 저장한 중개사는 hero_image·hero_title 만 가지고 있다.
          // 그 값을 1번 칸으로 옮겨줘야 편집기에서 지금 쓰는 화면이 그대로 보인다.
          // 글자가 하나도 없는 장은 편집기에서 임시 기본 글자를 채워 둔다 — 미리보기에서 바로 고칠 수 있게 (2026-12-02 사장님)
          //  [저장하기]를 눌러야 홈페이지에 반영된다. 일부러 지운 줄 하나하나는 건드리지 않는다(셋 다 빈 장만)
          const filled = heroSlides(d.intake).map((sl, n) => {
            const def = HERO_DEFAULT_SLIDES[n] || HERO_DEFAULT_SLIDES[0];
            return !sl.title && !sl.highlight && !sl.desc ? { ...sl, title: def.title, highlight: def.highlight, desc: def.desc } : sl;
          });
          // 첫 화면은 무조건 3장 — 모자란 장은 기본 장(드론 영상·매물 사진·배경 없음)으로 채운다 (2026-12-02 사장님)
          //  무료 회원은 화면에 1장만 나가지만 편집기에서는 3장을 다 본다. [저장하기]를 눌러야 반영된다
          while (filled.length < MAX_HERO_SLIDES) filled.push({ ...HERO_DEFAULT_SLIDES[filled.length] });
          setIntake((prev) => ({
            ...prev,
            ...d.intake,
            hero_slides: filled,
          }));
        }
      }
      // 회사 정보는 [정보설정]의 부동산 등록 내용을 그대로 쓴다. 여기서 따로 입력받지 않는다.
      const md = await adminGetMemberDetail(memberId);
      if (md.success) {
        setMember((md as any).member || null);
        setAgency((md as any).agency || null);
        // 대표 전화를 아직 안 정했으면 부동산 정보의 번호를 기본값으로 쓴다
        const ag: any = (md as any).agency;
        if (ag) {
          // 아직 정한 적 없을 때만 부동산 정보에서 가져온다. 지운 칸은 지운 채로 둔다.
          if (savedPhone == null) setContactPhone((prev) => prev || ag.phone || ag.cell || "");
          // 휴대폰도 처음에는 부동산 정보에서 가져온다. 한 번이라도 저장했으면 그 값을 둔다.
          setIntake((prev) => ({
            ...prev,
            contact_mobile: prev.contact_mobile ?? (ag.cell || ""),
          }));
        }
      }

      const [vacRes, artRes, netRes] = await Promise.all([
        getVacanciesByOwnerId(memberId, { includeHomepageOnly: true }), // 내 홈페이지 전용 공실도 (2026-11-04)
        getMyArticles(memberId),
        getNetworkVacancies(memberId, 500, { allKinds: true }),
      ]);
      if (netRes.success) setNetworkVacancies(netRes.data as any[]);
      if (vacRes.success && vacRes.data) { setVacancies((vacRes.data as any[]).slice(0, 12)); setAllVacancies(vacRes.data as any[]); }
      if (artRes.success && artRes.data) {
        setArticles((artRes.data as any[]).filter((a: any) => a.status === "APPROVED").slice(0, 4));
      }

      setLoading(false);
    })();
  }, [memberId]);

  // ── 서브도메인 중복 검사 (타이핑 멈추면) ──
  const onSubdomainChange = (v: string) => {
    const next = v.toLowerCase().replace(/[^a-z0-9-]/g, "");
    setSubdomain(next);
    setAddressMessage("");
    if (subTimer.current) clearTimeout(subTimer.current);
    if (next === initialSubdomain) return setSubStatus("idle");
    if (!next) return setSubStatus("idle");
    if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(next) || next.length < 2 || next.length > 30) {
      return setSubStatus("invalid");
    }
    setSubStatus("checking");
    subTimer.current = setTimeout(async () => {
      const res = await checkSubdomainAvailable(next, memberId);
      setSubStatus(res.success && (res as any).available ? "ok" : "taken");
    }, 450);
  };

  const handleAddressChange = async () => {
    setError("");
    setAddressMessage("");
    if (subStatus !== "ok") return;
    setRequestingAddress(true);
    const res = await changeHomepageSubdomain(memberId, subdomain);
    setRequestingAddress(false);
    if (!res.success) return setError(res.error || "주소 변경에 실패했습니다.");
    setInitialSubdomain(subdomain);
    setSubStatus("idle");
    setAddressMessage("홈페이지 주소가 변경되었습니다.");
  };

  const onLogoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    if (file.size > 2 * 1024 * 1024) {
      setError("로고 파일은 2MB 이하만 업로드할 수 있습니다.");
      return;
    }
    // 로고는 작게 쓰이므로 512px 로 줄이되 화질은 높게 잡는다. SVG 는 원본 그대로 올린다.
    const shrunk = await shrinkToWebp(file, 512, 0.92);
    const ext = shrunk.type === "image/webp" ? "webp" : safeExt(file);
    const fd = new FormData();
    fd.append("file", shrunk);
    fd.append("path", `logo/${memberId}_${Date.now()}.${ext}`);
    const up = await uploadHomepageFile(fd);
    if (up.success) setLogoUrl((up as any).url);
    else setError((up as any).error || "로고 업로드에 실패했습니다.");
  };

  /*
   * 이 회원이 쓸 수 있는 첫 화면 장수. 무료는 1장, 유료는 3장이다.
   * 요금제가 끝나면 1장으로 돌아오지만 저장된 2·3번 장은 지우지 않는다 —
   * 재결제하면 그대로 다시 보인다.
   */
  /*
   * 무료·Pro (2026-10-30 사장님) — 서류 승인된 공실뉴스부동산은 무료 홈페이지가 열린다(open).
   * 집주인 접수·색상·로고·첫 화면 여러 장은 Pro 부터(pro). 공개 화면(SiteClient)과 같은 판정.
   */
  const pro = canUseHomepage(member, member?.can_homepage);
  const open = canOpenHomepage(member, member?.can_homepage, agency?.status);

  const maxSlides = Math.max(
    1,
    Math.min(MAX_HERO_SLIDES, (pro && isPermissionAlive(member, true) ? member?.max_hero_slides : 1) || 1)
  );

  /* 요금제가 여는 편집 기능. 잠긴 것은 입력칸 대신 안내를 보여준다. */
  const allowLogo = pro && isPermissionAlive(member, member?.can_site_logo);
  const allowHeroVideo = pro && isPermissionAlive(member, member?.can_hero_video);

  const slides: HeroSlide[] = Array.isArray(intake.hero_slides) && intake.hero_slides.length
    ? intake.hero_slides.slice(0, maxSlides)
    : [{}];

  const editSlides = (fn: (list: HeroSlide[]) => HeroSlide[]) => {
    setIntake((prev) => {
      const saved: HeroSlide[] = Array.isArray(prev.hero_slides) && prev.hero_slides.length
        ? [...prev.hero_slides]
        : [{}];
      // 쓸 수 있는 앞쪽만 고치고, 권한 밖의 뒷장은 저장된 대로 붙여 되돌려 놓는다
      const editable = saved.slice(0, maxSlides);
      const locked = saved.slice(maxSlides, MAX_HERO_SLIDES);
      return { ...prev, hero_slides: [...fn(editable).slice(0, maxSlides), ...locked] };
    });
  };

  const setSlide = (i: number, patch: Partial<HeroSlide>) => {
    editSlides((list) => {
      while (list.length <= i) list.push({});
      list[i] = { ...list[i], ...patch };
      return list;
    });
  };

  /** 버튼은 장 안에 들어있다. 장마다 다른 곳으로 보낼 수 있어야 한다 */
  const setCta = (i: number, patch: Partial<NonNullable<HeroSlide["cta"]>>) => {
    editSlides((list) => {
      while (list.length <= i) list.push({});
      list[i] = { ...list[i], cta: { ...(list[i].cta || {}), ...patch } };
      return list;
    });
  };

  // 새 장은 기본 글자·버튼을 넣어 둔다 — 비어 있으면 미리보기에 고칠 글자가 없다 (2026-12-02 사장님)
  const addSlide = () => editSlides((list) => [...list, { ...(HERO_DEFAULT_SLIDES[list.length] || HERO_DEFAULT_SLIDES[0]) }]);
  const removeSlide = (i: number) => editSlides((list) => list.filter((_, n) => n !== i));

  const onSlidePhoto = async (i: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await onSlideFile(i, file);
  };

  /** 첫 화면 사진 한 장 올리기 — PC 에서 고른 것도, 오픈자료(공실뉴스 사진·Pixabay·드론 장면)에서 고른 것도 여기로 */
  const onSlideFile = async (i: number, file: File) => {
    setError("");
    // 첫 화면은 화면을 가득 채우는 자리다. 폰으로 찍은 4~8MB 사진을 그대로 올리면
    // 방문자가 그걸 다 받고 나서야 문구가 보인다. 긴 변 1280px WebP 로 줄여 보낸다.
    const shrunk = await shrinkToWebp(file);
    const fd = new FormData();
    fd.append("file", shrunk);
    fd.append("path", `hero/${memberId}_${i}_${Date.now()}.webp`);
    const up = await uploadHomepageFile(fd);
    if (up.success) setSlide(i, { image: (up as any).url, video: "" });
    else setError((up as any).error || "사진 업로드에 실패했습니다.");
  };

  /** 사진 한 장 올리고 주소 돌려주기 — 공실네트워크 종류 타일 등 */
  const uploadImage = async (file: File, folder: string): Promise<string | null> => {
    setError("");
    const shrunk = await shrinkToWebp(file);
    const fd = new FormData();
    fd.append("file", shrunk);
    fd.append("path", `${folder}/${memberId}_${Date.now()}.webp`);
    const up = await uploadHomepageFile(fd);
    if (up.success) return (up as any).url;
    setError((up as any).error || "사진 업로드에 실패했습니다.");
    return null;
  };

  const handleSave = async () => {
    setError("");
    if (!subdomain) return setError("주소(서브도메인)를 입력해 주세요.");
    if (subStatus === "taken") return setError("이미 사용 중인 주소입니다.");
    if (subStatus === "invalid") return setError("주소는 영문 소문자·숫자·하이픈으로 2~30자입니다.");

    setSaving(true);
    const res = await saveHomepageSettings(memberId, {
      subdomain,
      theme_name: "intake",
      logo_url: logoUrl,
      site_title: siteTitle,
      contact_phone: contactPhone,
      company_intro: companyIntro,
      is_active: isActive,
      intake,
    });
    setSaving(false);
    if (!res.success) return setError(res.error || "저장에 실패했습니다.");
    window.dispatchEvent(new CustomEvent(HOMEPAGE_ACTIVE_EVENT, { detail: isActive }));
    setSavedAt(new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }));
  };

  const liveSubdomain = initialSubdomain || subdomain;
  const liveUrl = liveSubdomain ? `https://${liveSubdomain}.gongsilnews.com` : "";

  const handleShare = async () => {
    if (!liveUrl) return;
    setShareNotice("");
    try {
      const result = await shareHomepageUrl(liveUrl, siteTitle || "공실홈페이지");
      if (result === "aborted") return;
      setShareNotice(result === "shared" ? "공유 완료" : "주소 복사됨");
      window.setTimeout(() => setShareNotice(""), 2000);
    } catch {
      setError("공유하지 못했습니다. URL 바로가기를 길게 눌러 주소를 복사해 주세요.");
    }
  };

  // 미리보기에 넘길 값. 저장 전에도 편집 중인 값이 그대로 보인다.
  const previewSettings = {
    site_title: siteTitle,
    logo_url: logoUrl,
    contact_phone: contactPhone,
    company_intro: companyIntro,
    intake,
  };

  return {
    loading,
    saving,
    savedAt,
    shareNotice,
    error,
    setError,
    member,
    agency,
    vacancies,
    allVacancies,
    networkVacancies,
    articles,
    subdomain,
    initialSubdomain,
    onSubdomainChange,
    subStatus,
    requestingAddress,
    addressMessage,
    handleAddressChange,
    isActive,
    setIsActive,
    logoUrl,
    setLogoUrl,
    onLogoPick,
    siteTitle,
    setSiteTitle,
    contactPhone,
    setContactPhone,
    companyIntro,
    setCompanyIntro,
    intake,
    setIntake,
    slides,
    maxSlides,
    pro,
    open,
    allowLogo,
    allowHeroVideo,
    setSlide,
    setCta,
    addSlide,
    removeSlide,
    onSlidePhoto,
    onSlideFile,
    uploadImage,
    handleSave,
    handleShare,
    previewSettings,
    liveSubdomain,
    liveUrl,
  };
}
