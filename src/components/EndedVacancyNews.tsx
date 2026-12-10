import Link from "next/link";
import { getVacanciesByOwnerId, getAgencyInfo } from "@/app/actions/vacancy";
import { getPriceText, formatAreaWithPy } from "@/app/(map)/gongsil/gongsilHelpers";

/**
 * 공실뉴스 상세에서 거래가 끝난 매물 (2026-12-10 사장님: 표시·광고 — SNS·블로그에 남은 옛 링크)
 *  예전엔 끝난 매물도 상세가 그대로 열렸다 → "거래가 끝난 매물입니다" + 같은 부동산의 광고 중인 다른 매물.
 *  끝난 매물의 가격·주소·사진은 보여 주지 않는다 (거래할 수 있는 매물로 보이지 않게).
 *  홈페이지(sites) 쪽은 sites/[subdomain]/gongsil/EndedVacancy.tsx 가 같은 일을 한다.
 */
const kindOf = (x: any) => String(x?.sub_category || "").trim() || String(x?.property_type || "").split("·")[0].trim();

export default async function EndedVacancyNews({ vacancy, mobile }: { vacancy: any; mobile?: boolean }) {
  const base = mobile ? "/m/gongsil" : "/gongsil";
  const [listRes, agencyRes] = await Promise.all([
    vacancy?.owner_id ? getVacanciesByOwnerId(vacancy.owner_id).catch(() => null) : null,
    vacancy?.owner_id && vacancy?.owner_role === "REALTOR" ? getAgencyInfo(vacancy.owner_id).catch(() => null) : null,
  ]);
  const agency: any = agencyRes && agencyRes.success ? agencyRes.data : null;

  // 같은 부동산의 광고 중 매물 — 같은 종류·같은 구 → 같은 구 → 같은 종류 → 나머지 (6개)
  const live: any[] = (listRes && listRes.success ? listRes.data || [] : []).filter((x: any) => x.id !== vacancy.id);
  const sameType = (x: any) => x.property_type && x.property_type === vacancy.property_type;
  const sameGu = (x: any) => x.sigungu && x.sigungu === vacancy.sigungu;
  const score = (x: any) => (sameType(x) && sameGu(x) ? 3 : sameGu(x) ? 2 : sameType(x) ? 1 : 0);
  const similar = [...live].sort((a, z) => score(z) - score(a)).slice(0, 6);

  const accent = "#1a4282";
  const tel = String(agency?.phone || agency?.cell || "").replace(/[^\d+]/g, "");
  const where = [vacancy?.sigungu, vacancy?.dong].filter(Boolean).join(" ");

  return (
    <div style={{ minHeight: "100vh", background: "#f6f8fa", fontFamily: "'Pretendard Variable', Pretendard, -apple-system, sans-serif", color: "#16202b" }}>
      <div style={{ background: "#fff", borderBottom: "1px solid #e8ecf0" }}>
        <div style={{ maxWidth: 960, margin: "0 auto", padding: "14px 20px", display: "flex", alignItems: "center", gap: 12 }}>
          <Link href={mobile ? "/m" : "/"} style={{ fontSize: 18, fontWeight: 900, color: accent, textDecoration: "none", flex: 1 }}>공실뉴스</Link>
          <Link href={base} style={{ fontSize: 14, fontWeight: 700, color: "#16202b", textDecoration: "none" }}>지도에서 매물 찾기 ›</Link>
        </div>
      </div>

      <div style={{ maxWidth: 960, margin: "0 auto", padding: mobile ? "24px 16px 48px" : "36px 20px 60px" }}>
        <div style={{ background: "#fff", border: "1px solid #e8ecf0", borderRadius: 14, padding: "34px 22px", textAlign: "center" }}>
          <div style={{ display: "inline-block", padding: "5px 14px", borderRadius: 99, background: "#fee2e2", color: "#b91c1c", fontSize: 13, fontWeight: 800, marginBottom: 14 }}>거래완료</div>
          <h1 style={{ margin: "0 0 10px", fontSize: 22, fontWeight: 800, letterSpacing: -0.5 }}>거래가 끝난 매물입니다</h1>
          <p style={{ margin: "0 0 6px", fontSize: 14, color: "#6b7684" }}>
            {vacancy?.vacancy_no ? `공실번호 ${vacancy.vacancy_no}` : ""}{where ? ` · ${where}` : ""}{kindOf(vacancy) ? ` · ${kindOf(vacancy)}` : ""}
          </p>
          <p style={{ margin: "0 0 22px", fontSize: 15, lineHeight: 1.7, color: "#6b7684", wordBreak: "keep-all" }}>
            찾으시던 매물은 거래가 끝났어요.{similar.length > 0 ? <><br />같은 부동산의 다른 매물을 모아 두었으니 함께 살펴보세요.</> : null}
          </p>
          {agency?.name && (
            <div style={{ display: "inline-flex", alignItems: "center", gap: 10, flexWrap: "wrap", justifyContent: "center", padding: "12px 18px", borderRadius: 10, background: "#f6f8fa", fontSize: 14 }}>
              <b>{agency.name}</b>
              {tel && <a href={`tel:${tel}`} style={{ color: accent, fontWeight: 800, textDecoration: "none" }}>☎ {agency.phone || agency.cell}</a>}
            </div>
          )}
        </div>

        {similar.length > 0 && (
          <>
            <h2 style={{ margin: "34px 0 14px", fontSize: 18, fontWeight: 800 }}>이런 매물은 어떠세요?</h2>
            <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${mobile ? 150 : 260}px, 1fr))`, gap: mobile ? 10 : 14 }}>
              {similar.map((x: any) => {
                const photo = Array.isArray(x.images) ? x.images[0] : null;
                const m2 = Number(x.exclusive_m2 || x.supply_m2 || 0);
                return (
                  <Link key={x.id} href={`${base}/detail/${x.id}`} style={{ display: "block", background: "#fff", border: "1px solid #e8ecf0", borderRadius: 12, overflow: "hidden", textDecoration: "none", color: "inherit" }}>
                    <div style={{ aspectRatio: "4 / 3", background: "#eef1f4" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {photo && <img src={photo} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                    </div>
                    <div style={{ padding: "12px 14px 14px" }}>
                      <div style={{ fontSize: 12.5, color: "#6b7684", marginBottom: 4 }}>{[x.sigungu, x.dong].filter(Boolean).join(" ")} · {kindOf(x)}</div>
                      <div style={{ fontSize: 16, fontWeight: 800, color: accent }}>{getPriceText(x)}</div>
                      {m2 > 0 && <div style={{ fontSize: 12.5, color: "#6b7684", marginTop: 3 }}>{formatAreaWithPy(m2, "m2")}</div>}
                    </div>
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
