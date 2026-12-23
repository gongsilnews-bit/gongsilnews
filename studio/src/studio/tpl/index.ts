/**
 * 틀 목록 — 새 틀을 만들면 body/ 에 파일을 만들고 여기에 한 줄만 더한다 (2026-12-19 사장님 "계속 추가할꺼야")
 * 틀 하나 = 완성된 영상 한 편. 인트로·로고는 나중에 따로 만드는 다른 종류 (intro/ · logo/, 아직 목록에 안 올림).
 * 목록의 첫 번째가 기본값.
 */
import type { BodyTpl, ListingData, TplScene } from "./types";
import listingModern from "./body/listing-modern";

/** 첫 화면 "틀로 만들기" 카드 — 종류도 계속 늘어난다. group 이 같은 틀이 그 카드의 다음 페이지에 나온다 */
export const TPL_KINDS: { group: BodyTpl["group"]; icon: string; name: string; desc: string }[] = [
  { group: "listing", icon: "🏠", name: "공실 영상", desc: "공실 사진과 정보만 넣으면 틀에 맞춰 홍보 영상을 만들어요" },
];
export const kindOf = (g?: string) => TPL_KINDS.find((k) => k.group === g) || TPL_KINDS[0];

export const BODIES: BodyTpl[] = [listingModern];
export const bodyOf = (id?: string) => BODIES.find((b) => b.id === id) || BODIES[0];
/** 장면 길이 — 회원이 정한 초, 없으면 틀 기본값 (사진 두 장이면 더 길게) */
export const secOf = (b: BodyTpl, s: TplScene) => s.sec || (b.sec[s.kind] || 4) + (s.media2 !== undefined ? b.sec2 || 0 : 0);

/** 고른 틀 */
export type TplPick = { body?: string };

const sid = () => Math.random().toString(36).slice(2, 9);
/** 사진 이름으로 장면 이름 짐작 (거실·주방…) — 틀리면 회원이 고친다, 모르면 빈칸 */
const ROOM: [RegExp, string][] = [[/거실|living/i, "거실"], [/주방|부엌|kitchen/i, "주방"], [/욕실|화장실|bath/i, "욕실"], [/안방|침실|방|bed/i, "방"], [/현관|entr/i, "현관"], [/베란다|발코니|balcon/i, "베란다"], [/외관|건물|exterior|outside/i, "건물 외관"]];
export const roomOf = (name: string) => ROOM.find(([r]) => r.test(name))?.[1] || "";

/** 사진·정보로 장면을 새로 짠다 — 표지 · 매물 정보 · 사진 장면(같은 방 사진 두 장은 한 장면) · 가격 · 끝(연락처) */
export function buildScenes(photos: { slot: number; name: string; kind?: "image" | "video"; dur?: number }[], d: ListingData): TplScene[] {
  const [first, ...rest] = photos;
  // 동영상 장면은 영상 길이만큼 (3~15초, 0.5초 단위) — 사진과 짝짓지 않는다
  const vsec = (p?: { kind?: string; dur?: number }) => (p?.kind === "video" && p.dur ? Math.min(15, Math.max(3, Math.round(p.dur * 2) / 2)) : undefined);
  const sc: TplScene[] = [{ id: sid(), kind: "cover", media: first?.slot, sec: vsec(first) }];
  if (d.deal || d.price || d.area || d.floor || d.rooms || d.address || d.desc) sc.push({ id: sid(), kind: "info", media: rest[0]?.slot ?? first?.slot });
  for (let i = 0; i < rest.length; i++) {
    const p = rest[i], q = rest[i + 1], room = roomOf(p.name);
    // 다음 사진이 같은 방(이름으로 짐작)이면 한 장면에 두 장 — 참고 영상처럼 장면 안에서 사진이 바뀐다
    if (p.kind === "video") { sc.push({ id: sid(), kind: "photo", media: p.slot, head: room, sec: vsec(p) }); continue; }
    if (q && q.kind !== "video" && room && roomOf(q.name) === room) { sc.push({ id: sid(), kind: "photo", media: p.slot, media2: q.slot, head: room }); i++; }
    else sc.push({ id: sid(), kind: "photo", media: p.slot, head: room });
  }
  if (d.price && photos.length >= 3) sc.push({ id: sid(), kind: "gallery", media: first?.slot });
  if (d.office || d.phone) sc.push({ id: sid(), kind: "end", media: first?.slot });
  return sc;
}
