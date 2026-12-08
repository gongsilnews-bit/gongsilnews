"use client";

import React from "react";
import Link from "next/link";
import { ProTag } from "@/components/admin/ProBadge";

/**
 * 공실마케팅 금액안내 (/newsrealty/pricing) — 브루 가격 정책(vrew.ai/ko/payment/pricepolicy)과 같은 틀 (2026-10-26 사장님: "똑같이")
 *  큰 제목 → [월 구독 | 연 구독] → 요금제 칸(추천 띠 · 아이콘 · 가격 · 월 환산 · 시작하기 · 기본 제공 · 사용 가능 항목 · 특별한 기능) → 안내 → "모든 플랜에서" 알약 줄
 * 요금제: 공실뉴스부동산(무료) · 공실뉴스부동산 PRO(정가 월 5만 → 할인 월 3만 / 1년 36만, 옛 스튜디오회원) · 비즈니스회원 (2026-11-04 등급 확정)
 */
const ACCENT = "#e8890c";
const SOFT = "#fdf4e7";
const LINE = "#e5e7eb";

type Plan = {
  key: string; name: string; pro?: boolean; icon: React.ReactNode; tag?: string;
  price: (y: boolean) => { won: string; per: string; sub?: string; day?: string; year?: string; was?: string };
  cta: { label: string; href: string; solid?: boolean };
  base: string[];
  items: string[];
  extraTitle: string;
  extra: string[];
};

const ic = (d: string) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);

/**
 * 2026-10-26 사장님: Free · Basic · Standard · 법인/기업/단체/기관용 네 칸 — 금액·항목은 "일단 랜덤"(임시).
 * 2026-10-31 사장님 확정: 유료는 스튜디오회원 하나 (마케팅회원 없앰 · 일반 사무소와 중개법인 같은 금액)
 *  정가 월 5만 → 특별 할인 월 3만 · 1년 36만. 비즈니스회원은 그대로. 공실 등록은 무료·스튜디오 모두 제한 없음.
 *  항목은 회의 권한표대로 (docs 없음 — 메모 studio-pricing-strategy)
 */
export const TEMP_PRICES = false;
/* 연 구독만 받는다 (2026-10-30 사장님) — 큰 글자는 월 금액, 작게 1년 결제 금액 · 하루 금액 (연 금액만 크면 부담스러워 보여서)
   was = 할인 전 정가 (줄 그어 보여 준다) */
const mon = (m: number, was?: number, vatExtra = false) => () => ({
  won: m.toLocaleString(), per: vatExtra ? "/ 월 (VAT 별도)" : "/ 월",
  sub: `1년 ${(m * 12).toLocaleString()}원 · 한 번에 결제`,
  day: `하루 약 ${(Math.round((m * 12) / 365 / 100) * 100).toLocaleString()}원`,
  year: (m * 12).toLocaleString(),
  was: was ? was.toLocaleString() : undefined,
});

