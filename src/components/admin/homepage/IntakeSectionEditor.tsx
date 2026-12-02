"use client";

import React, { useState } from "react";
import ArticleStockModal, { type StockPick } from "@/components/admin/ArticleStockModal";
import { INTAKE_WHY_DEFAULT, WHY_ICONS } from "@/app/sites/[subdomain]/sections/IntakeFormSection";
import type { EditorSkin } from "./HeroSlidesEditor";

interface Props {
  skin: EditorSkin;
  intake: Record<string, any>;
  setIntake: (v: Record<string, any>) => void;
  uploadImage: (file: File, folder: string) => Promise<string | null>;
}

const DEFAULT_PHOTO = "/images/homepage-kinds/intake.jpg";

/**
 * 물건 접수 칸 꾸미기 — PC 편집기와 폰 편집기가 같이 쓴다 (2026-12-02 사장님: "물건 접수도 따로 빼야")
 *  배경 사진 · 제목/설명 · 오른쪽 안내(켜고 끄기, 큰 제목·설명·3줄). 비우면 기본 문구
 *  저장: intake.intake_photo · intake_title · intake_desc · intake_why_show · intake_why_title · intake_why_desc · intake_why_items[3]
 */
export default function IntakeSectionEditor({ skin, intake, setIntake, uploadImage }: Props) {
  const { field, label, border, text, sub } = skin;
  const [stock, setStock] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (patch: Record<string, any>) => setIntake({ ...intake, ...patch });
  // 안내 줄 — 저장한 목록이 없으면 기본 3줄을 채워 보여 준다. 지우고 더할 수 있다 (2026-12-02 사장님)
  type WhyItem = { t: string; d: string; icon: number };
  const items: WhyItem[] = Array.isArray(intake.intake_why_items)
    ? intake.intake_why_items.map((x: any, n: number) => {
        const icon = Number.isInteger(x?.icon) ? x.icon : Math.min(n, 3);
        // 두 칸 다 빈 기본 줄(1·2·3)은 원래 문구로 채워 보여 준다 — 지우려면 [삭제]
        const def = !x?.t && !x?.d && icon < 3 ? INTAKE_WHY_DEFAULT.items[icon] : null;
        return { t: def ? def.t : x?.t || "", d: def ? def.d : x?.d || "", icon };
      })
    : INTAKE_WHY_DEFAULT.items.map((x, n) => ({ ...x, icon: n }));
  const saveItems = (next: WhyItem[]) => set({ intake_why_items: next });
  const setItem = (n: number, patch: Partial<WhyItem>) => saveItems(items.map((x, k) => (k === n ? { ...x, ...patch } : x)));
  const MAX_WHY = 5;
  const putFile = async (file: File) => {
    setBusy(true);
    try {
      const url = await uploadImage(file, "intake");
      if (url) set({ intake_photo: url });
    } finally {
      setBusy(false);
    }
  };
  const onStockPick = async (p: StockPick) => {
    setStock(false);
    if (p.kind === "image") await putFile(p.file);
  };

  const smallBtn: React.CSSProperties = { padding: "6px 11px", borderRadius: 6, border: `1px solid ${border}`, background: "transparent", color: text, fontSize: 12.5, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" };
  const row = (title: string, node: React.ReactNode) => (
    <div style={{ marginBottom: 12 }}>
      <label style={{ ...label, marginBottom: 5 }}>{title}</label>
      {node}
    </div>
  );
  const whyOn = intake.intake_why_show !== false;

  return (
    <div style={{ marginBottom: 16, paddingBottom: 4, borderBottom: `1px solid ${border}` }}>
      {row("배경 사진 (PC)", (
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={intake.intake_photo || DEFAULT_PHOTO} alt="" style={{ width: 96, height: 60, objectFit: "cover", borderRadius: 6, border: `1px solid ${border}`, flexShrink: 0 }} />
          {busy ? (
            <span style={{ fontSize: 12.5, color: sub, fontWeight: 700 }}>올리는 중…</span>
          ) : (
            <span style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
              <label style={smallBtn}>
                내 사진
                <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void putFile(f); }} />
              </label>
              <button type="button" style={smallBtn} onClick={() => setStock(true)}>오픈자료</button>
              {intake.intake_photo && <button type="button" style={{ ...smallBtn, color: sub }} onClick={() => set({ intake_photo: "" })}>기본</button>}
            </span>
          )}
        </div>
      ))}

      {row("제목", <input style={field} value={intake.intake_title || ""} onChange={(e) => set({ intake_title: e.target.value })} placeholder="물건 접수" />)}
      {row("설명", <input style={field} value={intake.intake_desc || ""} onChange={(e) => set({ intake_desc: e.target.value })} placeholder="이름과 연락처만 남겨 주시면 됩니다" />)}

      <label style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "8px 0 12px", cursor: "pointer" }}>
        <input type="checkbox" checked={whyOn} onChange={(e) => set({ intake_why_show: e.target.checked })}
          style={{ width: 17, height: 17, marginTop: 2, accentColor: "#059669", flexShrink: 0 }} />
        <span>
          <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: text }}>오른쪽 안내 보이기 (PC)</span>
          <span style={{ display: "block", fontSize: 12.5, color: sub, marginTop: 2 }}>끄면 접수 칸이 가로로 넓게 나옵니다</span>
        </span>
      </label>

      {whyOn && (
        <div style={{ paddingLeft: 4 }}>
          {row("큰 제목", <input style={field} value={intake.intake_why_title || ""} onChange={(e) => set({ intake_why_title: e.target.value })} placeholder={INTAKE_WHY_DEFAULT.title} />)}
          {row("설명", <textarea style={{ ...field, minHeight: 60, resize: "vertical", fontFamily: "inherit" }} value={intake.intake_why_desc || ""} onChange={(e) => set({ intake_why_desc: e.target.value })} placeholder={INTAKE_WHY_DEFAULT.desc} />)}
          {items.map((x, n) => (
            <div key={n} style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 5 }}>
                <label style={{ ...label, margin: 0 }}>안내 {n + 1}</label>
                <button type="button" onClick={() => saveItems(items.filter((_, k) => k !== n))}
                  style={{ padding: "4px 9px", borderRadius: 6, border: "1px solid #fca5a5", background: "transparent", color: "#ef4444", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                  삭제
                </button>
              </div>
              {/* 픽토그램 고르기 */}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 6 }}>
                {WHY_ICONS.map((d, k) => {
                  const on = x.icon === k;
                  return (
                    <button key={k} type="button" aria-label={`그림 ${k + 1}`} onClick={() => setItem(n, { icon: k })}
                      style={{ width: 32, height: 32, borderRadius: 6, padding: 0, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", border: on ? "1.5px solid #059669" : `1px solid ${border}`, background: on ? "#059669" : "transparent" }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={on ? "#fff" : sub} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
                    </button>
                  );
                })}
              </div>
              <input style={{ ...field, marginBottom: 6 }} value={x.t} onChange={(e) => setItem(n, { t: e.target.value })} placeholder="굵은 글씨 한 줄" />
              <input style={field} value={x.d} onChange={(e) => setItem(n, { d: e.target.value })} placeholder="아래 설명" />
            </div>
          ))}
          {items.length < MAX_WHY && (
            <button type="button" onClick={() => saveItems([...items, { t: "", d: "", icon: 3 }])}
              style={{ width: "100%", padding: "10px", borderRadius: 8, border: `1px dashed ${border}`, background: "transparent", color: sub, fontSize: 13, fontWeight: 800, cursor: "pointer", marginBottom: 10 }}>
              + 안내 추가 ({items.length}/{MAX_WHY})
            </button>
          )}
          {Array.isArray(intake.intake_why_items) && (
            <button type="button" onClick={() => { const next = { ...intake }; delete next.intake_why_items; setIntake(next); }}
              style={{ ...smallBtn, color: sub, marginBottom: 10 }}>
              ↺ 안내 기본 3줄로
            </button>
          )}
          {row("전화번호 앞 문구", <input style={field} value={intake.intake_why_call || ""} onChange={(e) => set({ intake_why_call: e.target.value })} placeholder={INTAKE_WHY_DEFAULT.call} />)}
          <p style={{ margin: "0 0 12px", fontSize: 12, color: sub }}>큰 제목·설명·전화번호 앞 문구는 비워 두면 흐린 글씨(기본 문구)대로 나옵니다. 안내는 두 칸 다 비우면 화면에 나오지 않습니다.</p>
        </div>
      )}

      {stock && <ArticleStockModal imagesOnly onClose={() => setStock(false)} onPick={onStockPick} />}
    </div>
  );
}
