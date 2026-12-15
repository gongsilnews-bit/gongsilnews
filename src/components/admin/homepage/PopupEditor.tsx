"use client";

import React, { useState } from "react";
import ArticleStockModal, { type StockPick } from "@/components/admin/ArticleStockModal";
import type { EditorSkin } from "./HeroSlidesEditor";

/**
 * 홈페이지 팝업 (2026-12-15 사장님 회의)
 *  · 공실뉴스부동산(유료)만 — 무료는 편집기에서 잠금
 *  · 하나만 · 이미지 한 장(올리면 webp) · PC·모바일 같은 모양(가운데 창)
 *  · 첫 화면에서만 · [오늘 하루 보지 않기] [닫기] · 기간 지나면 저절로 내려감
 *  저장: intake.popup — PC 편집기·폰 편집기가 같이 쓴다
 */
export interface SitePopupCfg {
  on?: boolean;
  image?: string;
  /** 누르면 갈 곳 */
  link?: "none" | "intake" | "call" | "vacancy" | "notice" | "url";
  vacancy_id?: string;
  url?: string;
  /** YYYY-MM-DD — 비우면 바로 / 끝없이 */
  start?: string;
  end?: string;
}

export const POPUP_LINKS: { id: NonNullable<SitePopupCfg["link"]>; label: string }[] = [
  { id: "none", label: "없음" },
  { id: "intake", label: "물건 접수" },
  { id: "call", label: "전화 걸기" },
  { id: "vacancy", label: "내 매물" },
  { id: "notice", label: "공지사항" },
  { id: "url", label: "다른 주소" },
];

interface Props {
  skin: EditorSkin;
  intake: Record<string, any>;
  setIntake: (v: Record<string, any>) => void;
  vacancies: any[];
  uploadImage: (file: File, folder: string) => Promise<string | null>;
}

