"use client";

import React, { useEffect, useMemo, useState } from "react";
import { getThemeTileDefaults } from "@/app/actions/themeTileDefaults";
import ArticleStockModal, { type StockPick } from "@/components/admin/ArticleStockModal";
import type { EditorSkin } from "./HeroSlidesEditor";

/** 테마 2 홈 [THEME] 타일 한 칸 — 저장: intake.theme_tiles */
export interface ThemeTile {
  /** 공실 테마 이름 — 누르면 추천물건 페이지가 이 테마로 걸린다 */
  theme: string;
  /** 작은 설명 (예: 도보 10분 이내) */
  desc?: string;
  /** 회원이 올린 이미지 — 없으면 그 테마 매물 사진 */
  image?: string;
}

export const MAX_THEME_TILES = 6;

interface Props {
  skin: EditorSkin;
  intake: Record<string, any>;
  setIntake: (v: Record<string, any>) => void;
  /** 내 공실 — 테마 고르기 목록과 매물 수 */
  vacancies: any[];
  uploadImage: (file: File, folder: string) => Promise<string | null>;
}

/**
 * 테마 2 [THEME] 타일 (2026-12-14 사장님: "테마를 내가 정할 수 있고 이미지를 넣을 수 있게")
 *  · 테마는 내 공실에 붙은 테마에서 고른다 — 공실에 없는 말을 쓰면 눌렀을 때 빈 목록이 나온다 (직접 적기도 됨)
 *  · 이미지는 내 사진·오픈자료. 없으면 그 테마 매물 사진
 *  · 매물이 0개인 테마는 홈페이지에서 숨긴다
 *  · 하나도 안 정하면 공실 테마로 저절로 채운다
 *  PC 편집기·폰 편집기가 같이 쓴다
 */
