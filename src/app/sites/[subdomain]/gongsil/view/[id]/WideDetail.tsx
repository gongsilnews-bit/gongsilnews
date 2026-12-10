"use client";

/**
 * 홈페이지 매물 상세 — PC 넓은 화면 (2026-12-01 사장님: villa.bugisa.com 처럼). 설명은 page.tsx
 *  홈·추천물건에서는 팝업(openWideDetail)이 이 화면을 직접 그린다 — 팝업 바깥 막이 스크롤되어 스크롤은 화면 오른쪽 끝 하나
 */

import { openIntakeModal } from "../../../sections/IntakeModalHost";
import { useAreaUnit, AreaUnitToggle } from "@/utils/areaUnit";
import { formatAreaWithPy } from "@/app/(map)/gongsil/gongsilHelpers";
import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Theme } from "../../../theme";
import { formatAmount } from "@/app/(map)/gongsil/gongsilHelpers";
import { loadKakao } from "../../../sections/NetworkMapSection";
import { mountKakaoRoadview } from "@/utils/kakaoRoadview";
import ShareMenu from "../../../sections/ShareMenu";
import ViewRequestGate from "../../../sections/ViewRequestGate";

export type WideVacancy = {
  id: string; no: number | null; title: string; price: string; trade: string; deposit: number; rent: number; fee: number | null;
  kind: string; address: string; building: string; supply: number | null; exclusive: number | null;
  floor: string; totalFloor: string; rooms: number | null; baths: number | null; restroom?: string; commercial?: boolean; approval?: string; illegal?: string; direction: string; parking: string; moveIn: string;
  commission: string; themes: string[]; options: string[]; description: string; photos: string[];
  lat: number | null; lng: number | null; exactSpot: boolean; network: boolean; createdAt: string;
  /** 공실뉴스(블럭지도검색) 팝업에서만 — 지도보기 상세의 나머지 항목 (중개보수·대지면적·연면적·건물규모·주용도…). 홈페이지는 비움 */
  extra?: { k: string; v?: string; m2?: number }[];
  /** 공실뉴스 팝업에서만 — 주변환경 (지하철역·버스·병원·학교…) */
  infra?: [string, string[]][];
};
export type WideOffice = { name: string; ceo: string; regNum: string; address: string; phone: string; mobile: string };
export type WideRelated = { id: string; photo: string | null; area: string; price: string; kind: string; m2: number | null };

const noop = () => () => {};
const tel = (n: string) => `tel:${n.replace(/[^\d]/g, "")}`;

