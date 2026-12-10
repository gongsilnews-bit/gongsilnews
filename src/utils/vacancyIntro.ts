import { getPriceText } from "@/app/(map)/gongsil/gongsilHelpers";

/**
 * 홈페이지 매물 소개글 (2026-12-02 사장님) — 상세설명 자리에 무엇을 보여 줄지
 *  1) 홈페이지 주인이 [매물 소개글]에 쓴 글 (intake.vacancy_intros[매물 id].text)
 *  2) 없으면 내 매물은 원래 상세설명
 *  3) 다른 부동산·일반인 매물은 원래 상세설명을 보이지 않고(그쪽 상호·연락처가 새지 않게) 기본 소개글
 *  기본 소개글은 매물 정보(동네·종류·거래·가격·면적·층·방)로만 만든다 — 지어낸 내용은 넣지 않는다
 */
export type VacancyIntros = Record<string, { no?: number | string; text?: string }>;

/** 공통 소개글 기본 문구 — {상호} 는 그 홈페이지 상호로 바뀐다 */
export const COMMON_INTRO_DEFAULT = "제휴 부동산과 함께하는 공동중개 매물로, 현장 확인과 자세한 조건은 {상호}에서 빠르게 안내해 드립니다.";

/** 매물 정보 한두 줄 (동네·종류·거래·가격 / 면적·층·방) — 지어낸 내용 없이 */
export function vacancyFacts(v: any): string {
  const kind = String(v?.sub_category || "").trim() || String(v?.property_type || "").split("·")[0].trim() || "매물";
  const where = [v?.sigungu, v?.dong].filter(Boolean).join(" ");
  const price = getPriceText(v);
  const m2 = Number(v?.exclusive_m2 || v?.supply_m2 || 0);
  const facts = [
    m2 ? `전용 ${Math.round(m2 * 10) / 10}㎡` : "", // ㎡로만 (2026-12-10 표시·광고)
    v?.current_floor ? `${v.current_floor}층` : "",
    Number(v?.room_count) ? `방 ${v.room_count}개` : "",
  ].filter(Boolean).join(" · ");
  return [`${where ? `${where} ` : ""}${kind} ${price} 매물입니다.`.replace(/\s+/g, " ").trim(), facts ? `${facts}.` : ""].filter(Boolean).join(String.fromCharCode(10));
}

export function defaultVacancyIntro(v: any, officeName: string): string {
  const kind = String(v?.sub_category || "").trim() || String(v?.property_type || "").split("·")[0].trim() || "매물";
  const where = [v?.sigungu, v?.dong].filter(Boolean).join(" ");
  const price = getPriceText(v);
  const m2 = Number(v?.exclusive_m2 || v?.supply_m2 || 0);
  const facts = [
    m2 ? `전용 ${Math.round(m2 * 10) / 10}㎡` : "", // ㎡로만 (2026-12-10 표시·광고)
    v?.current_floor ? `${v.current_floor}층` : "",
    Number(v?.room_count) ? `방 ${v.room_count}개` : "",
  ].filter(Boolean).join(" · ");
  return [
    `${where ? `${where} ` : ""}${kind} ${price} 매물입니다.`.replace(/\s+/g, " ").trim(),
    facts ? `${facts}.` : "",
    `제휴 부동산과 함께하는 공동중개 매물로, 현장 확인과 자세한 조건은 ${officeName}에서 빠르게 안내해 드립니다.`,
  ].filter(Boolean).join("\n");
}

/**
 * 상세설명 자리 (2026-12-02 사장님: "매물 소개글은 모두 공통으로")
 *  내 매물 — 원래 상세설명
 *  다른 부동산·일반인 매물 — 매물 정보 한두 줄 + 홈페이지 주인이 쓴 공통 소개글(없으면 기본 문구)
 */
export function siteVacancyIntro(common: string | undefined | null, v: any, mine: boolean, officeName: string): string {
  if (mine) return String(v?.description || "");
  const body = (String(common || "").trim() || COMMON_INTRO_DEFAULT).replace(/\{상호\}/g, officeName);
  // 경매·공매는 공실뉴스가 모은 공개 정보 — 출처를 맨 앞에 밝힌다 (2026-12-10 사장님 회의)
  const auction = v?.trade_type === "경매" || v?.trade_type === "공매";
  const src = auction ? "※ 공실뉴스가 제공하는 경매·공매 정보입니다. 입찰 조건은 공고 기준이며 바뀔 수 있습니다." : "";
  return [src, vacancyFacts(v), body].filter(Boolean).join(String.fromCharCode(10, 10));
}

/** 원래 상세설명에서 전화번호를 지운다 — [원래 설명 가져오기] */
export function stripPhones(t: string): string {
  return String(t || "").replace(/(\+?82[-\s.]?)?0\d{1,2}[-\s.)]?\d{3,4}[-\s.]?\d{4}/g, "").replace(/[ \t]+\n/g, "\n").trim();
}
