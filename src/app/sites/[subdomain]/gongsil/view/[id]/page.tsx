import type { Metadata } from "next";
import { getVacancyDetail } from "@/app/actions/vacancy";
import NotFoundVacancy from "@/app/(map)/gongsil/detail/[id]/NotFoundVacancy";
import { getCleanAddrText, getPriceText } from "@/app/(map)/gongsil/gongsilHelpers";
import WideDetail from "./WideDetail";
import { loadWideDetail } from "./loadWideDetail";
import EndedVacancy, { isEndedVacancy } from "../../EndedVacancy";

/**
 * 홈페이지 매물 상세 — PC 넓은 화면 (2026-12-01 사장님: villa.bugisa.com 처럼 "넓게, 스크롤은 우측에서")
 *  홈·추천물건에서는 이 화면이 가운데 넓은 팝업으로 뜬다 (sections/detailModal openWideDetail). 이 주소는 따로 열 때
 *  · 왼쪽: 사진 · 기본정보 · 상세설명 · 위치 · 같은 동네 다른 매물 / 오른쪽(따라 내려옴): 주요정보 · 사무소 · 상담 신청
 *  · 등록자정보 없음, 연락은 홈페이지 주인에게 · 값은 loadWideDetail (주소 공개 설정 지킴)
 *  기존 공실열람 상세(GongsilStandaloneDetail)는 손대지 않는다 — 비교용 새 창(↗)은 그 화면으로
 */

export const revalidate = 60;

interface PageProps {
  params: Promise<{ subdomain: string; id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const res = await getVacancyDetail(id).catch(() => null);
  const v: any = res && res.success ? res.data : null;
  // 검색엔진에는 기존 상세(/gongsil/detail)만 올린다
  return { title: v ? `${getCleanAddrText(v)} ${getPriceText(v)}` : "매물 상세", robots: { index: false, follow: false } };
}

export default async function SiteWideDetailPage({ params }: PageProps) {
  const { subdomain, id } = await params;
  const d = await loadWideDetail(subdomain, id);
  if (!d) {
    // 거래가 끝난 물건 — 안내 + 비슷한 물건 (2026-12-03 회의, 기존 상세와 같이)
    const res = await getVacancyDetail(id).catch(() => null);
    const v: any = res && res.success ? res.data : null;
    if (isEndedVacancy(v) && String(v.owner_role || "").toUpperCase() !== "ADMIN") return <EndedVacancy subdomain={subdomain} vacancy={v} />;
    return <NotFoundVacancy />;
  }
  return <WideDetail subdomain={subdomain} {...d} />;
}