export const PLANS: Plan[] = [
  /* 2026-11-04 사장님 등급 확정 (docs/2026-11-04_member_tiers_plan.md) — 무료 공실뉴스부동산 · 공실뉴스부동산 PRO 혜택표대로.
     앱은 안 쓰므로 앱 전용 항목(화면캡처·동영상studio 등)은 뺐다. 금액은 10-31 회의 값 그대로 */
  {
    key: "free", name: "부동산회원",
    icon: ic("M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"),
    price: () => ({ won: "0", per: "/ 평생", sub: "무료" }),
    cta: { label: "신청하기", href: "/newsrealty/apply" },
    base: ["공실 광고 3건", "그 공실로 블로그·SNS 무제한"],
    items: ["공실뉴스 공실 등록 (광고 중 3건)", "등록한 공실로 블로그 · 인스타그램 · 스레드 · 페이스북 · 유튜브 대본 쓰기 (횟수 제한 없음)", "AI 매물보고서 표지 · 개요 (등록한 공실로)", "유리창홍보지 \"숫자 크게\" 디자인", "글 끝 법정 표시 자동 (사무소 정보)"],
    extraTitle: "특별한 기능",
    extra: ["중개사 서류 승인 후 이용", "가입비 · 이용료 없음"],
  },
  {
    key: "standard", name: "공실뉴스부동산", pro: true, tag: "특별 할인",
    icon: ic("M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"),
    price: mon(10000, 30000, true), // 2026-11-06 사장님: 정가 3만 → 월 1만 (VAT 별도) · 1년 12만 (전: 정가 5만 → 월 3만 · 1년 36만)
    cta: { label: "신청하기", href: "/newsrealty/pro-apply", solid: true },
    base: ["공실 20건", "기사 쓰기 월 4건"], // 2026-11-24 사장님 (전: 공실 50건 (공실뉴스 광고 20건까지))
    items: ["블로그 · 인스타그램 · 스레드 · 페이스북 · 유튜브 대본 무제한", "뉴스칼럼 (내 기사로 블로그 · SNS · 유튜브)", "AI 매물보고서 모든 쪽 · 디자인 · AI 채우기", "유리창홍보지 모든 디자인", "공실홈페이지 (집주인 접수 · 로고 · 색상 · 사진 · 영상)", "포토studio (AI 포함)", "고객관리", "기사 아래 광고 · 배너"],
    extraTitle: "함께 드려요", // 11-24 금액표에서 부동산회원 칸을 빼며 (전: "부동산회원의 모든 기능 포함")
    extra: ["주황 NEWS 딱지 (지도 · 공실 카드 · 기자란)", "모든 링크는 내 공실홈페이지로", "일반 중개사무소 · 중개법인 같은 금액"],
  },
  /* 비즈니스회원 칸은 금액표에서 뺐다 (2026-11-11 사장님: "이거 비용 빼자") — 광고하는 일반 업체라 부동산 요금표에 두지 않는다.
     등급(BIZ)은 그대로, 회원관리에서 최고관리자가 정한다. 예전 칸: 월 10만 · 업체 소개 기사 월 10건 · 기사 아래 업체 광고 */
];

const NOTES = [
  "공실뉴스부동산 금액은 부가세(VAT) 별도예요.",
  "모든 요금제는 1년 단위로 결제해요. 폐업, 휴업 시 환불이 가능하며, 규정이 있어요.", // 2026-11-10 사장님
  "공실은 100건까지 쓸 수 있고, 그중 공실뉴스 광고는 20건까지예요. 나머지는 내 홈페이지 전용·임시저장으로 자유롭게 쓰세요.", // 2026-12-08 사장님: 전체 50 → 100 · 공실뉴스 20
  "자세한 사항은 1:1 게시판을 이용해 주세요.", // 2026-11-10 사장님
];

