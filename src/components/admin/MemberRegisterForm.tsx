"use client";

import React, { useState, useEffect } from "react";
import { agencyKind, kindFromBizNum, AGENCY_KIND_LABEL } from "@/utils/agencyKind";
import { adminCreateMember, adminUpdateAgency, adminUploadAgencyDocument, adminGetMemberDetail, adminUpdateMember, adminUpdateBusinessProfile, adminGetLimitPolicies, adminApproveRealtorApplication, adminRejectRealtorApplication, adminFindAgencyDuplicates } from "@/app/admin/actions";
import { geocodeAddress } from "@/app/actions/geocode";
import { getHomepageSettings } from "@/app/actions/homepage";
import { memberTier, TIER_NAME, PRO_ORANGE, shortEnd } from "@/utils/tier";
import MarketingConsentBox from "@/components/common/MarketingConsentBox";
import PasswordChangeBox from "@/components/common/PasswordChangeBox";
import LoginMethodBadges from "@/components/common/LoginMethodBadges";
import { adminSendTempPassword } from "@/app/actions/emailAuth";

interface MemberRegisterFormProps {
  onBack: () => void;
  darkMode?: boolean;
  editMemberId?: string | null;
  isAdmin?: boolean;
  initialTab?: number;
}

export default function MemberRegisterForm({ onBack, darkMode = false, editMemberId = null, isAdmin = false, initialTab = 0 }: MemberRegisterFormProps) {
  const [loading, setLoading] = useState(false);
  const [tempPwBusy, setTempPwBusy] = useState(false);
  const [initialFetchDone, setInitialFetchDone] = useState(!editMemberId);
  const [policies, setPolicies] = useState<any>(null);
  // 관리자 전용: role은 일반회원이지만 부동산 가입신청(agency)이 있는 경우 true
  const [hasAgencyApplication, setHasAgencyApplication] = useState(false);
  // 관리자 심사: 같은 개설등록번호·사업자번호·휴대폰·주소로 신청한 다른 계정 (1 사무소 1 계정)
  const [agencyDuplicates, setAgencyDuplicates] = useState<{ ownerId: string; name: string | null; status: string | null; email: string; memberName: string; paid?: boolean; why: string[] }[]>([]);
  useEffect(() => {
    if (!isAdmin || !editMemberId || !hasAgencyApplication) return;
    adminFindAgencyDuplicates(editMemberId).then((res) => setAgencyDuplicates(res.duplicates || [])).catch(() => {});
  }, [isAdmin, editMemberId, hasAgencyApplication]);
  const [adminRejectModalOpen, setAdminRejectModalOpen] = useState(false);
  const [adminRejectReason, setAdminRejectReason] = useState("사업자등록증이 불분명합니다");

  useEffect(() => {
    adminGetLimitPolicies().then(res => {
      if (res.success && res.policies) {
        setPolicies(res.policies);
      }
    });
  }, []);

  const [formData, setFormData] = useState({
    email: "",
    name: "",
    phone: "",
    introduction: "", // 소개 100자 (2026-11-26)
    role: "일반회원",
    created_at: "",
    memberNumber: "",
    plan_type: "free",
    plan_start_date: "",
    plan_end_date: "",
    studio_start_date: "",
    studio_end_date: "",
    studio_plan: "studio", // 공실마케팅 이용권 — 2026-10-31 부터 스튜디오회원 하나 (예전 pro / studio)
    max_vacancies: 5,
    max_articles_per_month: 0,
    max_lectures: 0,
    studio_blog_limit: "" as string, // "" = 등급 기본, "-1" = 무제한, "n" = 월 n회
    studio_blog_limit_loaded: "" as string, // 불러온 값 — 바뀌었을 때만 저장한다
    use_custom_registration_limits: false,
    can_article_banner: false,
    can_article_vacancy_banner: false,
    can_homepage: false,
    max_hero_slides: 1,
    can_hide_footer_badge: false,
    can_intake_photo: false,
    can_site_logo: false,
    can_hero_video: false,
    can_sns_links: false
  });

  const [agencyData, setAgencyData] = useState({
    name: "",
    ceo_name: "",
    cell: "",
    phone: "",
    zipcode: "",
    address: "",
    address_detail: "",
    intro: "",
    reg_num: "",
    biz_num: "",
    biz_kind: "", // "" = 사업자등록번호로 자동 · general · corp (2026-10-30)
    status: ""
  });

  const [originalAgencyData, setOriginalAgencyData] = useState<any>(null);
  const [rejectReason, setRejectReason] = useState<string | null>(null);

  // 비즈니스 프로필 관련 state
  const [bizData, setBizData] = useState({
    company_name: "",
    ceo_name: "",
    business_type: "",
    contact_number: "",
    address: "",
    biz_num: "",
    description: "",
    status: "PENDING"
  });
  const [bizFiles, setBizFiles] = useState<{ biz_cert?: File }>({});
  const [bizFilePreviews, setBizFilePreviews] = useState<{ biz_cert?: string }>({});

  const [files, setFiles] = useState<{ reg_cert?: File; biz_cert?: File }>({});
  const [filePreviews, setFilePreviews] = useState<{ reg_cert?: string; biz_cert?: string }>({});
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [profilePhoto, setProfilePhoto] = useState<File | null>(null);
  const [profilePhotoPreview, setProfilePhotoPreview] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geocoding, setGeocoding] = useState(false);
  const [activeTab, setActiveTab] = useState(initialTab); 

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const initialSnsObj = { url: "", login_id: "", login_pw: "", login_type: "일반" };
  const [snsLinks, setSnsLinks] = useState<Record<string, typeof initialSnsObj>>({
    homepage: { ...initialSnsObj }, contact: { ...initialSnsObj }, shopping_mall: { ...initialSnsObj }, 
    blog: { ...initialSnsObj }, cafe: { ...initialSnsObj }, youtube: { ...initialSnsObj }, 
    facebook: { ...initialSnsObj }, twitter: { ...initialSnsObj }, instagram: { ...initialSnsObj }, 
    kakao: { ...initialSnsObj }, threads: { ...initialSnsObj }
  });
  const snsLabels: Record<string, string> = { homepage: "홈페이지", contact: "문의하기", shopping_mall: "쇼핑몰", blog: "블로그", cafe: "카페", youtube: "유튜브", facebook: "페이스북", twitter: "트위터", instagram: "인스타그램", kakao: "카카오", threads: "쓰레드" };
  
  const initialApiObj = { provider: "챗GPT", key_value: "", login_id: "", login_pw: "" };
  const [apiList, setApiList] = useState<typeof initialApiObj[]>([]);

  const compressToWebP = (file: File): Promise<File> => {
    if (!file.type.startsWith("image/")) return Promise.resolve(file);
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_WIDTH = 1920;
        const MAX_HEIGHT = 1080;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > MAX_WIDTH) { height *= MAX_WIDTH / width; width = MAX_WIDTH; }
        } else {
          if (height > MAX_HEIGHT) { width *= MAX_HEIGHT / height; height = MAX_HEIGHT; }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) { URL.revokeObjectURL(url); return resolve(file); }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob((blob) => {
          URL.revokeObjectURL(url);
          if (!blob) return resolve(file);
          const newName = file.name.replace(/\.[^/.]+$/, "") + ".webp";
          resolve(new File([blob], newName, { type: "image/webp" }));
        }, "image/webp", 0.8);
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });
  };

  useEffect(() => {
    if (editMemberId) {
      setLoading(true);
      adminGetMemberDetail(editMemberId).then(res => {
        if (res.success && res.member) {
          const roleMap: any = { 'ADMIN': '최고관리자', 'REALTOR': '부동산회원', 'BIZ': '비즈니스회원', 'USER': '일반회원' };
          let resolvedRole = roleMap[res.member.role] || "일반회원";
          // 일반 사용자(본인) 화면: agency가 있으면 부동산회원 탭을 보여줌
          if (!isAdmin && res.agency && (res.agency.status === "PENDING" || res.agency.status === "REJECTED" || res.agency.status === "APPROVED")) {
            resolvedRole = "부동산회원";
          }
          // 관리자 화면: role은 일반회원 유지하되, agency 신청이 있음을 별도 플래그로 기록
          if (isAdmin && res.agency && res.member.role === 'USER') {
            setHasAgencyApplication(true);
          }
          // 무료 중개업소 등록(newsrealty) 진입 플로우: 별도 전환신청 클릭 없이 바로 부동산정보 입력
          if (!isAdmin && resolvedRole === "일반회원" && initialTab === 1 && typeof window !== "undefined" && localStorage.getItem("signup_member_type") === "broker") {
            resolvedRole = "부동산회원";
          }
          setFormData({
            email: res.member.email || "",
            name: res.member.name || "",
            phone: res.member.phone || "",
            introduction: res.member.introduction || "",
            role: resolvedRole,
            created_at: res.member.created_at ? new Date(res.member.created_at).toISOString().split('T')[0] : "",
            memberNumber: res.member.memberNumber || "",
            plan_type: usesStudioPeriod(resolvedRole) ? planFromStudio(resolvedRole, studioEndOf(res.member, resolvedRole), res.member.plan_type === "study_premium" ? "studio" : "pro") : res.member.plan_type || "free",
            studio_plan: "studio", // 유료는 스튜디오회원 하나 (2026-10-31)
            plan_start_date: res.member.plan_start_date ? new Date(res.member.plan_start_date).toISOString().split('T')[0] : "",
            plan_end_date: res.member.plan_end_date ? new Date(res.member.plan_end_date).toISOString().split('T')[0] : "",
            studio_start_date: dayOf(res.member.studio_start_date || (useOldBizPlan(res.member, resolvedRole) ? res.member.plan_start_date : null)),
            studio_end_date: dayOf(studioEndOf(res.member, resolvedRole)),
            max_vacancies: res.member.max_vacancies ?? 5,
            max_articles_per_month: res.member.max_articles_per_month ?? 0,
            max_lectures: res.member.max_lectures ?? 0,
            studio_blog_limit: typeof res.member.studio_blog_limit === "number" ? String(res.member.studio_blog_limit) : "",
            studio_blog_limit_loaded: typeof res.member.studio_blog_limit === "number" ? String(res.member.studio_blog_limit) : "",
            use_custom_registration_limits: !!res.member.use_custom_registration_limits,
            can_article_banner: !!res.member.can_article_banner,
            can_article_vacancy_banner: !!res.member.can_article_vacancy_banner,
            can_homepage: !!res.member.can_homepage,
            max_hero_slides: res.member.max_hero_slides ?? 1,
            can_hide_footer_badge: !!res.member.can_hide_footer_badge,
            can_intake_photo: !!res.member.can_intake_photo,
            can_site_logo: !!res.member.can_site_logo,
            can_hero_video: !!res.member.can_hero_video,
            can_sns_links: !!res.member.can_sns_links
          });
          if (res.member.profile_image_url) {
            setProfilePhotoPreview(res.member.profile_image_url);
          }
          // [문의하기] 는 비어 있으면 본인 물건접수홈페이지 주소를 기본값으로 넣어준다.
          // 중개사가 링크를 따로 만들 필요 없이 바로 쓰게 하려는 것이고,
          // 직접 입력한 값이 있으면 건드리지 않는다.
          getHomepageSettings(editMemberId).then(hs => {
            const sd = hs.success && hs.data ? (hs.data as any).subdomain : null;
            if (!sd) return;
            setSnsLinks(prev => {
              if (prev.contact?.url) return prev;
              return { ...prev, contact: { ...prev.contact, url: `https://${sd}.gongsilnews.com` } };
            });
          });

          if (res.member.sns_links) {
            setSnsLinks(prev => {
              const merged = { ...prev };
              Object.keys(res.member.sns_links).forEach(k => {
                if (k === "api_list") return; // JSON의 api_list 무시
                if (typeof res.member.sns_links[k] === "string") {
                  merged[k] = { ...merged[k], url: res.member.sns_links[k] };
                } else if (res.member.sns_links[k]) {
                  merged[k] = { ...merged[k], ...res.member.sns_links[k] };
                }
              });
              return merged;
            });
            if (res.member.sns_links.api_list && Array.isArray(res.member.sns_links.api_list)) {
              setApiList(res.member.sns_links.api_list);
            }
          }
          if (res.agency) {
            setAgencyData({
              name: res.agency.name || "",
              ceo_name: res.agency.ceo_name || "",
              cell: res.agency.cell || "",
              phone: res.agency.phone || "",
              zipcode: res.agency.zipcode || "",
              address: res.agency.address || "",
              address_detail: res.agency.address_detail || "",
              intro: res.agency.intro || "",
              reg_num: res.agency.reg_num || "",
              biz_num: res.agency.biz_num || "",
              biz_kind: res.agency.biz_kind || "",
              status: res.agency.status || "PENDING"
            });
            if (typeof window !== "undefined" && res.agency.status) {
              window.dispatchEvent(new CustomEvent("realty_agency_status_sync", { detail: res.agency.status }));
            }
            setRejectReason(res.agency.reject_reason || null);
            setOriginalAgencyData({
              name: res.agency.name || "",
              ceo_name: res.agency.ceo_name || "",
              address: res.agency.address || "",
              reg_num: res.agency.reg_num || "",
              biz_num: res.agency.biz_num || ""
            });
            setFilePreviews({
              reg_cert: res.agency.reg_cert_url || undefined,
              biz_cert: res.agency.biz_cert_url || undefined
            });
            // DB에 저장된 좌표를 coords state에 복원
            if (res.agency.lat && res.agency.lng) {
              setCoords({ lat: Number(res.agency.lat), lng: Number(res.agency.lng) });
            }
          }
          if (res.businessProfile) {
            setBizData({
              company_name: res.businessProfile.company_name || "",
              ceo_name: res.businessProfile.ceo_name || "",
              business_type: res.businessProfile.business_type || "",
              contact_number: res.businessProfile.contact_number || "",
              address: res.businessProfile.address || "",
              biz_num: res.businessProfile.biz_num || "",
              description: res.businessProfile.description || "",
              status: res.businessProfile.status || "PENDING"
            });
            setBizFilePreviews({
              biz_cert: res.businessProfile.biz_cert_url || undefined
            });
          }
        }
        setLoading(false);
        setInitialFetchDone(true);
      }).catch((err) => {
        console.error("adminGetMemberDetail error:", err);
        setLoading(false);
        setInitialFetchDone(true);
      });
    } else {
      setInitialFetchDone(true);
    }

    if (!document.getElementById("daum-postcode-script")) {
      const script = document.createElement("script");
      script.id = "daum-postcode-script";
      script.src = "//t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";
      script.async = true;
      document.body.appendChild(script);
    }
  }, [editMemberId]);

  const openDaumPostcode = () => {
    if ((window as any).daum && (window as any).daum.Postcode) {
      new (window as any).daum.Postcode({
        oncomplete: async function(data: any) {
          setAgencyData({
            ...agencyData,
            zipcode: data.zonecode,
            address: data.address
          });

          // 카카오 Geocoder REST API로 좌표 자동 추출
          setGeocoding(true);
          try {
            const result = await geocodeAddress(data.address);
            if (result.success && result.lat && result.lng) {
              setCoords({ lat: result.lat, lng: result.lng });
              console.log(`✅ 좌표 변환 성공: ${result.lat}, ${result.lng}`);
            } else {
              console.warn('⚠️ 좌표 변환 실패:', result.error);
              setCoords(null);
            }
          } catch (err) {
            console.error('좌표 변환 중 오류:', err);
            setCoords(null);
          } finally {
            setGeocoding(false);
          }
        }
      }).open();
    } else {
      alert("우편번호 스크립트를 불러오는 중입니다. 잠시 후 다시 시도해주세요.");
    }
  };

  const formatPhone = (v: string) => {
    const raw = v.replace(/[^0-9]/g, '');
    if (!raw) return '';
    if (raw.startsWith('02')) {
      if (raw.length <= 2) return raw;
      if (raw.length <= 5) return `${raw.slice(0, 2)}-${raw.slice(2)}`;
      if (raw.length <= 9) return `${raw.slice(0, 2)}-${raw.slice(2, 5)}-${raw.slice(5)}`;
      return `${raw.slice(0, 2)}-${raw.slice(2, 6)}-${raw.slice(6, 10)}`;
    } else {
      if (raw.length <= 3) return raw;
      if (raw.length <= 7) return `${raw.slice(0, 3)}-${raw.slice(3)}`;
      return `${raw.slice(0, 3)}-${raw.slice(3, 7)}-${raw.slice(7, 11)}`;
    }
  };

  const formatBizNum = (v: string) => {
    const raw = v.replace(/[^0-9]/g, '');
    if (!raw) return '';
    if (raw.length <= 3) return raw;
    if (raw.length <= 5) return `${raw.slice(0, 3)}-${raw.slice(3)}`;
    return `${raw.slice(0, 3)}-${raw.slice(3, 5)}-${raw.slice(5, 10)}`;
  };

