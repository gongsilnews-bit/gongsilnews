"use client";

import React, { useMemo, useState } from "react";
import { formatAreaWithPy } from "@/app/(map)/gongsil/gongsilHelpers";
import Carousel from "./Carousel";
import SectionTitle from "./SectionTitle";
import ViewRequestGate from "./ViewRequestGate";
import { vacancyPrice, type Theme } from "../theme";
import OpenVeil from "./OpenVeil";
import { openDetailWindow } from "./detailModal";
import { usePreviewPhone, isPhoneNow } from "../previewDevice";
import { roomBathParts } from "@/utils/restroom";

interface Props {
  officeName: string;
  /** 사진 없는 매물 자리에 흰 바탕으로 보일 로고 — 없으면 상호 글자 (2026-12-10) */
  logoUrl?: string | null;
  theme: Theme;
  /** 잠긴 매물을 눌렀을 때 바로 걸 수 있게 */
  phone?: string;
  /** 섹션으로 보내는 진짜 링크. 스크립트가 막혀도 브라우저가 이동시킨다 */
  anchor: (id: string) => { href: string; onClick: (ev: React.MouseEvent) => void };
  vacancies: any[];
  /** 전체 매물 수 — [매물 더보기 (전체 N건)] (없으면 받은 개수) */
  total?: number;
  /** 새 창 주소를 만든다. 로컬·미리보기에서는 /sites/{주소} 가 앞에 붙는다 */
  hrefFor: (path: string) => string;
  /** [매물 더보기]를 누르면 갈 추천물건 페이지 (2026-12-01 사장님) — 없으면(편집기 미리보기) 예전처럼 그 자리에서 더 펼친다 */
  moreHref?: string;
  /** 추천물건 페이지: 제목·거래 칩·더보기 없이 받은 매물을 같은 카드로 바둑판에 (2026-12-01 사장님: "우리 홈에 있는 그 박스 디자인으로") */
  listGrid?: boolean;
  /** 휴대폰에서 상세 페이지로 넘어가기 직전 — 추천물건 페이지가 [뒤로] 올 때 되살릴 목록을 적어 둔다 (2026-12-07) */
  onPhoneOpen?: () => void;
  /** 홈페이지 주소 — 있으면 PC 에서 넓은 상세 팝업(openWideDetail), 없으면(편집기 미리보기) 새 창 (2026-12-01 사장님: 부기사처럼 넓게) */
  subdomain?: string;
  /** 편집기 미리보기에서도 넓은 상세 팝업으로 열 때 쓰는 홈페이지 주소 (2026-12-14 사장님: 좁은 새 창 말고) */
  wideSubdomain?: string;
}

