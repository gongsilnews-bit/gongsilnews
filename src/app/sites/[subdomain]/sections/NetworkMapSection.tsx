"use client";

/**
 * 공실네트워크 — 홈 화면의 지도 칸 (2026-12-01 사장님: 카드 대신 "지도 기반"이라는 것을 보여 주기)
 * 계획서: docs/2026-12-01_realtor_homepage_renewal_plan.md 4-1 · 4-2
 *
 * · 추천공실(내 매물)과 공실네트워크(다른 부동산·일반인 매물)를 한 지도에 — 내 매물은 그 부동산 대표색 말풍선
 * · 지도는 사무소 위치가 가운데 (주소 → 좌표), 없으면 내 매물·네트워크 매물 가운데
 * · PC: 왼쪽 목록(지도에 보이는 매물, 내 매물이 "추천"으로 맨 위) + 오른쪽 지도
 * · 폰: 지도 한 장 — 끌기·확대는 막는다(화면 스크롤과 엉키지 않게). 말풍선은 누를 수 있다
 * · 카카오 지도는 이 칸까지 내려왔을 때 불러온다 (첫 화면이 무거워지지 않게)
 * · 매물을 누르면 홈페이지 상세 — 등록자정보 없이, 연락은 홈페이지 주인에게
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import SectionTitle from "./SectionTitle";
import { openDetailWindow } from "./detailModal";
import { vacancyPrice, toPyeong, type Theme } from "../theme";
import { GROUP_TABS, groupOfVacancy } from "@/app/(map)/gongsil/gongsilHelpers";
import { usePreviewPhone, isPhoneNow } from "../previewDevice";

/** PC 종류 사진 타일 — 사진은 Pixabay 실사 (public/images/homepage-kinds, 출처 CREDITS.txt) · 2026-12-01 사장님 */
export const KIND_TILE: Record<string, string> = {
  apt: "아파트", offi: "오피스텔", villa: "빌라·주택", one: "원룸·투룸", office: "사무실·지식산업센터",
  shop: "상가", bldg: "빌딩·건물", factory: "공장·창고·토지", sale: "신축·분양",
};

/** 종류 타일 설정 — 편집기 [공실네트워크] (2026-12-02 사장님): 숨긴 종류 · 바꾼 사진 */
export interface KindTileCfg {
  off?: string[];
  photos?: Record<string, string>;
  /** 내 매물 전체의 종류별 수 — 있으면 mine 목록(홈은 50개까지만 받음) 대신 이것으로 센다 */
  mineCounts?: Record<string, number>;
}
export const kindTilePhoto = (id: string, photos?: Record<string, string>) => photos?.[id] || `/images/homepage-kinds/${id}.jpg`;

interface Props {
  tiles?: KindTileCfg;
  /** 부동산 카카오 지도 키 — 비어 있으면 공실뉴스 키 */
  kakaoKey?: string;
  officeName: string;
  theme: Theme;
  /** 사무소 주소 — 지도 가운데 */
  address: string;
  /** 내 매물 (추천공실) */
  mine: any[];
  /** 다른 부동산·일반인 매물 */
  network: any[];
  hrefFor: (path: string) => string;
  /** 공실네트워크 페이지 주소 앞자리 (로컬 /sites/{주소}, 실제 "") — 편집기 미리보기는 undefined 로 단추를 숨긴다 */
  pageHref?: string;
}

type Item = { v: any; mine: boolean };

const KAKAO_KEY = process.env.NEXT_PUBLIC_KAKAO_APP_KEY || "435d3602201a49ea712e5f5a36fe6efc";

/** 카카오 지도 SDK — 다른 화면이 이미 넣었으면 그것을 쓴다 */
export function loadKakao(key?: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const w = window as any;
    const done = () => w.kakao.maps.load(() => resolve(w.kakao));
    if (w.kakao?.maps?.LatLng) return resolve(w.kakao);
    if (w.kakao?.maps) return done();
    let s = document.querySelector('script[src*="dapi.kakao.com/v2/maps/sdk.js"]') as HTMLScriptElement | null;
    if (!s) {
      s = document.createElement("script");
      s.src = `//dapi.kakao.com/v2/maps/sdk.js?appkey=${key || KAKAO_KEY}&libraries=services&autoload=false`;
      s.async = true;
      document.head.appendChild(s);
    }
    s.addEventListener("load", done);
    s.addEventListener("error", () => reject(new Error("kakao")));
  });
}

