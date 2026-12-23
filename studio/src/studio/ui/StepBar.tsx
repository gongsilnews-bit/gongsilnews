"use client";
import { T } from "./theme";
// ⑤ SNS 단계는 뺌 (2026-12-21 사장님 "우리 sns 이거 빼자") — 올리기는 회원이 직접
export const STEPS = ["대본", "큐시트", "녹화", "편집"];
/** 공실 영상(틀형) 단계 — ④ 편집 · ⑤ SNS 는 녹화형과 같이 (2026-12-19 사장님) */
export const LISTING_STEPS = ["공실·사진", "장면", "만들기", "편집"];
export const stepsOf = (p?: { kind?: string } | null) => (p?.kind === "listing" ? LISTING_STEPS : STEPS);
/** ①대본 ─ ②큐시트 ─ ③녹화 ─ ④편집 ─ ⑤SNS — 끝난 단계 ✓ · 지금 ● · 아무 단계나 눌러 오감 (계획서 2-5) */
export default function StepBar({ step, done = [], onStep, slim, steps = STEPS }: { step: number; done?: number[]; onStep?: (n: number) => void; slim?: boolean; steps?: string[] }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: slim ? 4 : 6, padding: slim ? "6px 0" : "4px 0" }}>
      {steps.map((s, i) => {
        const n = i + 1, on = step === n, ok = done.includes(n);
        return (
          <div key={s} style={{ display: "flex", alignItems: "center", gap: slim ? 4 : 6 }}>
            {i > 0 && <div style={{ width: slim ? 16 : 28, height: 1, background: T.line }} />}
            <button type="button" onClick={() => onStep?.(n)} disabled={!onStep}
              style={{ display: "flex", alignItems: "center", gap: 7, padding: slim ? "4px 10px" : "7px 14px", borderRadius: 999, border: `1px solid ${on ? T.accent : "transparent"}`, background: on ? T.accentSoft : "transparent", color: on ? T.accent : ok ? T.text : T.sub, fontSize: slim ? 13 : 14.5, fontWeight: on ? 600 : 500, fontFamily: T.sans, cursor: onStep ? "pointer" : "default" }}>
              <span style={{ width: slim ? 18 : 22, height: slim ? 18 : 22, borderRadius: 999, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: slim ? 11 : 12, background: on ? T.accent : ok ? T.text : T.hover, color: on || ok ? "#fff" : T.sub }}>{ok ? "✓" : n}</span>
              {s}
            </button>
          </div>
        );
      })}
    </div>
  );
}
