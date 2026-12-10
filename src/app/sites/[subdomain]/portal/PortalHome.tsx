"use client";

/**
 * 포털형 홈페이지 시안 — 주거형(residential) · 상업형(commercial) (2026-12-01 사장님: 업종별로 고르는 홈페이지, 참고 villa·building.bugisa)
 *  모양만 참고하고 사진·문구는 우리 자료: 사진은 그 부동산·공실네트워크 매물 사진, 건수는 실제 숫자
 *  ① 머리줄 ② 큰 화면 + 매물 조건 검색 ③ 바로가기 3 ④ 매물 종류로 찾기 ⑤ 추천 매물(벤토) ⑥ 테마로 찾기
 *  ⑦ 공실네트워크 지도 ⑧ 최근 등록 매물 ⑨ 기사·칼럼 ⑩ 물건 접수 ⑪ 큰 대표전화 · 사업자 정보
 */

import React, { useMemo, useState, useSyncExternalStore } from "react";
import { formatAreaWithPy } from "@/app/(map)/gongsil/gongsilHelpers";
import { heroSlides, vacancyPrice, type Theme } from "../theme";
import NetworkMapSection from "../sections/NetworkMapSection";
import ArticleSection from "../sections/ArticleSection";
import IntakeFormSection from "../sections/IntakeFormSection";
import PortalHeader from "./PortalHeader";
import { openDetailWindow } from "../sections/detailModal";

type Variant = "residential" | "commercial";
const noop = () => () => {};

const kindOf = (v: any) => String(v?.sub_category || "").trim() || String(v?.property_type || "").split("·")[0].trim() || "기타";
const photoOf = (v: any) => (Array.isArray(v?.images) ? v.images[0] : null) || null;
const whereOf = (v: any) => [v?.sigungu, v?.dong].filter(Boolean).join(" ");
const titleOf = (v: any) => v?.building_name || `${whereOf(v)} ${kindOf(v)}`.trim();
const m2Of = (v: any) => Number(v?.exclusive_m2 || v?.supply_m2 || 0);