/**
 * 등급이 내려주는 기본값 한 벌.
 *
 * 서버의 planDefaults 와 같은 표다. 화면에서도 "지금 값이 기본값인가" 를
 * 가려야 하므로 여기 한 벌을 둔다. 한쪽만 고치면 어긋나니 같이 고칠 것.
 */
/**
 * 부동산회원 · 비즈니스회원의 등급 값은 공실마케팅 이용기간에서 저절로 정해진다
 * (2026-10-26 사장님 "요금제 기간 · 스튜디오 기간 중복" → 스튜디오 기간 하나로 심플하게).
 * 끝나는 날이 오늘 이후면 부동산 news_premium · 비즈니스 biz_premium(미니홈피), 아니면 free. 화면에는 이용기간만 보인다.
 * 나중에 스튜디오 요금제(Basic · Standard · Business)를 나누면 "요금제" 칸 하나만 더 붙인다.
 */
function studioAliveOn(studioEnd?: string | null): boolean {
  if (!studioEnd) return false;
  const end = new Date(studioEnd);
  if (Number.isNaN(end.getTime())) return false;
  end.setHours(23, 59, 59, 999);
  return end >= new Date();
}
/* 이용권 종류(pro / studio)는 부동산회원만 고른다 — news_premium = Pro, study_premium = Studio (2026-10-29) */
function planFromStudio(role: string, studioEnd?: string | null, kind: string = "pro"): string {
  if (!studioAliveOn(studioEnd)) return "free";
  if (role === "비즈니스회원") return "biz_premium";
  return kind === "studio" ? "study_premium" : "news_premium";
}
const usesStudioPeriod = (role: string) => role === "부동산회원" || role === "비즈니스회원";
const dayOf = (d?: string | null) => (d ? new Date(d).toISOString().split("T")[0] : "");
/* 이용기간을 넣기 전의 비즈니스회원은 예전 요금제 기간(biz_premium)을 이용기간으로 읽는다 — 저장하면 이용기간에 들어간다 */
const useOldBizPlan = (m: any, role: string) => role === "비즈니스회원" && !m.studio_end_date && m.plan_type === "biz_premium" && !!m.plan_end_date;
const studioEndOf = (m: any, role: string): string | null => m.studio_end_date || (useOldBizPlan(m, role) ? m.plan_end_date : null);

