/** 홈페이지 [문의하기] 탭에 보일 부동산 카드 — 화면으로 보내도 되는 칸만 (2026-12-14 사장님: 등록자정보 카드 모양으로) */
export function siteAgencyCard(d: any): { agency: any; member: any } {
  const a = d?.companyProfile || null;
  const m = d?.member || {};
  const pick = (o: any, ks: string[]) => (o ? Object.fromEntries(ks.filter((k) => o[k] != null && o[k] !== "").map((k) => [k, o[k]])) : null);
  return {
    agency: pick(a, ["agency_name", "name", "ceo_name", "registration_no", "reg_num", "address", "address_detail", "phone", "cell", "intro", "lat", "lng", "profile_photo_url", "logo_url"]),
    member: pick(m, ["name", "phone", "profile_image_url"]),
  };
}
