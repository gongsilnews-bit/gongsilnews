"use client";

/**
 * 오시는 길 — 사무소 위치 지도 + 주소 · 전화 · 길찾기 (2026-12-01 사장님: 메뉴 "문의하기" 대신 "오시는 길")
 *  주소를 카카오 지도 주소 검색으로 찾아 핀을 찍는다. 못 찾으면 주소·전화만
 */

import React, { useEffect, useRef, useState } from "react";
import { loadKakao } from "./NetworkMapSection";
import { SnsCards } from "./SnsLinks";
import { aboutSampleText, type Theme } from "../theme";

export default function OfficeMap({ theme, officeName, address, phone, ceo, regNum, intro, image, mobile, snsLinks, about, kakaoKey }: { kakaoKey?: string; about?: Record<string, any>; snsLinks?: any; theme: Theme; officeName: string; address: string; phone?: string; ceo?: string; regNum?: string; intro?: string; image?: string | null; mobile?: string }) {
  const el = useRef<HTMLDivElement>(null);
  const [found, setFound] = useState<boolean | null>(null);
  useEffect(() => {
    if (!address || !el.current) return;
    let alive = true;
    // 부동산 카카오 키가 없으면 공실뉴스 키로 (2026-12-02 사장님)
    loadKakao(kakaoKey).then((kakao) => {
      if (!alive || !el.current || !kakao.maps.services) { setFound(false); return; }
      new kakao.maps.services.Geocoder().addressSearch(address, (res: any[], st: string) => {
        if (!alive || !el.current) return;
        if (st !== kakao.maps.services.Status.OK || !res[0]) { setFound(false); return; }
        const pos = new kakao.maps.LatLng(Number(res[0].y), Number(res[0].x));
        const map = new kakao.maps.Map(el.current, { center: pos, level: 3 });
        new kakao.maps.Marker({ map, position: pos });
        new kakao.maps.CustomOverlay({
          map, position: pos, yAnchor: 2.4,
          content: `<div style="padding:6px 12px;border-radius:999px;background:${theme.primary};color:#fff;font-size:13px;font-weight:800;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.25)">${officeName.replace(/[<>&"]/g, "")}</div>`,
        });
        setFound(true);
      });
    }).catch(() => setFound(false));
    return () => { alive = false; };
  }, [address, officeName, theme.primary]);

  const kakaoLink = `https://map.kakao.com/link/search/${encodeURIComponent(address)}`;
  const naverLink = `https://map.naver.com/p/search/${encodeURIComponent(address)}`;
  const row = (k: string, v?: React.ReactNode) => v ? (
    <div style={{ display: "flex", gap: 14, padding: "12px 0", borderTop: "1px solid #f1f3f5", fontSize: 15 }}>
      <span style={{ width: 70, flexShrink: 0, color: "#6b7280", fontWeight: 700 }}>{k}</span>
      <span style={{ color: "#111827", wordBreak: "keep-all" }}>{v}</span>
    </div>
  ) : null;

  // 칸 제목 — 왼쪽 굵은 세로줄 (참고 hotel.bugisa.com/intro)
  const secHead = (t: string) => (
    <h2 style={{ margin: "0 0 26px", paddingLeft: 12, borderLeft: `4px solid ${theme.primary}`, fontSize: 24, fontWeight: 800, color: "#111827", letterSpacing: "-0.5px", lineHeight: 1.2 }}>{t}</h2>
  );
  // 편집기 [회사정보] › Contact Us 회사소개에서 채운 것 (2026-12-02 사장님) — 비우면 기본
  const greet = String(about?.about_greet || "").trim() || "안녕하십니까?";
  const nameLine = String(about?.about_name || "").trim();
  const sign = String(about?.about_sign || "").trim() || (ceo ? `${officeName} 대표 ${ceo}` : "");
  const photo = String(about?.about_photo || "").trim() || image;
  const aboutText = String(about?.about_text || "").trim();
  // 비워 두면 기본 소개글 (네트워크 공동중개 · 빠른 연결 · 홍보, 2026-12-02 사장님)
  const paras = String(aboutText || aboutSampleText(officeName, address)).split("\n").map((x) => x.trim()).filter(Boolean);

  return (
    <>
    {/* ① 회사소개 — 인사말 · 소개글 · 사진 (2026-12-01 사장님: "회사소개 같이") */}
    <section style={{ background: "#fff", padding: "48px 0 40px" }}>
      <style>{`.gs-ab{display:grid;grid-template-columns:1fr;gap:28px}@media(min-width:900px){.gs-ab{grid-template-columns:1.4fr 1fr;gap:48px;align-items:start}}`}</style>
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 20px" }}>
        {secHead("회사소개")}
        <div className="gs-ab">
          <div style={{ paddingLeft: 4 }}>
            <p style={{ margin: 0, fontSize: 30, lineHeight: 1.35, color: theme.primary, letterSpacing: "-1px", wordBreak: "keep-all" }}>
              {greet}<br />{nameLine ? <b style={{ color: "#111827" }}>{nameLine}</b> : <><b style={{ color: "#111827" }}>{officeName}</b> 입니다</>}
            </p>
            <div style={{ width: 90, height: 4, background: "#111827", margin: "22px 0 26px" }} />
            {paras.length ? paras.map((t, k) => (
              <p key={k} style={{ margin: "0 0 14px", fontSize: 16, lineHeight: 1.85, color: "#374151", wordBreak: "keep-all" }}>{t}</p>
            )) : (
              <p style={{ margin: "0 0 14px", fontSize: 16, lineHeight: 1.85, color: "#374151", wordBreak: "keep-all" }}>
                고객님의 소중한 부동산을 내 일처럼 살피겠습니다. 매매·임대 물건 접수와 상담은 언제든 편하게 연락 주세요.
              </p>
            )}
            {sign && <p style={{ margin: "22px 0 0", fontSize: 18, fontWeight: 800, color: "#111827" }}>{sign}</p>}
          </div>
          {photo && <div style={{ width: "100%", aspectRatio: "4/5", maxHeight: 460, borderRadius: 4, background: `#e5e7eb center/cover no-repeat url('${String(photo).replace(/'/g, "%27")}')` }} />}
        </div>
      </div>
    </section>

    {/* ② 오시는 길 */}
    <section style={{ background: "#fff", padding: "0 0 60px" }}>
      <div style={{ maxWidth: 1200, margin: "0 auto 36px", padding: "0 20px" }}><div style={{ borderTop: "1px solid #e5e7eb" }} /></div>
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 20px" }}>{secHead("오시는 길")}</div>
      <style>{`.gs-om{display:grid;grid-template-columns:1fr;gap:20px}@media(min-width:900px){.gs-om{grid-template-columns:1.6fr 1fr;gap:28px}}@media(min-width:1024px){.gs-om-call{display:none!important}}`}</style>
      <div className="gs-om" style={{ maxWidth: 1200, margin: "0 auto", padding: "0 20px" }}>
        <div style={{ position: "relative", minHeight: 420, borderRadius: 12, overflow: "hidden", border: "1px solid #e5e7eb", background: "#f1f3f5" }}>
          <div ref={el} style={{ position: "absolute", inset: 0 }} />
          {found === false && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#9ca3af", fontSize: 14 }}>지도를 불러오지 못했어요</div>}
        </div>
        <div style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: "22px 24px" }}>
          <h2 style={{ margin: "0 0 14px", fontSize: 22, fontWeight: 900, color: "#111827", letterSpacing: "-0.5px" }}>{officeName}</h2>
          {row("주소", address)}
          {row("휴대폰", mobile && mobile !== phone && <a href={`tel:${mobile.replace(/[^\d]/g, "")}`} style={{ color: "#111827", fontWeight: 700, textDecoration: "none" }}>{mobile}</a>)}
          {row("전화", phone && <a href={`tel:${phone.replace(/[^\d]/g, "")}`} style={{ color: theme.primary, fontWeight: 900, fontSize: 18, textDecoration: "none" }}>{phone}</a>)}
          {row("대표", ceo)}
          {row("등록번호", regNum)}
          <div style={{ display: "flex", gap: 8, marginTop: 18, flexWrap: "wrap" }}>
            <a href={kakaoLink} target="_blank" rel="noopener noreferrer" style={{ flex: 1, minWidth: 130, textAlign: "center", padding: "12px 0", borderRadius: 8, background: "#fee500", color: "#191919", fontWeight: 800, fontSize: 14.5, textDecoration: "none" }}>카카오맵 길찾기</a>
            <a href={naverLink} target="_blank" rel="noopener noreferrer" style={{ flex: 1, minWidth: 130, textAlign: "center", padding: "12px 0", borderRadius: 8, background: "#03c75a", color: "#fff", fontWeight: 800, fontSize: 14.5, textDecoration: "none" }}>네이버지도 길찾기</a>
          </div>
          {/* 전화 걸기는 휴대폰만 — PC 에선 걸 수 없다 (2026-12-01 사장님) */}
          {phone && <a className="gs-om-call" href={`tel:${phone.replace(/[^\d]/g, "")}`} style={{ display: "block", marginTop: 8, textAlign: "center", padding: "12px 0", borderRadius: 8, background: theme.primary, color: "#fff", fontWeight: 800, fontSize: 14.5, textDecoration: "none" }}>📞 전화 걸기</a>}
        </div>
      </div>
    </section>

    {/* ③ SNS — [정보설정]의 블로그·유튜브 등 (2026-12-01 사장님: "SNS 유튜브 관련해서 · 내 SNS정보") */}
    {snsLinks && Object.keys(snsLinks).some((k) => k !== "api_info" && k !== "api_list" && snsLinks[k]?.url) && (
      <section style={{ background: "#fff", padding: "0 0 64px" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto 36px", padding: "0 20px" }}><div style={{ borderTop: "1px solid #e5e7eb" }} /></div>
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 20px" }}>
          {secHead("SNS")}
          <SnsCards theme={theme} snsLinks={snsLinks} />
        </div>
      </section>
    )}
    </>
  );
}