/** 아래 흘러가는 알약 두 줄 (브루처럼) — 글 알약 · 그림(픽토그램) 알약, ai = 노란 ✦ */
type Chip = { t?: string; ai?: boolean; d?: string };
const P = {
  map: "M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14",
  news: "M4 5h13v14H5a1 1 0 0 1-1-1zM17 9h3v9a1 1 0 0 1-1 1h-2M7 9h7M7 13h7M7 16h4",
  pin: "M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12zM12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  film: "M4 6h16v12H4zM10 9l5 3-5 3z",
  image: "M4 5h16v14H4zM8 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM20 16l-5-5-9 8",
  mic: "M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3",
  doc: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  home: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  folder: "M3 7h6l2 2h10v10H3z",
  chat: "M4 5h16v11H9l-5 4z",
};
const ROW1: Chip[] = [
  { t: "공실뉴스 열람" }, { d: P.news }, { t: "공실 등록" }, { t: "기사 등록" }, { d: P.pin }, { t: "공실열람 지도" },
  { t: "경공매 열람" }, { d: P.map }, { t: "블로그 · SNS 자동 작성", ai: true }, { d: P.chat }, { t: "AI 매물보고서", ai: true }, { t: "공실홈페이지" },
];
const ROW2: Chip[] = [
  { t: "이미지 편집" }, { d: P.image }, { t: "포토샵 템플릿" }, { t: "영상뉴스", ai: true }, { d: P.film }, { t: "AI 보이스", ai: true },
  { d: P.mic }, { t: "자동 자막", ai: true }, { t: "유튜브 썸네일" }, { d: P.doc }, { t: "자료실" }, { d: P.folder }, { t: "커뮤니티" }, { d: P.home },
];
const MARQUEE_CSS = `
.pm-row{display:flex;width:max-content;gap:12px;animation:pm-left 60s linear infinite}
.pm-row.rev{animation-name:pm-right}
.pm-wrap:hover .pm-row{animation-play-state:paused}
@keyframes pm-left{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@keyframes pm-right{from{transform:translateX(-50%)}to{transform:translateX(0)}}
@media (prefers-reduced-motion:reduce){.pm-row{animation:none}}
`;
function ChipView({ c }: { c: Chip }) {
  if (c.d) {
    return (
      <span style={{ width: 48, height: 48, borderRadius: 999, border: "1px solid #e5e7eb", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0, background: "#fff" }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#374151" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={c.d} /></svg>
      </span>
    );
  }
  return (
    <span style={{ height: 48, padding: "0 24px", borderRadius: 999, border: "1px solid #e5e7eb", display: "inline-flex", alignItems: "center", gap: 6, fontSize: 15, color: "#374151", whiteSpace: "nowrap", flexShrink: 0, background: "#fff" }}>
      {c.ai && <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden><path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" fill="#f5b301" /></svg>}
      {c.t}
    </span>
  );
}
function Marquee({ items, reverse }: { items: Chip[]; reverse?: boolean }) {
  const list = [...items, ...items]; // 두 번 이어 붙여 끊김 없이 돈다
  return (
    <div className={"pm-row" + (reverse ? " rev" : "")}>
      {list.map((c, i) => <ChipView key={i} c={c} />)}
    </div>
  );
}

const check = (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0, marginTop: 3 }}><path d="M5 12l5 5L20 7" /></svg>
);

/** 브루처럼 숫자·"무제한"·"전체" 부분만 굵게 */
function Bold({ t }: { t: string }) {
  const parts = t.split(/(\d[\d,.]*\s?(?:건|편|개|곳)|무제한|전체|무료)/);
  return <>{parts.map((x, i) => (i % 2 ? <b key={i} style={{ fontWeight: 800, color: "#111827" }}>{x}</b> : <React.Fragment key={i}>{x}</React.Fragment>))}</>;
}
const info = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.8" aria-hidden style={{ flexShrink: 0, marginLeft: "auto", marginTop: 2 }}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>
);
const coin = (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#374151" strokeWidth="1.8" aria-hidden style={{ flexShrink: 0, marginTop: 2 }}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.5" /></svg>
);

/**
 * compact = 앱 머리줄 [금액안내] 창 안에서 — 웹 금액안내(/newsrealty/pricing)와 똑같이 (2026-10-31 사장님: "여기 페이지 같이 그냥 신청하게")
 *  위 여백·제목만 조금 줄이고, [시작하기]는 새 창으로 (앱 화면을 떠나지 않게). 아래 기능 알약 줄도 그대로 흘러간다
 * current · allowed 는 예전 업그레이드 창(지금 등급 회색 · 고르기)에서 쓰던 것 — 지금은 화면에 안 쓴다
 */
/** 폰에서는 항목을 한 줄씩 — 창 너비가 아니라 금액표가 담긴 칸의 너비로 (2026-11-11 · 11-24 한 칸으로 바꾸며) */
const PT_ONE_CSS = `@container (max-width:620px){.pt1-list,.pt1-base,.pt1-groups{grid-template-columns:1fr !important}}`;