export default function PortalHome(p: {
  subdomain: string; variant: Variant; officeName: string; logoUrl: string | null; theme: Theme; cfg: any;
  phone: string; address: string; regNum: string; ceo: string; mine: any[]; network: any[]; articles: any[];
  phoneFirst?: boolean;
}) {
  const { variant, officeName, theme, mine, network } = p;
  const biz = variant === "commercial";
  const ink = biz ? "#111111" : theme.dark;
  const accent = biz ? "#111111" : theme.primary;
  const radius = biz ? 6 : 16;

  // 로컬은 /sites/{주소} 아래, 실제 서비스는 {주소}.gongsilnews.com 바로 아래
  const base = useSyncExternalStore(noop, () => (window.location.pathname.startsWith("/sites/") ? `/sites/${p.subdomain}` : ""), () => "");
  const isPhone = useSyncExternalStore(
    (cb) => { window.addEventListener("resize", cb); return () => window.removeEventListener("resize", cb); },
    () => window.innerWidth < 821, () => !!p.phoneFirst // 서버가 미리 본 값 — 처음부터 휴대폰 모양으로
  );
  const hrefFor = (path: string) => `${base}${path}`;
  const openDetail = (v: any) => {
    if (window.innerWidth < 821) { window.location.assign(hrefFor(`/m/gongsil/detail/${v.id}`)); return; }
    openDetailWindow(hrefFor(`/gongsil/detail/${v.id}`), v.id);
  };
  const networkHref = () => (isPhone ? `${base}/m/network` : `${base}/network`);

  const all = useMemo(() => [...mine.map((v) => ({ ...v, _mine: true })), ...network], [mine, network]);

  // ④ 종류 — 매물이 있는 종류만, 건수 많은 순, 대표 사진은 그 종류 매물 사진
  const kinds = useMemo(() => {
    const m = new Map<string, { n: number; photo: string | null }>();
    all.forEach((v) => { const k = kindOf(v); const e = m.get(k) || { n: 0, photo: null }; e.n++; if (!e.photo) e.photo = photoOf(v); m.set(k, e); });
    return [...m.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 8);
  }, [all]);
  // ⑥ 테마 — 매물에 붙은 테마, 실제 건수
  const themes = useMemo(() => {
    const m = new Map<string, { n: number; photo: string | null }>();
    all.forEach((v) => (Array.isArray(v.themes) ? v.themes : []).forEach((t: string) => { const e = m.get(t) || { n: 0, photo: null }; e.n++; if (!e.photo) e.photo = photoOf(v); m.set(t, e); }));
    return [...m.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, biz ? 10 : 6);
  }, [all, biz]);
  // ⑤ 추천 — 내 매물 중 사진 있는 것 (모자라면 네트워크)
  const featured = useMemo(() => [...mine.filter(photoOf), ...network.filter(photoOf)].slice(0, 4), [mine, network]);
  // ⑧ 최근 등록
  const recent = useMemo(() => [...all].filter(photoOf).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 8), [all]);
  const heroImg = heroSlides(p.cfg, 1)[0]?.image || photoOf(featured[0]) || "";

  // ② 검색 칸
  const [kind, setKind] = useState("");
  const [trade, setTrade] = useState("");
  const [kw, setKw] = useState("");
  const tradeTypes = useMemo(() => ["매매", "전세", "월세", "단기"].filter((t) => all.some((v) => v.trade_type === t)), [all]);

  const W = 1200;
  const sec: React.CSSProperties = { maxWidth: W, margin: "0 auto", padding: isPhone ? "40px 16px 0" : "64px 20px 0" };
  const h2 = (t: string, sub?: string, more?: { label: string; href: string }) => (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 12, marginBottom: 20 }}>
      <div style={{ flex: 1 }}>
        {biz && <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 3, color: "#9ca3af", marginBottom: 6 }}>{sub?.toUpperCase()}</div>}
        <h2 style={{ margin: 0, fontSize: isPhone ? 22 : 28, fontWeight: 900, color: ink, letterSpacing: "-0.8px" }}>{t}</h2>
        {!biz && sub && <div style={{ fontSize: 14.5, color: "#6b7280", marginTop: 6 }}>{sub}</div>}
      </div>
      {more && <a href={more.href} style={{ fontSize: 14, fontWeight: 700, color: "#374151", textDecoration: "none", whiteSpace: "nowrap" }}>{more.label} →</a>}
    </div>
  );
  const priceTag = (v: any) => (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      <span style={{ fontSize: 11, fontWeight: 800, color: "#fff", background: biz ? "#dc2626" : accent, borderRadius: 3, padding: "1px 5px" }}>{v.trade_type}</span>
      <b style={{ color: biz ? "#dc2626" : accent, fontSize: 17 }}>{vacancyPrice(v)}</b>
    </span>
  );
  const mineTag = (v: any) => v._mine && <span style={{ position: "absolute", top: 10, left: 10, fontSize: 11, fontWeight: 800, color: "#fff", background: biz ? "#dc2626" : accent, borderRadius: 4, padding: "2px 7px" }}>추천</span>;

  return (
    <div style={{ background: biz ? "#fff" : "#f7f8fa", minHeight: "100vh", fontFamily: "'Pretendard Variable', Pretendard, -apple-system, sans-serif", color: "#111827" }}>
      <style>{`
        .pt-card{transition:transform .15s ease, box-shadow .15s ease}
        .pt-card:hover{transform:translateY(-3px);box-shadow:0 10px 24px rgba(16,24,40,.12)}
        .pt-scroll{scrollbar-width:none}.pt-scroll::-webkit-scrollbar{display:none}
      `}</style>

      {/* 시안 안내 띠 — 실제 공개 화면에는 없음 */}
      <div style={{ background: "#fef3c7", color: "#92400e", fontSize: 13, fontWeight: 700, textAlign: "center", padding: "7px 12px" }}>
        포털형 시안 · {biz ? "상업형" : "주거형"} — <a href={`?style=${biz ? "residential" : "commercial"}`} style={{ color: "#92400e" }}>{biz ? "주거형" : "상업형"}으로 보기</a> · 지금 홈페이지는 그대로입니다
      </div>

      {/* ① 머리줄 */}
      <PortalHeader variant={variant} base={base} officeName={officeName} logoUrl={p.logoUrl} phone={p.phone} ink={ink} accent={accent} isPhone={isPhone} active="home" />

      {/* ② 큰 화면 + 매물 조건 검색 */}
      <section style={{ maxWidth: W, margin: isPhone ? "0" : "24px auto 0", padding: isPhone ? 0 : "0 20px" }}>
        <div style={{ display: "flex", flexDirection: isPhone ? "column" : "row", borderRadius: isPhone ? 0 : radius, overflow: "hidden", border: isPhone ? "none" : "1px solid #e5e7eb", background: "#fff" }}>
          <div style={{ flex: 1, minHeight: isPhone ? 260 : 460, position: "relative", background: `#1f2937 center/cover no-repeat ${heroImg ? `url(${heroImg})` : ""}` }}>
            <div style={{ position: "absolute", inset: 0, background: biz ? "linear-gradient(90deg, rgba(0,0,0,.78), rgba(0,0,0,.2))" : `linear-gradient(180deg, rgba(0,0,0,.05), rgba(0,0,0,.65))` }} />
            <div style={{ position: "absolute", left: isPhone ? 20 : 44, right: 20, bottom: isPhone ? 24 : 54, color: "#fff" }}>
              <span style={{ display: "inline-block", fontSize: 12.5, fontWeight: 800, letterSpacing: biz ? 1.5 : 0, background: biz ? "#000" : accent, padding: "6px 11px", borderRadius: biz ? 0 : 999 }}>
                {biz ? "OFFICE · RETAIL · BUILDING" : `${officeName} 추천`}
              </span>
              <h1 style={{ margin: "14px 0 10px", fontSize: isPhone ? 28 : 42, fontWeight: 900, lineHeight: 1.25, letterSpacing: "-1px", wordBreak: "keep-all" }}>
                {biz ? <>사무실 · 상가 · 빌딩<br />우리 동네 공실의 모든 것</> : <>살기 좋은 집,<br />{officeName}이 찾아 드려요</>}
              </h1>
              <p style={{ margin: 0, fontSize: isPhone ? 14 : 16, opacity: 0.9, wordBreak: "keep-all" }}>내 매물 {mine.length}건 · 제휴 부동산 공실네트워크 {network.length}건</p>
            </div>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); window.location.assign(networkHref()); }}
            style={{ width: isPhone ? "auto" : 360, padding: isPhone ? 20 : 30, display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ fontSize: 18, fontWeight: 900, color: ink }}>매물 조건 검색</div>
            <div style={{ display: "flex", gap: 8 }}>
              <select value={kind} onChange={(e) => setKind(e.target.value)} style={sel(radius)}><option value="">매물종류 전체</option>{kinds.map(([k]) => <option key={k}>{k}</option>)}</select>
              <select value={trade} onChange={(e) => setTrade(e.target.value)} style={sel(radius)}><option value="">거래유형 전체</option>{tradeTypes.map((t) => <option key={t}>{t}</option>)}</select>
            </div>
            <input value={kw} onChange={(e) => setKw(e.target.value)} placeholder="동네 · 단지 · 건물명 · 지하철역" style={{ ...sel(radius), flex: "none", height: 46 }} />
            <button type="submit" style={{ height: 50, border: 0, borderRadius: radius, background: accent, color: "#fff", fontSize: 16, fontWeight: 800, cursor: "pointer" }}>매물 검색</button>
            {themes.length > 0 && <>
              <div style={{ fontSize: 12.5, color: "#9ca3af", marginTop: 6 }}>조건 빠른검색</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {themes.slice(0, 6).map(([t]) => <a key={t} href={networkHref()} style={{ fontSize: 13, padding: "6px 11px", borderRadius: biz ? 3 : 999, background: "#f3f4f6", color: "#374151", textDecoration: "none", fontWeight: 600 }}>{t}</a>)}
              </div>
            </>}
          </form>
        </div>
      </section>

      {/* ③ 바로가기 3 */}
      <section style={{ ...sec, paddingTop: isPhone ? 16 : 24 }}>
        <div style={{ display: "grid", gridTemplateColumns: isPhone ? "1fr" : "repeat(3,1fr)", gap: isPhone ? 10 : 16 }}>
          {[
            { t: "지도에서 매물 찾기", s: "공실네트워크 지도로 한눈에", href: networkHref(), icon: "🗺️" },
            { t: "내 물건 내놓기", s: "매매·임대 물건 1분 접수", href: "#intake", icon: "🏠" },
            { t: "찾는 집 요청하기", s: "조건을 남기면 찾아서 연락드려요", href: "#intake", icon: "📝" },
          ].map((q) => (
            <a key={q.t} href={q.href} className="pt-card" style={{ display: "flex", alignItems: "center", gap: 16, padding: isPhone ? "16px 18px" : "22px 24px", background: "#fff", border: `1px solid ${biz ? "#e5e7eb" : "#eef1f4"}`, borderRadius: radius, textDecoration: "none" }}>
              <span style={{ fontSize: 30 }}>{q.icon}</span>
              <span>
                <span style={{ display: "block", fontSize: 13, color: "#6b7280" }}>{q.s}</span>
                <span style={{ display: "block", fontSize: isPhone ? 19 : 21, fontWeight: 900, color: ink, marginTop: 2 }}>{q.t}</span>
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* ④ 매물 종류로 찾기 */}
      {kinds.length > 0 && (
        <section style={sec}>
          {h2("매물 종류로 찾기", biz ? "property type" : "찾으시는 종류를 고르세요")}
          <div style={{ display: "grid", gridTemplateColumns: isPhone ? "repeat(2,1fr)" : "repeat(4,1fr)", gap: isPhone ? 10 : 16 }}>
            {kinds.map(([k, e]) => (
              <a key={k} href={networkHref()} className="pt-card" style={{ display: "block", background: "#fff", border: "1px solid #eef1f4", borderRadius: radius, overflow: "hidden", textDecoration: "none" }}>
                <div style={{ height: isPhone ? 100 : 150, background: `#e5e7eb center/cover no-repeat ${e.photo ? `url(${e.photo})` : ""}` }} />
                <div style={{ display: "flex", alignItems: "center", padding: "12px 14px" }}>
                  <b style={{ flex: 1, fontSize: isPhone ? 15 : 17, color: ink }}>{k}</b>
                  <span style={{ fontSize: 13, fontWeight: 800, color: biz ? "#111" : accent }}>{e.n}건</span>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* ⑤ 추천 매물 — 큰 카드 1 + 작은 카드 3 */}
      {featured.length > 0 && (
        <section style={sec}>
          {h2("추천 매물", biz ? "featured" : `${officeName}이 직접 고른 매물입니다`, { label: "더보기", href: `${base}/listings?style=${variant}` })}
          <div style={{ display: "grid", gridTemplateColumns: isPhone ? "1fr" : "1.2fr 1fr 1fr", gridTemplateRows: isPhone ? "auto" : "220px 220px", gap: 14 }}>
            {featured.map((v, i) => (
              <button key={v.id} type="button" onClick={() => openDetail(v)} className="pt-card"
                style={{ position: "relative", gridRow: !isPhone && i === 0 ? "1 / 3" : undefined, gridColumn: !isPhone && i === 3 ? "2 / 4" : undefined, minHeight: isPhone ? 220 : undefined, border: 0, padding: 0, borderRadius: radius, overflow: "hidden", cursor: "pointer", background: `#e5e7eb center/cover no-repeat url(${photoOf(v)})`, textAlign: "left", fontFamily: "inherit" }}>
                {mineTag(v)}
                <div style={{ position: "absolute", left: 12, right: 12, bottom: 12, background: "rgba(255,255,255,.96)", borderRadius: Math.max(4, radius - 6), padding: "12px 14px" }}>
                  <div style={{ fontSize: 12, color: "#6b7280" }}>{kindOf(v)} · {whereOf(v)}</div>
                  <div style={{ fontSize: 15.5, fontWeight: 800, color: "#111", margin: "3px 0 5px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{titleOf(v)}</div>
                  {priceTag(v)}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* ⑥ 테마로 찾기 */}
      {themes.length > 0 && (
        <section style={sec}>
          {h2("테마로 찾기", biz ? "theme" : "다양한 테마별 매물을 찾아보세요")}
          <div style={{ display: "grid", gridTemplateColumns: isPhone ? "1fr 1fr" : biz ? "repeat(5,1fr)" : "repeat(3,1fr)", gap: isPhone ? 10 : 16 }}>
            {themes.map(([t, e]) => biz ? (
              <a key={t} href={networkHref()} className="pt-card" style={{ display: "block", background: "#fff", border: "1px solid #e5e7eb", borderRadius: radius, overflow: "hidden", textDecoration: "none" }}>
                <div style={{ padding: "14px 16px", fontSize: 18, fontWeight: 900, color: "#111" }}>{t} <span style={{ fontSize: 12, color: "#9ca3af", fontWeight: 700 }}>{e.n}</span></div>
                <div style={{ height: 120, background: `#e5e7eb center/cover no-repeat ${e.photo ? `url(${e.photo})` : ""}` }} />
              </a>
            ) : (
              <a key={t} href={networkHref()} className="pt-card" style={{ position: "relative", display: "flex", height: isPhone ? 120 : 170, borderRadius: radius, overflow: "hidden", textDecoration: "none", background: theme.primary }}>
                <div style={{ flex: 1, padding: isPhone ? 14 : 22, color: "#fff", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                  <div><div style={{ fontSize: isPhone ? 17 : 24, fontWeight: 900, letterSpacing: "-0.6px" }}>{t}</div><div style={{ fontSize: 13, opacity: .9, marginTop: 4 }}>매물 찾아보기</div></div>
                  <span style={{ alignSelf: "flex-start", fontSize: 12.5, fontWeight: 800, background: "#fff", color: theme.primary, borderRadius: 6, padding: "5px 10px" }}>🔍 {e.n}건</span>
                </div>
                {!isPhone && <div style={{ width: "48%", background: `center/cover no-repeat ${e.photo ? `url(${e.photo})` : ""}` }} />}
              </a>
            ))}
          </div>
        </section>
      )}

      {/* ⑦ 공실네트워크 지도 */}
      <div style={{ marginTop: isPhone ? 24 : 40 }}>
        <NetworkMapSection officeName={officeName} theme={biz ? { ...theme, primary: "#111111" } : theme} address={p.address} mine={mine} network={network} hrefFor={hrefFor} pageHref={base} />
      </div>

      {/* ⑧ 최근 등록 매물 */}
      {recent.length > 0 && (
        <section style={{ ...sec, paddingTop: 8 }}>
          {h2("최근 등록 매물", biz ? "new listings" : "새로 올라온 매물입니다", { label: "더보기", href: networkHref() })}
          <div style={{ display: "grid", gridTemplateColumns: isPhone ? "1fr 1fr" : "repeat(4,1fr)", gap: isPhone ? 10 : 16 }}>
            {recent.map((v) => (
              <button key={v.id} type="button" onClick={() => openDetail(v)} className="pt-card"
                style={{ textAlign: "left", border: "1px solid #eef1f4", background: "#fff", borderRadius: radius, overflow: "hidden", padding: 0, cursor: "pointer", fontFamily: "inherit" }}>
                <div style={{ position: "relative", height: isPhone ? 110 : 170, background: `#e5e7eb center/cover no-repeat url(${photoOf(v)})` }}>{mineTag(v)}</div>
                <div style={{ padding: isPhone ? "10px 12px 12px" : "14px 16px 16px" }}>
                  <div style={{ fontSize: isPhone ? 14 : 15.5, fontWeight: 800, color: "#111", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{titleOf(v)}</div>
                  <div style={{ fontSize: 12.5, color: "#6b7280", margin: "3px 0 6px" }}>{whereOf(v)}</div>
                  {priceTag(v)}
                  {!isPhone && (
                    <div style={{ display: "flex", marginTop: 10, background: "#f8fafc", borderRadius: 6, fontSize: 12, color: "#6b7280", textAlign: "center" }}>
                      <span style={{ flex: 1, padding: "7px 0" }}>{m2Of(v) ? formatAreaWithPy(m2Of(v), "m2") : "-"}</span>
                      <span style={{ flex: 1, padding: "7px 0", borderLeft: "1px solid #eef1f4" }}>{v.current_floor ? `${v.current_floor}층` : "-"}</span>
                      <span style={{ flex: 1, padding: "7px 0", borderLeft: "1px solid #eef1f4" }}>{kindOf(v)}</span>
                    </div>
                  )}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* ⑨ 기사·칼럼 */}
      {p.articles.length > 0 && <div id="p-article" style={{ marginTop: isPhone ? 24 : 40 }}><ArticleSection officeName={officeName} theme={theme} articles={p.articles} hrefFor={hrefFor} /></div>}

      {/* ⑩ 물건 접수 (지금 접수 폼 그대로) */}
      <div style={{ marginTop: 16 }}><IntakeFormSection subdomain={p.subdomain} theme={biz ? { ...theme, primary: "#111111" } : theme} cfg={p.cfg} phone={p.phone} /></div>

      {/* ⑪ 큰 대표전화 · 사업자 정보 */}
      <footer id="p-contact" style={{ background: biz ? "#111" : theme.dark, color: "rgba(255,255,255,.7)", padding: isPhone ? "28px 16px 36px" : "44px 20px 48px" }}>
        <div style={{ maxWidth: W, margin: "0 auto" }}>
          <a href={p.phone ? `tel:${p.phone}` : undefined} style={{ display: "flex", alignItems: "center", gap: 16, padding: isPhone ? "18px 18px" : "22px 30px", borderRadius: radius, background: "rgba(255,255,255,.07)", textDecoration: "none" }}>
            <span style={{ width: 48, height: 48, borderRadius: 999, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}>📞</span>
            <span style={{ color: "#fff", fontWeight: 800, fontSize: 15 }}>대표전화</span>
            <span style={{ color: "#fff", fontWeight: 900, fontSize: isPhone ? 22 : 32, letterSpacing: "-0.5px" }}>{p.phone || "-"}</span>
          </a>
          <div style={{ marginTop: 20, fontSize: 13, lineHeight: 1.9 }}>
            <b style={{ color: "#fff", fontSize: 15 }}>{officeName}</b><br />
            {[p.ceo && `대표 ${p.ceo}`, p.regNum && `중개사무소 등록번호 ${p.regNum}`, p.address].filter(Boolean).join(" · ")}
          </div>
          <div style={{ marginTop: 12, fontSize: 12, opacity: .6 }}>Powered by 공실뉴스 · 공실네트워크</div>
        </div>
      </footer>
    </div>
  );
}

const sel = (r: number): React.CSSProperties => ({ flex: 1, minWidth: 0, height: 44, border: "1px solid #d1d5db", borderRadius: Math.min(r, 8), padding: "0 10px", fontSize: 14, background: "#fff", fontFamily: "inherit" });
