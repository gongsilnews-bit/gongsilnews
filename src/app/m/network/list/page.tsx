"use client";

// 공실 목록 (모바일 웹) — 앱 gongsilnews-app/app/list.tsx 를 웹으로 옮김 (2026-11-30)
//  지도에서 넘긴 묶음을 "공실광고 N개" / 경공매는 "경공매 N개" + 오른쪽 위 정렬 [최신등록순 ▾]
//  새로고침해도 남게 sessionStorage 에서 다시 읽는다. 아무것도 없으면 지도로 돌아가는 안내
import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IoCheckmark, IoChevronBack, IoChevronDown } from "react-icons/io5";
import VacancyCard from "../_components/VacancyCard";
import { auctionPrices, type CatKey, type Vacancy } from "../_lib/gongsil";
import { getListData } from "../_lib/store";
import { C } from "../_lib/theme";
import { useNetworkSite, useSiteBase } from "../_lib/site";

const SORTS = [
  { key: "latest", label: "최신등록순" },
  { key: "appraisal", label: "감정가 낮은순" },
  { key: "bid", label: "입찰가 낮은순" },
  { key: "bidDate", label: "입찰 최근순" },
] as const;
type SortKey = (typeof SORTS)[number]["key"];
const STEP = 40; // 한 번에 그리는 칸 수 — 아래로 내리면 더

export default function NetworkListPage() {
  const router = useRouter();
  const site = useNetworkSite(); // 중개사 홈페이지 (2026-12-01) — 내 매물이 맨 위
  const base = useSiteBase();
  const [got, setGot] = useState<{ cat: CatKey; title: string; items: Vacancy[] } | null | undefined>(undefined); // undefined = 아직 읽는 중
  useEffect(() => { setGot(getListData()); }, []);
  const cat = got?.cat || "apart";
  const title = got?.title || "";
  const auction = cat === "auction";
  const [sort, setSort] = useState<SortKey>("latest");
  const [open, setOpen] = useState(false);
  const [limit, setLimit] = useState(STEP);
  const more = useRef<HTMLDivElement>(null);

  const list = useMemo(() => {
    const arr = [...(got?.items || [])];
    const t = (v: Vacancy) => new Date(v.created_at || 0).getTime();
    const mineFirst = (a: Vacancy, b: Vacancy) => site ? Number((b as { owner_id?: string }).owner_id === site.ownerId) - Number((a as { owner_id?: string }).owner_id === site.ownerId) : 0;
    if (!auction || sort === "latest") return arr.sort((a, b) => mineFirst(a, b) || t(b) - t(a));
    if (sort === "appraisal") return arr.sort((a, b) => auctionPrices(a).appraisal - auctionPrices(b).appraisal);
    if (sort === "bid") return arr.sort((a, b) => (auctionPrices(a).lowest || Infinity) - (auctionPrices(b).lowest || Infinity));
    return arr.sort((a, b) => String(auctionPrices(b).bidStart).localeCompare(String(auctionPrices(a).bidStart)));
  }, [got, sort, auction, site]);

  useEffect(() => {
    const el = more.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setLimit((n) => n + STEP); }, { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [list.length, limit]);

  const head = title === "경공매" || title === "공실광고" ? title : `${title} ${auction ? "경공매" : "공실광고"}`;
  const label = SORTS.find((o) => o.key === sort)!.label;
  const goBack = () => { if (window.history.length > 1) router.back(); else router.push(`${base}/m/network`); };

  return (
    <div style={{ background: "#fff", minHeight: "100vh" }}>
      <style>{`.nw-card:active{background:#f9fafb !important}.nw-sort-item:active{background:#f3f4f6 !important}`}</style>
      {/* 머리 — ‹ · 제목 N개 · (경공매) 정렬 */}
      <div style={{ position: "sticky", top: 0, zIndex: 20, display: "flex", alignItems: "center", gap: 4, height: 56, padding: "0 12px 0 4px", background: "#fff", borderBottom: `1px solid ${C.line}` }}>
        <button onClick={goBack} aria-label="뒤로가기" style={{ background: "none", border: 0, padding: "10px 6px", cursor: "pointer", display: "flex" }}><IoChevronBack size={26} color={C.text} /></button>
        <span style={{ flex: 1, minWidth: 0, fontSize: 18, fontWeight: 700, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{got ? `${head} ${list.length}개` : ""}</span>
        {auction && got && (
          <button onClick={() => setOpen(true)} aria-label={`정렬 ${label}`}
            style={{ display: "flex", alignItems: "center", gap: 3, border: "1px solid #1a4282", borderRadius: 6, padding: "5px 9px", background: "#fff", cursor: "pointer", fontFamily: "inherit", flexShrink: 0 }}>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: "#1a4282" }}>{label}</span>
            <IoChevronDown size={14} color="#1a4282" />
          </button>
        )}
      </div>

      {got === null ? (
        <div style={{ textAlign: "center", color: C.sub, padding: "60px 16px", lineHeight: 1.7 }}>
          보여 드릴 공실 목록이 없어요.<br />지도에서 다시 골라 주세요.
          <div style={{ marginTop: 16 }}>
            <Link href={`${base}/m/network`} style={{ display: "inline-block", padding: "10px 20px", borderRadius: 10, background: C.navy, color: "#fff", fontWeight: 800, textDecoration: "none" }}>공실 지도로 가기</Link>
          </div>
        </div>
      ) : got && !list.length ? (
        <div style={{ textAlign: "center", color: C.sub, marginTop: 60 }}>지도 안에 공실이 없어요. 지도를 넓혀 보세요.</div>
      ) : (
        <>
          {list.slice(0, limit).map((v) => <VacancyCard key={String(v.id)} v={v} />)}
          {limit < list.length && <div ref={more} style={{ height: 1 }} />}
        </>
      )}

      {/* 정렬 고르기 — 오른쪽 위에서 내려오는 작은 목록 */}
      {open && (
        <div style={{ position: "fixed", top: 0, bottom: 0, left: 0, right: 0, margin: "0 auto", width: "100%", maxWidth: 448, zIndex: 300, background: "rgba(0,0,0,0.15)" }} onClick={() => setOpen(false)}>
          <div style={{ position: "absolute", right: 12, top: 52, width: 160, background: "#fff", borderRadius: 10, padding: "4px 0", boxShadow: "0 2px 8px rgba(0,0,0,.15)" }} onClick={(e) => e.stopPropagation()}>
            {SORTS.map((o) => (
              <button key={o.key} className="nw-sort-item" onClick={() => { setSort(o.key); setOpen(false); setLimit(STEP); }}
                style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 14px", background: "#fff", border: 0, cursor: "pointer", fontFamily: "inherit" }}>
                <span style={{ fontSize: 14, color: sort === o.key ? "#1a4282" : "#111", fontWeight: sort === o.key ? 800 : 600 }}>{o.label}</span>
                {sort === o.key && <IoCheckmark size={16} color="#1a4282" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
