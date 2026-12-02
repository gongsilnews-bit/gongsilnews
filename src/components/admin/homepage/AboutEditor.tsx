"use client";

import React, { useState } from "react";
import ArticleStockModal, { type StockPick } from "@/components/admin/ArticleStockModal";
import type { EditorSkin } from "./HeroSlidesEditor";

interface Props {
  skin: EditorSkin;
  intake: Record<string, any>;
  setIntake: (v: Record<string, any>) => void;
  uploadImage: (file: File, folder: string) => Promise<string | null>;
  officeName: string;
  ceo?: string;
}

export const ABOUT_TEXT_MAX = 1000;

/**
 * Contact Us 페이지 회사소개 — 부동산이 직접 채운다 (2026-12-02 사장님)
 *  저장: intake.about_greet · about_name · about_text · about_sign · about_photo — 비우면 기본
 */
export default function AboutEditor({ skin, intake, setIntake, uploadImage, officeName, ceo }: Props) {
  const { field, label, border, text, sub } = skin;
  const [stock, setStock] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (patch: Record<string, any>) => setIntake({ ...intake, ...patch });
  const putFile = async (file: File) => {
    setBusy(true);
    try {
      const url = await uploadImage(file, "about");
      if (url) set({ about_photo: url });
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
  const textLen = String(intake.about_text || "").length;

  return (
    <div>
      <label style={{ ...label, marginBottom: 4 }}>Contact Us 회사소개</label>
      <p style={{ margin: "0 0 12px", fontSize: 12.5, color: sub, lineHeight: 1.6 }}>
        메뉴 [Contact Us] 페이지 맨 위에 나옵니다. 비워 둔 칸은 흐린 글씨(기본 문구)대로 나옵니다.
      </p>
      {row("인사말 첫 줄", <input style={field} value={intake.about_greet || ""} onChange={(e) => set({ about_greet: e.target.value })} placeholder="안녕하십니까?" />)}
      {row("인사말 둘째 줄", <input style={field} value={intake.about_name || ""} onChange={(e) => set({ about_name: e.target.value })} placeholder={`${officeName} 입니다`} />)}
      {row("소개글", (
        <>
          <textarea style={{ ...field, minHeight: 140, resize: "vertical", fontFamily: "inherit", lineHeight: 1.6 }} value={intake.about_text || ""} maxLength={ABOUT_TEXT_MAX}
            onChange={(e) => set({ about_text: e.target.value.slice(0, ABOUT_TEXT_MAX) })}
            placeholder={"어떤 사무소인지, 어떤 물건을 주로 다루는지, 손님께 드리는 약속 등을 편하게 적어 주세요.\nEnter 로 문단을 나눕니다."} />
          <p style={{ margin: "4px 0 0", fontSize: 12, color: sub, textAlign: "right" }}>{textLen}/{ABOUT_TEXT_MAX}자 · 비우면 [사무소 소개]가 나옵니다</p>
        </>
      ))}
      {row("서명", <input style={field} value={intake.about_sign || ""} onChange={(e) => set({ about_sign: e.target.value })} placeholder={ceo ? `${officeName} 대표 ${ceo}` : `${officeName} 대표`} />)}
      {row("사진", (
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {intake.about_photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={intake.about_photo} alt="" style={{ width: 64, height: 80, objectFit: "cover", borderRadius: 6, border: `1px solid ${border}`, flexShrink: 0 }} />
          ) : (
            <span style={{ width: 64, height: 80, borderRadius: 6, border: `1px dashed ${border}`, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: sub, textAlign: "center", lineHeight: 1.3 }}>첫 화면<br />사진</span>
          )}
          {busy ? (
            <span style={{ fontSize: 12.5, color: sub, fontWeight: 700 }}>올리는 중…</span>
          ) : (
            <span style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
              <label style={smallBtn}>
                내 사진
                <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void putFile(f); }} />
              </label>
              <button type="button" style={smallBtn} onClick={() => setStock(true)}>오픈자료</button>
              {intake.about_photo && <button type="button" style={{ ...smallBtn, color: sub }} onClick={() => set({ about_photo: "" })}>기본</button>}
            </span>
          )}
        </div>
      ))}
      {stock && <ArticleStockModal imagesOnly onClose={() => setStock(false)} onPick={onStockPick} />}
    </div>
  );
}
