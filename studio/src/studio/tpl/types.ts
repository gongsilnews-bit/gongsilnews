/**
 * 틀형 영상 (2026-12-19 사장님 회의) — 우리가 만든 틀 + 공실 정보·사진 → PC 에서 MP4.
 * 녹화형(대본→큐시트→녹화)과 달리 대본·녹화가 없다.
 *
 * 틀 하나 = 완성된 영상 한 편 (여는 장면 ~ 끝 연락처까지 그 틀 모양으로). 조각을 섞지 않는다 (2026-12-19 사장님).
 * 틀은 계속 늘어난다 → 하나 = 파일 하나(body/), tpl/index.ts 목록에 한 줄.
 * 인트로·로고는 나중에 따로 만드는 다른 종류의 틀 (intro/ · logo/ 에 만들어 둔 것은 그때 씀).
 */

/** 공실 정보 — 없는 칸은 비워 두고 영상에서도 그 줄을 뺀다 (지어 넣지 않음). 면적은 ㎡만 */
export type ListingData = {
  title?: string; // 영상 제목 (예: "논현동 역세권 원룸")
  deal?: string; // 매매 · 전세 · 월세 · 단기
  price?: string; // 회원이 쓴 그대로 (예: "1,000 / 65")
  address?: string; // 동까지 (예: "서울 강남구 논현동")
  area?: string; // 전용면적 ㎡ 숫자
  floor?: string; // 예: "3층 / 5층"
  rooms?: string; // 방 수
  baths?: string; // 욕실 수
  desc?: string; // 짧은 소개 (두세 줄)
  office?: string; // 중개사무소 이름
  phone?: string; // 연락처
  logo?: number; // 로고 그림 (프로젝트 자료 번호) — 로고·아웃트로가 쓴다
  order?: number[]; // 사진 순서 (자료 번호) — 첫 사진이 표지
  vacancyId?: string; // [내 공실 불러오기]로 가져온 공실 (2026-12-19)
};

/** 장면 — 표지 · 매물 정보 · 사진 · 가격(사진 모음) · 끝(연락처) */
export type BodyKind = "cover" | "info" | "photo" | "gallery" | "end";
/** 나중에 따로 만드는 인트로·로고 영상 */
export type PartKind = "intro" | "logo" | "outro";
/** 장면 하나 — media 는 프로젝트 자료 번호(사진) */
export type TplScene = { id: string; kind: BodyKind; media?: number; media2?: number; head?: string; line?: string; sec?: number }; // media2 — 한 장면에 두 번째 사진 (가운데쯤 바뀜)

/** 사진 또는 동영상 (2026-12-19 사장님 "동영상도 넣게") — 동영상은 그 장면 동안 재생된 모습으로 그린다 */
export type Media = HTMLImageElement | HTMLVideoElement;
export type MediaMap = Map<number, Media>;

/** 그릴 때 받는 것 */
export type DrawCtx = {
  data: ListingData;
  img: (slot?: number) => Media | null; // 사진·동영상 (없으면 null)
  accent: string; // 틀의 대표 색
  index: number; // 몇 번째 장면 (0부터)
  total: number;
  photoNo: number; // 사진 장면이면 몇 번째 사진 (1부터)
  photoTotal: number;
  firstPhoto: number | undefined; // 첫 사진 (끝 장면 바탕 등)
  photos: number[]; // 장면에 쓰인 사진 전부 (순서대로) — 사진 모음 장면이 쓴다
};

type Base = {
  id: string;
  name: string; // 회원이 보는 이름
  desc: string;
  /** t초(0~dur) 모습. 같은 t 면 늘 같은 그림 (미리보기·MP4 가 같게) */
  draw: (g: CanvasRenderingContext2D, s: TplScene, t: number, dur: number, c: DrawCtx) => void;
};
/** 덧씌우는 효과 영상 — 검은 바탕 영상을 "screen" 으로 겹쳐 빛만 남긴다. alpha 는 장면·시각마다 세기 (0이면 안 보임) */
export type Fx = { src: string; alpha: (s: TplScene, t: number, dur: number) => number };
/** 틀 — 영상 한 편의 모든 장면을 그린다 */
export type BodyTpl = Base & { group: "listing"; accent: string; sec: Record<BodyKind, number>; /** 두 번째 사진이 있는 장면에 더하는 초 */ sec2?: number; fx?: Fx[] };
/** 인트로 · 로고 (나중에 따로 만드는 종류) */
export type Part = Base & { kind: PartKind; sec: number };

export const W = 1920, H = 1080, FPS = 30, FADE = 0.5;
