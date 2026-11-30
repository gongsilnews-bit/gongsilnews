// 숫자 쉼표 — 안드로이드 앱(Hermes)은 toLocaleString 이 쉼표를 안 넣을 때가 있어 직접 넣는다 (2026-11-16)
/** 1234567 → "1,234,567" · 소수는 digits 자리까지(끝의 0은 뺌) */
export function comma(n: number | string, digits = 0): string {
  const v = Number(n);
  if (!Number.isFinite(v)) return String(n ?? "");
  const fixed = digits > 0 ? String(Math.round(v * 10 ** digits) / 10 ** digits) : String(Math.round(v));
  const [int, dec] = fixed.split(".");
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (dec ? "." + dec : "");
}
