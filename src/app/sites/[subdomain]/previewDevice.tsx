"use client";

import { createContext, useContext } from "react";

/**
 * 편집기 미리보기에서 "지금 휴대폰 화면인가"를 알려 준다 (2026-12-02 사장님: 모바일은 진짜 모바일 모습으로)
 *  미리보기는 넓은 편집 화면 창 안에 있어서 window.innerWidth 로는 늘 PC 로 잡힌다.
 *  true = 휴대폰 미리보기 · false = PC 미리보기 · undefined = 실제 사이트(창 폭으로 판단)
 */
export const PreviewPhoneCtx = createContext<boolean | undefined>(undefined);
export const usePreviewPhone = () => useContext(PreviewPhoneCtx);

/** 휴대폰 화면인가 — 미리보기면 그 기기, 실제 사이트면 창 폭 */
export const isPhoneNow = (forced: boolean | undefined, limit = 821) =>
  forced ?? (typeof window !== "undefined" && window.innerWidth < limit);
