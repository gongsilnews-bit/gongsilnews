"use client";

/**
 * 메인 중간 3칸 배너 (BRANDED CONTENTS) — 2026-12-13 사장님: "메인에서 카테고리 줄 사이에 중앙일보와 똑같이"
 *  - 회색 띠(화면 가로 끝까지) · 위에 작은 BRANDED CONTENTS · 300×250 배너 3칸 가운데 정렬
 *  - 모바일(mobile) — 같은 배너를 한 장씩 롤링 (2026-12-13 사장님: "모바일에서는 1개씩 롤링되게"), 동영상뉴스 칸 자리
 *  - 배너는 최고관리자 [광고/배너 관리] → "메인 중간 3칸" (placement MAIN_BRANDED) 에서 올림, 순서(sort_order)대로 앞 3개
 *    기기 [PC] 로 올린 것은 PC 에만, [모바일] 은 모바일에만, [전체] 는 둘 다
 *  - 올린 배너가 없으면 띠 자체를 그리지 않음 (빈 칸·예시 광고 없음)
 */
import { useEffect, useRef, useState } from "react";
import { getBannersByPlacement, trackBannerClick, trackBannerView } from "@/app/actions/banner";

export const MAIN_BRANDED_PLACEMENT = "MAIN_BRANDED";
const ROLL_MS = 4000;

export default function MainBrandedBanners({ initialBanners, mobile = false }: { initialBanners?: any[]; mobile?: boolean }) {
  const forDevice = (l: any[]) => l.filter((b) => b.device_type !== (mobile ? "PC" : "MOBILE")).slice(0, 3);
  const [banners, setBanners] = useState<any[]>(() => forDevice(initialBanners || []));
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const viewed = useRef(false);
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    if (initialBanners !== undefined) return;
    getBannersByPlacement(MAIN_BRANDED_PLACEMENT).then((res) => { if (res.success) setBanners(forDevice(res.data || [])); });
  }, [initialBanners]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (viewed.current || banners.length === 0) return;
    viewed.current = true;
    banners.forEach((b) => trackBannerView(b.id));
  }, [banners]);

  // 모바일 — 한 장씩 저절로 넘김 (누르고 있거나 손으로 넘기는 동안은 멈춤)
  useEffect(() => {
    if (!mobile || banners.length <= 1 || paused) return;
    const t = window.setTimeout(() => setIdx((i) => (i + 1) % banners.length), ROLL_MS);
    return () => window.clearTimeout(t);
  }, [mobile, banners.length, idx, paused]);

  if (banners.length === 0) return null;

  const card = (b: any, w: number | string) => {
    const target = String(b.link_target || "_blank").split("|")[0] || "_blank";
    const img = (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={b.image_url} alt={b.title || ""} width={300} height={250} loading="lazy" draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
    );
    const box = { display: "block", width: w, aspectRatio: "300 / 250", background: "#fff", flexShrink: 0 } as const;
    return b.link_url ? (
      <a key={b.id} href={b.link_url} target={target} rel={target === "_blank" ? "noopener sponsored" : "sponsored"} onClick={() => trackBannerClick(b.id, window.location.href, navigator.userAgent)} style={box}>{img}</a>
    ) : (
      <div key={b.id} style={box}>{img}</div>
    );
  };
  const label = <div style={{ textAlign: "center", fontSize: 11, fontWeight: 500, color: "#555", letterSpacing: "0.2px", marginBottom: 6 }}>BRANDED CONTENTS</div>;

  if (mobile) {
    const go = (d: number) => setIdx((i) => (i + d + banners.length) % banners.length);
    return (
      <div className="main-branded-m" style={{ background: "#f0f0f0", padding: "10px 0 14px", marginBottom: 12 }}>
        {label}
        <div style={{ width: "min(300px, calc(100% - 32px))", margin: "0 auto", overflow: "hidden" }}
          onTouchStart={(e) => { setPaused(true); touchX.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => { const x0 = touchX.current; touchX.current = null; if (x0 !== null) { const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); } setPaused(false); }}>
          <div style={{ display: "flex", transform: `translateX(-${idx * 100}%)`, transition: "transform .5s ease" }}>
            {banners.map((b) => card(b, "100%"))}
          </div>
        </div>
        {banners.length > 1 && (
          <div style={{ display: "flex", justifyContent: "center", gap: 6, marginTop: 9 }}>
            {banners.map((b, i) => (
              <button key={b.id} type="button" aria-label={`${i + 1}번째 배너`} onClick={() => setIdx(i)}
                style={{ width: i === idx ? 16 : 6, height: 6, borderRadius: 3, border: 0, padding: 0, background: i === idx ? "#555" : "#c4c4c4", transition: "width .3s", cursor: "pointer" }} />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="main-branded" style={{ width: "100vw", marginLeft: "calc(50% - 50vw)", background: "#f0f0f0", padding: "12px 0 22px" }}>
      {label}
      <div style={{ display: "flex", justifyContent: "center", gap: 30 }}>
        {banners.map((b) => card(b, 300))}
      </div>
    </div>
  );
}