/** 카드 스펙 칸에 쓰는 작은 아이콘. 글자만 늘어놓는 것보다 한눈에 구분된다. */
function SpecIcon({ kind }: { kind: "area" | "room" | "bath" | "floor" }) {
  const common = {
    width: 14,
    height: 14,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  if (kind === "area")
    return (
      <svg {...common}>
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path d="M3 9h18M9 3v18" />
      </svg>
    );
  if (kind === "room")
    return (
      <svg {...common}>
        <path d="M2 18v-6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v6M2 18h20M6 10V7a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v3" />
      </svg>
    );
  if (kind === "bath")
    return (
      <svg {...common}>
        <path d="M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-3zM7 12V6a2 2 0 0 1 4 0" />
      </svg>
    );
  return (
    <svg {...common}>
      <path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 21V11h2a2 2 0 0 1 2 2v8M4 21h18" />
    </svg>
  );
}

/**
 * 추천공실.
 *
 * 공실등록에 올려둔 것을 그대로 끌어온다. 홈페이지 때문에 같은 매물을 두 번
 * 입력하게 만들면 두 곳 다 관리가 안 된다.
 *
 * 주소는 카드에서 동까지만 쓴다. 상세주소 공개 여부는 매물마다 다르고,
 * 카드처럼 목록으로 깔리는 자리에서 정책을 어기기 가장 쉽다.
 */
export default function VacancySection({ officeName, logoUrl, theme, vacancies, hrefFor, phone, anchor, moreHref, listGrid, subdomain , total, onPhoneOpen, wideSubdomain }: Props) {
  const forcedPhone = usePreviewPhone();
  const [filter, setFilter] = useState("전체");
  const lastCode = officeName.charCodeAt(officeName.length - 1);
  const hasBatchim = lastCode >= 0xac00 && lastCode <= 0xd7a3 && (lastCode - 0xac00) % 28 !== 0;
  const officeNameWithParticle = `${officeName}${hasBatchim ? "이" : "가"}`;

  // 실제로 가진 거래유형만 칩으로 만든다. 없는 칸을 눌러 빈 화면을 보게 할 이유가 없다.
  //  순서는 늘 전체 · 매매 · 전세 · 월세 · 단기 (2026-12-01 사장님) — 그 밖의 값은 뒤에
  const tradeTypes = useMemo(() => {
    const ORDER = ["매매", "전세", "월세", "단기"];
    const seen: string[] = [];
    vacancies.forEach((v) => {
      const t = v.trade_type;
      if (t && !seen.includes(t)) seen.push(t);
    });
    const rank = (t: string) => { const i = ORDER.indexOf(t); return i < 0 ? ORDER.length : i; };
    return seen.sort((a, b) => rank(a) - rank(b));
  }, [vacancies]);

  const filtered = filter === "전체" ? vacancies : vacancies.filter((v) => v.trade_type === filter);
  // 홈: 두 줄(8개)만 — 나머지는 [매물 더보기]로 추천물건 페이지에서 (2026-12-02 사장님: "딱 2줄만 8개만")
  const homeOnly8 = !!moreHref && !listGrid;
  const shown = homeOnly8 ? filtered.slice(0, 8) : filtered;

  /*
   * PC 바둑판은 두 줄(8건)씩 보여 준다. 나머지는 [더보기]로.
   * 폰은 옆으로 미는 줄이라 다 보여 줘도 화면이 길어지지 않으므로 숨기지 않는다 — CSS 가 PC 에서만 가린다.
   */
  const PAGE = 8;
  const [deskLimit, setDeskLimit] = useState(PAGE);
  const pickFilter = (t: string) => {
    setFilter(t);
    setDeskLimit(PAGE);
  };
  const remaining = shown.length - deskLimit;
  // PC 홈: 처음 8개, 아래로 내려 끝에 닿으면 8개씩 저절로 더 (기사와 같게, 2026-12-02 사장님) — 받아 둔 매물 안에서만이라 서버에 다시 묻지 않는다
  const autoRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = autoRef.current;
    if (!el || listGrid || homeOnly8 || remaining <= 0) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setDeskLimit((n) => n + PAGE); }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [listGrid, homeOnly8, remaining, deskLimit]);

  /**
   * 기사에 붙는 [추천 공실] 카드와 같은 방식으로 연다 — 같은 화면, 같은 창 크기.
   * 주소는 중개사 자기 도메인이라 방문자 눈에는 이 부동산의 매물 페이지다.
   *
   * 폰에는 팝업 창이 없어 그냥 새 탭이 되므로, 폰에서는 모바일 상세로 보낸다.
   */
  // 잠긴 매물을 눌렀을 때 띄울 안내. 어떤 매물인지 같이 들고 있는다.
  const [locked, setLocked] = useState<any>(null);

  /**
   * 중개업소끼리만 공유하는 매물인가.
   *
   * 공실등록에서 고르는 값이 둘이다 — "부동산노출"(중개업소만), "부동산노출 +
   * 일반인노출"(모두에게). 앞의 것만 가린다. 기사에 공실을 붙일 때 쓰는 기준과 같다.
   */
  const [opening, setOpening] = React.useState(false);

  /*
   * 뒤로가기로 돌아오면 브라우저가 화면을 캐시에서 그대로 되살린다.
   * 그때 막이 덮인 채로 남으면 홈페이지가 영영 안 보인다. pageshow 에서 걷는다.
   */
  React.useEffect(() => {
    const clear = () => setOpening(false);
    window.addEventListener("pageshow", clear);
    return () => window.removeEventListener("pageshow", clear);
  }, []);

  // "홈페이지전용"(내 홈페이지만, 2026-11-04)은 이 홈페이지에서 모두에게 보이는 공실이다 — 가리지 않는다 (2026-11-09 사장님: "홈페이지만 광고인데 왜 안 보여")
  //  이 칸에는 홈페이지 주인의 공실만 들어온다 (page.tsx getVacanciesByOwnerId)
  const isLocked = (v: any) => {
    const exp = String(v?.exposure_type || "").replace(/\s/g, "");
    return !exp.includes("일반인노출") && exp !== "홈페이지전용";
  };

  const openDetail = (v: any, card?: HTMLElement | null) => {
    // 가려진 매물은 상세로 보내지 않는다. 포털의 잠금 화면으로 넘기면 중개사가
    // 데려온 손님에게 "중개업소로 가입하세요"라고 말하는 꼴이 된다.
    if (isLocked(v)) {
      setLocked(v);
      return;
    }
    const isPhone = isPhoneNow(forcedPhone);
    if (isPhone) {
      // 같은 탭으로 이동해야 뒤로가기로 원래 홈페이지와 스크롤 위치에 복귀한다.
      /*
       * 눌리자마자 막을 덮는다.
       *
       * 문서 간 View Transition 도 붙여 보았으나, 그것은 새 화면이 다 준비된
       * 뒤에야 움직이기 시작한다 — 느릴 때는 여전히 아무 일도 일어나지 않고,
       * 출발과 도착 사진의 모양이 달라 찌그러지며 잔상이 남았다.
       * 늦게 뜨는 것을 가려주는 일은 막이 더 잘한다.
       */
      setOpening(true);
      onPhoneOpen?.();
      window.location.assign(hrefFor(`/m/gongsil/detail/${v.id}`));
      return;
    }
    const popupW = 620;
    const popupH = 880;
    const left = Math.max(20, window.screen.width - popupW - 40);
    const features = `width=${popupW},height=${popupH},left=${left},top=60,resizable=yes,scrollbars=yes,status=no,toolbar=no,menubar=no,location=no`;
    void features;
    // PC: 새 창 대신 가운데 팝업 · 양옆 ‹ › 로 지금 보이는 목록의 앞뒤 (2026-12-01 사장님)
    const list = shown.filter((x) => !isLocked(x));
    void list;
    // PC: 넓은 상세 팝업 (2026-12-01 사장님: 부기사처럼) — 여러 개 비교는 팝업 안 ↗ 새 창. 편집기 미리보기는 새 창
    const wide = subdomain || wideSubdomain;
    if (wide) void import("./WideDetailModal").then((m) => m.openWideDetail(wide, String(v.id), theme));
    else openDetailWindow(hrefFor(`/gongsil/detail/${v.id}`), v.id);
  };

  return (
    <section id={listGrid ? undefined : "vacancy"} style={listGrid ? { background: "transparent" } : { background: "#f1f3f5", padding: "56px 0 60px", scrollMarginTop: 54 }}>
      <OpenVeil show={opening} variant="vacancy" theme={theme} />
      {listGrid && <style>{`.gs-list-grid{display:grid;grid-template-columns:1fr;gap:12px}.gs-list-grid>.gs-vacancy-card{width:auto !important}@media(min-width:520px){.gs-list-grid{grid-template-columns:repeat(2,1fr)}}@media(min-width:821px){.gs-list-grid{grid-template-columns:repeat(3,1fr);gap:20px}}@media(min-width:1100px){.gs-list-grid{grid-template-columns:repeat(4,1fr)}}`}</style>}
      {!listGrid && <SectionTitle
        theme={theme}
        label="OUR LISTINGS"
        title="추천물건"
        desc={`${officeNameWithParticle} 추천하는 물건입니다!\n더 많은 매물이 궁금할 땐 직접 연락주세요.`}
        badge={`${total ?? vacancies.length}건`} // 등록한 전체 수 (홈은 카드 50개까지만 받는다, 2026-12-02)
      />}

      {!listGrid && tradeTypes.length > 1 && (
        <div className="gs-scroll-x" style={{ display: "flex", justifyContent: "center", gap: 7, padding: "0 16px 18px" }}>
          {["전체", ...tradeTypes].map((t) => {
            const on = filter === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => pickFilter(t)}
                style={{
                  flexShrink: 0,
                  padding: "9px 17px",
                  borderRadius: 999,
                  border: on ? `1px solid ${theme.primary}` : "1px solid #dde3e9",
                  background: on ? theme.primary : "#fff",
                  color: on ? "#fff" : "#64748b",
                  fontSize: 14,
                  fontWeight: on ? 800 : 600,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {t}
              </button>
            );
          })}
        </div>
      )}

      {(() => { const cards = shown.map((v, i) => {
          const photo = v.images?.[0] || null;
          const where = [v.sigungu, v.dong].filter(Boolean).join(" ");
          const m2 = v.exclusive_m2 || v.supply_m2;
          const title = v.building_name || `${where} ${v.property_type || "매물"}`.trim();

          const specs = [
            { k: "area" as const, label: m2 ? formatAreaWithPy(m2, "m2") : null },
            { k: "room" as const, label: v.room_count && v.property_type !== "상가·사무실·건물·공장·토지" ? `방 ${v.room_count}` : null },
            { k: "bath" as const, label: v.property_type === "상가·사무실·건물·공장·토지" ? (v.bath_count ? `화장실 ${v.bath_count}` : null) : v.bath_count ? `욕실 ${v.bath_count}` : null }, // 상가·사무실·건물은 화장실 (2026-12-10)
            { k: "floor" as const, label: v.current_floor ? `${v.current_floor}층` : null },
          ].filter((s) => s.label);

          const lockedCard = isLocked(v);
          // 2차 카테고리를 쓴다 — "아파트", "원룸", "사무실", "단독/다가구" 처럼
          // 사람이 매물을 부르는 이름이다. 1차는 "상가·사무실·건물·공장·토지" 같은
          // 묶음이라 알약에 넣으면 넘치고, 무슨 물건인지도 흐려진다.
          const kindLabel =
            String(v.sub_category || "").trim() ||
            String(v.property_type || "").split("·")[0].trim();

          return (
            <article
              key={v.id}
              onClick={(ev) => openDetail(v, ev.currentTarget as HTMLElement)}
              // 마우스를 올리면 상세를 미리 받아 둔다 — 누르면 바로 뜨게 (2026-12-02 사장님: "뜨는 속도가 너무 늦어")
              onMouseEnter={subdomain ? () => { if (window.innerWidth >= 821) void import("./WideDetailModal").then((m) => m.prefetchWideDetail(subdomain, String(v.id))); } : undefined}
              className={`gs-vacancy-card${!listGrid && i >= deskLimit ? " gs-desk-hide" : ""}`}
              style={{
                flex: "0 0 auto",
                width: 268,
                scrollSnapAlign: "start",
                background: "#fff",
                borderRadius: 4,
                overflow: "hidden",
                boxShadow: "0 1px 3px rgba(16,24,40,.1)",
                cursor: "pointer",
              }}
            >
              {/* 사진 + 거래유형 리본 */}
              <div className="gs-card-shot" style={{ position: "relative", width: "100%", aspectRatio: "4/3", background: "#e8ecf0" }}>
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo} alt="" loading="lazy" decoding="async" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                ) : (
                  // 사진 없으면 흰 바탕에 로고, 로고도 없으면 상호 (2026-12-10 사장님)
                  <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#fff", borderBottom: "1px solid #eef0f3", padding: "0 24px", boxSizing: "border-box" }}>
                    {logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={logoUrl} alt={officeName} loading="lazy" decoding="async" style={{ maxWidth: "70%", maxHeight: "40%", objectFit: "contain", display: "block" }} />
                    ) : (
                      <span style={{ color: theme.primary, fontSize: 18, fontWeight: 900, textAlign: "center", lineHeight: 1.35, wordBreak: "keep-all" }}>{officeName}</span>
                    )}
                  </div>
                )}

                {/* 중개업소끼리만 보는 매물 — 사진만 덮는다. 지역·면적·가격은 그대로 둔다 */}
                {lockedCard && (
                  <>
                    <span
                      aria-hidden
                      style={{ position: "absolute", inset: 0, background: "rgba(255,255,255,0.88)" }}
                    />
                    <span
                      style={{
                        position: "absolute",
                        top: 10,
                        right: 10,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        fontSize: 11.5,
                        fontWeight: 800,
                      }}
                    >
                      <span style={{ padding: "3px 8px", borderRadius: 3, background: theme.primary, color: "#fff" }}>
                        공동중개
                      </span>
                      <span style={{ color: "#ea580c", fontWeight: 900 }}>{v.vacancy_no}</span>
                    </span>
                    <span
                      style={{
                        position: "absolute",
                        inset: 0,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 4,
                        color: "#16202b",
                        fontSize: 15,
                        fontWeight: 800,
                        letterSpacing: "-0.4px",
                        textAlign: "center",
                        padding: "0 16px",
                      }}
                    >
                      비공개물건입니다
                      <span style={{ fontSize: 14, fontWeight: 700, color: "#6b7684" }}>아래로 연락주세요</span>
                    </span>
                  </>
                )}
                {(v.trade_type || kindLabel) && (
                  <span
                    style={{
                      position: "absolute",
                      left: 0,
                      bottom: 12,
                      padding: "6px 14px 6px 12px",
                      background: theme.primary,
                      color: "#fff",
                      fontSize: 12.5,
                      fontWeight: 800,
                      letterSpacing: "0.3px",
                      borderRadius: "0 3px 3px 0",
                    }}
                  >
                    {[kindLabel, v.trade_type].filter(Boolean).join(" ")}
                  </span>
                )}
              </div>

              <div style={{ padding: "14px 14px 16px" }}>
                <h3
                  style={{
                    margin: "0 0 4px 0",
                    fontSize: 16,
                    fontWeight: 800,
                    color: "#16202b",
                    letterSpacing: "-0.4px",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {title}
                </h3>
                <p style={{ margin: "0 0 12px 0", fontSize: 13, color: "#8b95a1", fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {where || "위치 문의"}
                  {v.property_type ? ` · ${v.property_type}` : ""}
                </p>

                {/* 스펙 칸 — 레퍼런스처럼 칸을 나눠 한눈에 비교되게 한다 */}
                {specs.length > 0 && (
                  <div style={{ display: "flex", borderTop: "1px solid #eef1f4", borderBottom: "1px solid #eef1f4", marginBottom: 13 }}>
                    {specs.map((s, i) => (
                      <span
                        key={s.k}
                        style={{
                          flex: 1,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 4,
                          padding: "9px 2px",
                          borderRight: i < specs.length - 1 ? "1px solid #eef1f4" : "none",
                          color: "#7b8794",
                          fontSize: 11.5,
                          fontWeight: 700,
                          whiteSpace: "nowrap",
                        }}
                      >
                        <SpecIcon kind={s.k} />
                        {s.label}
                      </span>
                    ))}
                  </div>
                )}

                {/* 무엇을 · 어떻게 · 얼마에 — 한 줄로 읽히게. 상세보기는 곁들이는 정도 */}
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: "11px 12px",
                      textAlign: "center",
                      background: theme.primary,
                      color: "#fff",
                      fontSize: 17,
                      fontWeight: 900,
                      borderRadius: 3,
                      letterSpacing: "-0.4px",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {[v.trade_type, vacancyPrice(v)].filter(Boolean).join(" ")}
                  </span>
                  <span
                    style={{
                      flexShrink: 0,
                      padding: "7px 9px",
                      color: "#8b95a1",
                      fontSize: 12,
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                    }}
                  >
                    상세보기
                  </span>
                </div>
              </div>
            </article>
          );
        });
        return listGrid
          ? <div className="gs-list-grid">{cards}</div>
          : <Carousel theme={theme} count={shown.length} gridOnDesktop autoSlideDesktop={homeOnly8}>{cards}</Carousel>;
      })()}

      {/* PC 홈: 이 자리에 닿으면 다음 8개 (화면에는 안 보이는 표시) */}
      {!listGrid && !homeOnly8 && remaining > 0 && <><style>{`html{overflow-anchor:none}`}</style><div ref={autoRef} className="gs-desk-only" style={{ height: 1 }} /></>}
      {/* 홈: 추천물건 페이지로 (폰·PC 모두) */}
      {moreHref && !listGrid && (
        <div style={{ display: "flex", justifyContent: "center", marginTop: 24 }}>
          <a href={moreHref} style={{ padding: "13px 30px", borderRadius: 999, border: `1px solid ${theme.primary}`, background: "#fff", color: theme.primary, fontSize: 15, fontWeight: 800, textDecoration: "none" }}>
            매물 더보기{(total ?? vacancies.length) ? ` (전체 ${total ?? vacancies.length}건)` : ""} ›
          </a>
        </div>
      )}
      {!moreHref && !listGrid && remaining > 0 && (
        <div className="gs-desk-only" style={{ justifyContent: "center", marginTop: 28 }}>
          <button
            type="button"
            onClick={() => setDeskLimit((n) => n + PAGE)}
            style={{
              padding: "13px 30px",
              borderRadius: 999,
              border: `1px solid ${theme.primary}`,
              background: "#fff",
              color: theme.primary,
              fontSize: 15,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            매물 더보기 ({remaining}건 남음)
          </button>
        </div>
      )}

      {/* 가려진 매물을 눌렀을 때. 포털 잠금 화면(중개업소 가입 유도)으로 보내지 않는다 */}
      {locked && (
        <div
          onClick={() => setLocked(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 200,
            background: "rgba(16,32,43,0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
        >
          {/* 공실번호 + [물건열람신청] (2026-12-02 사장님) — 상세 화면과 같은 안내 */}
          <div onClick={(ev) => ev.stopPropagation()} style={{ width: "100%", maxWidth: 440, maxHeight: "92vh", overflowY: "auto", background: "#fff", borderRadius: 12, boxShadow: "0 12px 40px rgba(0,0,0,.25)" }}>
            {subdomain
              ? <ViewRequestGate subdomain={subdomain} vacancyNo={locked.vacancy_no} accent={theme.primary} phone={phone} onClose={() => setLocked(null)} />
              : <div style={{ padding: 30, textAlign: "center", fontSize: 14.5, color: "#4b5563" }}>미리보기에서는 열람신청을 받지 않습니다.<br /><button type="button" onClick={() => setLocked(null)} style={{ marginTop: 12, border: 0, background: "none", color: "#6b7280", fontWeight: 700, cursor: "pointer" }}>닫기</button></div>}
          </div>
        </div>
      )}
    </section>
  );
}
