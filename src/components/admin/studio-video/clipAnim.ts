// 클립 애니메이션 — 인 · 아웃 · 조합 (2026-12-25 사장님, 캡컷 [애니메이션]과 같은 차례)
//  애니메이션 하나 = "진행 0~1 → 그림 값(Par)" 함수. 그리는 것은 aiFx.ts 의 셰이더 하나라 미리보기 = 완성 영상.
//  인: 0 = 아직 안 나옴, 1 = 제자리. 아웃은 같은 함수를 거꾸로. 조합: 한 바퀴 0~1 이고 0 과 1 이 제자리라 이어서 되풀이된다
export type Par = {
  /** 크기 · 돌림(도) · 옮김(화면 비율) · 3D 돌림(도) · 도는 중심(가운데 0) */
  s?: number; sx?: number; sy?: number; r?: number; x?: number; y?: number; rx?: number; ry?: number; px?: number; py?: number;
  /** 가장자리를 거울처럼 이어 채우기 · 바둑판 */
  mir?: 1; grid?: number;
  /** 흐림 — 가로 · 세로 · 가운데로 빨려들기 · 고르게 */
  bx?: number; by?: number; rad?: number; gau?: number;
  rgb?: number; gl?: number; fl?: number; dk?: number; o?: number; sat?: number; nz?: number; pix?: number; wav?: number; swl?: number; inv?: number;
  /** 가림 [모양, 진행 0~1, 부드러움, 각도] · 가장자리 빛 [색, 세기] */
  w?: [number, number, number?, number?]; e?: [string, number];
  /** 조각 [개수, 0 세로로 나눔·1 가로로 나눔, 어긋남, 0 엇갈리게·1 바깥으로] */
  st?: [number, 0 | 1, number, 0 | 1];
};
export type AnimCat = "base" | "light" | "glitch" | "mask" | "3d" | "move";
export type AnimDef = { id: string; label: string; out?: string; cat: AnimCat; f: (t: number) => Par };
/** 켠 것 — d = 걸리는 초(조합은 한 바퀴). T = 전체 길이 (그릴 때만 채운다) */
export type FxAnim = { in?: { id: string; d: number }; out?: { id: string; d: number }; mix?: { id: string; d: number }; T?: number };

const c1 = (v: number) => Math.max(0, Math.min(1, v));
const eo = (t: number) => 1 - Math.pow(1 - t, 3); // 빨리 → 천천히
const io = (t: number) => t * t * (3 - 2 * t);
const back = (t: number) => { const c = 1.9, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
const bou = (t: number) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) { t -= 1.5 / d; return n * t * t + 0.75; } if (t < 2.5 / d) { t -= 2.25 / d; return n * t * t + 0.9375; } t -= 2.625 / d; return n * t * t + 0.984375; };
const ela = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -9 * t) * Math.sin((t * 9 - 0.75) * 2.0944) + 1);
const rnd = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const sin = (t: number, k = 1) => Math.sin(t * Math.PI * 2 * k), cos = (t: number, k = 1) => Math.cos(t * Math.PI * 2 * k);
const hit = (t: number, at: number, w: number) => (t < at ? 0 : Math.max(0, 1 - (t - at) / w)) ** 2;
const quick = (t: number, k = 4) => c1(t * k);