export default function WideDetail({ subdomain, theme, vacancy: v, office, related, areaName, onClose, onOpen, onPrint, gated }: {
  /** 비우면 공실뉴스(블럭지도검색)에서 띄운 것 — 상담 신청 창 없이 등록 부동산 연락처만 (2026-12-06) */
  subdomain?: string; theme: Theme; vacancy: WideVacancy; office: WideOffice; related: WideRelated[]; areaName: string; gated?: boolean;
  /** 팝업에서 띄울 때 — 닫기 · 다른 매물 열기 */
  onClose?: () => void; onOpen?: (id: string) => void;
  /** [인쇄] 단추 — 공실뉴스 팝업에서만 (2026-12-10 사장님: "프린트 출력도") */
  onPrint?: () => void;
}) {
  const areaUnit = useAreaUnit(); // 면적 ㎡/평 바꿔 보기 — 매물 광고라 "㎡ (평)" 같이 적지 않음 (2026-12-10 사장님)
  const py = (m2: number | null) => (m2 ? formatAreaWithPy(m2, areaUnit) : "");
  const area = py;
  const accent = theme.primary;
  const base = useSyncExternalStore(noop, () => (subdomain && window.location.pathname.startsWith(`/sites/${subdomain}`) ? `/sites/${subdomain}` : ""), () => "");

  const close = () => {
    if (onClose) return onClose();
    if (history.length > 1) history.back();
    else window.location.assign(`${base}/`);
  };
  const goTop = (path: string) => window.location.assign(path);

  // 사진
  const [idx, setIdx] = useState(0);
  const photos = v.photos;
  const go = (d: number) => photos.length && setIdx((i) => (i + d + photos.length) % photos.length);
  const thumbsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = thumbsRef.current?.children[idx] as HTMLElement | undefined;
    el?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [idx]);

  // 지도 — 주소 공개 설정 그대로 (공개 안 된 매물은 동그라미로 "이 근처")
  const mapEl = useRef<HTMLDivElement>(null);
  // 로드뷰 — 주소를 공개한 매물만 (공실뉴스 매물 상세와 같은 장치, 2026-12-02 사장님)
  const rvEl = useRef<HTMLDivElement>(null);
  const [mapFail, setMapFail] = useState(false);
  // 공실뉴스(블럭지도검색) 팝업은 지도보기 상세처럼 로드뷰를 늘 — 주소 비공개 매물은 가까운 역 자리 (2026-12-10 사장님: "위치와 로드뷰도")
  const showRv = v.exactSpot || !subdomain;
  useEffect(() => {
    if (!v.lat || !v.lng || !mapEl.current) return;
    let alive = true;
    let cleanupRv: (() => void) | undefined;
    loadKakao().then((kakao) => {
      if (!alive || !mapEl.current) return;
      const pos = new kakao.maps.LatLng(v.lat, v.lng);
      const map = new kakao.maps.Map(mapEl.current, { center: pos, level: v.exactSpot ? 4 : 6 });
      map.addControl(new kakao.maps.ZoomControl(), kakao.maps.ControlPosition.RIGHT);
      if (v.exactSpot) new kakao.maps.Marker({ map, position: pos });
      else new kakao.maps.Circle({ map, center: pos, radius: 450, strokeWeight: 0, fillColor: accent, fillOpacity: 0.35 });
      // 팝업이 막 그려질 땐 지도 칸 크기가 0 이라 가운데가 어긋난다(동그라미가 귀퉁이로) — 자리 잡은 뒤 다시 맞춘다
      setTimeout(() => { if (alive) { map.relayout(); map.setCenter(pos); } }, 250);
      if (showRv && rvEl.current) cleanupRv = mountKakaoRoadview({ kakao, container: rvEl.current, lat: Number(v.lat), lng: Number(v.lng) });
    }).catch(() => setMapFail(true));
    return () => { alive = false; cleanupRv?.(); };
  }, [v.lat, v.lng, v.exactSpot, accent, showRv]);

  const isSale = v.trade === "매매" || v.trade === "전세";
  const priceBadges: [string, string][] = isSale
    ? [[v.trade, formatAmount(v.deposit)]]
    : [["보증금", formatAmount(v.deposit) || "0"], [v.trade === "단기" ? "단기" : "월세", v.rent ? `${Math.round(v.rent / 10000).toLocaleString()}만` : "0"]];

  const rows: [string, React.ReactNode][] = [
    ["소재지", v.address],
    ["건물명", v.building],
    ["매물종류", v.kind],
    ["거래종류", v.trade],
    ["가격", v.price.replace(/^(매매|전세|월세|단기)\s*/, "")],
    ["관리비", v.fee == null ? "" : v.fee === 0 ? "없음" : `${Math.round(v.fee / 10000).toLocaleString()}만원`],
    ["공급면적", area(v.supply)],
    ["전용면적", area(v.exclusive)],
    ["해당층/총층", v.floor || v.totalFloor ? `${v.floor || "-"}층 / ${v.totalFloor || "-"}층` : ""],
    v.commercial ? ["화장실", v.restroom || ""] : ["방/욕실", v.rooms != null || v.baths != null ? `${v.rooms ?? "-"}개 / ${v.baths ?? "-"}개` : ""], // 상가는 화장실 (2026-12-10)
    ["방향", v.direction],
    [v.commercial ? "주차대수" : "주차", v.parking],
    [v.commercial ? "사용가능일" : "입주가능일", v.moveIn],
    ["사용승인", v.approval || ""],
    ["위반건축물", v.illegal || ""],
    // 중개보수는 손님용 홈페이지에 보이지 않는다 (2026-12-02 사장님)
  ];
  // 표시·광고 필수 항목은 값이 없어도 "-" 로 늘 보인다 (2026-12-10). 건물명은 있을 때만, 토지는 건물 항목을 뺀다
  const isLand = /토지/.test(v.kind || "");
  const landSkip = ["해당층/총층", "방/욕실", "화장실", "주차", "주차대수", "사용승인", "위반건축물"];
  const shownRows = rows
    .filter(([k, val]) => (k === "건물명" ? val !== "" && val != null : !(isLand && landSkip.includes(k) && (val === "" || val == null))))
    .map(([k, val]) => [k, val === "" || val == null ? "-" : val] as [string, React.ReactNode]);
  // 공실뉴스 팝업 — 지도보기 상세의 나머지 항목을 이어 붙인다 (이미 있는 이름은 빼고, 2026-12-10)
  for (const x of v.extra || []) if (!shownRows.some(([k]) => k === x.k)) shownRows.push([x.k, x.m2 ? area(x.m2) : x.v || "-"]);

  const box: React.CSSProperties = { border: "1px solid #e5e7eb", borderTop: `2px solid ${accent}`, background: "#fff" };
  const boxHead = (t: string, sub?: string, right?: React.ReactNode) => (
    <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "16px 20px", borderBottom: "1px solid #eef0f3" }}>
      <div>
        <div style={{ fontSize: 18, fontWeight: 800, color: "#111827" }}>{t}</div>
        {sub && <div style={{ fontSize: 12, color: "#9ca3af", marginTop: 2 }}>{sub}</div>}
      </div>
      {right}
    </div>
  );
  // ── 인쇄 — A4 한 장에 맞춘 따로 된 모양을 숨은 틀에 그려 그것만 뽑는다 (2026-12-10 사장님: "딱 맞춰서 1장에") ──
  const sheetRef = useRef<HTMLDivElement>(null);
  const printSheet = () => {
    const el = sheetRef.current;
    if (!el) return;
    const f = document.createElement("iframe");
    Object.assign(f.style, { position: "fixed", right: "0", bottom: "0", width: "0", height: "0", border: "0" });
    document.body.appendChild(f);
    const d = f.contentDocument;
    if (!d || !f.contentWindow) { f.remove(); return; }
    d.open();
    d.write(`<!doctype html><html><head><meta charset="utf-8"><title>매물번호 ${v.no ?? ""}</title><style>@page{size:A4 portrait;margin:9mm}html,body{margin:0;padding:0;font-family:'Pretendard Variable',Pretendard,'Malgun Gothic',sans-serif;color:#111827;-webkit-print-color-adjust:exact;print-color-adjust:exact}*{box-sizing:border-box}</style></head><body>${el.innerHTML}</body></html>`);
    d.close();
    const imgs = Array.from(d.images);
    const loaded = Promise.all(imgs.map((im) => (im.complete ? null : new Promise((r) => { im.onload = im.onerror = r; }))));
    void Promise.race([loaded, new Promise((r) => setTimeout(r, 4000))]).then(() => {
      f.contentWindow?.focus();
      f.contentWindow?.print();
      setTimeout(() => f.remove(), 1500);
    });
  };

  const iconBtn: React.CSSProperties = { width: 40, height: 40, borderRadius: "50%", border: "1px solid #e5e7eb", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#374151", padding: 0 };

  // 부동산에게만 보이는 매물 — 공실번호와 [물건열람신청]만 (2026-12-02 사장님)
  if (gated && subdomain) return (
    <div style={{ background: "#fff", padding: "40px 20px", position: "relative" }}>
      {onClose && <button type="button" aria-label="닫기" onClick={onClose} style={{ position: "absolute", top: 16, right: 16, width: 40, height: 40, borderRadius: "50%", border: 0, background: theme.primary, color: "#fff", fontSize: 20, fontWeight: 900, cursor: "pointer" }}>×</button>}
      <ViewRequestGate subdomain={subdomain} vacancyNo={v.no} accent={theme.primary} phone={office.phone} summary={[v.kind, v.price].filter(Boolean).join(" · ")} />
    </div>
  );

  return (
    <div style={{ background: "#fff", fontFamily: "'Pretendard Variable', Pretendard, -apple-system, sans-serif", color: "#111827", padding: "22px 28px 32px", minHeight: onClose ? undefined : "100vh", boxSizing: "border-box" }}>
      <style>{`.wd-grid{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:22px;align-items:start}@media(max-width:900px){.wd-grid{grid-template-columns:1fr}}.wd-arrow{position:absolute;top:50%;transform:translateY(-50%);width:48px;height:48px;border:0;background:rgba(0,0,0,.28);color:#fff;font-size:30px;cursor:pointer;border-radius:50%;display:flex;align-items:center;justify-content:center;padding:0 0 3px}.wd-arrow:hover{background:rgba(0,0,0,.5)}.wd-rel:hover .wd-rel-ph{transform:scale(1.04)}`}</style>

      {/* 맨 위 — 매물번호 · 새 창(비교) · 닫기 */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
        <div style={{ fontSize: 19, fontWeight: 800 }}>매물번호 : {v.no ?? "-"}</div>
        {v.network && <span style={{ fontSize: 12, fontWeight: 800, color: accent, border: `1px solid ${accent}`, borderRadius: 4, padding: "2px 7px" }}>공실네트워크</span>}
        <div style={{ flex: 1 }} />
        {/* 공유 — 카카오톡 · 페이스북 · 문자 · 링크 복사 (2026-12-02 사장님: "링크 복사만 말고") */}
        {onPrint && (
          <button type="button" className="wd-noprint" onClick={printSheet} title="A4 한 장으로 인쇄" style={{ ...iconBtn, width: "auto", padding: "0 14px", borderRadius: 999, gap: 6, fontSize: 14, fontWeight: 700, fontFamily: "inherit" }}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9V2h12v7" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect x="6" y="14" width="12" height="8" /></svg>
            인쇄
          </button>
        )}
        <ShareMenu url={typeof window !== "undefined" ? `${window.location.origin}${base}/gongsil/detail/${v.id}` : ""} title={`${v.title} ${v.price}`.trim()} description={[v.kind, v.address].filter(Boolean).join(" · ")} image={v.photos[0] || null} accent={accent} size={40} />
        <button type="button" aria-label="닫기" onClick={close} style={{ ...iconBtn, border: 0, background: accent, color: "#fff" }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>

      <div className="wd-grid">
        {/* ── 왼쪽 ── */}
        <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ ...box, display: "flex", alignItems: "center", gap: 14, padding: "14px 18px" }}>
            {v.no != null && <span style={{ border: "1px solid #d1d5db", padding: "4px 10px", fontSize: 13, color: "#374151", flexShrink: 0 }}>{v.no}</span>}
            <div style={{ fontSize: 19, fontWeight: 800, letterSpacing: "-0.4px", minWidth: 0, flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{v.title}</div>
            {v.createdAt && <span style={{ fontSize: 13, color: "#6b7280", flexShrink: 0 }}>{v.createdAt.slice(0, 10).replace(/-/g, ".")} 등록</span>}
          </div>

          {/* 사진 */}
          <div style={{ borderTop: `2px solid ${accent}` }}>
            <div style={{ position: "relative", aspectRatio: "16 / 9", background: "#111" }}>
              {photos.length ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photos[idx]} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
              ) : (
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#9ca3af", background: "#f3f4f6", fontSize: 15 }}>사진 준비 중</div>
              )}
              {photos.length > 1 && <>
                <button type="button" className="wd-arrow" style={{ left: 16 }} aria-label="이전 사진" onClick={() => go(-1)}>‹</button>
                <button type="button" className="wd-arrow" style={{ right: 16 }} aria-label="다음 사진" onClick={() => go(1)}>›</button>
                <span style={{ position: "absolute", right: 14, bottom: 12, background: "rgba(0,0,0,.6)", color: "#fff", fontSize: 13, fontWeight: 700, borderRadius: 999, padding: "4px 11px" }}>{idx + 1} / {photos.length}</span>
              </>}
            </div>
            {photos.length > 1 && (
              <div ref={thumbsRef} style={{ display: "flex", gap: 8, marginTop: 8, overflowX: "auto", paddingBottom: 4 }}>
                {photos.map((u, k) => (
                  <button key={u + k} type="button" onClick={() => setIdx(k)} aria-label={`사진 ${k + 1}`}
                    style={{ flex: "0 0 150px", height: 96, padding: 0, border: k === idx ? "3px solid #111827" : "1px solid #e5e7eb", background: `#f3f4f6 center/cover no-repeat url(${u})`, cursor: "pointer", boxSizing: "border-box" }} />
                ))}
              </div>
            )}
          </div>

          {/* 기본정보 */}
          <div style={box}>
            {boxHead("기본정보", "Basic Information", (
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", paddingLeft: 14, borderLeft: "1px solid #e5e7eb" }}>
                {priceBadges.map(([k, val]) => (
                  <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <span style={{ background: accent, color: "#fff", fontSize: 13, fontWeight: 800, borderRadius: 4, padding: "3px 8px" }}>{k}</span>
                    <span style={{ fontSize: 16, fontWeight: 700 }}>{val}</span>
                  </span>
                ))}
              </div>
            ))}
            {/* 면적 ㎡/평 바꿔 보기 — 표 바로 위에도 (2026-12-10 사장님) */}
            <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 8, padding: "10px 20px 0" }}>
              <span style={{ fontSize: 12.5, color: "#6b7280" }}>면적 단위</span>
              <AreaUnitToggle />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))" }}>
              {shownRows.map(([k, val], i) => (
                <div key={k} style={{ display: "flex", gap: 12, padding: "13px 20px", borderBottom: "1px solid #f1f3f5", gridColumn: k === "소재지" ? "1 / -1" : undefined, background: i % 4 < 2 ? "#fff" : "#fff" }}>
                  <span style={{ width: 86, flexShrink: 0, fontSize: 14, color: "#6b7280" }}>{k}</span>
                  <span style={{ fontSize: 14.5, color: "#111827", wordBreak: "keep-all" }}>{val}</span>
                </div>
              ))}
            </div>
            {(v.themes.length > 0 || v.options.length > 0) && (
              <div style={{ padding: "14px 20px", display: "flex", gap: 7, flexWrap: "wrap" }}>
                {[...v.themes, ...v.options].map((t) => (
                  <span key={t} style={{ fontSize: 13, fontWeight: 700, color: accent, background: `${accent}12`, borderRadius: 999, padding: "5px 11px" }}>{t}</span>
                ))}
              </div>
            )}
          </div>

          {/* 상세설명 */}
          {v.description.trim() && (
            <div style={box}>
              {boxHead("상세설명", "Description")}
              <div style={{ padding: "18px 22px", fontSize: 15, lineHeight: 1.85, color: "#374151", whiteSpace: "pre-wrap", wordBreak: "keep-all" }}>{v.description}</div>
            </div>
          )}

          {/* 주변환경 — 공실뉴스 팝업에서만 (2026-12-10) */}
          {!!v.infra?.length && (
            <div style={box}>
              {boxHead("주변환경", "Neighborhood")}
              <div style={{ padding: "8px 20px 14px" }}>
                {v.infra.map(([cat, list]) => (
                  <div key={cat} style={{ display: "flex", gap: 12, padding: "8px 0", alignItems: "flex-start" }}>
                    <span style={{ width: 86, flexShrink: 0, fontSize: 14, color: "#6b7280", lineHeight: "28px" }}>{cat}</span>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {list.map((p) => <span key={p} style={{ fontSize: 13.5, color: "#374151", background: "#f3f4f6", borderRadius: 4, padding: "5px 10px" }}>{p}</span>)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 위치 */}
          {v.lat && v.lng && (
            <div style={box}>
              {boxHead("위치", v.exactSpot ? "Location" : "정확한 위치는 문의해 주세요")}
              <div style={{ position: "relative", height: 380, background: "#f1f3f5" }}>
                <div ref={mapEl} style={{ position: "absolute", inset: 0 }} />
                {mapFail && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#9ca3af", fontSize: 14 }}>지도를 불러오지 못했어요</div>}
              </div>
              {showRv && <div ref={rvEl} style={{ position: "relative", height: 340, background: "#f3f4f6", borderTop: "1px solid #e5e7eb" }} />}
            </div>
          )}

          {/* 같은 동네 다른 매물 */}
          {related.length > 0 && (
            <div style={box}>
              {boxHead(`${areaName} 다른 매물`, "Another Listings")}
              <div style={{ display: "flex", gap: 14, overflowX: "auto", padding: "18px 20px 20px" }}>
                {related.map((r) => (
                  <a key={r.id} href={`${base}/gongsil/view/${r.id}`} onClick={(e) => { if (onOpen) { e.preventDefault(); onOpen(r.id); } }} className="wd-rel" style={{ flex: "0 0 200px", textDecoration: "none", color: "#111827" }}>
                    <div style={{ height: 130, borderRadius: 6, overflow: "hidden", background: "#f3f4f6" }}>
                      <div className="wd-rel-ph" style={{ width: "100%", height: "100%", background: r.photo ? `center/cover no-repeat url(${r.photo})` : "#e5e7eb", transition: "transform .3s" }} />
                    </div>
                    <div style={{ marginTop: 8, fontSize: 12.5, color: "#6b7280", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.area}</div>
                    <div style={{ marginTop: 2, fontSize: 15.5, fontWeight: 800, color: accent, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.price}</div>
                    <div style={{ marginTop: 2, fontSize: 12.5, color: "#4b5563" }}>{[r.kind, r.m2 ? formatAreaWithPy(r.m2, "m2") : ""].filter(Boolean).join(" | ")}</div>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── 오른쪽 — 따라 내려옴 ── */}
        <div style={{ position: "sticky", top: 16, display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={box}>
            {boxHead("주요정보", "Major Information")}
            <div style={{ padding: "18px 20px 6px", textAlign: "center", fontSize: 22, fontWeight: 900, color: accent, letterSpacing: "-0.5px", wordBreak: "keep-all" }}>{v.price}</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", padding: "12px 6px 18px" }}>
              {[
                { k: v.exclusive ? "전용" : "공급", val: py(v.exclusive || v.supply) || "-", d: "M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" },
                { k: v.commercial ? "화장실" : "방 / 욕실", val: v.commercial ? v.restroom || "-" : v.rooms != null || v.baths != null ? `${v.rooms ?? "-"}개 / ${v.baths ?? "-"}개` : "-", d: "M3 21h18M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16M14 12h.01" },
                { k: "층", val: v.floor ? `${v.floor}층` : "-", d: "M12 3v18M7 8l5-5 5 5M7 16l5 5 5-5" },
              ].map((x, i) => (
                <div key={x.k} style={{ textAlign: "center", borderLeft: i ? "1px solid #eef0f3" : 0, padding: "4px 4px" }}>
                  {/* 가운데 맞춤 — 그림이 block 으로 잡히면 왼쪽으로 쏠려 글자와 어긋났다 (2026-12-06 사장님) */}
                  <svg width="34" height="34" viewBox="0 0 24 24" style={{ display: "block", margin: "0 auto" }} fill="none" stroke="#374151" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><path d={x.d} /></svg>
                  <div style={{ fontSize: 13, color: "#6b7280", marginTop: 6 }}>{x.k}</div>
                  <div style={{ fontSize: 14.5, fontWeight: 700, marginTop: 2 }}>{x.val}</div>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", justifyContent: "center", paddingBottom: 16 }}><AreaUnitToggle /></div>
          </div>

          <div style={box}>
            {boxHead(office.name)}
            <div style={{ padding: "14px 20px 20px", display: "flex", flexDirection: "column", gap: 10, fontSize: 14 }}>
              {[
                ["대표", office.ceo],
                ["등록번호", office.regNum],
                ["소재지", office.address],
              ].filter(([, val]) => val).map(([k, val]) => (
                <div key={k} style={{ display: "flex", gap: 10 }}>
                  <span style={{ width: 62, flexShrink: 0, color: "#6b7280" }}>{k}</span>
                  <span style={{ color: "#111827", wordBreak: "keep-all" }}>{val}</span>
                </div>
              ))}
              {office.phone && (
                <div style={{ display: "flex", gap: 10, alignItems: "baseline" }}>
                  <span style={{ width: 62, flexShrink: 0, color: "#6b7280" }}>전화</span>
                  <a href={tel(office.phone)} style={{ color: accent, fontSize: 19, fontWeight: 900, textDecoration: "none" }}>{office.phone}</a>
                </div>
              )}
              {office.mobile && (
                <div style={{ display: "flex", gap: 10 }}>
                  <span style={{ width: 62, flexShrink: 0, color: "#6b7280" }}>휴대폰</span>
                  <a href={tel(office.mobile)} style={{ color: "#111827", fontWeight: 700, textDecoration: "none" }}>{office.mobile}</a>
                </div>
              )}
              {/* PC 는 상세 위에 접수 창 — 문의 내용에 매물번호를 미리 (2026-12-06 사장님). 창이 없으면 접수 페이지로 */}
              {subdomain && <button type="button" onClick={() => { if (!openIntakeModal(v.no != null ? `매물번호 ${v.no} 문의드립니다.` : "")) goTop(`${base}/intake`); }}
                style={{ marginTop: 8, padding: "14px 0", border: 0, borderRadius: 6, background: accent, color: "#fff", fontSize: 16, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>
                상담 신청하기
              </button>}
              <div style={{ fontSize: 12.5, color: "#9ca3af", textAlign: "center", wordBreak: "keep-all" }}>매물번호 {v.no ?? "-"} 을(를) 말씀해 주시면 빠르게 안내해 드립니다</div>
            </div>
          </div>
        </div>
      </div>

      {/* 인쇄용 한 장 (화면엔 안 보임) — A4 세로: 머리 · 큰 사진+가격·부동산 · 작은 사진 · 기본정보 표 · 테마 · 설명(길면 자름) */}
      {onPrint && (
        <div ref={sheetRef} style={{ display: "none" }}>
          {/* 종이 한 장 높이(A4 297mm − 위아래 여백 18mm)로 묶고, 상세설명이 남은 자리를 다 쓴다 (2026-12-10 사장님: "상세설명 짤린다") */}
          <div style={{ width: "100%", height: "277mm", display: "flex", flexDirection: "column", overflow: "hidden", fontSize: 11, lineHeight: 1.45 }}>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 10, borderBottom: `2.5px solid ${accent}`, paddingBottom: 6 }}>
              <div style={{ fontSize: 17, fontWeight: 900 }}>{v.title}</div>
              <div style={{ fontSize: 11.5, color: "#6b7280" }}>매물번호 {v.no ?? "-"}</div>
              <div style={{ marginLeft: "auto", fontSize: 10.5, color: "#6b7280" }}>{v.createdAt ? `${v.createdAt.slice(0, 10).replace(/-/g, ".")} 등록` : ""}</div>
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
              <div style={{ flex: "0 0 58%", height: 250, background: "#f3f4f6", overflow: "hidden" }}>
                {v.photos[0] && <img src={v.photos[0]} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
              </div>
              <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ border: "1px solid #e5e7eb", borderTop: `2px solid ${accent}`, padding: "10px 12px", textAlign: "center" }}>
                  <div style={{ fontSize: 10.5, color: "#6b7280" }}>{v.kind} · {v.trade}</div>
                  <div style={{ fontSize: 20, fontWeight: 900, color: accent, marginTop: 2 }}>{v.price}</div>
                </div>
                <div style={{ border: "1px solid #e5e7eb", borderTop: `2px solid ${accent}`, padding: "8px 12px", flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 900, marginBottom: 4 }}>{office.name || "-"}</div>
                  {[["대표", office.ceo], ["등록번호", office.regNum], ["소재지", office.address], ["전화", office.phone], ["휴대폰", office.mobile]].filter(([, x]) => x).map(([k, x]) => (
                    <div key={k} style={{ display: "flex", gap: 8 }}>
                      <span style={{ width: 48, flexShrink: 0, color: "#6b7280" }}>{k}</span>
                      <span style={{ fontWeight: k === "전화" ? 900 : 500, color: k === "전화" ? accent : "#111827", fontSize: k === "전화" ? 13 : 11 }}>{x}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            {v.photos.length > 1 && (
              <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                {v.photos.slice(1, 6).map((ph) => (
                  <div key={ph} style={{ flex: "0 0 calc((100% - 24px) / 5)", height: 78, background: "#f3f4f6", overflow: "hidden" }}>
                    <img src={ph} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                  </div>
                ))}
              </div>
            )}
            <div style={{ marginTop: 10, fontSize: 12.5, fontWeight: 900, borderBottom: `1.5px solid ${accent}`, paddingBottom: 3 }}>기본정보</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))" }}>
              {shownRows.map(([k, val]) => (
                <div key={k} style={{ display: "flex", gap: 8, padding: "3.5px 4px", borderBottom: "1px solid #eef0f3", gridColumn: k === "소재지" ? "1 / -1" : undefined }}>
                  <span style={{ width: 78, flexShrink: 0, color: "#6b7280" }}>{k}</span>
                  <span style={{ minWidth: 0, wordBreak: "keep-all" }}>{val}</span>
                </div>
              ))}
            </div>
            {(v.themes.length > 0 || v.options.length > 0) && (
              <div style={{ marginTop: 6, color: "#374151" }}><b style={{ color: accent }}>테마·옵션</b> {[...v.themes, ...v.options].join(" · ")}</div>
            )}
            {v.description.trim() && (<>
              <div style={{ marginTop: 8, fontSize: 12.5, fontWeight: 900, borderBottom: `1.5px solid ${accent}`, paddingBottom: 3 }}>상세설명</div>
              {(() => {
                const desc = v.description.replace(/\n{3,}/g, "\n\n").trim(); // 빈 줄 여러 개는 하나로
                const long = desc.length > 700; // 길면 두 단으로 나눠 더 담는다
                return <div style={{ marginTop: 4, flex: 1, minHeight: 0, overflow: "hidden", whiteSpace: "pre-wrap", wordBreak: "keep-all", fontSize: long ? 9.5 : 10.5, lineHeight: 1.5, color: "#374151", columnCount: long ? 2 : 1, columnGap: 16, columnFill: "auto" }}>{desc}</div>;
              })()}
            </>)}
            <div style={{ marginTop: "auto", paddingTop: 4, borderTop: "1px solid #e5e7eb", fontSize: 9.5, color: "#9ca3af", display: "flex", flexShrink: 0 }}>
              <span>공실뉴스 · 매물번호 {v.no ?? "-"} 을(를) 말씀해 주시면 빠르게 안내해 드립니다</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
