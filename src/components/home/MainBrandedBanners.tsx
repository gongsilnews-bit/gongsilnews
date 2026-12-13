"use client";

/**
 * 메인 중간 3칸 배너 (BRANDED CONTENTS) — 2026-12-13 사장님: "메인에서 카테고리 줄 사이에 중앙일보와 똑같이"
 *  - 회색 띠(화면 가로 끝까지) · 위에 작은 BRANDED CONTENTS · 300×250 배너 3칸 가운데 정렬
 *  - 배너는 최고관리자 [광고/배너 관리] → "메인 중간 3칸" (placement MAIN_BRANDED) 에서 올림, 순서(sort_order)대로 앞 3개
 *  - 올린 배너가 없으면 띠 자체를 그리지 않음 (빈 칸·예시 광고 없음)
 */
import { useEffect, useRef, useState } from "react";
import { getBannersByPlacement, trackBannerClick, trackBannerView } from "@/app/actions/banner";

export const MAIN_BRANDED_PLACEMENT = "MAIN_BRANDED";

export default function MainBrandedBanners({ initialBanners }: { initialBanners?: any[] }) {
  const [banners, setBanners] = useState<any[]>(() => (initialBanners || []).slice(0, 3));
  const viewed = useRef(false);

  useEffect(() => {
    if (initialBanners !== undefined) return;
    getBannersByPlacement(MAIN_BRANDED_PLACEMENT).then(res => { if (res.success) setBanners((res.data || []).slice(0, 3)); });
  }, [initialBanners]);

  useEffect(() => {
    if (viewed.current || banners.length === 0) return;
    viewed.current = true;
    banners.forEach(b => trackBannerView(b.id));
  }, [banners]);

  if (banners.length === 0) return null;

  return (
    <div className="main-branded" style={{ width: "100vw", marginLeft: "calc(50% - 50vw)", background: "#f0f0f0", padding: "12px 0 22px" }}>
      <div style={{ textAlign: "center", fontSize: 11, fontWeight: 500, color: "#555", letterSpacing: "0.2px", marginBottom: 6 }}>BRANDED CONTENTS</div>
      <div style={{ display: "flex", justifyContent: "center", gap: 30 }}>
        {banners.map(b => {
          const target = String(b.link_target || "_blank").split("|")[0] || "_blank";
          const img = (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={b.image_url} alt={b.title || ""} width={300} height={250} loading="lazy" style={{ width: 300, height: 250, objectFit: "cover", display: "block" }} />
          );
          return b.link_url ? (
            <a key={b.id} href={b.link_url} target={target} rel={target === "_blank" ? "noopener sponsored" : "sponsored"} onClick={() => trackBannerClick(b.id, window.location.href, navigator.userAgent)} style={{ display: "block", width: 300, height: 250, background: "#fff" }}>{img}</a>
          ) : (
            <div key={b.id} style={{ width: 300, height: 250, background: "#fff" }}>{img}</div>
          );
        })}
      </div>
    </div>
  );
}
