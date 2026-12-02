"use client";

import React, { useState } from "react";
import ArticleStockModal, { type StockPick } from "@/components/admin/ArticleStockModal";
import type { EditorSkin } from "./HeroSlidesEditor";
import { aboutSampleText } from "@/app/sites/[subdomain]/theme";

interface Props {
  skin: EditorSkin;
  intake: Record<string, any>;
  setIntake: (v: Record<string, any>) => void;
  uploadImage: (file: File, folder: string) => Promise<string | null>;
  officeName: string;
  ceo?: string;
  /** 사무소 주소 — 예시 문구의 동네 이름 */
  address?: string;
}

export const ABOUT_TEXT_MAX = 1000;

/**
 * Contact Us 페이지 회사소개 — 부동산이 직접 채운다 (2026-12-02 사장님)
 *  저장: intake.about_greet · about_name · about_text · about_sign · about_photo — 비우면 기본
 */
export default function AboutEditor({ skin, intake, setIntake, uploadImage, officeName, ceo, address }: Props) {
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
  // 예시 문구 (2026-12-02 사장님: "샘플로 하나") — 상호·주소처럼 실제 정보만, 경력·연수 같은 지어낸 사실은 넣지 않는다.
  //  빈 칸만 채운다 (이미 쓴 글은 그대로). 회원이 자기 말로 고쳐 쓰는 출발점
  const sampleText = aboutSampleText(officeName, address); // 비워 두면 회사소개 페이지에 이 글이 기본으로 나온다
  const fillSample = () => set({
    about_greet: intake.about_greet || "안녕하십니까?",
    about_name: intake.about_name || `${officeName} 입니다`,
    about_text: intake.about_text || sampleText,
    about_sign: intake.about_sign || (ceo ? `${officeName} 대표 ${ceo}` : `${officeName} 대표`),
  });

  return (
    <div>
      <label style={{ ...label, marginBottom: 4 }}>회사소개 페이지</label>
      <p style={{ margin: "0 0 12px", fontSize: 12.5, color: sub, lineHeight: 1.6 }}>
        메뉴 [회사소개] 페이지 맨 위에 나옵니다. 비워 둔 칸은 흐린 글씨(기본 문구)대로 나옵니다.
      </p>
      <button type="button" onClick={fillSample}
        style={{ ...smallBtn, marginBottom: 12, color: "#059669", borderColor: "#059669" }}>
        ✎ 예시 문구 넣기 (빈 칸만 채움 · 내 말로 고쳐 주세요)
      </button>
      {row("인사말 첫 줄", <input style={field} value={intake.about_greet || ""} onChange={(e) => set({ about_greet: e.target.value })} placeholder="안녕하십니까?" />)}
      {row("인사말 둘째 줄", <input style={field} value={intake.about_name || ""} onChange={(e) => set({ about_name: e.target.value })} placeholder={`${officeName} 입니다`} />)}
      {row("소개글", (
        <>
          <textarea style={{ ...field, minHeight: 140, resize: "vertical", fontFamily: "inherit", lineHeight: 1.6 }} value={intake.about_text || ""} maxLength={ABOUT_TEXT_MAX}
            onChange={(e) => set({ about_text: e.target.value.slice(0, ABOUT_TEXT_MAX) })}
            placeholder={sampleText} />
          <p style={{ margin: "4px 0 0", fontSize: 12, color: sub, textAlign: "right" }}>{textLen}/{ABOUT_TEXT_MAX}자 · 비우면 흐린 글씨(기본 소개글)가 나옵니다</p>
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
