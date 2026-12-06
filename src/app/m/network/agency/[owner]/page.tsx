"use client";

/**
 * 부동산 화면 (모바일 웹 공실네트워크) — 지도에서 부동산 이름표를 누르면 (2026-12-06 사장님: "부동산을 선택하면 부동산 정보가 보여야지")
 *  앱 agency/[id] 와 같은 내용: 사무소 카드(사진·이름·대표·등록번호·주소·연락처·SNS·소개말) · [공실 N] · [기사 N] · 맨 아래 [문자][연락하기]
 *  카드·기사·연락 단추는 공실열람 휴대폰 부동산 화면(MobileAgencyCard)과 같은 것. 기사는 지도용 뉴스 상세로
 */
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { IoChevronBack } from "react-icons/io5";
import type { MapAgency } from "@/app/actions/mapAgencies";
import { MobileAgencyArticles, MobileAgencyCallBar, MobileAgencyCard } from "@/app/m/gongsil/MobileAgencyCard";
import VacancyCard from "../../_components/VacancyCard";
import { supabase, VACANCY_LIST_FIELDS } from "../../_lib/data";
import type { Vacancy } from "../../_lib/gongsil";
import { C } from "../../_lib/theme";

type Art = Parameters<typeof MobileAgencyArticles>[0]["arts"];

export default function NetworkAgencyPage({ params }: { params: Promise<{ owner: string }> }) {
  const { owner } = React.use(params);
  const router = useRouter();
  const [ag, setAg] = useState<MapAgency | null>(null);
  const [arts, setArts] = useState<Art>(null);
  const [vacs, setVacs] = useState<Vacancy[] | null>(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<"vac" | "art">("vac");

  useEffect(() => {
    let alive = true;
    fetch(`/api/app/agency?owner=${encodeURIComponent(owner)}`).then((r) => r.json())
      .then((j) => { if (!alive) return; if (!j?.success) setErr(j?.error || "부동산을 찾지 못했습니다."); else { setAg(j.agency); setArts(j.articles || []); } })
      .catch(() => alive && setErr("부동산 정보를 불러오지 못했습니다."));
    supabase.from("vacancies").select(VACANCY_LIST_FIELDS).eq("owner_id", owner).eq("status", "ACTIVE").neq("trade_type", "경매")
      .or("exposure_type.is.null,exposure_type.neq.홈페이지전용").order("created_at", { ascending: false }).limit(200)
      .then(({ data }) => { if (alive) setVacs((data as unknown as Vacancy[]) || []); });
    return () => { alive = false; };
  }, [owner]);

  // 기사 줄을 누르면 — 지도용 뉴스 상세로 (공실열람은 이 신호로 기사 창을 연다)
  useEffect(() => {
    const on = (e: Event) => { const id = String((e as CustomEvent).detail || ""); if (id) router.push(`/m/network/news/${id}`); };
    window.addEventListener("gs-news-article", on);
    return () => window.removeEventListener("gs-news-article", on);
  }, [router]);

  const goBack = () => { if (window.history.length > 1) router.back(); else router.push("/m/network"); };

  return (
    <div style={{ background: "#fff", minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <style>{`@keyframes nwSpin{to{transform:rotate(360deg)}}.nw-spin{display:inline-block;width:20px;height:20px;border-radius:50%;border:2.5px solid #d1d5db;border-top-color:${C.navy};animation:nwSpin .8s linear infinite}`}</style>
      <div style={{ position: "sticky", top: 0, zIndex: 20, display: "flex", alignItems: "center", gap: 4, height: 56, padding: "0 12px 0 4px", background: "#fff", borderBottom: `1px solid ${C.line}` }}>
        <button onClick={goBack} aria-label="뒤로가기" style={{ background: "none", border: 0, padding: "10px 6px", cursor: "pointer", display: "flex" }}><IoChevronBack size={26} color={C.text} /></button>
        <span style={{ flex: 1, minWidth: 0, fontSize: 18, fontWeight: 700, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{ag?.name || "부동산"}</span>
      </div>
      {err ? (
        <div style={{ textAlign: "center", color: C.sub, padding: "60px 16px" }}>{err}</div>
      ) : !ag ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 60 }}><span className="nw-spin" /></div>
      ) : (
        <>
          <div style={{ flex: 1 }}>
            <MobileAgencyCard agency={ag} vacCount={vacs ? vacs.length : ag.vacancies} artCount={arts ? arts.length : ag.articles} tab={tab} setTab={setTab} />
            {tab === "art" ? (
              <div style={{ padding: "0 16px" }}><MobileAgencyArticles arts={arts} /></div>
            ) : vacs === null ? (
              <div style={{ display: "flex", justifyContent: "center", padding: 40 }}><span className="nw-spin" /></div>
            ) : vacs.length ? (
              vacs.map((v) => <VacancyCard key={String(v.id)} v={v} />)
            ) : (
              <div style={{ textAlign: "center", color: "#9ca3af", padding: "40px 16px" }}>광고 중인 공실이 없어요.</div>
            )}
          </div>
          {/* 아래 메뉴 위에 붙는 [문자][연락하기] */}
          <div style={{ position: "sticky", bottom: "calc(60px + env(safe-area-inset-bottom))", zIndex: 15 }}>
            <MobileAgencyCallBar agency={ag} />
          </div>
          <div style={{ height: 64 }} />
        </>
      )}
    </div>
  );
}