export default function ThemeTilesEditor({ skin, intake, setIntake, vacancies, uploadImage }: Props) {
  const { field, border, text, sub, dark } = skin;
  const tiles: ThemeTile[] = Array.isArray(intake.theme_tiles) ? intake.theme_tiles : [];
  const [stockFor, setStockFor] = useState<number | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  // 최고관리자 기본 그림 (테마 이름별)
  const [defaults, setDefaults] = useState<Map<string, string>>(new Map());
  useEffect(() => { getThemeTileDefaults().then((d) => setDefaults(new Map(d.map((x) => [x.theme, x.image])))).catch(() => {}); }, []);

  // 내 공실에 붙은 테마와 매물 수 (많은 순)
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    vacancies.forEach((v) => (Array.isArray(v?.themes) ? v.themes : []).forEach((t: string) => { if (t) m.set(t, (m.get(t) || 0) + 1); }));
    return m;
  }, [vacancies]);
  const options = useMemo(() => [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k), [counts]);

  const save = (next: ThemeTile[]) => setIntake({ ...intake, theme_tiles: next });
  const patch = (i: number, p: Partial<ThemeTile>) => save(tiles.map((t, j) => (j === i ? { ...t, ...p } : t)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= tiles.length) return;
    const next = [...tiles];
    [next[i], next[j]] = [next[j], next[i]];
    save(next);
  };
  const add = () => {
    if (tiles.length >= MAX_THEME_TILES) return;
    const unused = options.find((o) => !tiles.some((t) => t.theme === o)) || "";
    save([...tiles, { theme: unused, desc: "", image: "" }]);
  };
  const putFile = async (i: number, file: File) => {
    setBusy(i);
    try {
      const url = await uploadImage(file, "theme-tiles");
      if (url) patch(i, { image: url });
    } finally {
      setBusy(null);
    }
  };
  const onStockPick = async (p: StockPick) => {
    const i = stockFor;
    setStockFor(null);
    if (i != null && p.kind === "image") await putFile(i, p.file);
  };

  const smallBtn: React.CSSProperties = { padding: "5px 9px", borderRadius: 6, border: `1px solid ${border}`, background: "transparent", color: text, fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" };

  return (
    <div>
      <p style={{ margin: "0 0 10px", fontSize: 12.5, color: sub, lineHeight: 1.6 }}>
        테마 2 첫 화면의 [THEME] 그림 칸입니다. 누르면 그 테마 매물 목록이 열립니다.
        <br />
        이미지를 넣지 않으면 공실뉴스 기본 그림(없으면 매물 사진)이 나옵니다. 칸을 정하지 않으면 공실에 붙은 테마로 저절로 채워지고, <strong>매물이 없는 테마는 홈페이지에 나오지 않습니다.</strong>
      </p>

      {tiles.map((t, i) => {
        const n = counts.get(t.theme) || 0;
        const fallback = vacancies.find((v) => Array.isArray(v?.themes) && v.themes.includes(t.theme) && v.images?.[0])?.images?.[0];
        const def = defaults.get(t.theme);
        const img = t.image || def || fallback || "";
        return (
          <div key={i} style={{ display: "flex", gap: 10, padding: "12px 0", borderBottom: `1px solid ${border}` }}>
            <div style={{ width: 92, flexShrink: 0 }}>
              <div style={{ width: 92, height: 62, borderRadius: 6, overflow: "hidden", background: dark ? "#1f2937" : "#e5e7eb" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {img && <img src={img} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
              </div>
              <div style={{ marginTop: 4, fontSize: 11, color: sub, textAlign: "center" }}>{t.image ? "내 이미지" : def ? "기본 그림" : img ? "매물 사진" : "이미지 없음"}</div>
            </div>
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <input list="gs-theme-tile-options" value={t.theme} onChange={(e) => patch(i, { theme: e.target.value })} placeholder="테마 (예: 역세권)" style={{ ...field, flex: 1, minWidth: 0 }} />
                <span style={{ flexShrink: 0, fontSize: 12, fontWeight: 800, color: n ? "#059669" : "#ef4444" }}>{n ? `매물 ${n}개` : "매물 0개 · 숨김"}</span>
              </div>
              <input value={t.desc || ""} onChange={(e) => patch(i, { desc: e.target.value })} placeholder="작은 설명 (예: 도보 10분 이내)" maxLength={24} style={field} />
              {busy === i ? (
                <span style={{ fontSize: 12, color: sub, fontWeight: 700 }}>올리는 중…</span>
              ) : (
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                  <label style={smallBtn}>
                    내 이미지
                    <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void putFile(i, f); }} />
                  </label>
                  <button type="button" style={smallBtn} onClick={() => setStockFor(i)}>오픈자료</button>
                  {t.image && <button type="button" style={{ ...smallBtn, color: sub }} onClick={() => patch(i, { image: "" })}>{def ? "기본 그림으로" : "매물 사진으로"}</button>}
                  <span style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
                    <button type="button" style={smallBtn} disabled={i === 0} onClick={() => move(i, -1)} aria-label="위로">↑</button>
                    <button type="button" style={smallBtn} disabled={i === tiles.length - 1} onClick={() => move(i, 1)} aria-label="아래로">↓</button>
                    <button type="button" style={{ ...smallBtn, color: "#ef4444" }} onClick={() => save(tiles.filter((_, j) => j !== i))}>빼기</button>
                  </span>
                </div>
              )}
            </div>
          </div>
        );
      })}

      <datalist id="gs-theme-tile-options">
        {options.map((o) => <option key={o} value={o}>{`매물 ${counts.get(o)}개`}</option>)}
      </datalist>

      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
        <button type="button" onClick={add} disabled={tiles.length >= MAX_THEME_TILES}
          style={{ ...smallBtn, padding: "8px 14px", borderColor: "#059669", color: "#059669", opacity: tiles.length >= MAX_THEME_TILES ? 0.4 : 1 }}>
          + 테마 칸 더하기
        </button>
        <span style={{ fontSize: 12, color: sub }}>{tiles.length}/{MAX_THEME_TILES}칸</span>
        {tiles.length > 0 && <button type="button" style={{ ...smallBtn, marginLeft: "auto", color: sub }} onClick={() => save([])}>저절로 채우기로</button>}
      </div>

      {stockFor !== null && <ArticleStockModal imagesOnly onClose={() => setStockFor(null)} onPick={onStockPick} />}
    </div>
  );
}
