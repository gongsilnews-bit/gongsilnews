import { getPriceText } from "@/app/(map)/gongsil/gongsilHelpers";

/**
 * 홈페이지 매물 소개글 (2026-12-02 사장님) — 상세설명 자리에 무엇을 보여 줄지
 *  1) 홈페이지 주인이 [매물 소개글]에 쓴 글 (intake.vacancy_intros[매물 id].text)
 *  2) 없으면 내 매물은 원래 상세설명
 *  3) 다른 부동산·일반인 매물은 원래 상세설명을 보이지 않고(그쪽 상호·연락처가 새지 않게) 기본 소개글
 *  기본 소개글은 매물 정보(동네·종류·거래·가격·면적·층·방)로만 만든다 — 지어낸 내용은 넣지 않는다
 */
export type VacancyIntros = Record<string, { no?: number | string; text?: string }>;

export function defaultVacancyIntro(v: any, officeName: string): string {
  const kind = String(v?.sub_category || "").trim() || String(v?.property_type || "").split("·")[0].trim() || "매물";
  const where = [v?.sigungu, v?.dong].filter(Boolean).join(" ");
  const price = getPriceText(v);
  const m2 = Number(v?.exclusive_m2 || v?.supply_m2 || 0);
  const facts = [
    m2 ? `전용 ${Math.round(m2 / 3.3058)}평(${Math.round(m2 * 10) / 10}㎡)` : "",
    v?.current_floor ? `${v.current_floor}층` : "",
    Number(v?.room_count) ? `방 ${v.room_count}개` : "",
  ].filter(Boolean).join(" · ");
  return [
    `${where ? `${where} ` : ""}${kind} ${v?.trade_type || ""} ${price} 매물입니다.`.replace(/\s+/g, " ").trim(),
    facts ? `${facts}.` : "",
    `제휴 부동산과 함께하는 공동중개 매물로, 현장 확인과 자세한 조건은 ${officeName}에서 빠르게 안내해 드립니다.`,
  ].filter(Boolean).join("\n");
}

export function siteVacancyIntro(intros: VacancyIntros | undefined | null, v: any, mine: boolean, officeName: string): string {
  const own = String(intros?.[String(v?.id)]?.text || "").trim();
  if (own) return own;
  if (mine) return String(v?.description || "");
  return defaultVacancyIntro(v, officeName);
}

/** 원래 상세설명에서 전화번호를 지운다 — [원래 설명 가져오기] */
export function stripPhones(t: string): string {
  return String(t || "").replace(/(\+?82[-\s.]?)?0\d{1,2}[-\s.)]?\d{3,4}[-\s.]?\d{4}/g, "").replace(/[ \t]+\n/g, "\n").trim();
}
