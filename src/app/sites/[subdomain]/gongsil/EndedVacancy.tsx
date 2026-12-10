import Link from "next/link";
import { getPriceText, formatAreaWithPy } from "@/app/(map)/gongsil/gongsilHelpers";
import { loadSiteInfo } from "../siteInfo";

/**
 * 거래가 끝난 물건 (2026-12-03 회의, docs/2026-12-03_network_promo_meeting.md)
 *  블로그·SNS에 남은 옛 링크로 들어온 손님 — 빈 화면 대신 "거래가 끝난 물건입니다" + 이 홈페이지의 비슷한 물건.
 *  옛 글로 들어온 손님도 이 부동산 손님으로 남게 한다. 끝난 물건의 내용(주소·사진·등록자)은 보여 주지 않는다.
 */
export const isEndedVacancy = (v: any) =>
  !!v && (v.status === "STOPPED" || v.status === "DELETED" || Boolean(v.metadata && (v.metadata as any).deal_closed_at));

const kindOf = (x: any) => String(x.sub_category || "").trim() || String(x.property_type || "").split("·")[0].trim();

export default async function EndedVacancy({ subdomain, vacancy }: { subdomain: string; vacancy: any }) {
  const s = await loadSiteInfo(subdomain, { withListings: true, light: true });
  const accent = s.theme.primary;

  // 비슷한 물건 — 같은 종류·같은 구 → 같은 구 → 같은 종류 → 나머지 (광고 중인 것만, 6개)
  const live = s.listings.filter((x: any) => x.id !== vacancy.id && (!x.status || x.status === "ACTIVE"));
  const sameType = (x: any) => x.property_type && x.property_type === vacancy.property_type;
  const sameGu = (x: any) => x.sigungu && x.sigungu === vacancy.sigungu;
  const score = (x: any) => (sameType(x) && sameGu(x) ? 3 : sameGu(x) ? 2 : sameType(x) ? 1 : 0);
  const similar = [...live].sort((a: any, z: any) => score(z) - score(a)).slice(0, 6);
  const tel = String(s.callNumber || s.phone || "").replace(/[^\d+]/g, "");

  return (
    <div style={{ minHeight: "100vh", background: "#f6f8fa", fontFamily: "'Pretendard Variable', Pretendard, -apple-system, sans-serif", color: "#16202b" }}>
      {/* 머리줄 — 이 부동산 */}
      <div style={{ background: "#fff", borderBottom: "1px solid #e8ecf0" }}>
        <div style={{ maxWidth: 960, margin: "0 auto", padding: "14px 20px", display: "flex", alignItems: "center", gap: 12 }}>
          <Link href="/" style={{ fontSize: 18, fontWeight: 800, color: accent, textDecoration: "none", flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.officeName}</Link>
          {tel && <a href={`tel:${tel}`} style={{ fontSize: 14, fontWeight: 800, color: "#16202b", textDecoration: "none", whiteSpace: "nowrap" }}>☎ {s.callNumber || s.phone}</a>}
        </div>
      </div>

      <div style={{ maxWidth: 960, margin: "0 auto", padding: "36px 20px 60px" }}>
        {/* 안내 */}
        <div style={{ background: "#fff", border: "1px solid #e8ecf0", borderRadius: 14, padding: "34px 22px", textAlign: "center" }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: accent, marginBottom: 10 }}>공실번호 {vacancy.vacancy_no || ""}</div>
          <h1 style={{ margin: "0 0 10px", fontSize: 22, fontWeight: 800, letterSpacing: -0.5 }}>거래가 끝난 물건입니다</h1>
          <p style={{ margin: "0 0 22px", fontSize: 15, lineHeight: 1.7, color: "#6b7684", wordBreak: "keep-all" }}>
            찾으시던 물건은 거래가 끝났어요.<br />비슷한 물건을 모아 두었으니 함께 살펴보세요.
          </p>
          <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
            <Link href="/listings" style={{ padding: "12px 20px", borderRadius: 8, background: accent, color: "#fff", fontSize: 14.5, fontWeight: 800, textDecoration: "none" }}>전체 매물 보기</Link>
            <Link href="/intake" style={{ padding: "12px 20px", borderRadius: 8, border: "1px solid #d0d7de", background: "#fff", color: "#16202b", fontSize: 14.5, fontWeight: 800, textDecoration: "none" }}>원하는 조건 맡기기</Link>
          </div>
        </div>

        {/* 비슷한 물건 */}
        {similar.length > 0 && (
          <>
            <h2 style={{ margin: "34px 0 14px", fontSize: 18, fontWeight: 800 }}>이런 물건은 어떠세요?</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 14 }}>
              {similar.map((x: any) => {
                const photo = Array.isArray(x.images) ? x.images[0] : null;
                const m2 = Number(x.exclusive_m2 || x.supply_m2 || 0);
                return (
                  <Link key={x.id} href={`/gongsil/detail/${x.id}`} style={{ display: "block", background: "#fff", border: "1px solid #e8ecf0", borderRadius: 12, overflow: "hidden", textDecoration: "none", color: "inherit" }}>
                    <div style={{ aspectRatio: "4 / 3", background: "#eef1f4" }}>
                      {photo && <img src={photo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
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
