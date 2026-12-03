/* eslint-disable @typescript-eslint/no-explicit-any */
import { getVacancyDetail, getNetworkVacancies } from "@/app/actions/vacancy";
import { getHomepageBase } from "@/app/actions/homepage";
import { createClient as createAdminSupabase } from "@supabase/supabase-js";

/**
 * 블로그·SNS 글 끝 "매물 정보 출처"(부동산 표시·광고 필수 항목)
 *  공개 상세 페이지(/gongsil/detail/[id])의 등록자정보 탭에 이미 공개된 값만.
 *  크롬 확장(/api/extension/vacancy-source)과 앱 SNS 올리기(/api/app/sns)가 같이 쓴다 (2026-11-22)
 *  일반회원(임대인) 매물은 본인이 쓰는 글일 때만 본인 전화를 넣는다 (2026-10-29).
 */
/**
 * 글 끝 홈페이지 링크 (2026-12-03 사장님 회의) — 그 홈페이지에 실제로 있는 메뉴만
 *  추천 매물 보기(/listings) · 이 동네 매물 더 보기(/network) · 내 집 내놓기(/intake)
 *  메뉴 기준은 홈페이지 siteNavItems 와 같다 (켜 둠 + 내용 있음)
 */
async function homepageLinks(ownerId: string, base: string): Promise<{ label: string; url: string }[]> {
  if (!base || !ownerId) return [];
  const db = createAdminSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { autoRefreshToken: false, persistSession: false } });
  const [{ data: hs }, { count }, net] = await Promise.all([
    db.from("homepage_settings").select("design_settings").eq("owner_id", ownerId).maybeSingle(),
    db.from("vacancies").select("id", { count: "exact", head: true }).eq("owner_id", ownerId).eq("status", "ACTIVE"),
    getNetworkVacancies(ownerId, 1).catch(() => ({ success: false, data: [] as any[] })),
  ]);
  const cfg: any = (hs as any)?.design_settings?.intake || {};
  const out: { label: string; url: string }[] = [];
  if (cfg.show_vacancy !== false && (count || 0) > 0) out.push({ label: "추천 매물 보기", url: `${base}/listings` });
  if (cfg.show_network !== false && (net as any).success && (net as any).data.length > 0) out.push({ label: "이 동네 매물 더 보기", url: `${base}/network` });
  if (cfg.show_intake !== false) out.push({ label: "내 집 내놓기", url: `${base}/intake` });
  return out;
}

export async function vacancyListing(id: string, requesterId?: string | null) {
  const res = await getVacancyDetail(id);
  if (!res.success || !res.data) return null;

  const v: any = res.data;
  let member = v.members || {};
  let agency = (Array.isArray(member.agencies) ? member.agencies[0] : member.agencies) || null;
  let isAgency = Boolean(agency) && (member.role === "REALTOR" || v.owner_role === "REALTOR" || Boolean(agency.registration_no || agency.reg_num));
  let homeOwner = String(v.owner_id || "");

  // 남의 물건(네트워크공실)을 부동산 회원이 홍보할 때 — 글 끝 법정 표시·링크는 글 쓰는 부동산 것으로 (2026-12-03 사장님)
  //  광고하는 중개사가 자기 사무소를 표시하는 것이 표시·광고 규칙이고, 손님은 홍보한 부동산 홈페이지로 간다
  if (requesterId && requesterId !== v.owner_id) {
    const db = createAdminSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: me } = await db.from("members").select("name, role, phone, agencies(*)").eq("id", requesterId).maybeSingle();
    const myAgency: any = me ? (Array.isArray((me as any).agencies) ? (me as any).agencies[0] : (me as any).agencies) || null : null;
    if (myAgency && (me?.role === "REALTOR" || myAgency.registration_no || myAgency.reg_num)) {
      member = me;
      agency = myAgency;
      isAgency = true;
      homeOwner = requesterId;
    }
  }

  const clean = (value: unknown) => String(value ?? "").trim();
  // 내 홈페이지를 쓸 수 있는 회원(Pro · Studio)이면 글 링크·소개를 홈페이지로 (2026-10-29 사장님). 무료 회원은 "" — 글에 언급하지 않는다
  const homepage = isAgency ? await getHomepageBase(homeOwner).catch(() => "") : "";
  const phones = agency ? [agency.phone, agency.cell !== agency.phone ? agency.cell : ""].filter(Boolean) : [];
  const owner = isAgency
    ? {
        type: "agency",
        name: clean(agency.agency_name || agency.name),
        ceo: clean(agency.ceo_name),
        regNo: clean(agency.registration_no || agency.reg_num),
        address: [agency.address, agency.address_detail].map(clean).filter(Boolean).join(" "),
        phone: phones.map(clean).join(", "),
        homepage,
        homeLinks: homepage ? await homepageLinks(homeOwner, homepage).catch(() => []) : [],
        vacancyNo: v.vacancy_no || null,
      }
    : {
        // 임대인이 본인 이름·본인 전화로 직접 내놓은 매물 (2026-10-29 사장님) — 전화는 본인이 쓰는 글일 때만
        type: "general",
        name: clean(member.name || v.client_name),
        // 공실 등록 때 넣은 연락처(client_phone) 먼저, 없으면 회원 전화 (2026-11-26 사장님: 카카오·구글 가입자는 회원 전화가 비어 SNS 글 끝에 연락처가 안 나왔음)
        phone: requesterId && requesterId === v.owner_id ? clean(v.client_phone || member.phone) : "",
        vacancyNo: v.vacancy_no || null,
      };

  return {
    id: v.id as string,
    ownerId: String(v.owner_id || ""),
    vacancyNo: v.vacancy_no || null,
    detailPath: `/gongsil/detail/${v.id}`,
    location: [v.sido, v.sigungu, v.dong].filter(Boolean).join(" "),
    propertyType: [v.property_type, v.sub_category].filter(Boolean).join(" · "),
    tradeType: v.trade_type || "",
    owner,
  };
}