/** 매물 종류 이름 — 추천공실 카드와 같은 기준 (2차 분류 먼저) */
const kindOf = (v: any) => String(v?.sub_category || "").trim() || String(v?.property_type || "").split("·")[0].trim() || "기타";


export default function NetworkMapSection({ officeName, theme, address, mine, network, hrefFor, pageHref, tiles: tileCfg, kakaoKey }: Props) {
  const all = useMemo<Item[]>(
    () => [...mine.map((v) => ({ v, mine: true })), ...network.map((v) => ({ v, mine: false }))].filter((x) => Number(x.v?.lat) && Number(x.v?.lng)),
    [mine, network]
  );
  const kinds = useMemo(() => {
    const seen: string[] = [];
    all.forEach((x) => { const k = kindOf(x.v); if (!seen.includes(k)) seen.push(k); });
    return seen;
  }, [all]);
  const [kind, setKind] = useState("전체");
  const shown = useMemo(() => (kind === "전체" ? all : all.filter((x) => kindOf(x.v) === kind)), [all, kind]);

  const forcedPhone = usePreviewPhone();
  const [isPhone, setIsPhone] = useState(!!forcedPhone);
  useEffect(() => {
    const f = () => setIsPhone(isPhoneNow(forcedPhone));
    f();
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, [forcedPhone]);

  // 이 칸까지 내려왔을 때 지도를 불러온다
  const boxRef = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = boxRef.current;
    if (!el || near) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setNear(true); io.disconnect(); } }, { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  const inViewRef = useRef<Item[]>([]); // 팝업 앞뒤 넘기기 — 지금 지도에 보이는 매물
  const openDetail = useCallback((v: any) => {
    if (isPhoneNow(forcedPhone)) {
      window.location.assign(hrefFor(`/m/gongsil/detail/${v.id}`));
      return;
    }
    const w = 620, h = 880;
    const left = Math.max(20, window.screen.width - w - 40);
    void w; void h; void left;
    // PC: 가운데 팝업 · 앞뒤는 지금 지도에 보이는 매물 (내 매물 먼저)
    const seq = [...inViewRef.current].sort((a, b) => Number(b.mine) - Number(a.mine)).map((x) => x.v);
    const at = seq.findIndex((x) => x.id === v.id);
    void at;
    openDetailWindow(hrefFor(`/gongsil/detail/${v.id}`), v.id); // PC: 새 창 — 여러 개 띄워 비교 (2026-12-01)
  }, [hrefFor, forcedPhone]);

  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const kakaoRef = useRef<any>(null);
  const overlays = useRef<any[]>([]);
  const [inView, setInView] = useState<Item[]>([]);
  useEffect(() => { inViewRef.current = inView; }, [inView]);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const shownRef = useRef<Item[]>(shown);

  // 지도 만들기 (한 번)
  useEffect(() => {
    if (!near || !mapEl.current || mapRef.current) return;
    let alive = true;
    loadKakao(kakaoKey).then((kakao) => {
      if (!alive || !mapEl.current) return;
      kakaoRef.current = kakao;
      const first = all[0]?.v;
      const center = first ? new kakao.maps.LatLng(Number(first.lat), Number(first.lng)) : new kakao.maps.LatLng(37.4979, 127.0276);
      // 휴대폰은 한 단계 넓게 — 동그라미에 숫자가 모여 보이게 (경공매 지도와 같은 배율, 2026-12-02)
      const map = new kakao.maps.Map(mapEl.current, { center, level: isPhoneNow(forcedPhone) ? 7 : 6 });
      if (isPhoneNow(forcedPhone)) { map.setDraggable(false); map.setZoomable(false); }
      mapRef.current = map;
      setReady(true);
      const refresh = () => {
        const b = map.getBounds();
        setInView(shownRef.current.filter((x) => b.contain(new kakao.maps.LatLng(Number(x.v.lat), Number(x.v.lng)))));
      };
      kakao.maps.event.addListener(map, "idle", refresh);
      // 사무소 자리로 옮긴 뒤에도 동그라미를 다시 묶는다
      kakao.maps.event.addListener(map, "idle", () => drawRef.current());
      // 사무소 위치가 가운데 — 없으면 내 매물들 가운데
      const toMine = () => {
        const pts = (mine.length ? all.filter((x) => x.mine) : all).slice(0, 50);
        if (!pts.length) return refresh();
        const lat = pts.reduce((s, x) => s + Number(x.v.lat), 0) / pts.length;
        const lng = pts.reduce((s, x) => s + Number(x.v.lng), 0) / pts.length;
        map.setCenter(new kakao.maps.LatLng(lat, lng));
      };
      if (address && kakao.maps.services) {
        new kakao.maps.services.Geocoder().addressSearch(address, (res: any[], st: string) => {
          if (st === kakao.maps.services.Status.OK && res[0]) {
            const pos = new kakao.maps.LatLng(Number(res[0].y), Number(res[0].x));
            map.setCenter(pos);
            // 상호 이름표는 넣지 않는다 — 지도는 깔끔하게 (2026-12-02 사장님)
          } else toMine();
        });
      } else toMine();
    }).catch(() => setFailed(true));
    return () => { alive = false; };
    // isPhone — 지도 칸은 휴대폰에서만 그린다(PC 는 사진 타일). 처음엔 PC 로 잡혔다가 휴대폰으로 바뀌므로 그때 다시 (2026-12-01)
  }, [near, isPhone]); // eslint-disable-line react-hooks/exhaustive-deps

  // 휴대폰 지도 — 가까운 매물끼리 숫자 동그라미로 묶는다 (2026-12-02 사장님: "동그라미 숫자, 버벅거림 없이")
  //  지도는 끌기·확대가 막혀 있어 한 번 묶으면 끝 — 묶음 라이브러리 없이 화면 칸(70px)으로 나눠 센다
  //  동그라미를 누르면 그 자리·그 종류로 모바일 공실네트워크 지도 (편집기 미리보기에서는 움직이지 않는다)
  const drawRef = useRef<() => void>(() => {});
  drawRef.current = () => {
    const kakao = kakaoRef.current, map = mapRef.current;
    if (!kakao || !map) return;
    overlays.current.forEach((o) => o.setMap(null));
    const proj = map.getProjection();
    const G = 70;
    const cells = new Map<string, Item[]>();
    shownRef.current.forEach((x) => {
      const pt = proj.containerPointFromCoords(new kakao.maps.LatLng(Number(x.v.lat), Number(x.v.lng)));
      const key = `${Math.floor(pt.x / G)}:${Math.floor(pt.y / G)}`;
      const arr = cells.get(key);
      if (arr) arr.push(x); else cells.set(key, [x]);
    });
    overlays.current = [...cells.values()].map((items) => {
      const lat = items.reduce((a, x) => a + Number(x.v.lat), 0) / items.length;
      const lng = items.reduce((a, x) => a + Number(x.v.lng), 0) / items.length;
      const n = items.length;
      const size = n >= 100 ? 54 : n >= 10 ? 46 : 38;
      const hasMine = items.some((x) => x.mine);
      const div = document.createElement("div");
      div.style.cssText = `width:${size}px;height:${size}px;border-radius:50%;background:${theme.primary};color:#fff;display:flex;align-items:center;justify-content:center;font-size:${n >= 100 ? 15 : 16}px;font-weight:800;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.28);cursor:pointer;position:relative;font-family:inherit`;
      div.textContent = String(n);
      if (hasMine) {
        const star = document.createElement("span");
        star.textContent = "★";
        star.style.cssText = "position:absolute;top:-6px;right:-6px;width:18px;height:18px;border-radius:50%;background:#fbbf24;color:#fff;font-size:10px;display:flex;align-items:center;justify-content:center;border:2px solid #fff";
        div.appendChild(star);
      }
      div.onclick = () => {
        if (forcedPhone !== undefined || pageHref === undefined) return; // 편집기 미리보기
        // 동그라미에 가장 많은 종류로 연다 (모바일 칸 이름: 아파트 = apart)
        const cnt = new Map<string, number>();
        items.forEach((x) => { const g = groupOfVacancy(x.v)?.group.id; if (g) cnt.set(g, (cnt.get(g) || 0) + 1); });
        const top = [...cnt.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "apt";
        const cat = top === "apt" ? "apart" : top;
        window.location.assign(`${pageHref}/m/network/map?cat=${cat}&lat=${lat.toFixed(6)}&lng=${lng.toFixed(6)}`);
      };
      return new kakao.maps.CustomOverlay({ map, position: new kakao.maps.LatLng(lat, lng), content: div, xAnchor: 0.5, yAnchor: 0.5, zIndex: hasMine ? 3 : 2, clickable: true });
    });
  };

  // 고른 종류로 다시 묶기 (지도가 준비된 뒤)
  useEffect(() => {
    shownRef.current = shown;
    const kakao = kakaoRef.current, map = mapRef.current;
    if (!kakao || !map) return;
    drawRef.current();
    const b = map.getBounds();
    setInView(shown.filter((x) => b.contain(new kakao.maps.LatLng(Number(x.v.lat), Number(x.v.lng)))));
  }, [shown, theme.primary, ready]);

  // 고른 종류의 휴대폰 지도로 — 칩 이름(사무실·아파트…)을 공실네트워크 종류 칸(apart·office…)으로 바꿔 지금 지도 가운데에서 연다
  const goKind = () => {
    const map = mapRef.current;
    const c = map?.getCenter?.();
    const at = c ? `&lat=${c.getLat().toFixed(6)}&lng=${c.getLng().toFixed(6)}` : "";
    if (kind === "전체") { window.location.assign(`${pageHref}/m/network`); return; }
    const hit = all.find((x) => kindOf(x.v) === kind);
    const g = hit ? groupOfVacancy(hit.v)?.group.id : undefined;
    const cat = g === "apt" ? "apart" : g;
    window.location.assign(cat ? `${pageHref}/m/network/map?cat=${cat}${at}` : `${pageHref}/m/network`);
  };

  if (!all.length) return null;
  const list = [...inView].sort((a, b) => Number(b.mine) - Number(a.mine)).slice(0, 40);
  const H = isPhone ? 280 : 480;

  return (
    <section id="network" style={{ background: "#fff", padding: "56px 0 60px", scrollMarginTop: 54 }}>
      <SectionTitle
        theme={theme}
        label="NETWORK LISTINGS"
        title="공실네트워크"
        desc="제휴 부동산과 함께하는 공동중개 실매물 네트워크 물건입니다."
        badge={`${all.length}건`}
      />

      {isPhone && kinds.length > 1 && (
        <div className="gs-scroll-x" style={{ display: "flex", justifyContent: isPhone ? "flex-start" : "center", gap: 7, padding: "0 16px 16px", overflowX: "auto" }}>
          {["전체", ...kinds].map((k) => {
            const on = kind === k;
            return (
              <button key={k} type="button" onClick={() => setKind(k)}
                style={{ flexShrink: 0, padding: "8px 15px", borderRadius: 999, border: on ? `1px solid ${theme.primary}` : "1px solid #dde3e9", background: on ? theme.primary : "#fff", color: on ? "#fff" : "#64748b", fontSize: 14, fontWeight: on ? 800 : 600, cursor: "pointer", whiteSpace: "nowrap" }}>
                {k}
              </button>
            );
          })}
        </div>
      )}

      <div ref={boxRef} style={{ maxWidth: 1192, margin: "0 auto", padding: "0 16px" }}>
        {!isPhone && <KindTiles mine={mine} network={network} pageHref={pageHref} cfg={tileCfg} />}
        {isPhone && <div style={{ display: "flex", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden", height: H, background: "#f1f3f5" }}>
          {!isPhone && (
            <div style={{ width: 320, flexShrink: 0, borderRight: "1px solid #e5e7eb", overflowY: "auto", background: "#fff" }}>
              <div style={{ padding: "10px 14px", fontSize: 13, color: "#64748b", borderBottom: "1px solid #f1f3f5" }}>지도에 보이는 매물 <b style={{ color: "#111827" }}>{inView.length}</b>건</div>
              {list.map((x) => {
                const v = x.v;
                const m2 = v.exclusive_m2 || v.supply_m2;
                return (
                  <button key={v.id} type="button" onClick={() => openDetail(v)}
                    style={{ display: "flex", gap: 10, width: "100%", textAlign: "left", padding: "10px 14px", border: 0, borderBottom: "1px solid #f1f3f5", background: x.mine ? "#fbfaf7" : "#fff", cursor: "pointer", fontFamily: "inherit" }}>
                    <div style={{ width: 64, height: 64, borderRadius: 6, flexShrink: 0, background: "#e5e7eb", backgroundImage: v.images?.[0] ? `url(${v.images[0]})` : undefined, backgroundSize: "cover", backgroundPosition: "center" }} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                        {x.mine && <span style={{ fontSize: 10.5, fontWeight: 800, color: "#fff", background: theme.primary, borderRadius: 3, padding: "1px 5px" }}>추천</span>}
                        <span style={{ fontSize: 12, color: "#64748b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{kindOf(v)} · {[v.sigungu, v.dong].filter(Boolean).join(" ")}</span>
                      </div>
                      <div style={{ fontSize: 15, fontWeight: 800, color: "#111827", marginTop: 2 }}>{v.trade_type} {vacancyPrice(v)}</div>
                      <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {[v.building_name, m2 ? toPyeong(m2) : "", v.current_floor ? `${v.current_floor}층` : ""].filter(Boolean).join(" · ")}
                      </div>
                    </div>
                  </button>
                );
              })}
              {!inView.length && <div style={{ padding: 24, fontSize: 13, color: "#94a3b8", textAlign: "center" }}>지도를 움직여 보세요</div>}
            </div>
          )}
          <div style={{ flex: 1, position: "relative" }}>
            <div ref={mapEl} style={{ position: "absolute", inset: 0 }} />
            {failed && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: 14 }}>지도를 불러오지 못했어요</div>}
            {/* 고른 종류 바로가기 (2026-12-02 사장님: "사무실 바로가기 하면 사무실 공실로") — 그 종류 지도를 지금 자리에서 */}
            {isPhone && pageHref !== undefined && forcedPhone === undefined && (
              <button type="button" onClick={goKind}
                style={{ position: "absolute", right: 10, bottom: 10, zIndex: 10, padding: "8px 14px", borderRadius: 999, border: "none", background: theme.primary, color: "#fff", fontSize: 13.5, fontWeight: 800, boxShadow: "0 2px 8px rgba(0,0,0,.25)", cursor: "pointer", fontFamily: "inherit" }}>
                {kind === "전체" ? "공실네트워크" : kind} 바로가기 ›
              </button>
            )}
          </div>
        </div>}
        {pageHref !== undefined && (
          <div style={{ textAlign: "center", marginTop: 24 }}>
            {/* 기사 더보기와 같은 모양 — 대표색 테두리·글자 (2026-12-01 사장님: "지도에서 크게 보기 대신 네트워크 매물 열람") */}
            <a href={isPhone ? `${pageHref}/m/network` : `${pageHref}/network`}
              style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "13px 30px", borderRadius: 999, border: `1px solid ${theme.primary}`, background: "#fff", color: theme.primary, fontSize: 15, fontWeight: 800, textDecoration: "none" }}>
              네트워크 매물 열람 ›
            </a>
          </div>
        )}
        {/* 지도 아래 범례 글은 뺀다 (2026-12-02 사장님: 깔끔하게) */}
      </div>
    </section>
  );
}

/**
 * PC 종류 사진 타일 (2026-12-01 사장님: "공실네트워크 부분을 사진으로 해서 카테고리를 보여주면")
 *  모든 종류, 두 개씩 한 줄(넓은 것·좁은 것 엇갈려), 남은 게 셋·하나면 그 줄에 다
 *  누르면 공실네트워크 지도 페이지가 그 종류로 열린다 (/network?kind=apt)
 */
function KindTiles({ mine, network, pageHref, cfg }: { mine: any[]; network: any[]; pageHref?: string; cfg?: KindTileCfg }) {
  const counts = new Map<string, number>();
  const mc = cfg?.mineCounts;
  if (mc) Object.entries(mc).forEach(([k, n]) => counts.set(k, n));
  [...(mc ? [] : mine), ...network].forEach((v) => {
    if (v?.trade_type === "경매") return;
    const g = groupOfVacancy(v)?.group.id;
    if (g) counts.set(g, (counts.get(g) || 0) + 1);
  });
  // 모든 종류를 늘 보여 준다 (2026-12-01 사장님: "모든 카테고리를 일단 타일블럭으로") — 매물이 없으면 수만 안 쓴다
  // 중개사가 숨긴 종류는 뺀다 (편집기 [공실네트워크])
  const off = new Set(cfg?.off || []);
  const tiles = GROUP_TABS.filter((t) => !off.has(t.id)).map((t) => ({ id: t.id, name: KIND_TILE[t.id] || t.name, n: counts.get(t.id) || 0 }));
  if (!tiles.length) return null;

  // 줄 나누기 — 2개씩, 남은 게 3·1이면 그 줄에 다
  const rows: (typeof tiles)[] = [];
  for (let i = 0; i < tiles.length;) {
    const rest = tiles.length - i;
    const take = rest === 3 || rest === 1 ? rest : 2;
    rows.push(tiles.slice(i, i + take));
    i += take;
  }
  let pairNo = 0;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <style>{`.gs-kt{position:relative;display:block;height:240px;border-radius:6px;overflow:hidden;background:#cbd5e1;color:#fff;text-decoration:none;transform:translateZ(0)}.gs-kt-bg{position:absolute;inset:0;background-size:cover;background-position:center;transition:transform .5s ease}.gs-kt:hover .gs-kt-bg{transform:scale(1.06)}.gs-kt-sh{position:absolute;inset:0;background:linear-gradient(to top,rgba(0,0,0,.72) 0%,rgba(0,0,0,.35) 40%,rgba(0,0,0,0) 75%)}.gs-kt-tx{position:absolute;left:28px;bottom:24px;color:#fff}.gs-kt-nm{font-size:30px;font-weight:700;letter-spacing:-.5px;display:flex;align-items:center;gap:8px;text-shadow:0 2px 10px rgba(0,0,0,.5)}.gs-kt-ar{width:22px;height:22px;border-radius:50%;background:#fff;color:#111;font-size:15px;display:inline-flex;align-items:center;justify-content:center;opacity:0;transform:translateX(-6px);transition:all .25s}.gs-kt:hover .gs-kt-ar{opacity:1;transform:none}.gs-kt-n{margin-top:6px;font-size:15.5px;opacity:.92}`}</style>
      {rows.map((row, r) => {
        let cols = "1fr";
        if (row.length === 2) cols = pairNo++ % 2 === 0 ? "2fr 1fr" : "1fr 2fr";
        else if (row.length === 3) cols = "1fr 1fr 1fr";
        return (
          <div key={r} style={{ display: "grid", gridTemplateColumns: cols, gap: 24 }}>
            {row.map((t) => {
              const inner = (<>
                <span className="gs-kt-bg" style={{ backgroundImage: `url(${kindTilePhoto(t.id, cfg?.photos)})` }} />
                <span className="gs-kt-sh" />
                <span className="gs-kt-tx">
                  <span className="gs-kt-nm">{t.name}<span className="gs-kt-ar">›</span></span>
                  {t.n > 0 && <span className="gs-kt-n" style={{ display: "block" }}>매물 {t.n.toLocaleString()}개</span>}
                </span>
              </>);
              return pageHref !== undefined
                ? <a key={t.id} className="gs-kt" href={`${pageHref}/network?kind=${t.id}`}>{inner}</a>
                : <div key={t.id} className="gs-kt">{inner}</div>;
            })}
          </div>
        );
      })}
    </div>
  );
}