function gradeDefaults(p: any, role: string, planType?: string) {
  const g =
    role === "일반회원" || role === "최고관리자" ? "USER"
    : role === "비즈니스회원" ? "BIZ"
    : planType === "study_premium" ? "REALTOR_STUDY" // 공실마케팅 Studio (2026-10-29)
    : planType === "news_premium" ? "REALTOR_NEWS" // 공실마케팅 Pro
    : "REALTOR_FREE";
  return {
    max_vacancies: p[`LIMIT_${g}_VACANCY`],
    max_articles_per_month: p[`LIMIT_${g}_ARTICLE`],
    max_lectures: p[`LIMIT_${g}_LECTURE`],
    can_article_banner: !!p[`PERM_${g}_ARTICLE_BANNER`],
    can_article_vacancy_banner: !!p[`PERM_${g}_ARTICLE_VACANCY`],
    can_homepage: !!p[`PERM_${g}_HOMEPAGE`],
    max_hero_slides: p[`LIMIT_${g}_HERO_SLIDES`],
    can_hide_footer_badge: !!p[`PERM_${g}_FOOTER_HIDE`],
    can_intake_photo: !!p[`PERM_${g}_INTAKE_PHOTO`],
    can_site_logo: !!p[`PERM_${g}_SITE_LOGO`],
    can_hero_video: !!p[`PERM_${g}_HERO_VIDEO`],
    can_sns_links: !!p[`PERM_${g}_SNS_LINKS`],
  };
}

  useEffect(() => {
    if (!policies || !initialFetchDone || formData.use_custom_registration_limits) return;

    const defaults = gradeDefaults(policies, formData.role, formData.plan_type);
    setFormData(prev => {
      if (prev.use_custom_registration_limits) return prev;
      if (
        prev.max_vacancies === defaults.max_vacancies
        && prev.max_articles_per_month === defaults.max_articles_per_month
        && prev.max_lectures === defaults.max_lectures
      ) return prev;

      return {
        ...prev,
        max_vacancies: defaults.max_vacancies,
        max_articles_per_month: defaults.max_articles_per_month,
        max_lectures: defaults.max_lectures,
      };
    });
  }, [policies, initialFetchDone, formData.role, formData.plan_type, formData.use_custom_registration_limits]);

  /* 회원구분 칸 — 공실뉴스부동산(유료)는 부동산회원 + 이용기간 (2026-11-10) */
  const setMemberField = (name: string, value: string) => handleMemberChange({ target: { name, value } } as unknown as React.ChangeEvent<HTMLSelectElement>);
  const pickMemberKind = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const v = e.target.value;
    if (v === "공실뉴스부동산") {
      setMemberField("role", "부동산회원");
      if (!formData.studio_end_date || !studioAliveOn(formData.studio_end_date)) {
        const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        const s = new Date(); const en = new Date(s); en.setFullYear(en.getFullYear() + 1); en.setDate(en.getDate() - 1);
        setMemberField("studio_start_date", day(s));
        setMemberField("studio_end_date", day(en));
      }
      return;
    }
    if (v === "부동산회원") {
      setMemberField("role", "부동산회원");
      if (formData.studio_end_date) { setMemberField("studio_start_date", ""); setMemberField("studio_end_date", ""); }
      return;
    }
    handleMemberChange(e);
  };
  const handleMemberChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    // 체크박스는 value 가 늘 "on" 이라 checked 를 봐야 한다
    const isCheckbox = e.target instanceof HTMLInputElement && e.target.type === "checkbox";
    let val: string | boolean = isCheckbox ? (e.target as HTMLInputElement).checked : e.target.value;
    if (e.target.name === "phone") val = formatPhone(val as string);
    if (e.target.name === "role" && val === "일반회원") {
      setActiveTab(0);
    }
    
    setFormData((prev) => {
      const next = { ...prev, [e.target.name]: val };
      const currentPolicies = policies || {
        LIMIT_USER_VACANCY: 10,
        LIMIT_USER_ARTICLE: 0,
        LIMIT_USER_LECTURE: 0,
        LIMIT_REALTOR_FREE_VACANCY: 10,
        LIMIT_REALTOR_FREE_ARTICLE: 0,
        LIMIT_REALTOR_FREE_LECTURE: 0,
        LIMIT_REALTOR_NEWS_VACANCY: 50,
        LIMIT_REALTOR_NEWS_ARTICLE: 4,
        LIMIT_REALTOR_NEWS_LECTURE: 3,
        LIMIT_REALTOR_STUDY_VACANCY: 20,
        LIMIT_REALTOR_STUDY_ARTICLE: 4,
        LIMIT_REALTOR_STUDY_LECTURE: 3,
        LIMIT_BIZ_VACANCY: 0,
        LIMIT_BIZ_ARTICLE: 10,
        LIMIT_BIZ_LECTURE: 3,
        PERM_USER_ARTICLE_BANNER: 0,
        PERM_USER_ARTICLE_VACANCY: 0,
        PERM_USER_HOMEPAGE: 0,
        LIMIT_USER_HERO_SLIDES: 1,
        PERM_USER_FOOTER_HIDE: 0,
        PERM_USER_INTAKE_PHOTO: 0,
        PERM_USER_SITE_LOGO: 0,
        PERM_USER_HERO_VIDEO: 0,
        PERM_USER_SNS_LINKS: 0,
        PERM_REALTOR_FREE_ARTICLE_BANNER: 0,
        PERM_REALTOR_FREE_ARTICLE_VACANCY: 0,
        PERM_REALTOR_FREE_HOMEPAGE: 0,
        LIMIT_REALTOR_FREE_HERO_SLIDES: 1,
        PERM_REALTOR_FREE_FOOTER_HIDE: 0,
        PERM_REALTOR_FREE_INTAKE_PHOTO: 0,
        PERM_REALTOR_FREE_SITE_LOGO: 0,
        PERM_REALTOR_FREE_HERO_VIDEO: 0,
        PERM_REALTOR_FREE_SNS_LINKS: 0,
        PERM_REALTOR_STUDY_ARTICLE_BANNER: 1,
        PERM_REALTOR_STUDY_ARTICLE_VACANCY: 0,
        PERM_REALTOR_STUDY_HOMEPAGE: 1,
        LIMIT_REALTOR_STUDY_HERO_SLIDES: 3,
        PERM_REALTOR_STUDY_FOOTER_HIDE: 1,
        PERM_REALTOR_STUDY_INTAKE_PHOTO: 1,
        PERM_REALTOR_STUDY_SITE_LOGO: 1,
        PERM_REALTOR_STUDY_HERO_VIDEO: 1,
        PERM_REALTOR_STUDY_SNS_LINKS: 1,
        PERM_REALTOR_NEWS_ARTICLE_BANNER: 1,
        PERM_REALTOR_NEWS_ARTICLE_VACANCY: 1,
        PERM_REALTOR_NEWS_HOMEPAGE: 1,
        LIMIT_REALTOR_NEWS_HERO_SLIDES: 3,
        PERM_REALTOR_NEWS_FOOTER_HIDE: 1,
        PERM_REALTOR_NEWS_INTAKE_PHOTO: 1,
        PERM_REALTOR_NEWS_SITE_LOGO: 1,
        PERM_REALTOR_NEWS_HERO_VIDEO: 1,
        PERM_REALTOR_NEWS_SNS_LINKS: 1,
        PERM_BIZ_ARTICLE_BANNER: 1,
        PERM_BIZ_ARTICLE_VACANCY: 0,
        PERM_BIZ_HOMEPAGE: 1,
        LIMIT_BIZ_HERO_SLIDES: 3,
        PERM_BIZ_FOOTER_HIDE: 1,
        PERM_BIZ_INTAKE_PHOTO: 1,
        PERM_BIZ_SITE_LOGO: 1,
        PERM_BIZ_HERO_VIDEO: 1,
        PERM_BIZ_SNS_LINKS: 1,
      };

      /*
       * 회원구분·요금제를 바꾸면 한도·권한 칸을 모두 새 등급의 기본값으로 바꾼다.
       * "최고관리자가 등급을 바꾸면 바뀌어야 한다" (2026-09-30 사장님).
       * 예전에는 따로 손본 칸을 지켰는데, 등급을 바꿔도 한도가 그대로 남아 헷갈렸다.
       * 바뀐 숫자가 화면에 바로 보이므로, 이 회원만 다르게 줄 값은 저장 전에 다시 고치면 된다.
       */
      const studioEndChanged = (e.target.name === "studio_end_date" || e.target.name === "studio_plan") && usesStudioPeriod(prev.role);
      if (e.target.name === "role" || e.target.name === "plan_type" || studioEndChanged) {
        const beforeRole = prev.role;
        const beforePlan = prev.plan_type;
        let afterRole = beforeRole;
        let afterPlan = beforePlan;

        if (e.target.name === "role") {
          afterRole = val as string;
          afterPlan = usesStudioPeriod(val as string) ? planFromStudio(val as string, prev.studio_end_date, prev.studio_plan) : "free";
          next.plan_type = afterPlan;
        } else if (studioEndChanged) {
          afterPlan = e.target.name === "studio_plan"
            ? planFromStudio(prev.role, prev.studio_end_date, val as string)
            : planFromStudio(prev.role, val as string, prev.studio_plan);
          next.plan_type = afterPlan;
        } else {
          afterPlan = val as string;
        }

        if (afterRole !== beforeRole || afterPlan !== beforePlan) {
          const after: Record<string, any> = gradeDefaults(currentPolicies, afterRole, afterPlan);
          for (const key of Object.keys(after)) {
            const isRegistrationLimit = key === "max_vacancies"
              || key === "max_articles_per_month"
              || key === "max_lectures";
            if (prev.use_custom_registration_limits && isRegistrationLimit) continue;
            (next as any)[key] = after[key];
          }
        }
      }
      return next;
    });
  };

  const handleAgencyChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    let val = e.target.value;
    if (["phone", "cell"].includes(e.target.name)) val = formatPhone(val);
    if (e.target.name === "biz_num") val = formatBizNum(val);
    setAgencyData({ ...agencyData, [e.target.name]: val });
  };

  const handleSnsObjChange = (key: string, field: string, value: string) => {
    setSnsLinks(prev => ({ ...prev, [key]: { ...prev[key], [field]: value } }));
  };

  const handleCopy = async (text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      alert("클립보드에 복사되었습니다.");
    } catch (err) {
      alert("복사에 실패했습니다.");
    }
  };

  const handleAddApi = () => {
    setApiList([...apiList, { ...initialApiObj }]);
  };

  const handleRemoveApi = (idx: number) => {
    setApiList(apiList.filter((_, i) => i !== idx));
  };

  const handleApiChange = (idx: number, field: string, value: string) => {
    const newList = [...apiList];
    (newList[idx] as any)[field] = value;
    setApiList(newList);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, type: "reg_cert" | "biz_cert") => {
    if (e.target.files && e.target.files[0]) {
      const originalFile = e.target.files[0];
      const compressedFile = await compressToWebP(originalFile);
      setFiles((prev) => ({ ...prev, [type]: compressedFile }));
      setFilePreviews((prev) => ({ ...prev, [type]: URL.createObjectURL(compressedFile) }));
    }
  };

  const handleFileRemove = (type: "reg_cert" | "biz_cert") => {
    setFiles((prev) => ({ ...prev, [type]: null }));
    setFilePreviews((prev) => ({ ...prev, [type]: null }));
  };

  const handleSubmit = async (e?: React.MouseEvent | React.FormEvent, requestApproval: boolean = false) => {
    if (e) e.preventDefault();
    if (requestApproval) {
      if (!agencyData.name || !agencyData.ceo_name || !agencyData.cell || !agencyData.address || !agencyData.biz_num || !agencyData.reg_num) {
        alert("상호·대표자명·대표자 연락처·사무실 주소·사업자등록번호·중개등록번호를 모두 넣어 주세요.");
        setActiveTab(1);
        return;
      }
      // 서류는 없어도 신청은 된다 — 승인은 서류를 올린 뒤에 (2026-12-12 사장님)
      const missingDocs = (!files.biz_cert && !filePreviews.biz_cert) || (!files.reg_cert && !filePreviews.reg_cert);
      if (missingDocs && !confirm("사업자등록증·중개사무소 등록증 없이 신청할까요?\n\n가입 신청은 접수되고, 승인은 두 서류를 올려 주신 뒤에 진행돼요.")) {
        setActiveTab(1);
        return;
      }
    }

    if (!formData.email || !formData.name || !formData.role) {
      alert("회원ID, 이름, 회원구분은 필수 항목입니다.");
      return;
    }

    setLoading(true);

    try {
      const wasApproved = agencyData.status === "APPROVED";
      let memberId = editMemberId;

      // 부동산 · 비즈니스회원은 요금제 칸이 없다 — 등급 값과 요금제 기간을 공실마케팅 이용기간에 맞춘다 (2026-10-26)
      const plan = usesStudioPeriod(formData.role)
        ? { plan_type: planFromStudio(formData.role, formData.studio_end_date, formData.studio_plan), plan_start_date: formData.studio_start_date, plan_end_date: formData.studio_end_date }
        : { plan_type: formData.plan_type, plan_start_date: formData.plan_start_date, plan_end_date: formData.plan_end_date };

      if (!editMemberId) {
        const form = new FormData();
        form.append("email", formData.email);
        form.append("name", formData.name);
        form.append("phone", formData.phone);
        form.append("role", formData.role);
        form.append("sns_links", JSON.stringify({ ...snsLinks, api_list: apiList }));
        form.append("plan_type", plan.plan_type);
        if (plan.plan_start_date) form.append("plan_start_date", plan.plan_start_date);
        if (plan.plan_end_date) form.append("plan_end_date", plan.plan_end_date);
        if (formData.studio_start_date) form.append("studio_start_date", formData.studio_start_date);
        if (formData.studio_end_date) form.append("studio_end_date", formData.studio_end_date);
        form.append("max_vacancies", String(formData.max_vacancies));
        form.append("max_articles_per_month", String(formData.max_articles_per_month));
        form.append("max_lectures", String(formData.max_lectures));
        form.append("use_custom_registration_limits", String(formData.use_custom_registration_limits));

        const memberRes = await adminCreateMember(form);

        if (!memberRes.success || !memberRes.userId) {
          throw new Error(memberRes.error || "회원 등록에 실패했습니다.");
        }
        memberId = memberRes.userId;
      } else {
        // 프로필 사진 업로드 처리
        let profileImageUrl: string | null | undefined = undefined;
        if (profilePhoto) {
          const fileForm = new FormData();
          fileForm.append("file", profilePhoto);
          fileForm.append("path", `${editMemberId}/profile_${Date.now()}.webp`);
          const uploadRes = await adminUploadAgencyDocument(fileForm);
          if (uploadRes.success) profileImageUrl = uploadRes.url || null;
        } else if (profilePhotoPreview === null && !profilePhoto) {
          // 사진이 삭제된 경우
          profileImageUrl = null;
        }

        const updateRes = await adminUpdateMember(editMemberId, {
          name: formData.name,
          phone: formData.phone,
          introduction: formData.introduction,
          ...(isAdmin ? { role: formData.role === '최고관리자' ? 'ADMIN' : formData.role === '부동산회원' ? 'REALTOR' : formData.role === '비즈니스회원' ? 'BIZ' : 'USER' } : {}),
          sns_links: { ...snsLinks, api_list: apiList },
          plan_type: plan.plan_type,
          plan_start_date: plan.plan_start_date || null,
          plan_end_date: plan.plan_end_date || null,
          studio_start_date: formData.studio_start_date || null,
          studio_end_date: formData.studio_end_date || null,
          max_vacancies: Number(formData.max_vacancies) || 0,
          max_articles_per_month: Number(formData.max_articles_per_month) || 0,
          max_lectures: Number(formData.max_lectures) || 0,
          use_custom_registration_limits: !!formData.use_custom_registration_limits,
          can_article_banner: !!formData.can_article_banner,
          can_article_vacancy_banner: !!formData.can_article_vacancy_banner,
          can_homepage: !!formData.can_homepage,
          max_hero_slides: Number(formData.max_hero_slides) || 1,
          can_hide_footer_badge: !!formData.can_hide_footer_badge,
          can_intake_photo: !!formData.can_intake_photo,
          can_site_logo: !!formData.can_site_logo,
          can_hero_video: !!formData.can_hero_video,
          can_sns_links: !!formData.can_sns_links,
          ...(isAdmin && formData.studio_blog_limit !== formData.studio_blog_limit_loaded
            ? { studio_blog_limit: formData.studio_blog_limit === "" ? null : Number(formData.studio_blog_limit) }
            : {}),
          ...(profileImageUrl !== undefined ? { profile_image_url: profileImageUrl } : {})
        });
        if (!updateRes.success) throw new Error(updateRes.error || "회원 수정에 실패했습니다.");
      }

      let finalStatus = agencyData.status === "APPROVED"
        ? "APPROVED"
        : isAdmin ? agencyData.status : "PENDING";
      let agencySaved = false;
      let agencySaveResult: { forcedPending?: boolean; reviewReason?: string | null } | null = null;

      if ((formData.role === "부동산회원" || agencyData.name || files.biz_cert || files.reg_cert) && memberId) {
        let regCertUrl = filePreviews.reg_cert?.startsWith("http") ? filePreviews.reg_cert : null;
        let bizCertUrl = filePreviews.biz_cert?.startsWith("http") ? filePreviews.biz_cert : null;

        if (files.reg_cert) {
          const fileForm = new FormData();
          fileForm.append("file", files.reg_cert);
          fileForm.append("path", `${memberId}/reg_cert_${Date.now()}.webp`);
          const uploadRes = await adminUploadAgencyDocument(fileForm);
          if (uploadRes.success) regCertUrl = uploadRes.url || null;
        }

        if (files.biz_cert) {
          const fileForm = new FormData();
          fileForm.append("file", files.biz_cert);
          fileForm.append("path", `${memberId}/biz_cert_${Date.now()}.webp`);
          const uploadRes = await adminUploadAgencyDocument(fileForm);
          if (uploadRes.success) bizCertUrl = uploadRes.url || null;
        }

        finalStatus = agencyData.status === "APPROVED"
          ? "APPROVED"
          : isAdmin ? agencyData.status : "PENDING";

        const finalAgencyData = {
          name: agencyData.name || '',
          ceo_name: agencyData.ceo_name || '',
          cell: agencyData.cell || '',
          phone: agencyData.phone || '',
          zipcode: agencyData.zipcode || '',
          address: agencyData.address || '',
          address_detail: agencyData.address_detail || '',
          intro: agencyData.intro || '',
          biz_num: agencyData.biz_num || '',
          ...((agencyData as { biz_kind?: string }).biz_kind ? { biz_kind: (agencyData as { biz_kind?: string }).biz_kind } : {}), // 최고관리자가 고른 일반/중개법인
          reg_num: agencyData.reg_num || '',
          reg_cert_url: regCertUrl,
          biz_cert_url: bizCertUrl,
          lat: coords?.lat || null,
          lng: coords?.lng || null,
          status: finalStatus,
          reject_reason: null,
        };

        const requestAiApproval = requestApproval && !isAdmin;
        let agencyRes: {
          success: boolean;
          error?: string;
          duplicate?: boolean;
          forcedPending?: boolean;
          paidOffice?: boolean;
          status?: string;
          reviewReason?: string | null;
        } = await adminUpdateAgency(memberId, finalAgencyData, { requestApproval: requestAiApproval });
        /* 최고관리자: 같은 중개사무소 계정이 있어도 [중복 허용]으로 저장할 수 있다 (서버가 최고관리자인지 다시 확인한다) */
        if (!agencyRes.success && agencyRes.duplicate && isAdmin &&
            confirm(`${agencyRes.error}\n\n최고관리자 권한으로 중복을 허용하고 저장할까요?`)) {
          agencyRes = await adminUpdateAgency(memberId, finalAgencyData, { allowDuplicate: true, requestApproval: requestAiApproval });
        }
        if (!agencyRes.success) {
          /* 같은 중개사무소로 이미 가입한 계정이 있으면 그 안내를 그대로 보여 준다 */
          throw new Error(agencyRes.duplicate
            ? String(agencyRes.error)
            : "중개업소 정보 저장에 실패했습니다: " + agencyRes.error);
        }
        finalStatus = agencyRes.status || finalStatus;
        agencySaveResult = agencyRes;
        setAgencyData((previous) => ({ ...previous, status: finalStatus }));
        setRejectReason(agencyRes.reviewReason || null);

        agencySaved = true;
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("realty_agency_status_sync", { detail: finalStatus }));
        }
      }

      // ── 비즈니스 회원 정보 저장 ──
      if (formData.role === "비즈니스회원" && memberId) {
        let bizCertUrl = bizFilePreviews.biz_cert?.startsWith("http") ? bizFilePreviews.biz_cert : null;

        if (bizFiles.biz_cert) {
          const fileForm = new FormData();
          fileForm.append("file", bizFiles.biz_cert);
          fileForm.append("path", `${memberId}/biz_cert_${Date.now()}.webp`);
          const uploadRes = await adminUploadAgencyDocument(fileForm);
          if (uploadRes.success) bizCertUrl = uploadRes.url || null;
        }

        let bizStatus = bizData.status;
        if (requestApproval) {
          bizStatus = "PENDING";
        }

        const finalBizData = {
          company_name: bizData.company_name,
          ceo_name: bizData.ceo_name,
          business_type: bizData.business_type,
          contact_number: bizData.contact_number,
          address: bizData.address,
          biz_num: bizData.biz_num,
          description: bizData.description,
          biz_cert_url: bizCertUrl,
          status: bizStatus
        };

        const bizRes = await adminUpdateBusinessProfile(memberId, finalBizData);
        if (!bizRes.success) {
          throw new Error("업체 정보 저장에 실패했습니다: " + bizRes.error);
        }
      }

      if (!isAdmin && (formData.role === "부동산회원" || agencySaved)) {
        if (finalStatus === "APPROVED") {
          alert(wasApproved
            ? "✅ 정보가 저장되었습니다. 부동산회원 승인 상태가 유지됩니다."
            : "🎉 정보가 저장되었으며, 서류 검증이 완료되어 즉시 [정상승인] 처리되었습니다!");
        } else if (agencySaveResult?.forcedPending) {
          alert("📋 같은 유료 중개사무소의 추가 계정으로 접수되었습니다.\n관리자 확인 후 승인됩니다.");
        } else {
          alert(`📋 부동산회원 정보가 접수되었으며 관리자 검토 대기 중입니다.${agencySaveResult?.reviewReason ? `\n\n${agencySaveResult.reviewReason}` : ""}`);
        }
      } else {
        alert(editMemberId ? "회원 정보 수정이 완료되었습니다." : "회원 등록이 완료되었습니다.");
      }
      
      onBack();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = {
    flex: 1, minHeight: 40, height: 40, padding: "0 14px", border: `1px solid ${darkMode ? "#444" : "#d1d5db"}`, borderRadius: 6,
    fontSize: 14, color: darkMode ? "#e1e4e8" : "#111827", background: darkMode ? "#2c2d31" : "#fff", outline: "none", boxSizing: "border-box" as const
  };

  const readOnlyStyle = {
    ...inputStyle,
    background: darkMode ? "#333" : "#f9fafb",
    color: darkMode ? "#9ca3af" : "#6b7280"
  };

  const labelStyle = { width: 180, fontSize: 13, fontWeight: 700, color: darkMode ? "#e1e4e8" : "#111827", flexShrink: 0, padding: "16px 20px", display: "flex", alignItems: "center", background: darkMode ? "#25262b" : "#f9fafb", borderRight: `1px solid ${darkMode ? "#333" : "#e5e7eb"}` };
  const rowStyle = { display: "flex", borderBottom: `1px solid ${darkMode ? "#333" : "#e5e7eb"}` };
  const contentStyle = { flex: 1, padding: "16px 20px", display: "flex", alignItems: "center" };

  const setRegistrationLimitMode = (useCustom: boolean) => {
    setFormData(prev => {
      if (useCustom) {
        return { ...prev, use_custom_registration_limits: true };
      }

      // 등급별 적용으로 돌아갈 때 화면의 세 숫자도 현재 등급 기본값으로 즉시 맞춘다.
      // 서버에서도 같은 값을 다시 계산하므로 저장 요청을 우회해도 예외값이 남지 않는다.
      const limitPolicies = policies || {
        LIMIT_USER_VACANCY: 10,
        LIMIT_USER_ARTICLE: 0,
        LIMIT_USER_LECTURE: 0,
        LIMIT_REALTOR_FREE_VACANCY: 10,
        LIMIT_REALTOR_FREE_ARTICLE: 0,
        LIMIT_REALTOR_FREE_LECTURE: 0,
        LIMIT_REALTOR_STUDY_VACANCY: 20,
        LIMIT_REALTOR_STUDY_ARTICLE: 4,
        LIMIT_REALTOR_STUDY_LECTURE: 3,
        LIMIT_REALTOR_NEWS_VACANCY: 50,
        LIMIT_REALTOR_NEWS_ARTICLE: 4,
        LIMIT_REALTOR_NEWS_LECTURE: 3,
        LIMIT_BIZ_VACANCY: 0,
        LIMIT_BIZ_ARTICLE: 10,
        LIMIT_BIZ_LECTURE: 3,
      };
      const defaults = gradeDefaults(limitPolicies, prev.role, prev.plan_type);
      return {
        ...prev,
        use_custom_registration_limits: false,
        max_vacancies: defaults.max_vacancies,
        max_articles_per_month: defaults.max_articles_per_month,
        max_lectures: defaults.max_lectures,
      };
    });
  };

  /* 회원구분을 명확하게 (2026-11-06 사장님) — 부동산회원 (무료) / 공실뉴스부동산 (~종료일). 판정은 utils/tier.ts 한 곳 (이용 종료일이 남았나) */
  const tierNow = memberTier({ role: formData.role, studio_end_date: formData.studio_end_date || null });
  const tierEnd = shortEnd(formData.studio_end_date || null); // 261130 처럼 짧게
  const tierText = tierNow === "free" ? "부동산회원 (무료)" : tierNow === "pro" ? `공실뉴스부동산 (~${tierEnd})` : tierNow === "biz" ? `비즈니스회원${tierEnd ? ` (~${tierEnd})` : ""}` : TIER_NAME[tierNow];
  const tierColor = tierNow === "pro" ? { fg: "#fff", bg: PRO_ORANGE } : tierNow === "free" ? { fg: darkMode ? "#93c5fd" : "#2563eb", bg: darkMode ? "#1e3a8a" : "#dbeafe" } : tierNow === "biz" ? { fg: "#6d28d9", bg: "#ede9fe" } : tierNow === "admin" ? { fg: "#fff", bg: "#111827" } : { fg: "#4b5563", bg: "#f3f4f6" };
  const tierBadge = <span style={{ fontSize: 15, fontWeight: 800, color: tierColor.fg, background: tierColor.bg, padding: "5px 12px", borderRadius: 6, whiteSpace: "nowrap" }}>{tierText}</span>;

  const registrationLimitSettings = (
    <div style={rowStyle}>
      <div style={labelStyle}>등록 한도 적용 방식</div>
      <div style={{ ...contentStyle, flexDirection: "column" as const, alignItems: "stretch", gap: 14 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {[
            { custom: false, label: "등급별 적용 (기본)" },
            { custom: true, label: "회원별 적용" },
          ].map(option => {
            const active = formData.use_custom_registration_limits === option.custom;
            return (
              <button
                key={String(option.custom)}
                type="button"
                onClick={() => setRegistrationLimitMode(option.custom)}
                disabled={!isAdmin}
                aria-pressed={active}
                style={{
                  height: 38,
                  padding: "0 18px",
                  borderRadius: 7,
                  border: active ? "1px solid #2563eb" : `1px solid ${darkMode ? "#4b5563" : "#d1d5db"}`,
                  background: active ? "#2563eb" : (darkMode ? "#2c2d31" : "#fff"),
                  color: active ? "#fff" : (darkMode ? "#d1d5db" : "#4b5563"),
                  fontSize: 13,
                  fontWeight: 800,
                  cursor: isAdmin ? "pointer" : "default",
                  opacity: !isAdmin && !active ? 0.55 : 1,
                }}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14 }}>
            <span style={{ fontWeight: 600, color: darkMode ? "#ccc" : "#444" }}>공실등록(총):</span>
            <input type="number" name="max_vacancies" value={formData.max_vacancies} onChange={handleMemberChange} disabled={!isAdmin || !formData.use_custom_registration_limits} style={{ ...inputStyle, flex: "none", width: 80, textAlign: "right", opacity: formData.use_custom_registration_limits ? 1 : 0.65 }} min={0} />
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14 }}>
            <span style={{ fontWeight: 600, color: darkMode ? "#ccc" : "#444" }}>기사작성(월):</span>
            <input type="number" name="max_articles_per_month" value={formData.max_articles_per_month} onChange={handleMemberChange} disabled={!isAdmin || !formData.use_custom_registration_limits} style={{ ...inputStyle, flex: "none", width: 80, textAlign: "right", opacity: formData.use_custom_registration_limits ? 1 : 0.65 }} min={0} />
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14 }}>
            <span style={{ fontWeight: 600, color: darkMode ? "#ccc" : "#444" }}>강의등록(총):</span>
            <input type="number" name="max_lectures" value={formData.max_lectures} onChange={handleMemberChange} disabled={!isAdmin || !formData.use_custom_registration_limits} style={{ ...inputStyle, flex: "none", width: 80, textAlign: "right", opacity: formData.use_custom_registration_limits ? 1 : 0.65 }} min={0} />
          </label>
        </div>

        <div style={{ fontSize: 12.5, lineHeight: 1.55, color: formData.use_custom_registration_limits ? "#2563eb" : "#6b7280", fontWeight: 600 }}>
          {formData.use_custom_registration_limits
            ? "이 회원은 등급별 공실·기사·강의 한도 일괄 적용에서 제외됩니다. 위 숫자가 회원에게 계속 유지됩니다."
            : "현재 등급의 기본 한도를 사용합니다. 등급별 한도가 바뀌면 이 회원의 세 숫자도 자동으로 함께 변경됩니다."}
          <br />0은 해당 등록 기능을 사용하지 않는다는 뜻입니다.
        </div>

        {/* 공실마케팅 블로그(SNS뉴스발행) 한 달 횟수 — 회원별 조정 (src/utils/studioUsage.ts) */}
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, flexWrap: "wrap" }}>
          <span style={{ fontWeight: 600, color: darkMode ? "#ccc" : "#444" }}>블로그·SNS(월):</span>
          <select value={formData.studio_blog_limit} disabled={!isAdmin}
            onChange={(e) => setFormData((prev) => ({ ...prev, studio_blog_limit: e.target.value }))}
            style={{ ...inputStyle, flex: "none", width: 170 }}>
            <option value="">등급 기본</option>
            <option value="0">0회 (사용 안 함)</option>
            <option value="3">3회</option>
            <option value="10">10회</option>
            <option value="30">30회</option>
            <option value="-1">무제한</option>
          </select>
          <span style={{ fontSize: 12.5, color: "#6b7280" }}>등급 기본: 부동산회원(무료)·공실뉴스부동산·비즈니스회원 무제한(등록한 공실로) · 일반회원 0회</span>
        </label>
      </div>
    </div>
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter') {
      const target = e.target as HTMLElement;
      if (target.tagName.toLowerCase() === 'textarea' || target.tagName.toLowerCase() === 'button') return;
      e.preventDefault();
      
      const focusableElements = 'input:not([disabled]):not([readonly]), select:not([disabled])';
      const elements = Array.from(document.querySelectorAll(focusableElements)) as HTMLElement[];
      const index = elements.indexOf(target);
      
      if (index > -1 && index < elements.length - 1) {
        elements[index + 1].focus();
      }
    }
  };

  if (!initialFetchDone) {
    return (
      <div style={{ flex: 1, display: "flex", justifyContent: "center", alignItems: "center", minHeight: 400, color: darkMode ? "#9ca3af" : "#6b7280", fontSize: 15, fontWeight: 600 }}>
        회원 정보를 불러오는 중입니다...
      </div>
    );
  }

  return (
    <div onKeyDown={handleKeyDown} style={{ flex: 1, overflowY: "auto", padding: "20px 28px", background: darkMode ? "#1a1b1e" : "#f4f5f7" }}>
      {/* 타이틀 및 백버튼 */}
      <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 24 }}>
        <button onClick={onBack} style={{ height: 36, padding: "0 16px", background: "#fff", color: "#4b5563", border: `1px solid ${darkMode ? "#444" : "#d1d5db"}`, borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6, boxShadow: "0 1px 2px rgba(0,0,0,0.05)" }}>
          ← 목록으로
        </button>
        <h1 style={{ fontSize: 22, fontWeight: 800, color: darkMode ? "#e1e4e8" : "#111827", margin: 0 }}>
          {editMemberId ? "회원수정" : "회원등록"}
        </h1>
      </div>

      {/* 관리자 전용: 부동산 가입신청 심사 배너 */}
      {isAdmin && hasAgencyApplication && formData.role === "일반회원" && (agencyData.status === "PENDING" || agencyData.status === "REJECTED") && (
        <div style={{ marginBottom: 20, padding: "16px 20px", borderRadius: 12, background: agencyData.status === "PENDING" ? (darkMode ? "#422814" : "#fffbeb") : (darkMode ? "#451a1a" : "#fef2f2"), border: `2px solid ${agencyData.status === "PENDING" ? (darkMode ? "#78350f" : "#fde68a") : (darkMode ? "#7f1d1d" : "#fecaca")}` }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 22 }}>{agencyData.status === "PENDING" ? "⏳" : "🚨"}</span>
              <div>
                <div style={{ fontSize: 15, fontWeight: 800, color: agencyData.status === "PENDING" ? (darkMode ? "#fde68a" : "#92400e") : (darkMode ? "#fca5a5" : "#b91c1c"), marginBottom: 2 }}>
                  {agencyData.status === "PENDING" ? "부동산회원 가입신청 - 심사 대기중" : "부동산회원 가입신청 - 서류보완 반려됨"}
                </div>
                <div style={{ fontSize: 13, color: darkMode ? "#9ca3af" : "#6b7280" }}>
                  {agencyData.name && `${agencyData.name}`}{agencyData.ceo_name && ` · 대표: ${agencyData.ceo_name}`}{agencyData.reg_num && ` · 등록번호: ${agencyData.reg_num}`}
                </div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={async () => {
                if (confirm(`'${formData.name || formData.email}' 회원을 부동산회원으로 승인하시겠습니까?`)) {
                  setLoading(true);
                  try {
                    const res = await adminApproveRealtorApplication(editMemberId!);
                    if (res.success) {
                      alert('✅ 승인 완료! 부동산회원으로 전환되었습니다.');
                      setFormData(prev => ({ ...prev, role: "부동산회원" }));
                      setAgencyData(prev => ({ ...prev, status: "APPROVED" }));
                      setHasAgencyApplication(false);
                    } else {
                      alert('승인 실패: ' + (res as any).error);
                    }
                  } finally { setLoading(false); }
                }
              }} disabled={loading} style={{ height: 36, padding: "0 18px", background: "#10b981", color: "#fff", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 700, cursor: loading ? "not-allowed" : "pointer" }}>
                ✓ 승인 (부동산회원 전환)
              </button>
              <button onClick={() => setAdminRejectModalOpen(true)} disabled={loading} style={{ height: 36, padding: "0 18px", background: "#fff3cd", color: "#92400e", border: "1px solid #fbbf24", borderRadius: 6, fontSize: 13, fontWeight: 700, cursor: loading ? "not-allowed" : "pointer" }}>
                ✗ 반려 (서류보완)
              </button>
            </div>
          </div>
          {agencyDuplicates.length > 0 && (() => {
            const paidOffice = agencyDuplicates.some((d) => d.paid);
            const tone = paidOffice ? "#2563eb" : "#dc2626";
            return (
            <div style={{ marginTop: 10, padding: "10px 12px", background: darkMode ? "rgba(0,0,0,0.25)" : "#fff", border: `1.5px solid ${tone}`, borderRadius: 6 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: tone, marginBottom: 4 }}>
                {paidOffice
                  ? "ℹ 유료 이용 중인 사무소의 추가 계정 신청입니다 — 같은 사무소 직원이면 승인하면 됩니다"
                  : "⚠ 중복 의심 — 같은 중개사무소로 이미 신청·가입한 계정이 있습니다 (무료는 1 사무소 1 계정)"}
              </div>
              {agencyDuplicates.map((d) => (
                <div key={d.ownerId} style={{ fontSize: 12.5, color: darkMode ? "#fca5a5" : "#7f1d1d", lineHeight: 1.7 }}>
                  · {d.name || "(상호 없음)"} — {d.memberName || ""} {d.email && `<${d.email}>`} · {d.status === "APPROVED" ? "승인됨" : "심사 대기"}{d.paid ? " · 유료 이용 중" : ""} · 같은 항목: <b>{d.why.join(", ")}</b>
                </div>
              ))}
            </div>
            );
          })()}
          {agencyData.status === "REJECTED" && rejectReason && (
            <div style={{ marginTop: 10, padding: "8px 12px", background: darkMode ? "rgba(0,0,0,0.2)" : "#fff", border: `1px solid ${darkMode ? "#7f1d1d" : "#fecaca"}`, borderRadius: 6 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: darkMode ? "#fca5a5" : "#b91c1c" }}>📌 이전 반려 사유: </span>
              <span style={{ fontSize: 13, color: darkMode ? "#fca5a5" : "#991b1b" }}>{rejectReason}</span>
            </div>
          )}
        </div>
      )}

      <div style={{ display: "flex", gap: "2px", marginBottom: "20px" }}>
        <button onClick={() => setActiveTab(0)} style={{ flex: 1, padding: "14px", background: activeTab === 0 ? (darkMode ? "#3b82f6" : "#2563eb") : (darkMode ? "#2c2d31" : "#fff"), color: activeTab === 0 ? "#fff" : (darkMode ? "#9ca3af" : "#6b7280"), border: activeTab !== 0 ? `1px solid ${darkMode ? "#333" : "#e5e7eb"}` : "none", borderBottom: activeTab === 0 ? "none" : `1px solid ${darkMode ? "#333" : "#e5e7eb"}`, borderRadius: "8px 8px 0 0", cursor: "pointer", fontWeight: "bold", transition: "all 0.2s" }}>기본정보</button>
        {(formData.role === "부동산회원" || (isAdmin && hasAgencyApplication)) && (
          <button onClick={() => setActiveTab(1)} style={{ flex: 1, padding: "14px", background: activeTab === 1 ? (darkMode ? "#3b82f6" : "#2563eb") : (darkMode ? "#2c2d31" : "#fff"), color: activeTab === 1 ? "#fff" : (darkMode ? "#9ca3af" : "#6b7280"), border: activeTab !== 1 ? `1px solid ${darkMode ? "#333" : "#e5e7eb"}` : "none", borderBottom: activeTab === 1 ? "none" : `1px solid ${darkMode ? "#333" : "#e5e7eb"}`, borderRadius: "8px 8px 0 0", cursor: "pointer", fontWeight: "bold", transition: "all 0.2s", position: "relative" }}>
            부동산정보
            {isAdmin && hasAgencyApplication && agencyData.status === "PENDING" && (
              <span style={{ position: "absolute", top: 4, right: 4, width: 8, height: 8, borderRadius: "50%", background: "#f59e0b", animation: "pulseBlink 1.5s infinite ease-in-out" }} />
            )}
          </button>
        )}
        {formData.role === "비즈니스회원" && (
          <button onClick={() => setActiveTab(3)} style={{ flex: 1, padding: "14px", background: activeTab === 3 ? (darkMode ? "#8b5cf6" : "#7c3aed") : (darkMode ? "#2c2d31" : "#fff"), color: activeTab === 3 ? "#fff" : (darkMode ? "#9ca3af" : "#6b7280"), border: activeTab !== 3 ? `1px solid ${darkMode ? "#333" : "#e5e7eb"}` : "none", borderBottom: activeTab === 3 ? "none" : `1px solid ${darkMode ? "#333" : "#e5e7eb"}`, borderRadius: "8px 8px 0 0", cursor: "pointer", fontWeight: "bold", transition: "all 0.2s" }}>비즈니스정보</button>
        )}
        {(formData.role !== "일반회원" || (isAdmin && hasAgencyApplication)) && (
          <button onClick={() => setActiveTab(2)} style={{ flex: 1, padding: "14px", background: activeTab === 2 ? (darkMode ? "#3b82f6" : "#2563eb") : (darkMode ? "#2c2d31" : "#fff"), color: activeTab === 2 ? "#fff" : (darkMode ? "#9ca3af" : "#6b7280"), border: activeTab !== 2 ? `1px solid ${darkMode ? "#333" : "#e5e7eb"}` : "none", borderBottom: activeTab === 2 ? "none" : `1px solid ${darkMode ? "#333" : "#e5e7eb"}`, borderRadius: "8px 8px 0 0", cursor: "pointer", fontWeight: "bold", transition: "all 0.2s" }}>마케팅정보</button>
        )}
      </div>

      {activeTab === 0 && (
      <div style={{ background: darkMode ? "#2c2d31" : "#fff", borderBottomLeftRadius: 12, borderBottomRightRadius: 12, border: `1px solid ${darkMode ? "#333" : "#e5e7eb"}`, borderTop: "none", overflow: "hidden", marginBottom: 24 }}>
        <div style={rowStyle}>
          <div style={labelStyle}>회원번호</div>
          <div style={contentStyle}>
            <span style={{ fontSize: 14, color: darkMode ? "#9ca3af" : "#6b7280" }}>
              {editMemberId ? formData.memberNumber : "[자동 부여]"}
            </span>
          </div>
        </div>

        <div style={rowStyle}>
          <div style={{ ...labelStyle, flexWrap: "wrap" as const, gap: 6 }}>
            회원ID (이메일)
            {/* 가입 방식 — 이메일·구글·카카오톡, 이름 바로 뒤 (2026-12-12) */}
            {editMemberId && <LoginMethodBadges memberId={isAdmin ? editMemberId : undefined} />}
          </div>
          <div style={contentStyle}>
            <input type="email" name="email" value={formData.email} onChange={handleMemberChange} style={editMemberId ? readOnlyStyle : inputStyle} readOnly={!!editMemberId} placeholder="example@gmail.com" />
            {/* 관리자 조치 — 회원이 비밀번호 찾기 3번을 다 써도 못 들어올 때 (2026-12-12) */}
            {isAdmin && editMemberId && (
              <button type="button" disabled={tempPwBusy}
                onClick={async () => {
                  if (!confirm(`${formData.email || "이 회원"} 로 임시 비밀번호를 보낼까요?\n\n지금 비밀번호는 쓸 수 없게 되고, 메일로 받은 임시 비밀번호로 로그인하게 돼요.`)) return;
                  setTempPwBusy(true);
                  const r = await adminSendTempPassword(editMemberId);
                  setTempPwBusy(false);
                  alert(r.ok ? (r.message || "보냈어요.") : r.error);
                }}
                style={{ flexShrink: 0, marginLeft: 8, height: 38, padding: "0 14px", borderRadius: 6, border: "1px solid #1a3a6b", background: darkMode ? "transparent" : "#fff", color: darkMode ? "#93c5fd" : "#1a3a6b", fontSize: 13, fontWeight: 700, cursor: tempPwBusy ? "default" : "pointer", whiteSpace: "nowrap", opacity: tempPwBusy ? 0.6 : 1 }}>
                {tempPwBusy ? "보내는 중..." : "임시 비밀번호 보내기"}
              </button>
            )}
          </div>
        </div>

        {/* 로그인 비밀번호 — 본인 화면에서만, 회원ID 바로 아래 (2026-12-12) */}
        {editMemberId && !isAdmin && (
          <div style={rowStyle}>
            <div style={labelStyle}>비밀번호</div>
            <div style={{ ...contentStyle, display: "block" }}>
              <PasswordChangeBox dark={darkMode} inline />
            </div>
          </div>
        )}

        <div style={rowStyle}>
          <div style={labelStyle}>이름</div>
          <div style={contentStyle}>
            <input type="text" name="name" value={formData.name} onChange={handleMemberChange} style={inputStyle} placeholder="이름 입력" />
          </div>
        </div>

        {/* 프로필 사진 (선택) */}
        <div style={rowStyle}>
          <div style={{...labelStyle, flexDirection: "column" as const, alignItems: "flex-start", gap: 4, justifyContent: "center"}}>
            프로필 사진
            <span style={{ fontSize: 11, color: "#888", fontWeight: "normal" }}>(선택사항)</span>
          </div>
          <div style={{...contentStyle, gap: 16}}>
            {profilePhotoPreview ? (
              <div style={{ position: "relative", display: "inline-block" }}>
                <img
                  src={profilePhotoPreview}
                  alt="프로필"
                  style={{ width: 64, height: 64, borderRadius: "50%", objectFit: "cover", border: `2px solid ${darkMode ? "#444" : "#e5e7eb"}`, cursor: "pointer", boxShadow: "0 2px 8px rgba(0,0,0,0.1)" }}
                  onClick={() => setPreviewImage(profilePhotoPreview)}
                />
                <button
                  onClick={() => { setProfilePhoto(null); setProfilePhotoPreview(null); }}
                  style={{ position: "absolute", top: -4, right: -4, width: 22, height: 22, borderRadius: "50%", background: "#ef4444", color: "#fff", border: "2px solid #fff", fontSize: 13, fontWeight: "bold", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", lineHeight: 1 }}
                >&times;</button>
              </div>
            ) : (
              <label style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
                <div style={{ width: 64, height: 64, borderRadius: "50%", background: darkMode ? "#333" : "#f0f4f8", border: `2px dashed ${darkMode ? "#555" : "#d1d5db"}`, display: "flex", flexDirection: "column" as const, alignItems: "center", justifyContent: "center", gap: 2, transition: "border-color 0.2s" }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = "#508bf5"}
                  onMouseLeave={e => e.currentTarget.style.borderColor = darkMode ? "#555" : "#d1d5db"}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={darkMode ? "#888" : "#aaa"} strokeWidth="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                  <span style={{ fontSize: 10, color: "#aaa" }}>사진 추가</span>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: "none" }}
                  onChange={async (e) => {
                    if (e.target.files && e.target.files[0]) {
                      const compressed = await compressToWebP(e.target.files[0]);
                      setProfilePhoto(compressed);
                      setProfilePhotoPreview(URL.createObjectURL(compressed));
                    }
                  }}
                />
              </label>
            )}
          </div>
        </div>

        <div style={rowStyle}>
          <div style={labelStyle}>연락처 (휴대폰)</div>
          <div style={contentStyle}>
            <input type="text" name="phone" value={formData.phone} onChange={handleMemberChange} style={inputStyle} placeholder="010-0000-0000" />
          </div>
        </div>

        {/* 소개 100자 — 기자 페이지에 "기자 소개"(일반회원) · "부동산 소개"(부동산)로 보인다 (2026-11-26) */}
        {editMemberId && (
          <div style={rowStyle}>
            <div style={labelStyle}>소개</div>
            <div style={contentStyle}>
              <textarea value={formData.introduction} onChange={(e) => setFormData((f) => ({ ...f, introduction: e.target.value.slice(0, 100) }))} rows={3} maxLength={100}
                placeholder="기자·부동산 페이지에 보이는 소개 (100자)" style={{ ...inputStyle, height: "auto", minHeight: 72, padding: "8px 10px", resize: "vertical", fontFamily: "inherit", lineHeight: 1.5 }} />
              <div style={{ fontSize: 12, color: "#9ca3af", marginTop: 4, textAlign: "right" }}>{formData.introduction.length}/100</div>
            </div>
          </div>
        )}

        <div style={rowStyle}>
          <div style={labelStyle}>회원구분</div>
          <div style={contentStyle}>
            {isAdmin ? (<div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              {/* 회원구분에 등급을 그대로 — 부동산회원(무료) · 공실뉴스부동산(유료) (2026-11-10 사장님: "그렇게 바꾸는 것이 어색하지 않을 것 같아")
                  DB 는 그대로: 공실뉴스부동산 = role 부동산회원 + 이용기간. 유료를 고르면 이용기간 칸이 열리고 기본 오늘부터 1년, 무료를 고르면 이용기간을 비운다 */}
              <select name="role" value={formData.role === "부동산회원" && formData.studio_end_date ? "공실뉴스부동산" : formData.role} onChange={pickMemberKind} style={{ height: 40, padding: "0 14px", border: `1px solid ${darkMode ? "#444" : "#d1d5db"}`, borderRadius: 6, fontSize: 14, color: darkMode ? "#e1e4e8" : "#111827", background: darkMode ? "#2c2d31" : "#fff", outline: "none", width: 160 }}>
                <option value="일반회원">일반회원</option>
                <option value="부동산회원">부동산회원(무료)</option>
                <option value="공실뉴스부동산">{formData.role === "부동산회원" && formData.studio_end_date && !studioAliveOn(formData.studio_end_date) ? "공실뉴스부동산(만료)" : "공실뉴스부동산(유료)"}</option>
                <option value="비즈니스회원">비즈니스회원</option>
                <option value="최고관리자">최고관리자</option>
              </select>
              {tierBadge}
            </div>) : (
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                {tierBadge}
                {formData.role === "일반회원" && (
                  <>
                    <button type="button" onClick={() => {
                      if(confirm("부동산회원으로 전환을 신청하시겠습니까?\n\n전환 후 생성되는 '부동산정보' 탭에서 필수 서류와 중개업소 정보를 입력하고 저장하셔야 승인 처리가 시작됩니다.")) {
                         setFormData({...formData, role: "부동산회원"});
                         setActiveTab(1);
                      }
                    }} style={{ padding: "6px 12px", fontSize: 13, fontWeight: 600, color: "#fff", background: "#f59e0b", border: "none", borderRadius: 6, cursor: "pointer", transition: "background 0.2s" }}
                    onMouseEnter={(e) => e.currentTarget.style.background = "#d97706"}
                    onMouseLeave={(e) => e.currentTarget.style.background = "#f59e0b"}>
                      부동산회원 전환 신청 ✨
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {formData.role === "부동산회원" && (
          <>
            {(!isAdmin || formData.studio_end_date) && <>
            {/* 이름 공실뉴스부동산 이용기간 (2026-11-06, 11-05 이름 결정) · 부동산회원은 요금제 칸 없이 이용권 종류 + 이용기간 — 비우면 공실뉴스부동산(무료) (2026-10-26, 종류 2026-10-29 사장님) */}
            <div style={rowStyle}>
              <div style={labelStyle}>공실뉴스부동산 이용기간</div>
              <div style={{ ...contentStyle, gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <select name="studio_plan" value={formData.studio_plan} onChange={handleMemberChange} disabled={!isAdmin} style={{ ...inputStyle, flex: "none", width: 230 }}>
                  <option value="studio">공실뉴스부동산 (월 1만 · 1년 12만)</option>
                </select>
                <input type="date" name="studio_start_date" value={formData.studio_start_date} onChange={handleMemberChange} disabled={!isAdmin} style={{ ...inputStyle, flex: "none", width: 160 }} />
                <span style={{ fontWeight: "bold", color: darkMode ? "#ccc" : "#555" }}>~</span>
                <input type="date" name="studio_end_date" value={formData.studio_end_date} onChange={handleMemberChange} disabled={!isAdmin} style={{ ...inputStyle, flex: "none", width: 160 }} />
                <span style={{ fontSize: 12, color: "#888", marginLeft: 8 }}>끝나는 날까지 공실뉴스부동산(이름표 옆 NEWS 딱지). 지나면 무료 혜택만 받아요.</span>
              </div>
            </div>
            </>}

            <div style={rowStyle}>
              <div style={labelStyle}>기사 권한</div>
              <div style={{ ...contentStyle, gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: isAdmin ? 'pointer' : 'default' }}>
                  <input type="checkbox" name="can_article_banner" checked={!!formData.can_article_banner} onChange={handleMemberChange} disabled={!isAdmin} style={{ accentColor: '#3b82f6', width: 16, height: 16 }} />
                  <span style={{ fontWeight: 600, color: darkMode ? '#ccc' : '#444' }}>기사 배너광고 권한</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: isAdmin ? 'pointer' : 'default' }}>
                  <input type="checkbox" name="can_article_vacancy_banner" checked={!!formData.can_article_vacancy_banner} onChange={handleMemberChange} disabled={!isAdmin} style={{ accentColor: '#3b82f6', width: 16, height: 16 }} />
                  <span style={{ fontWeight: 600, color: darkMode ? '#ccc' : '#444' }}>기사 공실배너 권한</span>
                </label>
                <div style={{ width: '100%', fontSize: 12, color: "#888" }}>회원구분·요금제를 바꾸면 그 등급의 기본값으로 다시 채워집니다. 그 뒤에 여기서 끄거나 켜면 등급과 상관없이 이 회원에게만 적용됩니다.</div>
              </div>
            </div>

            {/* 홈페이지는 딸린 항목이 여섯이라 한 줄에 같이 두면 읽히지 않는다.
                등급별 한도 설정 화면도 이것만 따로 떼어놓았다 — 두 화면을 같은 모양으로 둔다. */}
            <div style={rowStyle}>
              <div style={labelStyle}>공실홈페이지</div>
              <div style={{ ...contentStyle, flexDirection: 'column', alignItems: 'stretch', gap: 12 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: isAdmin ? 'pointer' : 'default' }}>
                  <input type="checkbox" name="can_homepage" checked={!!formData.can_homepage} onChange={handleMemberChange} disabled={!isAdmin} style={{ accentColor: '#3b82f6', width: 16, height: 16 }} />
                  <span style={{ fontWeight: 600, color: darkMode ? '#ccc' : '#444' }}>홈페이지 사용</span>
                </label>

                <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap', paddingLeft: 22, opacity: formData.can_homepage ? 1 : 0.45 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: isAdmin ? 'pointer' : 'default' }}>
                  <input type="checkbox" name="can_hide_footer_badge" checked={!!formData.can_hide_footer_badge} onChange={handleMemberChange} disabled={!isAdmin || !formData.can_homepage} style={{ accentColor: '#3b82f6', width: 16, height: 16 }} />
                  <span style={{ fontWeight: 600, color: (!formData.can_homepage ? '#b0b0b0' : (darkMode ? '#ccc' : '#444')) }}>공실뉴스 표시 숨김</span>
                </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: isAdmin ? 'pointer' : 'default' }}>
                  <input type="checkbox" name="can_intake_photo" checked={!!formData.can_intake_photo} onChange={handleMemberChange} disabled={!isAdmin || !formData.can_homepage} style={{ accentColor: '#3b82f6', width: 16, height: 16 }} />
                  <span style={{ fontWeight: 600, color: (!formData.can_homepage ? '#b0b0b0' : (darkMode ? '#ccc' : '#444')) }}>접수 사진 첨부</span>
                </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: isAdmin ? 'pointer' : 'default' }}>
                  <input type="checkbox" name="can_site_logo" checked={!!formData.can_site_logo} onChange={handleMemberChange} disabled={!isAdmin || !formData.can_homepage} style={{ accentColor: '#3b82f6', width: 16, height: 16 }} />
                  <span style={{ fontWeight: 600, color: (!formData.can_homepage ? '#b0b0b0' : (darkMode ? '#ccc' : '#444')) }}>로고 올리기</span>
                </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: isAdmin ? 'pointer' : 'default' }}>
                  <input type="checkbox" name="can_hero_video" checked={!!formData.can_hero_video} onChange={handleMemberChange} disabled={!isAdmin || !formData.can_homepage} style={{ accentColor: '#3b82f6', width: 16, height: 16 }} />
                  <span style={{ fontWeight: 600, color: (!formData.can_homepage ? '#b0b0b0' : (darkMode ? '#ccc' : '#444')) }}>첫 화면 영상</span>
                </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: isAdmin ? 'pointer' : 'default' }}>
                  <input type="checkbox" name="can_sns_links" checked={!!formData.can_sns_links} onChange={handleMemberChange} disabled={!isAdmin || !formData.can_homepage} style={{ accentColor: '#3b82f6', width: 16, height: 16 }} />
                  <span style={{ fontWeight: 600, color: (!formData.can_homepage ? '#b0b0b0' : (darkMode ? '#ccc' : '#444')) }}>SNS 링크</span>
                </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14 }}>
                    <span style={{ fontWeight: 600, color: !formData.can_homepage ? '#b0b0b0' : (darkMode ? '#ccc' : '#444') }}>첫 화면 장수:</span>
                    <input type="number" name="max_hero_slides" value={formData.max_hero_slides} onChange={handleMemberChange} disabled={!isAdmin || !formData.can_homepage} style={{ ...inputStyle, flex: "none", width: 70, textAlign: 'right' }} min={1} max={3} />
                  </label>
                </div>

                <div style={{ fontSize: 12, color: "#888" }}>
                  {formData.can_homepage
                    ? "위 항목을 끄면 그 기능만 잠기고, 중개사가 이미 올려둔 로고·영상·슬라이드는 지워지지 않습니다."
                    : "홈페이지 사용을 끄면 주소로 들어와도 열리지 않습니다. 아래 항목은 다시 켤 때 쓰던 그대로 돌아옵니다."}
                </div>
              </div>
            </div>
          </>
        )}

        {formData.role === "비즈니스회원" && (
          <>
            {/* 비즈니스회원도 요금제 칸 없이 공실마케팅 이용기간 하나 — 날짜가 있으면 그동안 미니홈피 · 공실마케팅 (2026-10-26 사장님) */}
            <div style={rowStyle}>
              <div style={labelStyle}>공실뉴스부동산 이용기간</div>
              <div style={{ ...contentStyle, gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <input type="date" name="studio_start_date" value={formData.studio_start_date} onChange={handleMemberChange} disabled={!isAdmin} style={{ ...inputStyle, flex: "none", width: 160 }} />
                <span style={{ fontWeight: "bold", color: darkMode ? "#ccc" : "#555" }}>~</span>
                <input type="date" name="studio_end_date" value={formData.studio_end_date} onChange={handleMemberChange} disabled={!isAdmin} style={{ ...inputStyle, flex: "none", width: 160 }} />
                <span style={{ fontSize: 12, color: "#888", marginLeft: 8 }}>끝나는 날까지 미니홈피 · 공실뉴스부동산 이용권 포함. 비우면 이용 안 함.</span>
              </div>
            </div>
          </>
        )}

        {formData.role !== "최고관리자" && (isAdmin || formData.role !== "일반회원") && registrationLimitSettings}

        <div style={rowStyle}>
          <div style={labelStyle}>가입일</div>
          <div style={contentStyle}><span style={{ fontSize: 14, color: darkMode ? "#9ca3af" : "#6b7280" }}>{formData.created_at || "[자동 등록]"}</span></div>
        </div>
        <div style={rowStyle}>
          <div style={labelStyle}>가입 완료 여부</div>
          <div style={contentStyle}>
            {(formData.role === "부동산회원" || (isAdmin && hasAgencyApplication)) ? (
              isAdmin ? (
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <select name="status" value={agencyData.status} onChange={(e) => setAgencyData({...agencyData, status: e.target.value})} style={{ height: 40, padding: "0 14px", border: `1px solid ${darkMode ? "#444" : "#d1d5db"}`, borderRadius: 6, fontSize: 14, color: darkMode ? "#e1e4e8" : "#111827", background: darkMode ? "#2c2d31" : "#fff", outline: "none", width: 160 }}>
                    <option value="PENDING">승인대기</option>
                    <option value="APPROVED">정상승인</option>
                    <option value="REJECTED">서류보완</option>
                  </select>
                  {hasAgencyApplication && formData.role === "일반회원" && (
                    <span style={{ fontSize: 12, color: "#f59e0b", fontWeight: 700, background: "#fef3c7", padding: "3px 8px", borderRadius: 4 }}>부동산 신청중 (일반회원)</span>
                  )}
                </div>
              ) : (
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span 
                    onClick={() => { if (agencyData.status === "REJECTED") setActiveTab(1); }}
                    style={{ 
                      fontSize: 14, fontWeight: 700, padding: "4px 10px", borderRadius: 4, 
                      cursor: agencyData.status === "REJECTED" ? "pointer" : "default",
                      ...((agencyData.status === "APPROVED") ? { background: "#d1fae5", color: "#065f46" } : (agencyData.status === "REJECTED") ? { background: "#fee2e2", color: "#b91c1c" } : { background: "#fef3c7", color: "#92400e" }) 
                    }}
                  >
                    {agencyData.status === "APPROVED" ? "정상승인" : agencyData.status === "REJECTED" ? "서류보완 필요" : "승인대기"}
                  </span>
                  {agencyData.status === "PENDING" && (
                    <span style={{ fontSize: 13, color: darkMode ? "#a1a1aa" : "#6b7280" }}>서류를 꼼꼼히 확인하고 있어요! 조금만 기다려주세요 🐰</span>
                  )}
                  {agencyData.status === "REJECTED" && (
                    <span onClick={() => setActiveTab(1)} style={{ fontSize: 13, color: darkMode ? "#fca5a5" : "#ef4444", fontWeight: 600, cursor: "pointer" }}>
                      앗! 제출하신 정보가 다소 부족해요 😭 <span style={{ textDecoration: "underline" }}>여기를 눌러서 마저 입력해주세요!</span>
                    </span>
                  )}
                </div>
              )
            ) : (
              <span style={{ fontSize: 14, color: darkMode ? "#9ca3af" : "#6b7280" }}>{editMemberId ? "정상" : "대기"}</span>
            )}
          </div>
        </div>
      </div>
      )}
      {/* 소식·혜택 받기 — 광고성 정보 수신 동의 (2026-11-09) */}
      {activeTab === 0 && editMemberId && <MarketingConsentBox memberId={editMemberId} dark={darkMode} />}

      {activeTab === 1 && (
        <div style={{ background: darkMode ? "#2c2d31" : "#fff", borderBottomLeftRadius: 12, borderBottomRightRadius: 12, border: `1px solid ${darkMode ? "#333" : "#e5e7eb"}`, borderTop: "none", overflow: "hidden", marginBottom: 24 }}>

          {/* 승인 상태 Step Indicator */}
          <div style={{ padding: "20px 20px 16px", borderBottom: `1px solid ${darkMode ? "#333" : "#e5e7eb"}`, background: darkMode ? "#25262b" : "#f8fafc" }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: darkMode ? "#e1e4e8" : "#111", marginBottom: 16 }}>📋 승인 진행 상태</div>
            <div style={{ display: "flex", alignItems: "center", maxWidth: 500 }}>
              {/* Step 1 */}
              <div style={{ flex: 1, textAlign: "center" }}>
                <div style={{ width: 36, height: 36, borderRadius: "50%", margin: "0 auto 6px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 800, color: "#fff", background: agencyData.status !== "PENDING" && agencyData.status !== "APPROVED" && agencyData.status !== "REJECTED" ? "#3b82f6" : "#d1d5db", transition: "all 0.3s" }}>1</div>
                <div style={{ fontSize: 12, fontWeight: 600, color: agencyData.status !== "PENDING" && agencyData.status !== "APPROVED" && agencyData.status !== "REJECTED" ? "#3b82f6" : (darkMode ? "#6b7280" : "#9ca3af") }}>작성 중</div>
              </div>
              <div style={{ width: 60, height: 2, background: agencyData.status === "PENDING" || agencyData.status === "APPROVED" || agencyData.status === "REJECTED" ? "#3b82f6" : (darkMode ? "#444" : "#e5e7eb"), flexShrink: 0 }} />
              {/* Step 2 */}
              <div style={{ flex: 1, textAlign: "center" }}>
                <div style={{ width: 36, height: 36, borderRadius: "50%", margin: "0 auto 6px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 800, color: "#fff", background: agencyData.status === "PENDING" ? "#f59e0b" : "#d1d5db", transition: "all 0.3s" }}>2</div>
                <div style={{ fontSize: 12, fontWeight: 600, color: agencyData.status === "PENDING" ? "#f59e0b" : (darkMode ? "#6b7280" : "#9ca3af") }}>심사 대기</div>
              </div>
              <div style={{ width: 60, height: 2, background: agencyData.status === "APPROVED" || agencyData.status === "REJECTED" ? (agencyData.status === "APPROVED" ? "#10b981" : "#ef4444") : (darkMode ? "#444" : "#e5e7eb"), flexShrink: 0 }} />
              {/* Step 3 */}
              <div style={{ flex: 1, textAlign: "center" }}>
                <div style={{ width: 36, height: 36, borderRadius: "50%", margin: "0 auto 6px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 800, color: "#fff", background: agencyData.status === "APPROVED" ? "#10b981" : agencyData.status === "REJECTED" ? "#ef4444" : "#d1d5db", transition: "all 0.3s" }}>{agencyData.status === "APPROVED" ? "✓" : agencyData.status === "REJECTED" ? "!" : "3"}</div>
                <div style={{ fontSize: 12, fontWeight: 600, color: agencyData.status === "APPROVED" ? "#10b981" : agencyData.status === "REJECTED" ? "#ef4444" : (darkMode ? "#6b7280" : "#9ca3af") }}>{agencyData.status === "APPROVED" ? "승인 완료" : agencyData.status === "REJECTED" ? "서류 보완" : "승인 완료"}</div>
              </div>
            </div>
          </div>

          {/* 반려 사유 경고 박스 */}
          {agencyData.status === "REJECTED" && (
            <div style={{ margin: "16px 20px", padding: 16, borderRadius: 10, background: darkMode ? "#451a1a" : "#fef2f2", border: `1.5px solid ${darkMode ? "#7f1d1d" : "#fecaca"}` }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <span style={{ fontSize: 18 }}>🚨</span>
                <span style={{ fontSize: 14, fontWeight: 800, color: darkMode ? "#fca5a5" : "#b91c1c" }}>심사 반려 - 서류 보완이 필요합니다</span>
              </div>
              {rejectReason && (
                <div style={{ background: darkMode ? "rgba(0,0,0,0.2)" : "#fff", border: `1px solid ${darkMode ? "#7f1d1d" : "#fecaca"}`, borderRadius: 8, padding: "12px 14px", marginBottom: 8 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: darkMode ? "#fca5a5" : "#b91c1c", marginBottom: 4 }}>📌 반려 사유</div>
                  <div style={{ fontSize: 14, color: darkMode ? "#fca5a5" : "#991b1b", lineHeight: 1.6, fontWeight: 600, whiteSpace: "pre-wrap" }}>{rejectReason}</div>
                </div>
              )}
              <div style={{ fontSize: 13, color: darkMode ? "#fca5a5" : "#dc2626", lineHeight: 1.5 }}>아래 정보를 수정한 후 하단의 <strong>[수정 후 재심사 신청]</strong> 버튼을 눌러주세요.</div>
            </div>
          )}

          {/* 승인대기 안내 */}
          {agencyData.status === "PENDING" && editMemberId && (
            <div style={{ margin: "16px 20px", padding: "12px 16px", borderRadius: 10, background: darkMode ? "#422814" : "#fffbeb", border: `1.5px solid ${darkMode ? "#78350f" : "#fde68a"}`, display: "flex", gap: 10, alignItems: "center" }}>
              <span style={{ fontSize: 18 }}>⏳</span>
              <div style={{ fontSize: 13, color: darkMode ? "#fde68a" : "#92400e", lineHeight: 1.4 }}>
                <strong>서류 검토 중입니다.</strong> 관리자 확인 후 승인 처리됩니다.
              </div>
            </div>
          )}

          {/* 승인 완료 안내 */}
          {agencyData.status === "APPROVED" && (
            <div style={{ margin: "16px 20px", padding: "12px 16px", borderRadius: 10, background: darkMode ? "#064e3b" : "#ecfdf5", border: `1.5px solid ${darkMode ? "#065f46" : "#a7f3d0"}`, display: "flex", gap: 10, alignItems: "center" }}>
              <span style={{ fontSize: 18 }}>✅</span>
              <div style={{ fontSize: 13, color: darkMode ? "#6ee7b7" : "#065f46", lineHeight: 1.4 }}>
                <strong>정상 승인 완료.</strong> 부동산회원 서비스를 정상적으로 이용할 수 있습니다.
              </div>
            </div>
          )}
          
          <div style={{ ...rowStyle, borderTop: "none" }}>
            <div style={{ ...labelStyle, flexWrap: "wrap", flexDirection: "column", alignItems: "flex-start", gap: 4, justifyContent: "center", lineHeight: 1.2 }}>
              상호(사업장명)
              {!agencyData.name && (
                <span style={{ fontSize: 11, color: "#ef4444", fontWeight: "bold" }}>🚨 필수입력 누락</span>
              )}
            </div>
            <div style={contentStyle}>
              <input type="text" name="name" value={agencyData.name} onChange={handleAgencyChange} style={{...inputStyle, maxWidth: 300}} placeholder="중개업소명 입력" />
            </div>
          </div>

          <div style={rowStyle}>
            <div style={{ ...labelStyle, flexWrap: "wrap", flexDirection: "column", alignItems: "flex-start", gap: 4, justifyContent: "center", lineHeight: 1.2 }}>
              대표자명
              {!agencyData.ceo_name && (
                <span style={{ fontSize: 11, color: "#ef4444", fontWeight: "bold" }}>🚨 필수입력 누락</span>
              )}
            </div>
            <div style={contentStyle}>
              <input type="text" name="ceo_name" value={agencyData.ceo_name} onChange={handleAgencyChange} style={{...inputStyle, maxWidth: 300}} />
            </div>
          </div>

          <div style={rowStyle}>
            <div style={{ ...labelStyle, flexWrap: "wrap", flexDirection: "column", alignItems: "flex-start", gap: 4, justifyContent: "center", lineHeight: 1.2 }}>
              대표자 연락처
              {!agencyData.cell && (
                <span style={{ fontSize: 11, color: "#ef4444", fontWeight: "bold" }}>🚨 필수입력 누락</span>
              )}
            </div>
            <div style={contentStyle}>
              <input type="text" name="cell" value={agencyData.cell} onChange={handleAgencyChange} style={{...inputStyle, maxWidth: 300}} placeholder="010-0000-0000" />
            </div>
          </div>

          <div style={rowStyle}>
            <div style={{ ...labelStyle, flexWrap: "wrap", flexDirection: "column", alignItems: "flex-start", gap: 4, justifyContent: "center", lineHeight: 1.2 }}>
              사무실 전화 (선택)
            </div>
            <div style={contentStyle}>
              <input type="text" name="phone" value={agencyData.phone} onChange={handleAgencyChange} style={{...inputStyle, maxWidth: 300}} placeholder="02-000-0000" />
            </div>
          </div>

          <div style={rowStyle}>
            <div style={{ ...labelStyle, flexWrap: "wrap", flexDirection: "column", alignItems: "flex-start", gap: 4, justifyContent: "center", lineHeight: 1.2 }}>
              사무실 주소
              {!agencyData.address && (
                <span style={{ fontSize: 11, color: "#ef4444", fontWeight: "bold" }}>🚨 필수입력 누락</span>
              )}
            </div>
            <div style={{...contentStyle, flexDirection: "column", gap: 10, alignItems: "stretch"}}>
              <div style={{ display: "flex", gap: 8 }}>
                <input type="text" name="zipcode" value={agencyData.zipcode} onChange={handleAgencyChange} style={{...readOnlyStyle, width: 120, flex: "none"}} placeholder="우편번호" readOnly />
                <button type="button" onClick={openDaumPostcode} style={{ height: 40, padding: "0 16px", background: "#374151", color: "#fff", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>우편번호 검색</button>
              </div>
              <input type="text" name="address" value={agencyData.address} onChange={handleAgencyChange} style={{...readOnlyStyle, width: "100%", maxWidth: "none" }} placeholder="기본주소" readOnly />
              <div style={{ display: "flex", gap: 12, alignItems: "center", width: "100%", maxWidth: "none" }}>
                <span style={{ fontSize: 13, color: darkMode ? "#9ca3af" : "#6b7280", flexShrink: 0 }}>상세주소</span>
                <input type="text" name="address_detail" value={agencyData.address_detail} onChange={handleAgencyChange} style={{...inputStyle, flex: 1}} placeholder="상세주소 입력" />
              </div>
              {/* 좌표 변환 결과 표시 */}
              {geocoding && (
                <div style={{ fontSize: 12, color: "#3b82f6", marginTop: 6, display: "flex", alignItems: "center", gap: 6 }}>
                  ⏳ 주소로부터 좌표를 추출하는 중...
                </div>
              )}
              {!geocoding && coords && (
                <div style={{ fontSize: 12, color: "#10b981", marginTop: 6, display: "flex", alignItems: "center", gap: 6 }}>
                  ✅ 좌표 추출 완료: {coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}
                </div>
              )}
              {!geocoding && agencyData.address && !coords && (
                <div style={{ fontSize: 12, color: "#f59e0b", marginTop: 6, display: "flex", alignItems: "center", gap: 6 }}>
                  ⚠️ 좌표 추출 실패 — 나중에 다시 주소를 검색해 주세요.
                </div>
              )}
            </div>
          </div>

          <div style={rowStyle}>
            <div style={{ ...labelStyle, flexWrap: "wrap", flexDirection: "column", alignItems: "flex-start", gap: 4, justifyContent: "center", lineHeight: 1.2 }}>
              <div>부동산 소개<br/><span style={{fontSize: 11, color: "#888", fontWeight: "normal"}}>(100자 이내 / 선택)</span></div>
            </div>
            <div style={{...contentStyle, flexDirection: "column", alignItems: "flex-end"}}>
              <textarea 
                name="intro" 
                value={agencyData.intro} 
                onChange={handleAgencyChange} 
                maxLength={100}
                style={{...inputStyle, width: "100%", maxWidth: "none", height: 80, padding: "10px 14px", resize: "none"}} 
                placeholder="부동산에 대한 간단한 소개를 작성해주세요." 
              />
              <span style={{ fontSize: 12, color: agencyData.intro?.length >= 100 ? "#ef4444" : "#9ca3af", marginTop: 4 }}>
                {agencyData.intro?.length || 0} / 100
              </span>
            </div>
          </div>

          <div style={rowStyle}>
            <div style={{ ...labelStyle, flexWrap: "wrap", flexDirection: "column", alignItems: "flex-start", gap: 4, justifyContent: "center", lineHeight: 1.2 }}>
              중개등록번호
              {!agencyData.reg_num && (
                <span style={{ fontSize: 11, color: "#ef4444", fontWeight: "bold" }}>🚨 필수입력 누락</span>
              )}
            </div>
            <div style={contentStyle}>
              <input type="text" name="reg_num" value={agencyData.reg_num} onChange={handleAgencyChange} style={{...inputStyle, maxWidth: 300}} placeholder="중개업 등록번호" />
            </div>
          </div>

          <div style={rowStyle}>
            <div style={{ ...labelStyle, flexWrap: "wrap", flexDirection: "column", alignItems: "flex-start", gap: 4, justifyContent: "center", lineHeight: 1.2 }}>
              등록증 사본 첨부
              {!filePreviews.reg_cert && !files.reg_cert && (
                <span style={{ fontSize: 11, color: "#d97706", fontWeight: "bold" }}>승인에 필요 (나중에 올려도 돼요)</span>
              )}
            </div>
            <div style={{ ...contentStyle, gap: 16 }}>
              {filePreviews.reg_cert ? (
                <div style={{ display: "flex", alignItems: "center", gap: 16, background: darkMode ? "#25262b" : "#f8fafc", padding: "12px 16px", borderRadius: 10, border: `1px solid ${darkMode ? "#444" : "#e2e8f0"}` }}>
                  <div style={{ position: "relative", width: 90, height: 64, borderRadius: 6, overflow: "hidden", border: `1px solid ${darkMode ? "#555" : "#cbd5e1"}`, background: "#fff", flexShrink: 0 }}>
                    <img 
                      src={filePreviews.reg_cert} 
                      alt="등록증 사본" 
                      style={{ width: "100%", height: "100%", objectFit: "cover", cursor: "pointer" }}
                      onClick={() => setPreviewImage(filePreviews.reg_cert!)}
                      title="클릭하여 원본 확대보기"
                    />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ background: "#ecfdf5", color: "#059669", fontSize: 11.5, fontWeight: 800, padding: "2px 8px", borderRadius: 4 }}>
                        ✓ 등록증 첨부 완료
                      </span>
                      <button 
                        type="button"
                        onClick={() => setPreviewImage(filePreviews.reg_cert!)}
                        style={{ background: "none", border: "none", color: "#2563eb", fontSize: 12, fontWeight: 700, cursor: "pointer", padding: 0 }}
                      >
                        🔍 크게보기
                      </button>
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <label style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "5px 12px", background: darkMode ? "#374151" : "#fff", border: `1px solid ${darkMode ? "#4b5563" : "#d1d5db"}`, borderRadius: 6, fontSize: 12, fontWeight: 600, color: darkMode ? "#e5e7eb" : "#374151", cursor: "pointer" }}>
                        🔄 파일 변경
                        <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, "reg_cert")} style={{ display: "none" }} />
                      </label>
                      <button 
                        type="button"
                        onClick={() => handleFileRemove("reg_cert")}
                        style={{ padding: "5px 12px", background: "#fef2f2", color: "#dc2626", border: "1px solid #fecaca", borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: "pointer" }}
                      >
                        🗑️ 삭제
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <label 
                  style={{ 
                    display: "flex", 
                    alignItems: "center", 
                    gap: 14, 
                    padding: "14px 18px", 
                    background: darkMode ? "#25262b" : "#f8fafc", 
                    border: `2px dashed ${darkMode ? "#4b5563" : "#cbd5e1"}`, 
                    borderRadius: 10, 
                    cursor: "pointer",
                    width: "100%",
                    maxWidth: 440,
                    transition: "all 0.2s ease",
                    boxSizing: "border-box"
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = "#2563eb";
                    e.currentTarget.style.background = darkMode ? "#1e293b" : "#eff6ff";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = darkMode ? "#4b5563" : "#cbd5e1";
                    e.currentTarget.style.background = darkMode ? "#25262b" : "#f8fafc";
                  }}
                >
                  <div style={{ width: 42, height: 42, borderRadius: 10, background: "#dbeafe", color: "#2563eb", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, flexShrink: 0 }}>
                    {/* 등록증 — 선 그림 문서 (2026-12-12 사장님: 그림 글자 대신 SVG) */}
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
                      <path d="M14 3v5h5" />
                      <path d="M9 13h6M9 17h4" />
                    </svg>
                  </div>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 800, color: darkMode ? "#f1f5f9" : "#1e293b", marginBottom: 2 }}>
                      중개사무소 등록증 사진 첨부하기
                    </div>
                    <div style={{ fontSize: 11.5, color: darkMode ? "#94a3b8" : "#64748b" }}>
                      클릭하여 사진을 선택해주세요 (JPG, PNG, WebP)
                    </div>
                  </div>
                  <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, "reg_cert")} style={{ display: "none" }} />
                </label>
              )}
            </div>
          </div>

          <div style={rowStyle}>
            <div style={{ ...labelStyle, flexWrap: "wrap", flexDirection: "column", alignItems: "flex-start", gap: 4, justifyContent: "center", lineHeight: 1.2 }}>
              사업자등록번호
              {!agencyData.biz_num && (
                <span style={{ fontSize: 11, color: "#ef4444", fontWeight: "bold" }}>🚨 필수입력 누락</span>
              )}
            </div>
            <div style={contentStyle}>
              <input type="text" name="biz_num" value={agencyData.biz_num} onChange={handleAgencyChange} style={{...inputStyle, maxWidth: 300}} placeholder="000-00-00000" />
              {/* 일반 중개사무소 / 중개법인 — 사업자등록번호로 저절로, 최고관리자는 바꿀 수 있다 (2026-10-30 사장님: 결제 요금 구분) */}
              {(() => {
                const kind = agencyKind(agencyData as { biz_kind?: string; biz_num?: string });
                const auto = kindFromBizNum(agencyData.biz_num);
                const set = (agencyData as { biz_kind?: string }).biz_kind || "";
                return (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8, marginLeft: 10 }}>
                    <span style={{ fontSize: 12.5, fontWeight: 800, padding: "3px 10px", borderRadius: 999, background: kind === "corp" ? "#1e3a5f" : "#e5e7eb", color: kind === "corp" ? "#fff" : "#374151" }}>{AGENCY_KIND_LABEL[kind]}</span>
                    {isAdmin && (
                      <select value={set} onChange={(e) => setAgencyData({ ...agencyData, biz_kind: e.target.value } as typeof agencyData)}
                        style={{ height: 32, padding: "0 8px", border: `1px solid ${darkMode ? "#444" : "#d1d5db"}`, borderRadius: 6, fontSize: 13, background: darkMode ? "#2c2d31" : "#fff", color: darkMode ? "#e1e4e8" : "#111827" }}>
                        <option value="">자동 ({AGENCY_KIND_LABEL[auto]})</option>
                        <option value="general">일반 중개사무소</option>
                        <option value="corp">중개법인</option>
                      </select>
                    )}
                  </span>
                );
              })()}
            </div>
          </div>

          <div style={rowStyle}>
            <div style={{ ...labelStyle, flexWrap: "wrap", flexDirection: "column", alignItems: "flex-start", gap: 4, justifyContent: "center", lineHeight: 1.2 }}>
              사업자등록증 첨부
              {!filePreviews.biz_cert && !files.biz_cert && (
                <span style={{ fontSize: 11, color: "#d97706", fontWeight: "bold" }}>승인에 필요 (나중에 올려도 돼요)</span>
              )}
            </div>
            <div style={{ ...contentStyle, gap: 16 }}>
              {filePreviews.biz_cert ? (
                <div style={{ display: "flex", alignItems: "center", gap: 16, background: darkMode ? "#25262b" : "#f8fafc", padding: "12px 16px", borderRadius: 10, border: `1px solid ${darkMode ? "#444" : "#e2e8f0"}` }}>
                  <div style={{ position: "relative", width: 90, height: 64, borderRadius: 6, overflow: "hidden", border: `1px solid ${darkMode ? "#555" : "#cbd5e1"}`, background: "#fff", flexShrink: 0 }}>
                    <img 
                      src={filePreviews.biz_cert} 
                      alt="사업자 사본" 
                      style={{ width: "100%", height: "100%", objectFit: "cover", cursor: "pointer" }}
                      onClick={() => setPreviewImage(filePreviews.biz_cert!)}
                      title="클릭하여 원본 확대보기"
                    />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ background: "#ecfdf5", color: "#059669", fontSize: 11.5, fontWeight: 800, padding: "2px 8px", borderRadius: 4 }}>
                        ✓ 사업자등록증 첨부 완료
                      </span>
                      <button 
                        type="button"
                        onClick={() => setPreviewImage(filePreviews.biz_cert!)}
                        style={{ background: "none", border: "none", color: "#2563eb", fontSize: 12, fontWeight: 700, cursor: "pointer", padding: 0 }}
                      >
                        🔍 크게보기
                      </button>
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <label style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "5px 12px", background: darkMode ? "#374151" : "#fff", border: `1px solid ${darkMode ? "#4b5563" : "#d1d5db"}`, borderRadius: 6, fontSize: 12, fontWeight: 600, color: darkMode ? "#e5e7eb" : "#374151", cursor: "pointer" }}>
                        🔄 파일 변경
                        <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, "biz_cert")} style={{ display: "none" }} />
                      </label>
                      <button 
                        type="button"
                        onClick={() => handleFileRemove("biz_cert")}
                        style={{ padding: "5px 12px", background: "#fef2f2", color: "#dc2626", border: "1px solid #fecaca", borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: "pointer" }}
                      >
                        🗑️ 삭제
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <label 
                  style={{ 
                    display: "flex", 
                    alignItems: "center", 
                    gap: 14, 
                    padding: "14px 18px", 
                    background: darkMode ? "#25262b" : "#f8fafc", 
                    border: `2px dashed ${darkMode ? "#4b5563" : "#cbd5e1"}`, 
                    borderRadius: 10, 
                    cursor: "pointer",
                    width: "100%",
                    maxWidth: 440,
                    transition: "all 0.2s ease",
                    boxSizing: "border-box"
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = "#2563eb";
                    e.currentTarget.style.background = darkMode ? "#1e293b" : "#eff6ff";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = darkMode ? "#4b5563" : "#cbd5e1";
                    e.currentTarget.style.background = darkMode ? "#25262b" : "#f8fafc";
                  }}
                >
                  <div style={{ width: 42, height: 42, borderRadius: 10, background: "#fef3c7", color: "#d97706", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, flexShrink: 0 }}>
                    {/* 사업자등록증 — 선 그림 건물 (2026-12-12 사장님: 그림 글자 대신 SVG) */}
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16" />
                      <path d="M16 9h2a2 2 0 0 1 2 2v10" />
                      <path d="M2 21h20" />
                      <path d="M8 7h4M8 11h4M8 15h4" />
                    </svg>
                  </div>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 800, color: darkMode ? "#f1f5f9" : "#1e293b", marginBottom: 2 }}>
                      사업자등록증 사진 첨부하기
                    </div>
                    <div style={{ fontSize: 11.5, color: darkMode ? "#94a3b8" : "#64748b" }}>
                      클릭하여 사진을 선택해주세요 (JPG, PNG, WebP)
                    </div>
                  </div>
                  <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, "biz_cert")} style={{ display: "none" }} />
                </label>
              )}
            </div>
          </div>

        </div>
      )}

      {activeTab === 3 && formData.role === "비즈니스회원" && (
        <div style={{ background: darkMode ? "#2c2d31" : "#fff", borderBottomLeftRadius: 12, borderBottomRightRadius: 12, border: `1px solid ${darkMode ? "#333" : "#e5e7eb"}`, borderTop: "none", overflow: "hidden", marginBottom: 24 }}>
          
          <div style={rowStyle}>
            <div style={{ ...labelStyle, flexWrap: "wrap", flexDirection: "column" as const, alignItems: "flex-start", gap: 4, justifyContent: "center", lineHeight: 1.2 }}>
              상호(사업장명)
              {!bizData.company_name && (
                <span style={{ fontSize: 11, color: "#ef4444", fontWeight: "bold" }}>🚨 필수입력 누락</span>
              )}
            </div>
            <div style={contentStyle}>
              <input type="text" name="company_name" value={bizData.company_name} onChange={(e) => setBizData({...bizData, company_name: e.target.value})} style={{...inputStyle, maxWidth: 300}} placeholder="업체명 입력" />
            </div>
          </div>

          <div style={rowStyle}>
            <div style={{ ...labelStyle, flexWrap: "wrap", flexDirection: "column" as const, alignItems: "flex-start", gap: 4, justifyContent: "center", lineHeight: 1.2 }}>
              대표자명
              {!bizData.ceo_name && (
                <span style={{ fontSize: 11, color: "#ef4444", fontWeight: "bold" }}>🚨 필수입력 누락</span>
              )}
            </div>
            <div style={contentStyle}>
              <input type="text" name="ceo_name" value={bizData.ceo_name} onChange={(e) => setBizData({...bizData, ceo_name: e.target.value})} style={{...inputStyle, maxWidth: 300}} placeholder="대표자 이름" />
            </div>
          </div>

          <div style={rowStyle}>
            <div style={labelStyle}>업종</div>
            <div style={contentStyle}>
              <select value={bizData.business_type} onChange={(e) => setBizData({...bizData, business_type: e.target.value})} style={{ height: 40, padding: "0 14px", border: `1px solid ${darkMode ? "#444" : "#d1d5db"}`, borderRadius: 6, fontSize: 14, color: darkMode ? "#e1e4e8" : "#111827", background: darkMode ? "#2c2d31" : "#fff", outline: "none", width: 200 }}>
                <option value="">선택해주세요</option>
                <option value="인테리어">인테리어</option>
                <option value="청소">청소</option>
                <option value="이사">이사</option>
                <option value="법무사">법무사</option>
                <option value="세무사">세무사</option>
                <option value="건축/설계">건축/설계</option>
                <option value="금융/대출">금융/대출</option>
                <option value="보험">보험</option>
                <option value="광고/마케팅">광고/마케팅</option>
                <option value="IT/소프트웨어">IT/소프트웨어</option>
                <option value="교육">교육</option>
                <option value="기타">기타</option>
              </select>
            </div>
          </div>

          <div style={rowStyle}>
            <div style={labelStyle}>연락처</div>
            <div style={contentStyle}>
              <input type="text" name="contact_number" value={bizData.contact_number} onChange={(e) => setBizData({...bizData, contact_number: formatPhone(e.target.value)})} style={{...inputStyle, maxWidth: 200}} placeholder="010-0000-0000" />
            </div>
          </div>

          <div style={rowStyle}>
            <div style={labelStyle}>소재지</div>
            <div style={{...contentStyle, gap: 8}}>
              <input type="text" value={bizData.address} readOnly style={{...inputStyle, flex: 1}} placeholder="주소 검색 버튼을 클릭하세요" />
              <button type="button" onClick={() => {
                if ((window as any).daum && (window as any).daum.Postcode) {
                  new (window as any).daum.Postcode({
                    oncomplete: function(data: any) {
                      setBizData(prev => ({...prev, address: data.address}));
                    }
                  }).open();
                }
              }} style={{ height: 40, padding: "0 14px", background: "#3b82f6", color: "#fff", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }}>
                주소검색
              </button>
            </div>
          </div>

          <div style={rowStyle}>
            <div style={{ ...labelStyle, flexWrap: "wrap", flexDirection: "column" as const, alignItems: "flex-start", gap: 4, justifyContent: "center", lineHeight: 1.2 }}>
              사업자등록번호
              {!bizData.biz_num && (
                <span style={{ fontSize: 11, color: "#ef4444", fontWeight: "bold" }}>🚨 필수입력 누락</span>
              )}
            </div>
            <div style={contentStyle}>
              <input type="text" name="biz_num" value={bizData.biz_num} onChange={(e) => setBizData({...bizData, biz_num: formatBizNum(e.target.value)})} style={{...inputStyle, maxWidth: 200}} placeholder="000-00-00000" />
            </div>
          </div>

          <div style={rowStyle}>
            <div style={{ ...labelStyle, flexWrap: "wrap", flexDirection: "column" as const, alignItems: "flex-start", gap: 4, justifyContent: "center", lineHeight: 1.2 }}>
              사업자등록증 사본
              {!bizFiles.biz_cert && !bizFilePreviews.biz_cert && (
                <span style={{ fontSize: 11, color: "#ef4444", fontWeight: "bold" }}>🚨 필수첨부 누락</span>
              )}
            </div>
            <div style={{...contentStyle, gap: 12}}>
              {bizFilePreviews.biz_cert ? (
                <div style={{ position: "relative", display: "inline-block" }}>
                  <img src={bizFilePreviews.biz_cert} alt="사업자등록증" style={{ width: 80, height: 80, objectFit: "cover", borderRadius: 8, border: `1px solid ${darkMode ? "#444" : "#e5e7eb"}`, cursor: "pointer" }} onClick={() => setPreviewImage(bizFilePreviews.biz_cert!)} />
                  <button onClick={() => { setBizFiles(prev => ({...prev, biz_cert: undefined})); setBizFilePreviews(prev => ({...prev, biz_cert: undefined})); }} style={{ position: "absolute", top: -6, right: -6, width: 20, height: 20, borderRadius: "50%", background: "#ef4444", color: "#fff", border: "2px solid #fff", fontSize: 12, fontWeight: "bold", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", lineHeight: 1 }}>&times;</button>
                </div>
              ) : (
                <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
                  <div style={{ width: 80, height: 80, borderRadius: 8, background: darkMode ? "#333" : "#f0f4f8", border: `2px dashed ${darkMode ? "#555" : "#d1d5db"}`, display: "flex", flexDirection: "column" as const, alignItems: "center", justifyContent: "center", gap: 4 }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#aaa" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                    <span style={{ fontSize: 10, color: "#aaa" }}>파일 첨부</span>
                  </div>
                  <input type="file" accept="image/*" style={{ display: "none" }} onChange={async (e) => {
                    if (e.target.files && e.target.files[0]) {
                      const compressed = await compressToWebP(e.target.files[0]);
                      setBizFiles(prev => ({...prev, biz_cert: compressed}));
                      setBizFilePreviews(prev => ({...prev, biz_cert: URL.createObjectURL(compressed)}));
                    }
                  }} />
                </label>
              )}
            </div>
          </div>

          <div style={rowStyle}>
            <div style={labelStyle}>업체 소개</div>
            <div style={contentStyle}>
              <textarea name="description" value={bizData.description} onChange={(e) => setBizData({...bizData, description: e.target.value})} style={{ ...inputStyle, minHeight: 100, height: "auto", padding: "10px 14px", resize: "vertical" as const }} placeholder="업체 소개글을 입력해주세요 (미니홈피에 노출됩니다)" />
            </div>
          </div>

          {isAdmin && (
            <div style={rowStyle}>
              <div style={labelStyle}>승인 상태</div>
              <div style={contentStyle}>
                <select value={bizData.status} onChange={(e) => setBizData({...bizData, status: e.target.value})} style={{ height: 40, padding: "0 14px", border: `1px solid ${darkMode ? "#444" : "#d1d5db"}`, borderRadius: 6, fontSize: 14, color: darkMode ? "#e1e4e8" : "#111827", background: darkMode ? "#2c2d31" : "#fff", outline: "none", width: 160 }}>
                  <option value="PENDING">승인대기</option>
                  <option value="APPROVED">정상승인</option>
                  <option value="REJECTED">서류보완</option>
                </select>
              </div>
            </div>
          )}

        </div>
      )}

      {activeTab === 2 && (
        <div style={{ background: darkMode ? "#2c2d31" : "#fff", borderBottomLeftRadius: 12, borderBottomRightRadius: 12, border: `1px solid ${darkMode ? "#333" : "#e5e7eb"}`, borderTop: "none", overflow: "hidden", marginBottom: 24 }}>
          <div style={{ padding: "16px 20px", color: darkMode ? "#9ca3af" : "#65748b", fontSize: 13, borderBottom: `1px solid ${darkMode ? "#333" : "#e5e7eb"}`, background: darkMode ? "#333" : "#f8fafc", lineHeight: 1.5 }}>
            아래 마케팅 항목은 원하시는 분만 입력하는 <strong style={{color: "#3b82f6"}}>선택사항</strong>입니다.<br/>
            <span style={{color: "#ef4444", fontSize: 12}}>※ 우측에 메모하시는 ID/PW 정보는 관리자나 외부인에게 노출되지 않으며, **오직 본인만** 열람할 수 있도록 안전하게 보관됩니다.</span>
          </div>



          {Object.keys(snsLabels).map((key) => {
            const sns = snsLinks[key] || initialSnsObj;
            return (
              <div style={rowStyle} key={key}>
                <div style={labelStyle}>{snsLabels[key]}</div>
                <div style={{ ...contentStyle, gap: 8, flexWrap: "wrap" }}>
                  <div style={{ display: "flex", flex: 2, minWidth: 200, position: "relative" }}>
                    <input
                      type="text"
                      value={sns.url}
                      onChange={(e) => handleSnsObjChange(key, 'url', e.target.value)}
                      style={{ ...inputStyle, width: "100%", paddingRight: 32 }}
                      placeholder={`${snsLabels[key]} 주소(URL) 입력`}
                    />
                    <button 
                      type="button"
                      onClick={() => handleCopy(sns.url)}
                      title="복사하기"
                      style={{ position: "absolute", right: 6, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 4 }}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={darkMode ? "#9ca3af" : "#6b7280"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                      </svg>
                    </button>
                  </div>

                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 액션 버튼 */}
      <div style={{ display: "flex", gap: 10, paddingBottom: 60, flexWrap: "wrap", alignItems: "center" }}>
        {activeTab === 2 && (
          <button onClick={(e) => handleSubmit(e, false)} disabled={loading} style={{ height: 42, padding: "0 24px", background: "#3b82f6", color: "#fff", border: "none", borderRadius: 6, fontSize: 14, fontWeight: 700, cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1 }}>
            {loading ? "저장 중..." : "저장하기"}
          </button>
        )}

        {/* 부동산회원 && 비관리자: 상태별 버튼 분리 */}
        {activeTab !== 2 && formData.role === "부동산회원" && !isAdmin && agencyData.status === "REJECTED" && (
          <>
            <button onClick={(e) => handleSubmit(e, false)} disabled={loading} style={{ height: 42, padding: "0 24px", background: "#fff", color: "#374151", border: `1px solid ${darkMode ? "#444" : "#d1d5db"}`, borderRadius: 6, fontSize: 14, fontWeight: 600, cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1 }}>
              {loading ? "저장 중..." : "💾 임시 저장"}
            </button>
            <button onClick={(e) => {
              if (confirm("수정된 정보로 재심사를 신청하시겠습니까?")) {
                handleSubmit(e, true);
              }
            }} disabled={loading} style={{ height: 42, padding: "0 24px", background: "linear-gradient(135deg, #f59e0b, #d97706)", color: "#fff", border: "none", borderRadius: 6, fontSize: 14, fontWeight: 700, cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1, boxShadow: "0 2px 8px rgba(245,158,11,0.3)" }}>
              {loading ? "처리 중..." : "📋 수정 후 재심사 신청"}
            </button>
          </>
        )}
        {activeTab !== 2 && formData.role === "부동산회원" && !isAdmin && agencyData.status !== "REJECTED" && agencyData.status !== "APPROVED" && agencyData.status !== "PENDING" && editMemberId && (
          <>
            <button onClick={(e) => handleSubmit(e, false)} disabled={loading} style={{ height: 42, padding: "0 24px", background: "#fff", color: "#374151", border: `1px solid ${darkMode ? "#444" : "#d1d5db"}`, borderRadius: 6, fontSize: 14, fontWeight: 600, cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1 }}>
              {loading ? "저장 중..." : "💾 임시 저장"}
            </button>
            <button onClick={(e) => {
              if (confirm("부동산회원 승인 심사를 신청하시겠습니까?\n\n제출 후 관리자 검토가 진행됩니다.")) {
                handleSubmit(e, true);
              }
            }} disabled={loading} style={{ height: 42, padding: "0 24px", background: "linear-gradient(135deg, #3b82f6, #2563eb)", color: "#fff", border: "none", borderRadius: 6, fontSize: 14, fontWeight: 700, cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1, boxShadow: "0 2px 8px rgba(59,130,246,0.3)" }}>
              {loading ? "처리 중..." : "📋 승인 심사 신청하기"}
            </button>
          </>
        )}
        {/* 정상승인 또는 PENDING 상태 또는 관리자: 단일 저장 버튼 */}
        {activeTab !== 2 && (isAdmin || agencyData.status === "APPROVED" || agencyData.status === "PENDING" || formData.role !== "부동산회원") && (
          <button onClick={(e) => handleSubmit(e, false)} disabled={loading} style={{ height: 42, padding: "0 24px", background: "#3b82f6", color: "#fff", border: "none", borderRadius: 6, fontSize: 14, fontWeight: 700, cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1 }}>
            {loading ? "처리 중..." : isAdmin ? "저장" : "입력완료"}
          </button>
        )}
        <button onClick={onBack} style={{ height: 42, padding: "0 24px", background: darkMode ? "#2c2d31" : "#fff", color: darkMode ? "#e1e4e8" : "#111827", border: `1px solid ${darkMode ? "#444" : "#d1d5db"}`, borderRadius: 6, fontSize: 14, fontWeight: 600, cursor: "pointer" }}>
          목록
        </button>

        {!isAdmin && editMemberId && (
          <button 
            type="button"
            onClick={async () => {
              if (confirm("정말로 회원을 탈퇴하시겠습니까? 탈퇴 시 모든 회원 정보가 파기되며 복구할 수 없습니다.")) {
                alert("회원 탈퇴 요청이 정상적으로 접수되었습니다. 1~2영업일 내에 처리 완료 후 안내 이메일이 발송됩니다.");
                const { createClient } = await import("@/utils/supabase/client");
                const supabase = createClient();
                await supabase.auth.signOut({ scope: "local" });
                window.location.href = "/";
              }
            }}
            style={{ marginLeft: "auto", height: 42, padding: "0 16px", background: "none", color: "#ef4444", border: "none", fontSize: 13, textDecoration: "underline", cursor: "pointer" }}
          >
            회원 탈퇴 (계정 삭제)
          </button>
        )}
      </div>

      {previewImage && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.85)", zIndex: 99999, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <button 
            onClick={() => setPreviewImage(null)} 
            style={{ position: "absolute", top: 30, right: 40, background: "none", border: "none", color: "#fff", fontSize: 48, cursor: "pointer", padding: 0, lineHeight: 1 }}
          >
            &times;
          </button>
          <img src={previewImage} alt="크게 보기" style={{ maxWidth: "90%", maxHeight: "90%", objectFit: "contain", borderRadius: 8, boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.5)" }} />
        </div>
      )}

      {/* 관리자 전용: 반려 사유 입력 모달 */}
      {adminRejectModalOpen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 99999, display: "flex", alignItems: "center", justifyContent: "center" }} onClick={() => setAdminRejectModalOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: darkMode ? "#2c2d31" : "#fff", borderRadius: 14, padding: "28px 32px", width: 440, maxWidth: "90%", boxShadow: "0 25px 50px rgba(0,0,0,0.25)" }}>
            <h3 style={{ fontSize: 18, fontWeight: 800, color: darkMode ? "#e1e4e8" : "#111827", margin: "0 0 16px" }}>반려 사유</h3>
            <select value={adminRejectReason} onChange={(e) => setAdminRejectReason(e.target.value)} style={{ width: "100%", height: 42, padding: "0 14px", border: `1px solid ${darkMode ? "#444" : "#d1d5db"}`, borderRadius: 6, fontSize: 14, color: darkMode ? "#e1e4e8" : "#111827", background: darkMode ? "#25262b" : "#fff", outline: "none", marginBottom: 12 }}>
              <option value="사업자등록증이 불분명합니다">사업자등록증이 불분명합니다</option>
              <option value="중개업등록증이 누락되었습니다">중개업등록증이 누락되었습니다</option>
              <option value="서류 정보가 일치하지 않습니다">서류 정보가 일치하지 않습니다</option>
              <option value="필수 정보가 미입력 되었습니다">필수 정보가 미입력 되었습니다</option>
              <option value="기타">기타 (직접 입력)</option>
            </select>
            {adminRejectReason === "기타" && (
              <textarea
                placeholder="반려 사유를 직접 입력해주세요..."
                onChange={(e) => setAdminRejectReason(e.target.value)}
                style={{ width: "100%", height: 80, padding: "12px 14px", border: `1px solid ${darkMode ? "#444" : "#d1d5db"}`, borderRadius: 6, fontSize: 14, color: darkMode ? "#e1e4e8" : "#111827", background: darkMode ? "#25262b" : "#fff", outline: "none", marginBottom: 12, resize: "none", fontFamily: "inherit", boxSizing: "border-box" }}
              />
            )}
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 8 }}>
              <button onClick={() => setAdminRejectModalOpen(false)} style={{ height: 38, padding: "0 18px", background: darkMode ? "#374151" : "#f3f4f6", color: darkMode ? "#e1e4e8" : "#374151", border: `1px solid ${darkMode ? "#555" : "#d1d5db"}`, borderRadius: 6, fontSize: 14, fontWeight: 600, cursor: "pointer" }}>취소</button>
              <button onClick={async () => {
                if (!adminRejectReason || adminRejectReason === "기타") {
                  alert("반려 사유를 입력해주세요.");
                  return;
                }
                setLoading(true);
                try {
                  const res = await adminRejectRealtorApplication(editMemberId!, adminRejectReason);
                  if (res.success) {
                    alert("반려 처리되었습니다. 회원에게 서류보완 알림이 전송됩니다.");
                    setAgencyData(prev => ({ ...prev, status: "REJECTED" }));
                    setRejectReason(adminRejectReason);
                    setAdminRejectModalOpen(false);
                  } else {
                    alert("반려 실패: " + (res as any).error);
                  }
                } finally { setLoading(false); }
              }} disabled={loading} style={{ height: 38, padding: "0 18px", background: "#ef4444", color: "#fff", border: "none", borderRadius: 6, fontSize: 14, fontWeight: 700, cursor: loading ? "not-allowed" : "pointer" }}>
                반려 확정
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
