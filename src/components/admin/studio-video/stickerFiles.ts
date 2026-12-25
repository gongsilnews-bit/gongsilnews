/* 가져온 스티커 — 파일은 [내 자료]에 담기고, 여기엔 어떤 것인지만 적어 둔다 (StickerBin·Panels 가 같이 쓴다) */
const MY = "studio.stickerFiles.v1";
export const loadMine = (): string[] => { try { const v = JSON.parse(localStorage.getItem(MY) || "[]"); return Array.isArray(v) ? v.map(String) : []; } catch { return []; } };
export const saveMine = (v: string[]) => { try { localStorage.setItem(MY, JSON.stringify(v.slice(0, 300))); } catch {} };