/** 인·아웃 */
export const IN_OUT: AnimDef[] = [
  { id: "fade", label: "페이드 인", out: "페이드 아웃", cat: "base", f: (t) => ({ o: t }) },
  { id: "grow", label: "확대", out: "작아지며 끝", cat: "base", f: (t) => ({ s: 0.55 + 0.45 * eo(t), o: quick(t, 2.5) }) },
  { id: "shrink", label: "축소", out: "커지며 끝", cat: "base", f: (t) => ({ s: 1.7 - 0.7 * eo(t), o: quick(t, 2.5) }) },
  { id: "pushl", label: "왼쪽에서", out: "왼쪽으로", cat: "base", f: (t) => ({ x: eo(t) - 1 }) },
  { id: "pushr", label: "오른쪽에서", out: "오른쪽으로", cat: "base", f: (t) => ({ x: 1 - eo(t) }) },
  { id: "pusht", label: "위에서", out: "위로", cat: "base", f: (t) => ({ y: eo(t) - 1 }) },
  { id: "pushb", label: "아래에서", out: "아래로", cat: "base", f: (t) => ({ y: 1 - eo(t) }) },
  { id: "pop", label: "튀어나오기", out: "쏙 들어가기", cat: "base", f: (t) => ({ s: Math.max(0.001, back(t)), o: quick(t, 6) }) },
  { id: "drop", label: "떨어져 통통", out: "튀어 올라가기", cat: "base", f: (t) => ({ y: bou(t) - 1 }) },
  { id: "spin", label: "돌며 들어오기", out: "돌며 나가기", cat: "base", f: (t) => ({ r: -220 * (1 - eo(t)), s: Math.max(0.02, eo(t)), o: quick(t) }) },
  { id: "turnl", label: "왼쪽으로 돌리기", cat: "base", f: (t) => { const k = 1 - eo(t); return { r: 75 * k, mir: 1, s: 1 + 0.25 * k, bx: 0.1 * k, by: 0.1 * k }; } },
  { id: "turnr", label: "오른쪽으로 돌리기", cat: "base", f: (t) => { const k = 1 - eo(t); return { r: -75 * k, mir: 1, s: 1 + 0.25 * k, bx: 0.1 * k, by: -0.1 * k }; } },
  { id: "blur", label: "흐림에서 또렷이", out: "흐려지며 끝", cat: "base", f: (t) => ({ gau: 0.06 * (1 - io(t)), o: quick(t, 3) }) },
  { id: "whipx", label: "옆으로 휙", cat: "base", f: (t) => { const k = 1 - eo(t); return { x: -1.6 * k, mir: 1, bx: 0.3 * k }; } },
  { id: "whipy", label: "아래로 휙", out: "위로 휙", cat: "base", f: (t) => { const k = 1 - eo(t); return { y: -1.6 * k, mir: 1, by: 0.3 * k }; } },
  { id: "squash", label: "눌렸다 펴기", out: "눌려 사라지기", cat: "base", f: (t) => ({ sx: 1 + 0.5 * (1 - eo(t)), sy: Math.max(0.01, ela(t)), o: quick(t, 5) }) },
  { id: "jelly", label: "탱탱", cat: "base", f: (t) => ({ s: Math.max(0.01, ela(t)), o: quick(t, 6) }) },
  { id: "hit", label: "충격 효과", cat: "base", f: (t) => { const k = 1 - t; return { s: 1 + 0.9 * (1 - quick(t, 3)) + 0.05, mir: 1, x: 0.03 * k * Math.sin(t * 55), y: 0.03 * k * Math.cos(t * 47), rad: 0.4 * (1 - quick(t, 3)), o: quick(t, 6) }; } },
  { id: "suck", label: "빨려 나오기", out: "빨려 들어가기", cat: "base", f: (t) => ({ swl: 4 * (1 - eo(t)), s: Math.max(0.02, eo(t)), o: quick(t, 5) }) },

  { id: "flash", label: "플래시", cat: "light", f: (t) => ({ fl: (1 - t) ** 1.5 }) },
  { id: "blink", label: "번쩍번쩍", cat: "light", f: (t) => ({ fl: t < 1 ? Math.max(hit(t, 0, 0.3), hit(t, 0.33, 0.25), 0.7 * hit(t, 0.62, 0.3)) : 0, o: quick(t, 8) }) },
  { id: "burst", label: "눈부신 등장", out: "눈부신 끝", cat: "light", f: (t) => { const k = 1 - eo(t); return { rad: 0.9 * k, fl: 0.85 * k, s: 1 + 0.3 * k }; } },
  { id: "dawn", label: "어둠에서", out: "어둠으로", cat: "light", f: (t) => ({ dk: 1 - io(t), sat: 0.6 * (1 - t) }) },
  { id: "goldwipe", label: "금빛 닦기", cat: "light", f: (t) => ({ w: [1, io(t), 0.02, 0], e: ["#FFC860", 1] }) },
  { id: "laser", label: "레이저 게이트", cat: "light", f: (t) => ({ w: [9, io(t), 0.01], e: ["#FF7A1A", 1.2] }) },
  { id: "scan", label: "푸른 스캔", cat: "light", f: (t) => ({ w: [1, io(t), 0.02, 90], e: ["#39A8FF", 1.2] }) },
  { id: "portal", label: "빛 포털", cat: "light", f: (t) => ({ w: [2, io(t), 0.02], e: ["#66E0FF", 1.3], s: 1.2 - 0.2 * t }) },
  { id: "burn", label: "불꽃 번짐", cat: "light", f: (t) => ({ w: [11, io(t), 0.05], e: ["#FF6A1A", 1.4] }) },
  { id: "neonheart", label: "네온 하트", cat: "light", f: (t) => ({ w: [3, io(t), 0.02], e: ["#FF3D9A", 1.3] }) },

  { id: "glitch", label: "글리치", cat: "glitch", f: (t) => ({ gl: 0.16 * (1 - t), rgb: 0.015 * (1 - t), o: quick(t, 8) }) },
  { id: "glitch2", label: "강한 글리치", cat: "glitch", f: (t) => ({ gl: 0.6 * (1 - t), rgb: 0.05 * (1 - t), inv: Math.floor(t * 12) % 4 === 1 && t < 0.7 ? 1 : 0, o: quick(t, 10) }) },
  { id: "rgb", label: "색 갈라짐", cat: "glitch", f: (t) => ({ rgb: 0.12 * (1 - eo(t)), o: quick(t, 4) }) },
  { id: "pixel", label: "픽셀", cat: "glitch", f: (t) => ({ pix: 0.14 * (1 - t) ** 2, o: quick(t, 6) }) },
  { id: "tv", label: "TV 켜짐", out: "TV 꺼짐", cat: "glitch", f: (t) => ({ sx: Math.max(0.02, c1(t * 2.6)), sy: t < 0.4 ? 0.012 : Math.max(0.012, eo((t - 0.4) / 0.6)), fl: 0.95 * (1 - c1((t - 0.35) / 0.65)) }) },
  { id: "noise", label: "노이즈 녹이기", cat: "glitch", f: (t) => ({ nz: 1 - t }) },
  { id: "wave", label: "물결", cat: "glitch", f: (t) => ({ wav: 0.09 * (1 - eo(t)), mir: 1, o: quick(t, 4) }) },
  { id: "nega", label: "네거티브", cat: "glitch", f: (t) => ({ inv: 1 - io(t), o: quick(t, 8) }) },
  { id: "slices", label: "조각 어긋남", cat: "glitch", f: (t) => ({ st: [9, 1, 1.1 * (1 - eo(t)), 0] }) },
  { id: "jit", label: "덜덜 떨기", cat: "glitch", f: (t) => { const n = Math.floor(t * 14), k = 1 - t; return { x: (rnd(n) - 0.5) * 0.14 * k, y: (rnd(n + 9) - 0.5) * 0.14 * k, r: (rnd(n + 5) - 0.5) * 14 * k, mir: 1, rgb: 0.02 * k, o: quick(t, 10) }; } },

  { id: "wipe", label: "닦기", cat: "mask", f: (t) => ({ w: [1, io(t), 0.01, 0] }) },
  { id: "wipediag", label: "대각선 닦기", cat: "mask", f: (t) => ({ w: [1, io(t), 0.01, 45] }) },
  { id: "circle", label: "동그라미", cat: "mask", f: (t) => ({ w: [2, io(t), 0.01] }) },
  { id: "heart", label: "하트", cat: "mask", f: (t) => ({ w: [3, io(t), 0.01] }) },
  { id: "star", label: "별", cat: "mask", f: (t) => ({ w: [4, io(t), 0.01] }) },
  { id: "dia", label: "마름모", cat: "mask", f: (t) => ({ w: [5, io(t), 0.01] }) },
  { id: "blinds", label: "블라인드", cat: "mask", f: (t) => ({ w: [6, io(t), 0.02] }) },
  { id: "clock", label: "시계", cat: "mask", f: (t) => ({ w: [7, io(t), 0.005] }) },
  { id: "openh", label: "가로로 열기", out: "가로로 닫기", cat: "mask", f: (t) => ({ w: [8, io(t), 0.01] }) },
  { id: "openv", label: "세로로 열기", out: "세로로 닫기", cat: "mask", f: (t) => ({ w: [9, io(t), 0.01] }) },
  { id: "tiles", label: "타일 채우기", out: "타일 지우기", cat: "mask", f: (t) => ({ w: [10, t, 0.12] }) },
  { id: "smoke", label: "연기", cat: "mask", f: (t) => ({ w: [11, io(t), 0.45] }) },
  { id: "tear", label: "찢기", cat: "mask", f: (t) => ({ w: [12, io(t), 0.005, 0], e: ["#FFFFFF", 0.8] }) },
  { id: "stairs", label: "계단", cat: "mask", f: (t) => ({ w: [13, t, 0.01] }) },
  { id: "halves", label: "반으로 모이기", out: "반으로 갈라지기", cat: "mask", f: (t) => ({ st: [2, 0, 0.5 * (1 - eo(t)), 1] }) },
  { id: "halvesv", label: "위아래로 모이기", out: "위아래로 갈라지기", cat: "mask", f: (t) => ({ st: [2, 1, 0.5 * (1 - eo(t)), 1] }) },

  { id: "flipy", label: "좌우로 뒤집기", cat: "3d", f: (t) => ({ ry: 180 * (1 - eo(t)), s: 0.6 + 0.4 * eo(t), o: quick(t, 5) }) },
  { id: "flipx", label: "위아래로 뒤집기", cat: "3d", f: (t) => ({ rx: 180 * (1 - eo(t)), s: 0.6 + 0.4 * eo(t), o: quick(t, 5) }) },
  { id: "doorl", label: "왼쪽 문 열기", out: "왼쪽 문 닫기", cat: "3d", f: (t) => ({ ry: 92 * (1 - eo(t)), px: -0.5 }) },
  { id: "doorr", label: "오른쪽 문 열기", out: "오른쪽 문 닫기", cat: "3d", f: (t) => ({ ry: -92 * (1 - eo(t)), px: 0.5 }) },
  { id: "stand", label: "눕혔다 세우기", out: "눕히기", cat: "3d", f: (t) => ({ rx: -92 * (1 - eo(t)), py: 0.5 }) },
  { id: "fly", label: "멀리서 날아오기", out: "멀리 날아가기", cat: "3d", f: (t) => { const k = 1 - eo(t); return { s: Math.max(0.02, 1 - 0.97 * k), rx: 50 * k, ry: -60 * k, r: 40 * k, o: quick(t, 5) }; } },
  { id: "roll3", label: "3D 회전", cat: "3d", f: (t) => { const k = 1 - eo(t); return { ry: 360 * k, s: 1 - 0.6 * k, o: quick(t, 5) }; } },
  { id: "card3", label: "카드 펼치기", out: "카드 접기", cat: "3d", f: (t) => { const k = 1 - back(t); return { ry: 70 * k, rx: 25 * k, s: 1 - 0.35 * Math.max(0, k), o: quick(t, 5) }; } },
];

