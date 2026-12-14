"use client";

/** 공실홈페이지에서 다른 부동산(네트워크) 물건을 열었을 때 [문의하기] 탭 — 원래 등록자 대신 이 홈페이지 부동산 연락처 (2026-12-14 사장님) */
export default function SiteContactCard({ name, phone, accent, mobile }: { name: string; phone: string; accent?: string; mobile?: boolean }) {
  const ac = accent || "#1a73e8";
  const bg = `color-mix(in srgb, ${ac} 12%, #fff)`;
  return (
    <div style={{ padding: mobile ? "24px 16px" : "28px 24px", background: "#fff" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ width: 56, height: 56, borderRadius: "50%", background: bg, color: ac, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M10 21v-6h4v6" /></svg>
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: "#111" }}>{name}</div>
          <div style={{ fontSize: 13, color: "#6b7280", marginTop: 3 }}>이 물건은 {name}에서 안내해 드려요.</div>
        </div>
      </div>
      <div style={{ marginTop: 18, padding: "16px 18px", borderRadius: 10, background: bg, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#6b7280" }}>문의 전화</div>
          <div style={{ fontSize: 20, fontWeight: 800, color: ac, marginTop: 2, letterSpacing: 0.3 }}>{phone || "연락처 없음"}</div>
        </div>
        {phone && (
          <a href={`tel:${phone}`} style={{ background: ac, color: "#fff", padding: "10px 20px", borderRadius: 6, fontSize: 15, fontWeight: 800, textDecoration: "none", whiteSpace: "nowrap" }}>전화하기</a>
        )}
      </div>
    </div>
  );
}
