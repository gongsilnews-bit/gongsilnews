"use client";

import React from "react";
import { COMMON_INTRO_DEFAULT, vacancyFacts } from "@/utils/vacancyIntro";
import type { EditorSkin } from "./HeroSlidesEditor";

/**
 * [매물 소개글] — 다른 부동산·일반인 매물 모두에 공통으로 들어가는 소개글 하나 (2026-12-02 사장님: "모두 공통으로")
 *  상세설명 자리 = 매물 정보 한두 줄(자동) + 이 공통 소개글. 그 부동산의 원래 설명(상호·연락처)은 손님에게 나가지 않는다
 *  내 매물은 원래 상세설명 그대로. {상호} 는 내 상호로 바뀐다. 저장: intake.common_intro
 */
export default function VacancyIntroEditor({ skin, intake, setIntake, officeName }: {
  skin: EditorSkin; intake: Record<string, any>; setIntake: (v: Record<string, any>) => void; subdomain?: string; officeName: string;
}) {
  const { field, label, border, sub, dark, text } = skin;
  const value: string = intake.common_intro ?? "";
  const shown = (value.trim() || COMMON_INTRO_DEFAULT).replace(/\{상호\}/g, officeName);
  const sample = vacancyFacts({ sigungu: "강남구", dong: "논현동", sub_category: "사무실", trade_type: "월세", deposit: 5000, monthly_rent: 300, exclusive_m2: 99, current_floor: "3" });

  return (
    <div>
      <p style={{ margin: "0 0 12px", fontSize: 12.5, color: sub, lineHeight: 1.6 }}>
        <b>다른 부동산·일반인 매물 모두</b>의 상세설명 자리에 이 글이 공통으로 들어갑니다. 그 부동산의 원래 설명(상호·연락처)은 손님에게 나가지 않습니다.
        맨 위에는 매물 정보(동네·종류·가격·면적·층)가 저절로 붙습니다. 내 매물은 원래 상세설명이 그대로 나옵니다.
      </p>
      <label style={{ ...label, marginBottom: 5 }}>공통 소개글</label>
      <textarea style={{ ...field, minHeight: 120, resize: "vertical", fontFamily: "inherit", lineHeight: 1.6 }} value={value}
        onChange={(e) => setIntake({ ...intake, common_intro: e.target.value.slice(0, 1000) })} placeholder={COMMON_INTRO_DEFAULT} />
      <p style={{ margin: "6px 0 12px", fontSize: 12, color: sub, lineHeight: 1.5 }}>비워 두면 흐린 글씨(기본 문구)가 나옵니다. <b>{"{상호}"}</b>는 내 상호로 바뀝니다.</p>
      <label style={{ ...label, marginBottom: 5 }}>손님에게 이렇게 보입니다 (예시)</label>
      <div style={{ padding: "12px 14px", borderRadius: 9, border: `1px solid ${border}`, background: dark ? "#111827" : "#f8fafc", fontSize: 13, color: text, lineHeight: 1.7, whiteSpace: "pre-line" }}>
        {sample}{"\n\n"}{shown}
      </div>
    </div>
  );
}
