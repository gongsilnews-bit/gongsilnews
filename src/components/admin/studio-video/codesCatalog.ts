// 번호를 붙일 것들을 한곳에 모은다 — scripts/edit-codes.mjs 만 쓴다 (화면에서는 codes.ts 를 쓴다)
//  id 는 프로젝트 파일에 저장되는 이름과 같게. 새 종류를 넣을 때는 여기에 한 줄
import { VARIETY_PRESETS } from "@/lib/studio-video/varietyPresets";
import { EMPH_LIST, IN_LIST } from "./Anim";
import { BUBBLE_GROUPS } from "./bubbles";
import { IN_OUT, MIX } from "./clipAnim";
import { BLENDS, HAIRS, LIGHTS, LINES, MASKS, SPD_FX } from "./clipFx";
import { SFX_CATS } from "./InsertPanels";
import { MOTION_INFO } from "./MediaMenu";
import { NEWS_LIST } from "./NewsPick";
import { NEWS_TPLS } from "./newsTpls";
import { allTiles } from "./StickerBin";
import { STYLES } from "./styleFx";
import { SUB_PRESETS } from "./SubPresets";
import { FILTERS, SFX_LIST } from "./timeline";
import { TRANSITIONS } from "./transitions";

export type CatRow = { kind: string; id: string; name: string; group: string };
const STYLE_CAT: Record<string, string> = { art: "AI 그림", dust: "입자", move: "모션", split: "분할", bg: "장면 바꾸기" };
const ANIM_CAT: Record<string, string> = { base: "기본", light: "라이트", glitch: "글리치", mask: "마스크", "3d": "3D", move: "움직임" };
const LIGHT_CAT: Record<string, string> = { face: "얼굴", amb: "주위", art: "크리에이티브" };

export function catalog(): CatRow[] {
  const o: CatRow[] = [];
  const add = (kind: string, id: string, name: string, group: string) => {
    const was = o.find((x) => x.kind === kind && x.id === id);
    if (!was) o.push({ kind, id, name: name.replace(/\s+/g, " ").trim(), group });
    else if (kind !== "S" && kind !== "K" && kind !== "B") throw new Error(`이름이 겹침: ${kind} ${id} (${was.name} / ${name})`); // 스티커·말풍선은 같은 것이 여러 분류에 나온다
  };
  for (const x of TRANSITIONS) add("T", x.id, x.label, x.group);
  add("T", "audio-cross", "크로스페이드", "오디오 전환");
  for (const x of FILTERS) add("E", `filter:${x.id}`, x.label, "필터");
  for (const x of STYLES) add("E", `style:${x.id}`, x.label, `AI 스타일 · ${STYLE_CAT[x.cat] || x.cat}`);
  for (const x of HAIRS) add("E", `hair:${x.c}`, x.label, "AI 스타일 · 헤어살롱");
  for (const x of LIGHTS) add("E", `light:${x.id}`, x.label, `재조명 · ${LIGHT_CAT[x.grp] || x.grp}`);
  for (const x of SPD_FX) add("E", `spd:${x.id}`, x.label, "속도 효과");
  for (const x of LINES) add("E", `line:${x.id}`, x.label, "외곽선");
  for (const x of MASKS) add("E", `mask:${x.id}`, x.label, "마스크");
  for (const x of BLENDS) add("E", `blend:${x.id}`, x.label, "혼합");
  for (const g of BUBBLE_GROUPS) for (const x of g.items) add("B", x.id, x.s.text.split("|").pop() || x.s.text, g.label);
  for (const [b, n] of NEWS_LIST) add("N", `band:${b || "s:dark"}`, n, "띠");
  for (const t of NEWS_TPLS) if (t.part === "name") add("N", `tpl:${t.id}`, t.label, t.group);
  for (const [b, n] of NEWS_LIST) if (b) add("H", `band:${b}`, n, "띠");
  for (const t of NEWS_TPLS) if (t.part === "top") add("H", `tpl:${t.id}`, t.label, t.group);
  const { stk, card } = allTiles(), had = new Set(stk.map((x) => x.key));
  for (const x of stk) add("S", x.key, x.name, x.group);
  for (const x of card) if (!had.has(x.key)) add("K", x.key, x.name, x.group); // 스티커에도 있는 것은 스티커 번호 하나로
  for (const g of SUB_PRESETS) for (const x of g.items) add("X", x.id, x.label, g.group);
  for (const g of VARIETY_PRESETS) for (const x of g.items) add("P", x.id, x.label, g.group);
  for (const x of IN_OUT) add("A", `io:${x.id}`, x.out && x.out !== x.label ? `${x.label} / ${x.out}` : x.label, `인·아웃 · ${ANIM_CAT[x.cat] || x.cat}`);
  for (const x of MIX) add("A", `mix:${x.id}`, x.label, `조합 · ${ANIM_CAT[x.cat] || x.cat}`);
  for (const x of IN_LIST) if (x.id !== "auto") add("A", `txt:${x.id}`, x.label, "글자·그림 등장·퇴장");
  for (const x of EMPH_LIST) add("A", `emph:${x.id}`, x.label, "글자·그림 강조");
  for (const x of MOTION_INFO) if (x.id !== "none") add("M", x.id, x.label, "사진 움직임");
  for (const x of SFX_LIST) add("F", x.id, x.label, SFX_CATS.find((c) => c.ids?.includes(x.id))?.key || "기타");
  return o;
}
