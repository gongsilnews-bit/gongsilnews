"use client";

// 목록 한 칸 — 앱 gongsilnews-app/src/components/VacancyCard.tsx 를 웹으로 옮김 (2026-11-30)
//  누르면 웹 공실 상세(/m/gongsil/detail/<id>)
import React from "react";
import Link from "next/link";
import { areaWithPy, auctionInfo, auctionPrices, cleanAddr, formatAmount, maskText, priceText, vacancyMeta, type Vacancy } from "../_lib/gongsil";
import { firstPhoto } from "../_lib/data";
import { C } from "../_lib/theme";
import { hiddenFor, mayBeHidden, useViewer } from "../_lib/useViewer";
import { useNetworkSite, useSiteBase } from "../_lib/site";
import { listArea, roomBathParts } from "@/utils/restroom";

const isNew = (v: Vacancy) => v.created_at && Date.now() - new Date(v.created_at).getTime() < 3 * 86400000;
// 입찰 시작일 — 2026.11.16 · 미정·보류는 "일정 미정"
const bidDate = (d?: string) => {
  if (!d) return "";
  if (d.includes("2999") || d.includes("미정") || d.includes("보류")) return "일정 미정";
  const x = new Date(d);
  if (isNaN(x.getTime())) return d.slice(0, 10);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${x.getFullYear()}.${p(x.getMonth() + 1)}.${p(x.getDate())}`;
};
const one: React.CSSProperties = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };

export default function VacancyCard({ v }: { v: Vacancy }) {
  const photo = firstPhoto(v);
  const who = useViewer();
  const masked = who.known ? hiddenFor(v, who) : mayBeHidden(v); // 누구인지 읽기 전에는 가려 둔다
  const addr = cleanAddr(v);
  // 중개사 홈페이지: 그 부동산 주소 안의 상세 · 내 매물 [추천] · 중개보수 딱지 없음 (2026-12-01)
  const site = useNetworkSite();
  const base = useSiteBase();
  const mine = !!site && (v as { owner_id?: string }).owner_id === site.ownerId;
  // 경매·공매는 원래 경공매 상세(/m/auction?id=, 세부·재산·입찰·인근시세 탭)로 — 공실 상세로 가면 공실 모양이라 (2026-12-23 사장님)
  //  중개사 홈페이지 안에는 경공매 화면이 없어 공실 상세 그대로
  const href = v.trade_type === "경매" && !site ? `/m/auction?id=${v.id}` : `${base}/m/gongsil/detail/${v.id}`;
  if (v.trade_type === "경매") {
    // 사이트 경공매 카드와 같게 — 배지 · 주소 · 감정가 · 최저입찰가 ▼% · 입찰일 | 종류 | 면적
    const a = auctionPrices(v);
    const info = auctionInfo(v);
    const m = vacancyMeta(v);
    const lowestText = m.lowstBidPrcIndctCont === "비공개" ? "비공개" : a.lowest > 0 ? formatAmount(a.lowest) : "";
    const rate = a.appraisal > 0 ? Math.round(((a.appraisal - a.lowest) / a.appraisal) * 100) : 0;
    const bidText = bidDate(m.bid_start_date || m.pbctBegnDtm || v.created_at);
    return (
      <Link href={href} className="nw-card" style={{ ...s.card, paddingTop: 16, paddingBottom: 16 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ ...s.badges, gap: 8, marginBottom: 6 }}>
            <span style={s.auBadge}>{info.badge}</span>
            {isNew(v) && <span style={s.newBadge}>New</span>}
            {masked && <span style={s.lock}>🔒 회원가입 시 무료열람</span>}
          </div>
          <div style={{ ...s.auAddr, ...one, ...(masked ? s.maskedText : null) }}>{masked ? maskText(addr) : addr}</div>
          <div style={s.auPrice}>감정가 {formatAmount(a.appraisal)}</div>
          {!!lowestText && (
            <div style={s.lowest}>최저입찰가 <span style={{ fontSize: 17 }}>{lowestText}</span>
              {rate !== 0 && <span style={{ ...s.rate, color: rate > 0 ? "#16a34a" : C.red }}>{"  "}{rate > 0 ? "▼" : "▲"}{Math.abs(rate)}%</span>}
            </div>
          )}
          <div style={{ ...s.spec, ...one, whiteSpace: "pre", marginTop: 2 }}>
            {!!bidText && <span style={s.bid}>입찰 {bidText}</span>}
            {!!bidText && <span style={{ color: "#d1d5db" }}>{"  |  "}</span>}
            {info.category}{info.area ? ` | ${info.area}` : ""}
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {photo && <img src={photo} alt="" loading="lazy" style={{ width: 120, height: 96, borderRadius: 10, background: "#e5e7eb", objectFit: "cover", alignSelf: "center", flexShrink: 0 }} />}
      </Link>
    );
  }
  const spec1 = [v.sub_category || v.property_type, (() => { const a = listArea(v); return a.m2 ? `${a.label}${areaWithPy(a.m2, "m2")}` : ""; })(), v.direction] /* 면적 앞으로·통매매는 연면적 (2026-12-10) */.filter(Boolean).join(" | ");
  const spec2 = [...roomBathParts(v), ...(Array.isArray(v.options) ? v.options : [])].filter(Boolean).join(", ");
  return (
    <Link href={href} className="nw-card" style={s.card}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={s.badges}>
          {mine && <span style={{ fontSize: 11, fontWeight: 800, color: "#fff", background: site!.accent, borderRadius: 4, padding: "1px 7px", whiteSpace: "nowrap" }}>추천</span>}
          {!site && (v.realtor_commission || v.commission_type) ? <span style={s.comm}>{v.realtor_commission || v.commission_type}</span> : null}
          <span style={s.no}>{v.vacancy_no || "-"}</span>
          {/* 등록 날짜는 목록에서 뺌 (앱과 같음) — 상세 화면에는 그대로 */}
          {masked && <span style={s.lock}>🔒 중개업소 회원 전용</span>}
        </div>
        <div style={{ ...s.addr, ...one, ...(masked ? s.maskedText : null) }}>{masked ? maskText(addr) : addr}</div>
        <div style={{ ...s.price, ...(site ? { color: site.accent } : null) }}>{priceText(v)}</div>
        {!!spec1 && <div style={{ ...s.spec, ...one }}>{spec1}</div>}
        {!!spec2 && <div style={{ ...s.spec, ...one }}>{spec2}</div>}
        {Array.isArray(v.themes) && v.themes.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 6 }}>{v.themes.slice(0, 4).map((t: string) => <span key={t} style={s.theme}>{t}</span>)}</div>
        )}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photo && <img src={photo} alt="" loading="lazy" style={{ width: 110, height: 88, borderRadius: 10, background: "#e5e7eb", objectFit: "cover", alignSelf: "center", flexShrink: 0 }} />}
    </Link>
  );
}

const s: Record<string, React.CSSProperties> = {
  card: { display: "flex", gap: 12, padding: "14px 16px", borderBottom: "1px solid #f3f4f6", background: "#fff", textDecoration: "none", color: "inherit", lineHeight: 1.35 },
  badges: { display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6, marginBottom: 4 },
  comm: { fontSize: 11, fontWeight: 700, color: C.red, border: `1px solid ${C.red}`, borderRadius: 3, padding: "0 5px" },
  no: { fontSize: 13, fontWeight: 700, color: C.red },
  lock: { fontSize: 11, fontWeight: 700, color: "#3b82f6", background: "#eef6ff", padding: "2px 7px", borderRadius: 4 },
  auBadge: { fontSize: 11, fontWeight: 700, color: "#fa5252", border: "1px solid #fa5252", background: "#fff5f5", padding: "1px 6px", borderRadius: 4 },
  newBadge: { fontSize: 10, fontWeight: 800, color: "#fff", background: "#1a4282", padding: "1px 6px", borderRadius: 4, letterSpacing: 0.5 },
  addr: { fontSize: 15.5, fontWeight: 800, color: C.text },
  maskedText: { color: "#bbb", letterSpacing: 1 },
  price: { fontSize: 17, fontWeight: 800, color: C.blue, marginTop: 2, marginBottom: 4 },
  lowest: { fontSize: 16, fontWeight: 800, color: C.red, marginTop: 2, whiteSpace: "pre" },
  rate: { fontSize: 13, fontWeight: 800 },
  auAddr: { fontSize: 16, fontWeight: 800, color: C.text, marginBottom: 4 },
  auPrice: { fontSize: 17, fontWeight: 800, color: "#1a4282" },
  bid: { fontWeight: 700, color: "#4b5563" },
  spec: { fontSize: 13, color: C.sub, marginTop: 2 },
  theme: { fontSize: 11, color: "#4b5563", background: C.bg, borderRadius: 4, padding: "1px 6px" },
};