/** 금액 칸 아래 혜택 3가지 — 소개 페이지(/newsrealty) STEP 1·2·3 칸과 같은 내용 · 같은 색 (2026-12-08 사장님) */
const BENEFITS = [
  { n: 1, t: "SNS 마케팅 자동화", c: ACCENT, bg: "#fffaf3", line: "#f3d9b5", items: ["공실 하나만 고르면 기사 · 블로그 · SNS 글이 한 번에", "블로그 · 인스타그램 · 스레드 · 페이스북 · 유튜브 쇼츠", "내 ChatGPT · Gemini · Claude로 복사 · 붙여넣기", "대표님 AI 계정 활용, 별도 비용 없음"] },
  { n: 2, t: "공실홈페이지", c: "#2563eb", bg: "#f5f8ff", line: "#cfdcfb", items: ["디자인을 내 맘대로, PC · 모바일 홈페이지", "공실네트워크 연동 (공동중개 · 임대인 물건 자동 업데이트)", "내 공실뉴스 기사 · 칼럼 자동 게재", "아파트 · 오피스텔 · 빌라 시세, 경매 · 공매 · 분양 정보 자동 업데이트"] },
  { n: 3, t: "공실스터디 강의", c: "#0f7a4c", bg: "#f3faf6", line: "#c6e6d5", items: ["공실스터디 동영상 강의 (AI 마케팅 · 유튜브 영상 제작)", "AI 매물보고서 · 유리창 홍보지", "포토샵 파일까지 여는 부동산 디자인 편집", "공실 하나로 60초 쇼츠 · 릴스"] },
];