export default function PopupEditor({ skin, intake, setIntake, vacancies, uploadImage }: Props) {
  const { field, border, text, sub, dark } = skin;
  const p: SitePopupCfg = intake.popup && typeof intake.popup === "object" ? intake.popup : {};
  const set = (patch: Partial<SitePopupCfg>) => setIntake({ ...intake, popup: { ...p, ...patch } });
  const [busy, setBusy] = useState(false);
  const [stock, setStock] = useState(false);
  const link = p.link || "none";

  const putFile = async (file: File) => {
    setBusy(true);
    try {
      const url = await uploadImage(file, "popup");
      if (url) set({ image: url, on: p.on ?? true });
    } finally {
      setBusy(false);
    }
  };
  const onStockPick = async (s: StockPick) => { setStock(false); if (s.kind === "image") await putFile(s.file); };

  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const state = !p.image ? "이미지를 넣어 주세요" : !p.on ? "꺼짐" : p.end && p.end < today ? "기간 끝남 · 안 보임" : p.start && p.start > today ? `${p.start}부터 보임` : "홈페이지에 보이는 중";
  const live = state === "홈페이지에 보이는 중";

  const smallBtn: React.CSSProperties = { padding: "7px 11px", borderRadius: 6, border: `1px solid ${border}`, background: "transparent", color: text, fontSize: 12.5, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" };
  const chip = (on: boolean): React.CSSProperties => ({ padding: "7px 11px", borderRadius: 999, border: on ? "2px solid #059669" : `1px solid ${border}`, background: on ? (dark ? "#063d31" : "#ecfdf5") : "transparent", color: on ? "#059669" : sub, fontSize: 12.5, fontWeight: 800, cursor: "pointer" });
  const lab: React.CSSProperties = { display: "block", fontSize: 13, fontWeight: 800, color: text, margin: "16px 0 7px" };

  return (
    <div>
      <p style={{ margin: "0 0 12px", fontSize: 12.5, color: sub, lineHeight: 1.6 }}>
        손님이 홈페이지 첫 화면에 들어올 때 한 번 뜨는 창입니다. PC·휴대폰 모두 가운데에 같은 모양으로 뜨고, [오늘 하루 보지 않기]·[닫기]가 붙습니다.
      </p>

      {/* 켜기 + 지금 상태 */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 12px", border: `1px solid ${border}`, borderRadius: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 800, color: live ? "#059669" : sub }}>{state}</span>
        <button type="button" role="switch" aria-checked={!!p.on} disabled={!p.image} onClick={() => set({ on: !p.on })}
          style={{ width: 44, height: 24, borderRadius: 999, border: "none", background: p.on && p.image ? "#059669" : dark ? "#374151" : "#d1d5db", position: "relative", cursor: p.image ? "pointer" : "not-allowed", flexShrink: 0 }}>
          <span style={{ position: "absolute", top: 3, left: p.on && p.image ? 23 : 3, width: 18, height: 18, borderRadius: "50%", background: "#fff", transition: "left .15s" }} />
        </button>
      </div>

      <label style={lab}>이미지</label>
      <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
        <div style={{ width: 120, height: 150, flexShrink: 0, borderRadius: 8, overflow: "hidden", background: dark ? "#1f2937" : "#f3f4f6", border: `1px solid ${border}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {p.image ? <img src={p.image} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : <span style={{ fontSize: 11.5, color: sub }}>4:5 세로</span>}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
          {busy ? <span style={{ fontSize: 12.5, color: sub, fontWeight: 700 }}>올리는 중…</span> : (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <label style={smallBtn}>
                {p.image ? "이미지 바꾸기" : "내 이미지"}
                <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void putFile(f); }} />
              </label>
              <button type="button" style={smallBtn} onClick={() => setStock(true)}>오픈자료</button>
              {p.image && <button type="button" style={{ ...smallBtn, color: "#ef4444" }} onClick={() => set({ image: "", on: false })}>빼기</button>}
            </div>
          )}
          <span style={{ fontSize: 12, color: sub, lineHeight: 1.6 }}>세로 4:5(예: 800×1000)를 권합니다. 올리면 가벼운 webp로 바뀝니다.</span>
        </div>
      </div>

      <label style={lab}>누르면 갈 곳</label>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {POPUP_LINKS.map((l) => <button key={l.id} type="button" style={chip(link === l.id)} onClick={() => set({ link: l.id })}>{l.label}</button>)}
      </div>
      {link === "vacancy" && (
        <select value={p.vacancy_id || ""} onChange={(e) => set({ vacancy_id: e.target.value })} style={{ ...field, marginTop: 8 }}>
          <option value="">매물을 고르세요</option>
          {vacancies.filter((v: any) => v?.trade_type !== "경매").map((v: any) => (
            <option key={v.id} value={v.id}>{[v.vacancy_no ? `${v.vacancy_no}` : "", v.trade_type, v.building_name || [v.sigungu, v.dong].filter(Boolean).join(" ")].filter(Boolean).join(" · ")}</option>
          ))}
        </select>
      )}
      {link === "url" && (
        <input value={p.url || ""} onChange={(e) => set({ url: e.target.value.trim() })} placeholder="https://" style={{ ...field, marginTop: 8 }} />
      )}

      <label style={lab}>보이는 기간 <span style={{ fontWeight: 600, color: sub, fontSize: 12 }}>(비우면 켜 둔 동안 계속)</span></label>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <input type="date" value={p.start || ""} onChange={(e) => set({ start: e.target.value })} style={{ ...field, flex: 1, minWidth: 0 }} />
        <span style={{ color: sub }}>~</span>
        <input type="date" value={p.end || ""} min={p.start || undefined} onChange={(e) => set({ end: e.target.value })} style={{ ...field, flex: 1, minWidth: 0 }} />
      </div>

      <p style={{ margin: "12px 0 0", fontSize: 12, color: sub }}>바꾼 뒤 [저장]을 눌러야 홈페이지에 반영됩니다.</p>

      {stock && <ArticleStockModal imagesOnly onClose={() => setStock(false)} onPick={onStockPick} />}
    </div>
  );
}