/** 조합 — 클립이 나오는 내내 */
export const MIX: AnimDef[] = [
  { id: "wobble", label: "뒤뚱뒤뚱", cat: "base", f: (t) => ({ r: 5 * sin(t), mir: 1, s: 1.05 }) },
  { id: "pend1", label: "추 1", cat: "base", f: (t) => ({ r: 14 * sin(t), py: -0.5, mir: 1 }) },
  { id: "pend2", label: "추 2", cat: "base", f: (t) => ({ r: 30 * sin(t) * (1 - 0.3 * t), py: -0.5, mir: 1 }) },
  { id: "zoom1", label: "줌 1", cat: "base", f: (t) => { const k = Math.sin(Math.PI * t); return { s: 1 + 0.5 * k, rad: 0.25 * Math.abs(cos(t, 0.5)) * k, mir: 1 }; } },
  { id: "zoom2", label: "줌 2", cat: "base", f: (t) => { const k = hit(t, 0.02, 0.45) + hit(t, 0.5, 0.45); return { s: 1 + 0.4 * k, rad: 0.6 * k }; } },
  { id: "breathe", label: "숨쉬기", cat: "base", f: (t) => ({ s: 1.06 - 0.06 * cos(t) }) },
  { id: "rebound", label: "반동", cat: "base", f: (t) => ({ s: 1 + 0.28 * Math.exp(-5 * t) * Math.abs(Math.sin(t * 14)) }) },
  { id: "panl", label: "왼쪽 팬", cat: "base", f: (t) => ({ s: 1.35, x: -0.17 * cos(t, 0.5), mir: 1 }) },
  { id: "panr", label: "오른쪽 팬", cat: "base", f: (t) => ({ s: 1.35, x: 0.17 * cos(t, 0.5), mir: 1 }) },
  { id: "halfs", label: "이등 분할", cat: "base", f: (t) => ({ st: [2, 0, 0.35 * Math.sin(Math.PI * t) ** 2, 0], mir: 1 }) },
  { id: "thirds", label: "삼등 분할", cat: "base", f: (t) => ({ st: [3, 0, 1 - eo(c1(t * 1.6)), 0] }) },
  { id: "thirds2", label: "가로 삼등 분할", cat: "base", f: (t) => ({ st: [3, 1, 1 - eo(c1(t * 1.6)), 0] }) },
  { id: "grid2", label: "네 칸", cat: "base", f: (t) => ({ grid: t < 0.5 ? 2 : 1 }) },
  { id: "grid3", label: "아홉 칸", cat: "base", f: (t) => ({ grid: t < 0.3 ? 3 : t < 0.6 ? 2 : 1 }) },
  { id: "flashz", label: "플래시 확대", cat: "base", f: (t) => { const k = hit(t, 0, 0.35) + hit(t, 0.5, 0.35); return { s: 1 + 0.25 * k, fl: 0.7 * k }; } },
  { id: "rgbb", label: "색 갈라짐 박자", cat: "base", f: (t) => { const k = hit(t, 0, 0.3) + hit(t, 0.25, 0.25) + hit(t, 0.5, 0.4); return { rgb: 0.03 * k, s: 1 + 0.08 * k }; } },
  { id: "water", label: "워터 슬라이드", cat: "base", f: (t) => ({ wav: 0.03 * Math.sin(Math.PI * t), mir: 1, s: 1.04 }) },

  { id: "card1", label: "3D 카드 1", cat: "3d", f: (t) => ({ ry: 28 * sin(t), s: 0.82 }) },
  { id: "card2", label: "3D 카드 2", cat: "3d", f: (t) => ({ rx: 18 * cos(t), ry: 24 * sin(t), s: 0.8 }) },
  { id: "spin3", label: "빙글빙글", cat: "3d", f: (t) => ({ ry: 360 * io(t), s: 0.85 }) },
  { id: "spin3v", label: "빙글빙글 세로", cat: "3d", f: (t) => ({ rx: 360 * io(t), s: 0.85 }) },
  { id: "flip3", label: "반전", cat: "3d", f: (t) => ({ ry: 180 * (io(c1(t * 3)) + io(c1(t * 3 - 1.6))), s: 0.9 }) },
  { id: "coaster", label: "롤러코스터", cat: "3d", f: (t) => ({ rx: 30 * sin(t), ry: 30 * sin(t, 2), r: 12 * sin(t), s: 1.3, mir: 1 }) },
  { id: "tiltin", label: "안으로 기울기", cat: "3d", f: (t) => ({ rx: 32 * Math.sin(Math.PI * t), s: 1 + 0.15 * Math.sin(Math.PI * t), mir: 1 }) },
  { id: "tiltout", label: "밖으로 기울기", cat: "3d", f: (t) => ({ rx: -32 * Math.sin(Math.PI * t), s: 1 + 0.15 * Math.sin(Math.PI * t), mir: 1 }) },

  { id: "top1", label: "팽이 1", cat: "move", f: (t) => ({ r: 360 * io(t), mir: 1 }) },
  { id: "top2", label: "팽이 2", cat: "move", f: (t) => ({ r: 720 * io(t), s: 1 - 0.55 * Math.sin(Math.PI * t) }) },
  { id: "ship", label: "해적선", cat: "move", f: (t) => ({ r: 22 * sin(t), py: -0.9, mir: 1, s: 1.05 }) },
  { id: "yoyo", label: "요요", cat: "move", f: (t) => ({ y: 0.5 * Math.sin(Math.PI * t) ** 2, s: 1 - 0.35 * Math.sin(Math.PI * t) ** 2, mir: 1 }) },
  { id: "train", label: "기차", cat: "move", f: (t) => { const v = Math.sin(Math.PI * t); return { x: 2 * io(t), mir: 1, bx: 0.12 * v }; } },
  { id: "fall", label: "추락", cat: "move", f: (t) => { const v = Math.sin(Math.PI * t); return { y: 2 * io(t), mir: 1, by: 0.14 * v }; } },
  { id: "zoomrot", label: "줌 회전", cat: "move", f: (t) => { const v = Math.sin(Math.PI * t); return { r: 360 * io(t), s: 1 + 0.8 * v, mir: 1, rad: 0.15 * v }; } },
  { id: "shake", label: "흔들기", cat: "move", f: (t) => ({ x: 0.02 * sin(t, 7), y: 0.02 * sin(t, 5), s: 1.05, mir: 1 }) },
  { id: "bus", label: "덜컹덜컹", cat: "move", f: (t) => ({ y: 0.035 * Math.abs(sin(t, 2)), r: 1.6 * sin(t, 2), s: 1.06, mir: 1 }) },
  { id: "swirl", label: "소용돌이", cat: "move", f: (t) => ({ swl: 3 * Math.sin(Math.PI * t) ** 2, mir: 1 }) },
];
export const inOutOf = (id?: string) => IN_OUT.find((x) => x.id === id);
export const mixOf = (id?: string) => MIX.find((x) => x.id === id);
export const animHas = (a?: FxAnim | null) => Boolean(a && (inOutOf(a.in?.id) || inOutOf(a.out?.id) || mixOf(a.mix?.id)));
/** 인·아웃 걸리는 초 — 클립이 짧으면 줄인다 */
export function animDur(a: FxAnim, T: number) {
  let i = inOutOf(a.in?.id) ? Math.max(0.05, a.in!.d) : 0, o = inOutOf(a.out?.id) ? Math.max(0.05, a.out!.d) : 0;
  const k = i + o > T ? T / (i + o) : 1; i *= k; o *= k;
  return { i, o };
}
/** 그 시각의 그림 값 — 없으면 null (제자리) */
export function animPar(a: FxAnim | undefined | null, tau: number): Par | null {
  if (!a) return null;
  const m = mixOf(a.mix?.id);
  if (m) { const d = Math.max(0.2, a.mix!.d); return m.f((((tau % d) + d) % d) / d); }
  const T = a.T || 1e9, { i, o } = animDur(a, T);
  if (i > 0 && tau < i) return inOutOf(a.in!.id)!.f(c1(tau / i));
  if (o > 0 && tau > T - o) return inOutOf(a.out!.id)!.f(c1((T - tau) / o));
  return null;
}
/** 화면 → 원본 자리 (3×3, 세로줄부터). uv 0~1, y 는 아래로 */
export function animMat(p: Par, asp: number): Float32Array {
  const D = Math.PI / 180, rz = (p.r || 0) * D, rx = (p.rx || 0) * D, ry = (p.ry || 0) * D, sx = (p.s ?? 1) * (p.sx ?? 1), sy = (p.s ?? 1) * (p.sy ?? 1), F = 2.4 * Math.max(1, asp) * 0.7;
  const [cx, sX, cy, sY, cz, sZ] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
  // Rz · Rx · Ry — 평면(z=0)이라 앞 두 줄만
  const a = [cy, 0], b = [sX * sY, cx], c = [-cx * sY, sX];
  const R = [[cz * a[0] - sZ * b[0], cz * a[1] - sZ * b[1]], [sZ * a[0] + cz * b[0], sZ * a[1] + cz * b[1]], c];
  const qx = (p.px || 0) * asp, qy = p.py || 0;
  // 원본 가운데 좌표 (x·asp, y) → 중심을 빼고 크기·돌림·원근 → 중심을 더하고 옮김
  const m = [[R[0][0] * sx, R[0][1] * sy, 0], [R[1][0] * sx, R[1][1] * sy, 0], [(R[2][0] * sx) / F, (R[2][1] * sy) / F, 1]];
  for (const r of m) r[2] += -r[0] * qx - r[1] * qy;
  const tx = qx + (p.x || 0) * asp, ty = qy + (p.y || 0);
  for (let k = 0; k < 3; k++) { m[0][k] += tx * m[2][k]; m[1][k] += ty * m[2][k]; }
  // uv 좌표로 (앞뒤에 비율·가운데)
  const A = [[asp, 0, -asp / 2], [0, 1, -0.5], [0, 0, 1]], B = [[1 / asp, 0, 0.5], [0, 1, 0.5], [0, 0, 1]];
  const mul = (x: number[][], y: number[][]) => x.map((r) => [0, 1, 2].map((j) => r[0] * y[0][j] + r[1] * y[1][j] + r[2] * y[2][j]));
  const M = mul(B, mul(m, A));
  const [[a0, b0, c0], [d0, e0, f0], [g0, h0, i0]] = M;
  let det = a0 * (e0 * i0 - f0 * h0) - b0 * (d0 * i0 - f0 * g0) + c0 * (d0 * h0 - e0 * g0);
  if (Math.abs(det) < 1e-6) det = 1e-6;
  const I = [[e0 * i0 - f0 * h0, c0 * h0 - b0 * i0, b0 * f0 - c0 * e0], [f0 * g0 - d0 * i0, a0 * i0 - c0 * g0, c0 * d0 - a0 * f0], [d0 * h0 - e0 * g0, b0 * g0 - a0 * h0, a0 * e0 - b0 * d0]].map((r) => r.map((v) => v / det));
  return new Float32Array([I[0][0], I[1][0], I[2][0], I[0][1], I[1][1], I[2][1], I[0][2], I[1][2], I[2][2]]);
}
