"use client";
/**
 * 공실 면적 단위 — 기본 ㎡, 네이버 부동산처럼 [㎡ | 평] 단추로 바꿔 본다. 단추는 상세 화면에만, 목록은 늘 ㎡ (2026-12-10 사장님)
 * 2026-12-10 사장님: 중개대상물 표시·광고 규정 때문에 "㎡ (평)" 같이 적기를 없애고 바꿔 보기로.
 * 단위 기억은 areaUnitStore.ts (서버에서도 불러도 되는 쪽).
 */
import { useSyncExternalStore } from "react";

import { AREA_UNIT_EVENT as EVT, getAreaUnit, setAreaUnit, type AreaUnit } from "./areaUnitStore";
export { getAreaUnit, setAreaUnit, type AreaUnit };

function subscribe(cb: () => void) {
  window.addEventListener(EVT, cb);
  return () => window.removeEventListener(EVT, cb);
}

/** 단위가 바뀌면 다시 그린다 — 면적을 찍는 화면에서 부른다 */
export function useAreaUnit(): AreaUnit {
  return useSyncExternalStore(subscribe, getAreaUnit, () => "m2" as AreaUnit);
}

/** [㎡ | 평] 바꿔 보기 단추 */
export function AreaUnitToggle({ size = "sm" }: { size?: "sm" | "md" }) {
  const unit = useAreaUnit();
  const fs = size === "md" ? 13 : 12;
  const btn = (u: AreaUnit, label: string) => (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); setAreaUnit(u); }}
      aria-pressed={unit === u}
      style={{
        border: "none", padding: size === "md" ? "4px 10px" : "3px 8px", fontSize: fs, fontWeight: 700, cursor: "pointer",
        borderRadius: 6, background: unit === u ? "#1f2937" : "transparent", /* 고른 쪽을 진하게 — 흰색이면 꺼진 것처럼 보였음 (2026-12-10) */
        color: unit === u ? "#fff" : "#6b7280",
      }}
    >{label}</button>
  );
  return (
    <span title="면적 단위 바꿔 보기" style={{ display: "inline-flex", gap: 2, padding: 2, background: "#fff", border: "1px solid #d1d5db", borderRadius: 8, flexShrink: 0 }}>
      {btn("m2", "㎡")}{btn("py", "평")}
    </span>
  );
}