/** noMarquee — 공실뉴스부동산 소개 첫 화면에서는 "2027년 부동산마케팅이 쉬워집니다" 흐르는 줄을 뺀다 (2026-12-07 사장님). 업그레이드 창 · /pricing 은 그대로 */
export default function StudioPriceTable({ compact = false, current, allowed, noMarquee = false, simple = false }: { compact?: boolean; current?: string; allowed?: string[]; noMarquee?: boolean; simple?: boolean } = {}) {
  // simple — 소개 첫 화면용 간단한 금액 칸: 하루 금액 · 기본 제공 두 칸 · 사용 가능 항목 목록 대신 한 줄 (2026-12-07 사장님: "간단하게 써줘")
  // 2026-11-24 사장님: 금액안내에 0원(부동산회원) 칸은 빼고 공실뉴스부동산 1만원 한 칸만 크게
  const p = PLANS.find((x) => x.key === "standard")!;
  const pr = p.price(false); // 연 구독만 — 금액은 늘 월 금액으로 보여 준다
  const font = "'Pretendard Variable','Pretendard',-apple-system,sans-serif";

  return (
    <div style={{ containerType: "inline-size", fontFamily: font, color: "#111827", background: "#fff", wordBreak: "keep-all" }}>
      <section style={{ maxWidth: 1200, margin: "0 auto", padding: compact ? "36px 24px 0" : "80px 24px 0", textAlign: "center" }}>
        {TEMP_PRICES && <div style={{ display: "inline-block", marginBottom: 18, padding: "6px 14px", borderRadius: 999, background: "#fef3c7", color: "#92400e", fontSize: 13, fontWeight: 700 }}>임시 금액 · 요금제 금액과 항목은 아직 정해지지 않았어요</div>}
        {/* 제목 (2026-11-06 사장님: "공실뉴스부동산이 되시면" 대신) */}
        <h1 style={{ fontSize: compact ? 30 : "clamp(30px,4.4cqw,52px)", fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1.25, margin: compact ? "0 0 16px" : "0 0 24px" }}>
          {/* 소개 첫 화면 제목 (2026-12-07 사장님: "2027년 공실뉴스부동산 사전등록 / 월 1만원 EVENT (2026.12.08~)") */}
          {simple ? (
            <>2027년 공실뉴스부동산 사전등록<br />월 <span style={{ color: ACCENT }}>1만원</span> EVENT <span style={{ fontSize: "0.5em", fontWeight: 600, color: "#6b7280", letterSpacing: 0 }}>(2026.12.08~)</span></>
          ) : (
            <>부동산 SNS 뉴스 마케팅!<br />2027년 사전신청 월 <span style={{ color: ACCENT }}>1만원</span>!</>
          )}
        </h1>
        {/* 제목 아래 설명 (2026-11-06 사장님) */}
        <p style={{ fontSize: compact ? 15 : "clamp(15px,1.4cqw,18px)", color: "#374151", lineHeight: 1.7, margin: compact ? "0 0 26px" : "0 0 44px" }}>
          <b>SNS자동화, 인스타그램, 페이스북, 스레드, 유튜브쇼츠, 공실홈페이지, 공실스터디강의까지!</b><br />
          12개월 동안 내 마케팅 채널을 완성하실 수 있습니다.
        </p>

        {/* 연 구독만 — 월·연 고르는 칸은 없앴다 (2026-10-30) */}
        {!simple && <div style={{ fontSize: 15, color: "#4b5563", marginBottom: 14 }}>모든 요금제는 <b style={{ color: "#111827" }}>1년 단위</b>로 결제해요</div>}
        {/* 사전모집 이벤트 안내 — 소개 첫 화면(simple)에서는 금액 칸 머리 띠로 합침 (2026-12-07 사장님: "깔끔하게") (2026-11-11 사장님: "2027 공실뉴스부동산 사전모집 EVENT · 3만원 → 1만원, 테스트로 안내") */}
        {!simple && (<>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 10, flexWrap: "wrap", justifyContent: "center", padding: "10px 20px", borderRadius: 999, background: "#fff7ed", border: `1.5px solid ${ACCENT}`, marginBottom: compact ? 28 : 40 }}>
          <span style={{ background: ACCENT, color: "#fff", fontSize: 12.5, fontWeight: 800, padding: "3px 10px", borderRadius: 999, letterSpacing: "0.02em" }}>EVENT</span>
          <b style={{ fontSize: 16, color: "#111827" }}>2027 공실뉴스부동산 사전모집</b>
          <span style={{ fontSize: 16, color: "#6b7280" }}>월 <s>3만원</s> → <b style={{ color: ACCENT, fontSize: 18 }}>1만원</b></span>
        </div>
        </>)}
      </section>

      {/* 요금제 칸 — 2026-11-24 사장님: "0원 필요 없고 그냥 1만원으로 가독성 있게" → 공실뉴스부동산 한 칸만 크게 */}
      <section style={{ maxWidth: 720, margin: "0 auto", padding: "0 24px", boxSizing: "content-box" }}>
        <style>{PT_ONE_CSS}</style>
        <div style={{ border: `2px solid ${ACCENT}`, borderRadius: 18, overflow: "hidden", background: "#fff", boxShadow: "0 12px 40px rgba(232,137,12,.12)" }}>
          {p.tag && <div style={{ height: 44, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 800, color: "#fff", background: ACCENT, letterSpacing: "0.02em" }}>{simple ? (<><span style={{ background: "#fff", color: ACCENT, fontSize: 12, fontWeight: 900, padding: "2px 9px", borderRadius: 999, marginRight: 10 }}>EVENT</span>2027 공실뉴스부동산 사전등록 특별 할인</>) : p.tag}</div>}
          {/* 이름 · 가격 · 신청 */}
          <div style={{ background: SOFT, padding: compact ? "28px 24px 26px" : "36px 28px 32px", textAlign: "center" }}>
            {!simple && (<div style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 20, fontWeight: 800, color: ACCENT }}>{p.icon}{p.name}{p.pro && <ProTag size="md" style={{ marginLeft: 2 }} />}</div>)}
            {pr.was && (
              <div style={{ marginTop: 16, fontSize: 17, color: "#9ca3af" }}>
                <s>월 ₩{pr.was}</s>
                <b style={{ color: "#dc2626", marginLeft: 8 }}>{Math.round((1 - Number(pr.won.replace(/,/g, "")) / Number(pr.was.replace(/,/g, ""))) * 100)}% 할인</b>
              </div>
            )}
            <div style={{ marginTop: 4, display: "flex", alignItems: "baseline", justifyContent: "center", gap: 6 }}>
              <span style={{ fontSize: 22, fontWeight: 600, color: "#374151" }}>월</span>
              <span style={{ fontSize: compact ? 46 : "clamp(46px,7cqw,60px)", fontWeight: 900, color: "#111827", letterSpacing: "-0.03em", lineHeight: 1.1 }}>{pr.won}</span>
              <span style={{ fontSize: 22, fontWeight: 700, color: "#111827" }}>원</span>
            </div>
            <div style={{ marginTop: 8, fontSize: 15, color: "#4b5563" }}>VAT 별도 · {pr.sub}</div>
            {!simple && <div style={{ marginTop: 2, fontSize: 14, color: "#9ca3af" }}>{pr.day}</div>}
            <Link href={p.cta.href} target={compact ? "_blank" : undefined} style={{ display: "flex", alignItems: "center", justifyContent: "center", maxWidth: 360, height: 56, margin: "24px auto 0", borderRadius: 12, fontSize: 17, fontWeight: 800, textDecoration: "none", background: ACCENT, color: "#fff" }}>{p.cta.label}</Link>
            {/* 기본 제공 — 크게 두 개 */}
            {simple ? (
              <div style={{ marginTop: 20, fontSize: 16, lineHeight: 1.7, color: "#374151", fontWeight: 600 }}>
                <b style={{ color: "#111827" }}>SNS 마케팅 자동화 · 공실홈페이지 · 공실스터디 강의</b>
              </div>
            ) : null /* [공실 20건 · 기사 쓰기 월 4건] 두 칸은 뺐다 (2026-12-08 사장님) — 숫자는 p.base 에 그대로 둠 */}
          </div>
          {/* 사용 가능 항목 */}
          {!simple && (
          <div style={{ padding: compact ? "24px 24px 26px" : "30px 32px 34px", textAlign: "left" }}>
            {/* 2026-12-08 사장님: "공실뉴스부동산 혜택 내용과 맞춰서, 명확하게" — 소개 페이지 STEP 1·2·3 칸 문구 그대로, 색도 같게 (주황 · 파랑 · 녹색) */}
            <div style={{ fontSize: 17, fontWeight: 800, marginBottom: 18 }}>공실뉴스부동산 혜택 3가지</div>
            <div className="pt1-groups" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14 }}>
              {BENEFITS.map((g) => (
                <div key={g.t} style={{ border: `1px solid ${g.line}`, background: g.bg, borderRadius: 14, padding: "16px 16px 18px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                    <span style={{ flexShrink: 0, width: 24, height: 24, borderRadius: 999, background: g.c, color: "#fff", fontSize: 13, fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{g.n}</span>
                    <b style={{ fontSize: 16, fontWeight: 800, color: g.c }}>{g.t}</b>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                    {g.items.map((t) => <div key={t} style={{ fontSize: 14.5, lineHeight: 1.5, color: "#374151", display: "flex", gap: 8, wordBreak: "keep-all" }}>{check}<span>{t}</span></div>)}
                  </div>
                </div>
              ))}
            </div>
          </div>
          )}
          {/* "함께 드려요"(p.extra) 칸은 뺐다 — 2026-11-24 사장님 */}
        </div>

        {/* 안내 */}
        <ul style={{ margin: "32px 0 0", paddingLeft: 18, fontSize: 13, lineHeight: 1.9, color: "#374151" }}>
          {NOTES.map((n) => <li key={n}>{n}</li>)}
        </ul>
      </section>

      {/* 모든 플랜에서 */}
      {!noMarquee && (<>
      {/* 창 안에서도 아래 기능 알약 줄이 흘러가게 (2026-10-31 사장님) */}
      <section style={{ maxWidth: 1440, margin: "0 auto", padding: compact ? "64px 0 72px" : "96px 0 112px", textAlign: "center" }}>
        <style>{MARQUEE_CSS}</style>
        <h2 style={{ fontSize: "clamp(22px,2.6cqw,32px)", fontWeight: 600, margin: "0 0 40px" }}>
          {/* 2026-11-24 사장님 (전: 모든 요금제에서 AI를 포함한 다양한 기능을 경험하세요.) */}
          2027년 부동산마케팅이 <span style={{ color: ACCENT }}>쉬워집니다.</span>
        </h2>
        {/* 양 끝은 흐리게 사라지게 (브루처럼) — 마우스를 올리면 멈춘다 */}
        <div className="pm-wrap" style={{ overflow: "hidden", display: "flex", flexDirection: "column", gap: 16, WebkitMaskImage: "linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent)", maskImage: "linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent)" }}>
          <Marquee items={ROW1} />
          <Marquee items={ROW2} reverse />
        </div>
      </section>
      </>)}

    </div>
  );
}
