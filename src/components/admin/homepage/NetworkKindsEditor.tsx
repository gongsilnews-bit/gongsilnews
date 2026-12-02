"use client";

import React, { useMemo, useState } from "react";
import ArticleStockModal, { type StockPick } from "@/components/admin/ArticleStockModal";
import { GROUP_TABS, groupOfVacancy } from "@/app/(map)/gongsil/gongsilHelpers";
import { KIND_TILE, kindTilePhoto } from "@/app/sites/[subdomain]/sections/NetworkMapSection";
import type { EditorSkin } from "./HeroSlidesEditor";

interface Props {
  skin: EditorSkin;
  intake: Record<string, any>;
  setIntake: (v: Record<string, any>) => void;
  /** 다른 부동산·일반인 매물 (숨긴 종류 포함 전부) — 종류별 수 */
  network: any[];
  uploadImage: (file: File, folder: string) => Promise<string | null>;
}

/**
 * 공실네트워크 설정 — PC 편집기와 폰 편집기가 같이 쓴다 (2026-12-02 사장님)
 *  · 종류 보이기/숨기기: "아파트만 · 사무실만" — 끈 종류는 홈 타일과 지도·목록의 다른 사람 매물에서 빠진다 (내 매물은 그대로)
 *  · 타일 사진: 내 사진 또는 오픈자료(공실뉴스 사진·Pixabay·드론 장면). 고르지 않으면 기본 사진
 *  저장: intake.network_kinds_off (숨긴 id 목록) · intake.network_tile_photos ({id: 주소})
 */
export default function NetworkKindsEditor({ skin, intake, setIntake, network, uploadImage }: Props) {
  const { border, text, sub, dark } = skin;
  const off: string[] = Array.isArray(intake.network_kinds_off) ? intake.network_kinds_off : [];
  const photos: Record<string, string> = intake.network_tile_photos || {};
  const [stockFor, setStockFor] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    network.forEach((v) => {
      const g = groupOfVacancy(v)?.group.id;
      if (g) m.set(g, (m.get(g) || 0) + 1);
    });
    return m;
  }, [network]);

  const setOff = (next: string[]) => setIntake({ ...intake, network_kinds_off: next });
  const toggle = (id: string) => setOff(off.includes(id) ? off.filter((x) => x !== id) : [...off, id]);
  const setPhoto = (id: string, url: string | null) => {
    const next = { ...photos };
    if (url) next[id] = url;
    else delete next[id];
    setIntake({ ...intake, network_tile_photos: next });
  };
  const putFile = async (id: string, file: File) => {
    setBusy(id);
    try {
      const url = await uploadImage(file, "network-tiles");
      if (url) setPhoto(id, url);
    } finally {
      setBusy(null);
    }
  };
  const onStockPick = async (p: StockPick) => {
    const id = stockFor;
    setStockFor(null);
    if (id && p.kind === "image") await putFile(id, p.file);
  };

  const smallBtn: React.CSSProperties = { padding: "5px 9px", borderRadius: 6, border: `1px solid ${border}`, background: "transparent", color: text, fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" };
  const shown = GROUP_TABS.length - off.length;

  return (
    <div>
      <p style={{ margin: "0 0 10px", fontSize: 12.5, color: sub, lineHeight: 1.6 }}>
        보여 줄 종류만 켜 두세요. 끈 종류는 홈의 사진 타일과 공실네트워크 지도·목록에서 빠집니다.
        <br />
        <strong>내가 올린 매물은 종류와 상관없이 늘 보입니다.</strong>
      </p>
      <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
        <button type="button" style={smallBtn} onClick={() => setOff([])}>모두 켜기</button>
        <span style={{ marginLeft: "auto", alignSelf: "center", fontSize: 12.5, color: sub, fontWeight: 700 }}>{shown}/{GROUP_TABS.length}종류 보임</span>
      </div>

      {GROUP_TABS.map((t) => {
        const on = !off.includes(t.id);
        const custom = !!photos[t.id];
        const n = counts.get(t.id) || 0;
        return (
          <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 0", borderBottom: `1px solid ${border}`, opacity: on ? 1 : 0.55 }}>
            <input type="checkbox" checked={on} onChange={() => toggle(t.id)} aria-label={`${KIND_TILE[t.id] || t.name} 보이기`}
              style={{ width: 17, height: 17, accentColor: "#059669", flexShrink: 0, cursor: "pointer" }} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={kindTilePhoto(t.id, photos)} alt="" style={{ width: 64, height: 44, objectFit: "cover", borderRadius: 6, flexShrink: 0, background: dark ? "#1f2937" : "#e5e7eb" }} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontSize: 13.5, fontWeight: 800, color: text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{KIND_TILE[t.id] || t.name}</span>
              <span style={{ display: "block", fontSize: 12, color: sub, marginTop: 2 }}>
                매물 {n.toLocaleString()}개{custom ? " · 내 사진" : ""}
              </span>
            </span>
            {busy === t.id ? (
              <span style={{ fontSize: 12, color: sub, fontWeight: 700 }}>올리는 중…</span>
            ) : (
              <span style={{ display: "flex", gap: 4, flexWrap: "wrap", justifyContent: "flex-end" }}>
                <label style={smallBtn}>
                  내 사진
                  <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void putFile(t.id, f); }} />
                </label>
                <button type="button" style={smallBtn} onClick={() => setStockFor(t.id)}>오픈자료</button>
                {custom && <button type="button" style={{ ...smallBtn, color: sub }} onClick={() => setPhoto(t.id, null)}>기본</button>}
              </span>
            )}
          </div>
        );
      })}

      {/* 경매·공매 (2026-12-02 사장님: 기본으로 보이게, 끌 수 있게) */}
      <label style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "12px 0", borderBottom: `1px solid ${border}`, cursor: "pointer" }}>
        <input type="checkbox" checked={intake.network_auction !== false} onChange={(e) => setIntake({ ...intake, network_auction: e.target.checked })}
          style={{ width: 17, height: 17, marginTop: 2, accentColor: "#059669", flexShrink: 0, cursor: "pointer" }} />
        <span>
          <span style={{ display: "block", fontSize: 13.5, fontWeight: 800, color: text }}>경매·공매 보이기</span>
          <span style={{ display: "block", fontSize: 12, color: sub, marginTop: 2, lineHeight: 1.5 }}>법원 경매·온비드 공매 물건을 공실네트워크 지도에 함께 보여 줍니다. 입찰 대리는 매수신청대리인으로 등록한 중개사만 할 수 있습니다.</span>
        </span>
      </label>

      {shown === 0 && (
        <p style={{ margin: "10px 0 0", fontSize: 12, color: "#ef4444", fontWeight: 700 }}>모두 끄면 공실네트워크에 다른 부동산 매물이 하나도 나오지 않습니다.</p>
      )}
      <p style={{ margin: "10px 0 0", fontSize: 12, color: sub, lineHeight: 1.6 }}>사진 타일은 PC 홈 화면에 보입니다. 휴대폰은 종류 칸으로 나옵니다.</p>

      {stockFor !== null && <ArticleStockModal imagesOnly onClose={() => setStockFor(null)} onPick={onStockPick} />}
    </div>
  );
}
