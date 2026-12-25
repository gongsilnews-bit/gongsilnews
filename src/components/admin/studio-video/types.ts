// 영상 편집기 자료 모양 — 앱(studio-app/src/video/project.js)과 같다
import { webVideoBridge } from "./webBridge";

export type Ratio = "16:9" | "9:16" | "1:1" | "4:5" | "4:3";
export type Method = "text" | "video" | "longform" | "record" | "audio"; // audio = 오디오로 편집하기 (2026-10-20)
export type Fill = "cover" | "contain" | "blur";
// 사진 움직임 (브루처럼) — auto = 사진 클립 차례대로 줌인·좌→우·줌아웃·우→좌·위→아래 를 돌려 쓴다
export type Motion = "auto" | "none" | "zoomIn" | "zoomOut" | "leftRight" | "rightLeft" | "topBottom" | "bottomTop";
export type MotionPower = "low" | "mid" | "high";
// 사진 올리기·화면 글자 애니메이션 (브루처럼) — 등장·퇴장 / 강조 / 확대. auto = 레이어 차례대로 돌려 쓰기
export type AnimIn = "auto" | "fade" | "fly" | "zoom" | "pop" | "spin" | "flip" | "roll" | "drop" | "slideL" | "slideR" | "big" | "stretch" | "swing" | "jelly";
export type LayerAnim = {
  in?: AnimIn; out?: AnimIn; emph?: "pulse" | "shake" | "blink" | "float" | "sway" | "bounce" | "beat" | "wiggle"; grow?: "grow" | "shrink"; dur?: number /* 등장·퇴장 걸리는 초 (기본 0.5) */; durOut?: number /* 아웃만 따로 (있으면 dur 은 인만) */;
  // 효과음 — 나타날 때 (auto = 효과에 맞게, none = 없음, 그 밖 = 소리 이름 public/studio-sfx). 없으면 사진·글자는 자동, 자막은 없음
  sfx?: string; sfxVol?: number /* 0~1, 기본 0.6 */; sfxOut?: boolean /* 사라질 때도 */;
  // 단어별 (쇼츠식, 메인텍스트) — 말하는 때에 맞춰 한 단어씩 나타나기 · 지금 단어 강조 (2026-10-19 회의)
  wshow?: "word" | "line"; whl?: "color" | "big" | "both"; wcolor?: string /* 강조색, 기본 노랑 */; wgap?: number /* 직접 쓴 자막 — 줄(단어는 절반) 사이 초, 기본 0.6 */;
};

/**
 * 키프레임 (캡컷처럼, 2026-10-20 사장님) — 그 시각의 모습 한 장. 점과 점 사이는 저절로 채운다
 *  t: 시각 (레이어 = 나타난 때부터 초, 클립 화면 = 클립 처음부터 초)
 *  x·y: 가운데 자리 (화면 0~1) · s: 크기 배수 (1 = 원래 크기) · r: 회전 (도, 시계 방향 +) · o: 진하기 배수 (0~1)
 *  e: 다음 점까지 움직이는 방식 — 일정하게(linear) · 부드럽게(inout) · 천천히 시작(in) · 천천히 끝(out)
 */
/** 자르기 — 원본의 왼쪽·위·오른쪽·아래를 비율(0~1)로 잘라 낸다 (프리미어 효과 컨트롤 [자르기]) */
export type Crop = { l?: number; t?: number; r?: number; b?: number };
export type Ease = "linear" | "inout" | "in" | "out";
/** only — 이 점이 정하는 항목만 (캡컷처럼 항목마다 ◇, 2026-10-20). 없으면 모든 항목. 정하지 않은 항목 값은 무시한다 */
export type KfProp = "x" | "y" | "s" | "r" | "o";
export type Keyframe = { t: number; x: number; y: number; s: number; r: number; o: number; e?: Ease; only?: KfProp[] };
/**
 * 색 보정·필터 (캡컷 [필터]·[조정]) — 미리보기와 완성 영상이 같은 색 행렬 하나로 (timeline.adjMatrix)
 *  f: 필터 이름 · fi: 필터 세기 0~1 · b: 밝기 -1~1 · c: 대비 -1~1 · s: 채도 -1~1 · t: 색온도 -1(차갑게)~1(따뜻하게) · g: 색조 -1(초록)~1(보라)
 */
export type Adjust = { f?: string; fi?: number; b?: number; c?: number; s?: number; t?: number; g?: number };

export type Word = { w: string; s: number; e: number; del?: boolean; o?: [number, number] /* 상세 편집 전 처음 시각 (↺ 처음대로) */; v?: string /* AI 목소리 — 이 단어만 다른 목소리 (클립은 그대로, 소리 안에서 잇는다) */; fix?: boolean /* 프롬프터 대본으로 맞춤법을 고친 낱말 (밑줄) */ };

export type Asset = {
  id: string;
  path: string;
  edit?: string;
  url: string;
  thumb?: string;
  kind: "video" | "image" | "audio";
  name: string;
  duration: number;
  width: number;
  height: number;
  hasAudio?: boolean;
  source?: string;
  credit?: string;
  missing?: boolean;
  /** 처리한 사본 (손떨림 보정·노이즈 감소 …, 2026-12-25) — from = 원본 자료 id · set = 켠 것 */
  proc?: { from: string; set: import("./clipFx").ProcSet };
  /** 굽기 때만 — 색·투명을 나란히 담은 화면 (v 위아래 · h 양옆) */
  stack?: "v" | "h";
};

export type Clip = {
  // 화면 모양 (2026-12-23) — 동그라미·별·방사형 … · 테두리(1080 기준 px)·색·그림자. 앱 굽기용 가림 PNG 는 shapeBake (굽기 직전에 그린다)
  shape?: import("./shapes").ShapeId;
  shapeLine?: number;
  shapeColor?: string;
  shapeShadow?: boolean;
  shapeBake?: { dir: string; pad: number; w: number; h: number };
  /** 화면 효과 — 크로마 키·마스크·피부 보정·혼합·세로 배율 (clipFx.ts, 2026-12-25) */
  fx?: import("./clipFx").ClipFx;
  /** 굽기 때만 — 화면을 미리 그려 둔 클립의 원본 (소리용) */
  fxa?: { asset: string; s: number };
  /** 굽기 때만 — 이 토막(클립 안 a~b 초)은 미리 그려 둔 화면으로 */
  fxw?: { asset: string; a: number; b: number }[];
  /** 연결 해제 (2026-10-25, 프리미어처럼) — 타임라인에서 화면(V1)·소리(A1·A2)를 따로 고른다 */
  unlink?: boolean;
  /** 빈 공간 — 자석을 끄고 타임라인에서 지운 클립 자리 (검은 화면, 소리 없음, 길이 = hold). 2026-10-25 */
  gap?: boolean;
  /** 볼륨 키프레임 — 클립 처음부터 초(t) · 소리 크기 배수(g, 1 = 그대로). 있으면 volume 대신 이 선을 따라간다 (2026-10-25) */
  volKf?: VolKf[];
  /** 오디오 크로스페이드 — 앞 클립과의 경계에서 소리를 겹쳐 잇는 길이(초, 경계 앞뒤 반씩). 2026-10-25 */
  xfade?: number;
  id: string;
  type: "source" | "silence" | "voice";
  text: string;
  words?: Word[];
  src?: { asset: string; s: number; e: number };
  trans?: { type: string; a: number; b: number; sfx?: string /* 전환 효과음 (public/studio-sfx 이름) */ }; // 앞 클립에서 이 클립으로 넘어가는 화면전환 — 앞 클립 끝 a초 + 이 클립 시작 b초 (transitions.ts)
  cuts?: { s: number; e: number }[]; // 무음 줄이기로 건너뛰는 구간 (원본 시각) — 원래대로 하면 지운다
  // o: 소리 파일 안 시작 초 (클립을 나눠도 목소리를 다시 만들지 않고 같은 파일의 이 구간만 튼다, 2026-10-20) · duration = 이 구간 길이
  // ng: 뒤에 쉼(문장 사이 쉼)을 두지 않는다 — 나눈 앞 조각 (말이 뒤 조각으로 바로 이어진다)
  voice?: { file: string; url?: string; duration: number; id: string; text: string; o?: number; ng?: boolean; /** 소리 처리·음성 변조를 한 사본이면 원본 소리와 켠 것 */ proc?: { file: string; url?: string; set: import("./clipFx").ProcSet } } | null;
  voiceId?: string; // 클립만 다른 목소리
  speed?: number; // 클립만 다른 빠르기 (AI 목소리 클립: 목소리 빠르기 / 촬영 클립: 영상·소리 빠르기 0.5~2)
  /** 속도 곡선 — p = [원본 자리 0~1, 빠르기] · r = 나눈 클립이 쓰는 부분 (timeline.ts curveTab, 2026-12-25) */
  curve?: { id: string; p: [number, number][]; r?: [number, number] };
  pitch?: boolean; // 빠르기를 바꾸면 소리 높낮이도 같이 (캡컷 [오디오 음조 변경])
  slow?: "blend" | "flow"; // 부드러운 슬로우 모션 — 프레임 혼합 · 광학 흐름 (완성 영상)
  fadeIn?: number; // 소리가 점점 커지며 시작 (초)
  fadeOut?: number; // 소리가 점점 작아지며 끝 (초)
  pad?: number; // AI 목소리 클립 끝에 더 머무는 시간 (초) — 클립 길이를 늘릴 때
  visual?: { asset: string; s: number; e?: number /* 끝 (앞뒤 자르기) — 넘으면 끝 장면에서 멈춤 */ } | null; // 화면 자료 (글 클립 배경 · 촬영 클립 화면 바꾸기)
  blank?: boolean; // 빈칸으로 두기 — AI 채우기·자동 편집이 화면을 넣지 않는다. 촬영 클립이면 화면만 검게(opacity 0, 소리는 그대로) · 2026-10-21 사장님
  visualLead?: number; // 앞 클립 영상이 모자란 끝부분(초)을 이 클립 영상으로 앞당겨 채운다 — 컷편집처럼 앞 클립 끝에서 미리 시작 (visual.s = 이 클립 자기 부분 시작, 2026-10-21 사장님)
  visualCont?: boolean; // 앞 클립과 같은 화면 영상을 이어서 (시작점 = 앞 클립 시작 + 앞 클립 길이, 길이가 바뀌면 다시 맞춘다 · 2026-10-21 사장님)
  visualHold?: boolean; // 화면 영상이 클립보다 짧으면 마지막 장면에서 멈춤 (없으면 처음부터 반복) — AI 편집 화면 채우기 (2026-10-21)
  fillFrom?: "mine" | "stock" | "ai" | "reuse" | "vacancy"; // AI 편집 화면 채우기 — 어디서 온 화면인지 (화면 편집판 표시)
  // AI 편집 화면 편집판 — 클립마다 장면 설명(영어 프롬프트, 2026-10-21 사장님: 내 화면을 넣은 클립도 다 만들어 둔다)
  //  kind 자동·배경·인물·그래프 · style 이 클립만 다른 그림 스타일 (없으면 왼쪽) · media 사진/영상 (AI 영상은 나중에) · by 설명을 만든 스타일 · hand 회원이 직접 고침
  aiPic?: { prompt: string; kind?: "auto" | "background" | "character" | "graph"; style?: string; media?: "image" | "video"; by?: string; hand?: boolean; stale?: boolean /* 자동·배경·인물·그래프를 바꿈 — 그릴 때 다시 쓴다 */;
    motion?: string /* 동영상 프롬프트 — 사진을 어떻게 움직일지 (영어) */; motionId?: string /* 고른 움직임 견본 */ };
  hold?: number; // 목소리 없을 때 길이
  fitLen?: number; // 영상 위에 AI 목소리를 얹은 클립 — 이 길이(영상 구간)에 맞춘다 (목소리가 짧으면 끝에 머물기 pad)
  fill?: Fill;
  /** 메인 화면 잠금 — 미리보기에서 눌러도 안 잡힌다 (클립 목록에서 고르면 옮기기·크기는 된다, 2026-12-24 사장님: 고르기와 잠금을 나눔) */
  vlock?: boolean;
  box?: { x: number; y: number; w: number }; // 화면 직접 크기 — 가운데 자리(0~1)·폭(화면 폭 비율). 있으면 채우기 대신 이 자리에
  flipX?: boolean; // 화면 좌우 반전
  flipY?: boolean; // 화면 상하 반전
  rot?: number; // 화면 회전 (도, 시계 방향 +) — 미리보기 회전 손잡이·타임라인 [회전]
  opacity?: number; // 화면 진하기 0~1 (검은 바탕 위, 기본 1)
  kf?: Keyframe[]; // 화면 키프레임 — 있으면 자리·크기·회전·진하기가 시간에 따라 (사진 자동 움직임은 쉰다)
  card?: "end" | "intro" | "outro" | "pause"; // AI 편집이 넣은 칸 — 끝 화면(중개사무소 정보) · 인트로 · 아웃트로 · 중간 쉼 (2026-10-21). 다시 AI 편집하면 고쳐 쓴다
  adj?: Adjust; // 색 보정·필터
  lut?: string; // 굽기 때만 — 색 조정(fx.grade)을 옮긴 색표 파일(.cube)
  crop?: Crop; // 자르기 (프리미어 효과 컨트롤) — 원본 화면의 가장자리를 잘라 낸다 (잘린 곳은 아래가 보인다)
  subTrk?: boolean; // 메인텍스트 모션 추적 — subKf 의 자리가 따라가기로 만든 것
  subKf?: Keyframe[]; // 메인텍스트 키프레임 (클립 처음부터 초) — 자리·크기·회전·진하기
  motion?: Motion; // 사진 움직임 — 없으면 전체 설정(settings.motion, 기본 자동)
  motionPower?: MotionPower; // 움직임 크기 (기본 보통)
  muted?: boolean;
  volume?: number;
  visualVolume?: number; // 첨부한 화면 영상의 소리 (0~2, 없으면 0 = 무음) — 원본 메인 소리(말소리·AI 목소리)와 섞인다
  sub?: boolean;
  /** 녹화 때 이 클립 시간에 쓰던 뉴스 자막 디자인 (세팅마다 다른 띠·글자, 2026-12-24 사장님 "녹화는 여러가지 했는데 1가지만 나와") — 전체 적용으로 바꾸면 그 항목은 지운다 */
  newsRec?: { band?: string; nameBand?: string; looks?: Record<string, unknown>; rg?: Record<string, unknown> };
  subStyle?: Partial<SubtitleSettings>; // 이 클립만 따로 바꾼 메인텍스트 서식 (바꾼 항목만, 나머지는 전체 서식)
  lineStyle?: Record<string, Partial<SubtitleSettings>>; // 타임라인에서 고른 자막 한 줄(막대)만 따로 바꾼 서식 — 줄 번호(0부터)마다 (2026-12-24 캡컷식, 줄 나누기는 클립 서식대로)
  subCut?: { a: number; t: string }[]; // 타임라인에서 떼어 내거나 지운 자막 칸 — 그 칸 글(띄어쓰기 뺀 것)과 클립 글 안 자리. 나머지 칸은 제자리에 남는다 (2026-12-25)
  subText?: string; // 자막만 따로 쓴 글 (말소리·목소리는 그대로). 무음 클립에도 자막을 넣을 수 있다
  del?: boolean;
  hint?: { desc?: string; keywords?: string; kind?: string };
  /** 모션 자동 입히기 (2026-10-28) — 입힌 모션 틀·글자 · 입히기 전 화면 (빼기·다시 굽기) */
  mg?: { template: string; data: Record<string, unknown>; prev?: { asset: string; s: number; e?: number } | null };
};

/** 볼륨 키프레임 점 하나 */
export type VolKf = { t: number; g: number };
/** 그 시각 소리 배수 — 점 사이는 곧게 잇고, 처음 점 앞·마지막 점 뒤는 그 값 그대로 */
export function volAt(kf: VolKf[] | undefined, t: number, base = 1) {
  if (!kf?.length) return base;
  if (t <= kf[0].t) return kf[0].g;
  for (let i = 1; i < kf.length; i++) if (t <= kf[i].t) { const a = kf[i - 1], b = kf[i]; return a.g + ((b.g - a.g) * (t - a.t)) / Math.max(1e-6, b.t - a.t); }
  return kf[kf.length - 1].g;
}
export type Scene = { id: string; title?: string; clips: Clip[] };

/**
 * 애셋(레이어) — 브루처럼 "클립 몇 번부터 몇 번까지"에 붙는 음악·사진·화면 글자.
 * 범위를 클립으로 잡아서 단어를 지우거나 클립 길이가 바뀌어도 저절로 따라간다.
 */
export type LayerType = "music" | "image" | "text" | "sfx"; // sfx = 효과음 (그 클립·단어 시작에 한 번, 회의 3-29)
/** 영상 이어 깔기 묶음 — items: 영상 차례 (vs·ve = 쓸 구간), end: 영상을 다 써도 모자라면 loop(처음부터 다시) / stop(거기서 끝) */
export type Roll = { id: string; from: string; to: string; items: { asset: string; vs?: number; ve?: number }[]; end?: "loop" | "stop"; volume?: number };
export type Layer = {
  // 화면 모양 (2026-12-23) — 동그라미·별·방사형 … · 테두리(1080 기준 px)·색·그림자. 앱 굽기용 가림 PNG 는 shapeBake (굽기 직전에 그린다)
  shape?: import("./shapes").ShapeId;
  shapeLine?: number;
  shapeColor?: string;
  shapeShadow?: boolean;
  shapeBake?: { dir: string; pad: number; w: number; h: number };
  /** 화면 효과 — 크로마 키·마스크·피부 보정·혼합·세로 배율 (clipFx.ts, 2026-12-25) */
  fx?: import("./clipFx").ClipFx;
  id: string;
  type: LayerType;
  /** 영상 이어 깔기 묶음 id (Project.rolls) — 이 레이어는 묶음에서 저절로 만들어진다 (손으로 고치면 다음에 다시 만들어져 사라짐) */
  roll?: string;
  /** 템플릿 카메라 배치 — 자료를 얹은 구간의 얼굴 작은 화면 (이 클립 id, camLayout.ts layCam 이 저절로 만든다) */
  cam?: string;
  /** 녹화 카메라 — 레이어별 녹화에서 따로 찍은 얼굴 (camLayout.ts layRecCam 이 클립마다 깐다). 값 = 자리 기록 번호 (2026-12-24) */
  recCam?: number;
  /** 레이어별 녹화에서 온 것 — cam 얼굴 · head 제목 자막 · logo 로고 · txt 글 (녹화 창 층 순서대로 깔 때 쓴다) */
  recKey?: string;
  /** 녹화 레이어 — 메인 클립(원본 a)과 같은 시각을 재생 (원본 초 + o). 말을 지우면 같이 잘리고, 끌어 옮기면 보던 화면을 들고 간다 (프리미어처럼, 2026-12-24) */
  /** 굽기 때만 — 화면을 미리 그려 둔 레이어의 원본 (소리용) */
  fxa?: { asset: string; vs: number; sync?: { a: string; o: number } };
  sync?: { a: string; o: number; /** 보이는 때 — 이 레이어 영상의 초 (원본 초 + o) 구간들. 없으면 늘 */ show?: [number, number][] };
  /** [동기화]로 1번 트랙에 묶은 것 — 기준 클립을 자르면 같이 잘린다 (mates.ts, 2026-12-25) */
  mate?: boolean;
  /** 템플릿을 고를 때 넣은 제목 칸 — 템플릿을 바꾸거나 없애면 같이 빠진다 */
  camTitle?: boolean;
  /** 뉴스 자막 그림 (newsSub.ts 가 저절로 만든다 — 글·디자인 열쇠) */
  news?: string;
  /** 템플릿 배치가 자리를 맞춘 자료 (뉴스·좌우 반반 칸에 꽉 차게) — camOrig 는 맞추기 전 자리 (배치를 바꾸면 되돌린다) */
  camFit?: boolean;
  camOrig?: { x?: number; y?: number; w?: number; fit?: Layer["fit"]; crop?: Crop };
  /** 메인 영상 뒤로 (사진·그래픽만, 2026-12-24 사장님) — 클립 목록에서 화면 줄 위로 끌면 켜진다. 검은 바탕 위·메인 화면 아래에 그린다 (미리보기·웹 굽기·앱 굽기 같게) */
  under?: boolean;
  /** 앞당겨 채우기 조각 — 이 클립 id 의 visualLead 로 저절로 만들어진다 */
  lead?: string;
  from: string; // 시작 클립 id
  to: string; // 끝 클립 id
  // 단어 구간 (브루 [삽입]처럼) — 있으면 from 클립의 w0번째 단어부터 w1번째 단어를 말하는 동안만 나온다
  w0?: number;
  w1?: number;
  // 초 단위 구간 (타임라인에서 끌어 옮긴 것) — ts: from 클립 처음에서 몇 초 뒤에 나타나기, te: to 클립 처음에서 몇 초에 사라지기 (없으면 끝까지)
  //  클립에 붙어 있어서 앞 클립 글을 지우면 같이 움직인다 (회의 10-19 5장 3)
  ts?: number;
  te?: number;
  cutOf?: { clip: string; a: number; t: string }; // 메인텍스트에서 떼어 낸 글 — 돌아갈 자리 (Clip.subCut 과 같은 값)
  lut?: string; // 굽기 때만 — 색표 파일(.cube)
  trk?: boolean; // 모션 추적 — kf 의 자리(x·y)가 따라가기로 만든 것
  kf?: Keyframe[]; // 키프레임 — 있으면 자리·크기·회전·진하기가 시간에 따라 (t = 나타난 때부터 초)
  // 타임라인 트랙 (2026-10-20, 프리미어처럼) — 사진·스티커·글자·올린 영상 = V 트랙 번호(2부터, V1 = 메인), 음악·효과음 = A 트랙 번호(3부터, A1 = 메인 영상 소리, A2 = AI 목소리)
  //  겹치는 순서는 layers 배열 순서 그대로 (트랙을 옮기면 배열 순서도 맞춘다 — 텍스트 편집·굽기는 바뀐 것 없이 같은 결과)
  track?: number;
  crop?: Crop; // 자르기 (사진·스티커·올린 영상)
  vs?: number; // 올린 영상 — 영상 안 시작 초 (타임라인 V2 위, 화면 속 화면)
  muted?: boolean; // 올린 영상 소리 끄기
  volKf?: VolKf[]; // 볼륨 키프레임 — 레이어 처음부터 초 · 배수 (음악·효과음·올린 영상 소리, 2026-10-25)
  pair?: string; // 연결 해제한 올린 영상 ↔ 그 소리(음악 레이어) — 서로의 id. [연결]을 누르면 다시 하나로 (2026-10-25)
  name?: string;
  duck?: "off" | "low" | "mid" | "high"; // 음악 — 목소리 나올 때 저절로 줄이기 (off 만 끄기, 2026-11-02 사장님)
  duckVol?: number; // 음악 — 목소리 나올 때 음악 크기 (0~2, 없으면 음악 크기의 35%)
  // 음악
  file?: string;
  url?: string;
  volume?: number; // 0~1
  /** 소리 처리·음성 변조를 한 사본이면 원본과 켠 것 */
  proc?: { file: string; url?: string; set: import("./clipFx").ProcSet };
  fadeIn?: number; // 초
  fadeOut?: number; // 초
  offset?: number; // 음악·효과음 시작 지점 (초) — 소리 파일에서 이만큼 뒤부터
  loop?: boolean;
  // 사진
  asset?: string;
  sfx?: string; // 효과음 이름 (public/studio-sfx · studio-app/src/video/sfx 의 파일 이름)
  clicks?: number[]; // 누르는 소리 — 나온 때부터 이 초마다 큰 딸깍 (구독·좋아요 그래픽)
  sticker?: boolean; // [삽입] → 그래픽으로 넣은 것 (사진 레이어와 같이 그리고, 이름·아이콘만 "그래픽")
  /** 뉴스 소제목·이름표 (newsSub pieceImg) — 글·띠를 바꾸면 이것으로 다시 그린다 */
  nt?: import("./newsSub").NewsPiece;
  /** 뉴스를 글자·말풍선으로 바꿨을 때 — 써 둔 이름표 글 (다시 뉴스로 바꾸면 돌아온다) */
  ntName?: string;
  stk?: { style: string; text: string; icon?: string; color?: string; mo?: number }; // 스티커 모양 — 넣은 뒤 글자를 고치면 이것으로 다시 그린다
  /** 굽기 때만 (저장 안 함) — 클립마다 애니메이션 칸 그림: dir 폴더의 00000.png… , s0(클립 안 시작 초), x·y(왼쪽 위) */
  bake?: Record<string, { dir: string; s0: number; n: number; x: number; y: number }>;
  x?: number; // 가운데 위치 0~1
  y?: number;
  w?: number; // 화면 폭에 대한 비율 0~1
  rot?: number; // 회전 (도, 시계 방향 +) — 미리보기 회전 손잡이 (2026-10-19 사장님)
  opacity?: number; // 0~1
  off?: boolean; // 레이어 끄기 (보이기·듣기) — 설정은 그대로
  lock?: boolean; // 잠금 — 미리보기에서 안 잡힘 (미리보기 오른쪽 클릭 [잠그기], 2026-10-21 사장님)
  anim?: LayerAnim; // 사진·화면 글자 애니메이션
  fit?: "free" | "contain" | "cover"; // free(기본) = x·y·w 자리 / contain = 비율 유지하며 채우기 / cover = 잘라서 채우기
  flipX?: boolean;
  flipY?: boolean;
  // 화면 글자
  text?: string;
  pos?: "top" | "middle" | "bottom";
  size?: number; // 100 = 기본
  color?: string;
  font?: string; // 글꼴 이름 (src/lib/studio-video/fonts.ts)
  box?: boolean; // 글자 뒤 상자
  boxColor?: string;
  boxOpacity?: number; // 0~1
  // 화면 글자 모양 더 (메인텍스트와 같은 이름, 회의 3-28) — 없으면 예전대로 (테두리 4, 검정/흰색 자동)
  outline?: string;
  outlineWidth?: number;
  bold?: boolean;
  shadow?: number; // 그림자 거리 (글자 크기 비율)
  shadowColor?: string;
  glow?: string; // 빛 색 ("" = 없음)
  spacing?: number; // 자간 (글자 크기 비율)
  italic?: boolean;
  underline?: boolean;
  textCase?: "upper" | "lower" | "title";
  align?: "left" | "center" | "right";
  textAlpha?: number;
  outlineAlpha?: number;
  bgPad?: number;
  shadowAlpha?: number;
  glowSize?: number;
  glowAlpha?: number;
  // 예능 자막 모양 (텍스트에도, 2026-10-20) — 메인텍스트와 같은 이름
  outline2?: string;
  outline2Width?: number;
  gradTo?: string;
  gradType?: "linear" | "radial" | "reflect";
  gradAngle?: number;
  gradA?: number;
  gradB?: number;
  /** 말풍선 (bubbles.tsx, 2026-12-25) — 글자는 텍스트 그대로, 뒤에 모양만. bubbleWas = 넣기 전 글자 모양 ([없음]이면 돌아간다) */
  bubble?: string;
  bubbleWas?: import("./bubbles").BubbleWas;
  bub?: boolean; // 굽기 때만 — 글자 뒤에 끼운 말풍선 그림 (화면 밖까지, 폭 제한 없이)
  /** 스티커 칸에서 넣은 그림 (캡컷처럼 이미지·GIF, 2026-12-25) — 안의 글자를 고치는 칸이 없다 */
  pic?: boolean;
};

export type SubtitleSettings = {
  on: boolean; position: "top" | "middle-high" | "middle" | "middle-low" | "bottom"; /* middle-high = 중상단 (위에서 24%, 중하단과 짝) */ length: "long" | "short"; /** 한 화면 최대 줄 수 (1·2·3) — 있으면 length 대신 이것 (2026-10-19) */ maxLines?: 1 | 2 | 3; size: number; font: string; color: string; outline: string; outlineWidth: number; bg: boolean; bgColor?: string; bgOpacity?: number; bold: boolean;
  x?: number; y?: number; // 미리보기에서 끌어 옮긴 자리 (가운데 기준 0~1). 있으면 position 대신
  rot?: number; // 메인텍스트 회전 (도, 시계 방향 +) — 돌리면 x·y 자리로 바뀐다
  posAuto?: boolean; // 위치 자동 — 영상 비율에 맞춰 (세로 9:16·4:5 = 중하단, 나머지 = 하단). 비율을 바꾸면 따라간다
  wrap?: number; // 줄 너비 (1 = 기본, 0.3~1) — 한 줄 글자 수를 그만큼 줄인다
  spacing?: number; // 자간 — 글자 크기에 대한 비율 (-0.1~0.5, 0 = 기본)
  leading?: number; // 행간 — 줄 높이 = 글자 크기 × 이 값 (0.9~2.5, 없으면 1.25)
  italic?: boolean; // 기울임 (패턴 I)
  underline?: boolean; // 밑줄 (패턴 U)
  textCase?: "upper" | "lower" | "title"; // 대소문자 TT · tt · Tt (영어만)
  align?: "left" | "center" | "right"; // 정렬 (없으면 가운데)
  textAlpha?: number; // 글자 투명도 0~1 (0 = 진하게)
  outlineAlpha?: number; // 테두리 투명도 0~1 (0 = 진하게)
  bgPad?: number; // 상자 두께 (글자 둘레 여백 배수, 기본 1)
  shadowAlpha?: number; // 그림자 투명도 0~1 (0 = 진하게)
  glowSize?: number; // 빛 두께 (번지는 크기 배수, 기본 1)
  glowAlpha?: number; // 빛 투명도 0~1
  shadow?: number; // 그림자 거리 — 글자 크기에 대한 비율 (0 = 없음, 0.06 안팎) · 상자일 때는 안 씀
  shadowColor?: string;
  glow?: string; // 네온 빛 색 ("" = 없음) — 테두리를 그 색으로 번지게 (사전 설정 스타일, 2026-10-18)
  // 예능 자막 (2026-10-19 사장님) — 이중 테두리: 안쪽 테두리(outline) 바깥에 한 겹 더 · 그라데이션: 글자 위(color) → 아래(gradTo)
  outline2?: string; // 바깥 테두리 색
  outline2Width?: number; // 바깥 테두리 두께 (0 = 없음, 안쪽 테두리와 같은 단위)
  gradTo?: string; // 그라데이션 끝 색 ("" = 없음) — 시작 색은 글자 색(color)
  gradType?: "linear" | "radial" | "reflect"; // 모양 — 선형(기본) · 방사형 · 반사형 (포토샵처럼)
  gradAngle?: number; // 선형·반사형 각도 (CSS 와 같게 180 = 위→아래, 기본 180)
  gradA?: number; // 시작 투명도 0~1 (0 = 진하게)
  gradB?: number; // 끝 투명도 0~1
  bubble?: string; // 말풍선 (bubbles.tsx) — 화면 글자와 같은 이름
  bubbleWas?: import("./bubbles").BubbleWas;
  tag?: string; // 머리 딱지 — 자막 위 왼쪽에 붙는 작은 글 (NEWS·속보 등, "" = 없음, 2026-10-22)
  tagColor?: string; // 머리 딱지 바탕 색
  anim?: LayerAnim; // 메인텍스트 애니메이션 — 자막 한 줄(조각)마다 나타나고 사라질 때
};

export type Settings = {
  /** 음성 분석에 미리 알려 주는 말 — 사람·전문 용어 (쉼표로) */
  sttHint?: string;
  fill: Fill;
  subtitle: SubtitleSettings;
  /** 뉴스 자막 — 녹화와 같은 그림 자막 (newsSub.ts, 2026-12-23). 켜면 메인텍스트는 그림(news 레이어)으로 */
  news?: import("./newsSub").NewsSet;
  voice: { id: string; speed: number; volume: number; gap?: number /* 문장 사이 쉼 (초, 기본 0.4) */ };
  music: { on: boolean; mood?: string; file: string; url?: string; name: string; volume: number };
  sourceVolume: number;
  /** 사진 자동 움직임 — "none" 이면 끔 (클립에서 따로 고른 움직임은 그대로). 없으면 자동 */
  motion?: "auto" | "none";
  /** 레이어 켜고 끄기 (프리미어의 눈·스피커) — 클립마다 맞춘 값은 그대로 두고 이것만 켜고 끈다 */
  off?: { visual?: boolean; source?: boolean; voice?: boolean };
  /** 메인텍스트 잠금 — 미리보기에서 안 잡힘 (2026-10-21) */
  subLock?: boolean;
  /** 텍스트로 만들기 [AI가 다 꾸미기] — 편집 화면이 열리면 AI 편집(자막 스타일·효과·스티커)을 저절로 시작하고 지운다 */
  aiAuto?: boolean;
  /** 대본 쓰고 편집 [편집 요청 사항] — 편집 화면 AI 자동 편집이 이 요청으로 한 번 (영상 꾸미기에서 고른 것은 지킨다, 2026-10-22) */
  aiAutoReq?: { request: string; keepTrans: boolean };
  /** 대본 → [AI 이미지·영상으로 만들기] — 편집 화면이 열리면 AI 이미지·영상 제작 창을 바로 띄우고 지운다 (2026-10-31) */
  aiMake?: boolean;
};

/** 화면 배치 템플릿 — 칸은 화면 비율 0~1 (왼쪽 위 x·y, 폭 w, 높이 h) */
export type CamTplDef = {
  id: string;
  name: string;
  desc: string;
  /** 내 템플릿 — 만든 화면 비율 */
  ratio?: "16:9" | "9:16";
  mat?: { x: number; y: number; w: number; h: number };
  cam?: { x: number; y: number; w: number; h: number };
  circle?: { x: number; y: number; d: number; shape: import("./shapes").ShapeId; line: number; color: string; shadow: boolean };
};

export type Project = {
  v: number;
  id: string;
  name: string;
  file?: string; // .gss 파일 위치 (예전 폴더 방식이면 없음) — dir 은 보이지 않는 작업 폴더
  savedAt?: string; // 마지막으로 [저장]한 시각 (비면 한 번도 저장 안 한 새 프로젝트)
  method: Method;
  ratio: Ratio;
  vacancyId?: string;
  /** 영상 종류 — 대본 쓰고 편집하기에서 고른 갈래 (AI 편집 ① 처음 값, 2026-10-20) */
  kind?: "vacancy" | "news" | "topic";
  /** AI 편집 그림 스타일 [자동] — AI 가 대본을 읽고 고른 스타일 (모든 클립 같음, 2026-10-21) */
  aiStyle?: string;
  /** 이 영상 자료 — 대본 단계에서 모은 매물 사진·검증·지도·로드뷰·기사 캡쳐 (AI 편집 ② 에 저절로). 파일은 PC 원래 자리, 여기는 목록만 */
  materials?: LibItem[];
  /** 영상 이어 깔기 (컷편집처럼, 2026-10-21 사장님) — from~to 클립 구간에 영상을 시간 순서로 꽉 채워 깐다. 영상이 끝나는 순간 다음 영상 (클립 경계와 상관없이) */
  rolls?: Roll[];
  /** 오디오로 편집하기 — 편집 화면을 처음 열 때 받아쓰기(자동 자막)를 바로 시작한다 (한 번 하고 지운다) */
  autoSubOnOpen?: boolean;
  /** 편집 방식 — 프로젝트마다 하나로 끝까지 (2026-12-24 사장님). 텍스트 → 타임라인 한 번 넘기기만, 되돌아가기 없음 */
  editMode?: "text" | "timeline";
  /** 녹화할 때 프롬프터 대본 — 받아쓰기 뒤 "거의 같은 낱말"만 대본 글자로 고치는 데 쓰고 지운다 (scriptFix.ts) */
  recScript?: string;
  createdAt: string;
  updatedAt: string;
  settings: Settings;
  assets: Record<string, Asset>;
  /** 이 프로젝트 자료·폴더 (프리미어의 빈처럼, 2026-11-02 사장님) — PC 파일은 그대로, 여기는 목록만 */
  bins?: ProjBins;
  scenes: Scene[];
  layers?: Layer[];
  /** 불러온 LUT(.cube) — 조정 › LUT (grade.ts) */
  luts?: Record<string, { name: string; n: number; d: string }>;
  /** 템플릿 (camLayout.ts CAM_TPLS id) — 메인 클립 = 카메라, 자료를 얹으면 얼굴이 작은 화면으로 (2026-12-23) */
  camTpl?: string;
  /** 내 템플릿 (2026-12-24 사장님 "내가 템플릿을 고정할 수 있게") — 회원이 직접 정한 배치. camTpl 이 이 id 면 이것으로 깐다 */
  camTplDef?: CamTplDef;
  /** 레이어별 녹화 (2026-12-24 사장님: "녹화된 자막을 수정하지 못하니까") — 따로 찍은 카메라 파일과 녹화 중 카메라 자리 기록 */
  recCam?: RecCam;
  /** 레이어별 녹화 — 녹화 중 메인텍스트에 나온 글 (녹화 시작부터 초). 자동 자막 뒤 클립마다 자막 글로 */
  recCaps?: RecCap[];
  /** 레이어별 녹화 — 녹화 창 층 순서 (아래 → 위, scr·cam·sub·name·head·logo …). 뉴스 자막을 처음 놓을 자리 */
  recZ?: string[];
  /** 장면마다 바뀐 층 순서 (녹화 시간 초) — 카메라 원 장면은 얼굴이 자막 위 등 (2026-12-24) */
  recZT?: { t: number; z: string[] }[];
  /** 1 = 겹치는 순서를 layers 배열 순서 그대로 (뒤→앞, 스티커·사진·화면 글자 함께). 없으면 예전대로 사진 먼저·글자 위 (회의 3-26) */
  layerZ?: number;
  /** 타임라인 트랙 (2026-10-20, 프리미어처럼) — v: V 트랙 수(1 = 메인만), a: A 트랙 수(2 = 메인 소리·AI 목소리), 이름·잠금 (화면 결과와는 상관없음) */
  tl?: { v?: number; a?: number; /** [트랙 추가]로 만든 빈 트랙 번호 — 비어 있어도 보이게 (2026-12-24) */ extraV?: number[]; extraA?: number[]; names?: Record<string, string>; lock?: string[]; /** 트랙 높이 (px, 끌어서 바꾼 것만) — 2026-10-25 */ h?: Record<string, number> };
  dir: string;
  duration?: number;
  thumb?: string;
};

/** [AI 편집] 이 고를 수 있는 목록 — AI 는 이 안에서만 고른다 */
export type AiEditCatalog = { presets: { id: string; label: string }[]; ins: { id: string; label: string }[]; emphs: { id: string; label: string }[]; whl: { id: string; label: string }[]; stickers: { id: string; label: string }[]; sfx: { id: string; label: string }[]; examples: string[] };

/** 완성 영상 SNS 올리기 (2026-10-21) — text = 링크·출처·해시태그까지 붙인 최종 글 */
export type PostChannel = "youtube" | "instagram" | "threads" | "facebook";
export type PostDraft = {
  youtube: { title: string; description: string; hashtags: string[]; text: string };
  instagram: { caption: string; hashtags: string[]; text: string };
  /** 앱 0.1.15부터 (예전 앱이면 없음 → 페이스북은 유튜브 글, 스레드는 인스타 글) */
  facebook?: { text: string };
  threads?: { text: string; posts: string[] };
  tail: { url: string; hasListing: boolean };
};
/** 프로젝트 폴더 — folders: 폴더 목록 · of: 이 프로젝트에 넣은 내 자료 id → 폴더 id ("" = 폴더 없이) */
export type ProjBins = { folders: { id: string; name: string }[]; of: Record<string, string>; /** 프로젝트 안에서 바꾼 이름 (PC 파일 이름은 그대로) */ names?: Record<string, string> };
/** 녹화 중 카메라 자리 — t 초부터 (화면 0~1, Layer 와 같은 뜻) */
export type RecGeo = { t: number; hide?: boolean; x?: number; y?: number; w?: number; crop?: Crop; shape?: import("./shapes").ShapeId; shapeLine?: number; shapeColor?: string; flipX?: boolean; /** 큐시트 자료가 들어간 창 (scr·cam) — 그 창 바로 위 층 */ to?: string };
export type RecCam = { /** 카메라가 메인 클립 (소리 있는 카메라 파일, 2026-12-24) */ main?: boolean; asset: string; /** 바탕 녹화 파일 (메인 클립) */ base: string; geo: RecGeo[]; /** 회원이 옮기거나 키운 자리 — 자리 기록 번호마다 */ ov?: Record<string, Partial<Layer>>; /** 지운 카메라 레이어 id */ gone?: string[]; /** 얼굴이 메인텍스트(뉴스 자막) 위 — 녹화 창 [소스 선택] 순서 */ top?: boolean };
export type RecCap = { t: number; text: string };
/** 레이어별 녹화가 함께 넘기는 것 — 카메라 파일 · 자리 · 자막 · 이름표 */
/** 녹화 중 제목 자막·로고·글 그림 — t 초부터 (url "" = 안 보임), rect = 1920×1080 안 자리 */
export type RecGfx = { t: number; key: string; url: string; /** 제목 자막 — 편집기에서 글을 고칠 수 있게 텍스트로 (2026-12-24 사장님 "텍스트로 녹화해야지") */ head?: import("./newsGfx").HeadInfo; rect: [number, number, number, number] };
export type RecExtra = { /** 뉴스 자막 디자인이 바뀐 때 (녹화 시간) */ gst?: { t: number; g: Record<string, unknown> }[]; /** 스위처로 세팅을 바꾼 때·전환 (녹화 시간) */ sw?: { t: number; k: "cut" | "dissolve" | "push" | "wipe"; d: number; dir?: "l" | "r" | "u" | "d" }[]; cam?: LibItem; geo: RecGeo[]; caps: RecCap[]; name: boolean; camTop?: boolean; gfx?: RecGfx[]; z?: string[]; /** 장면마다 바뀐 층 순서 (녹화 시간, 아래 → 위) */ zt?: { t: number; z: string[] }[]; /** 모니터·큐시트 자료 — 따로 찍은 파일과 자리 (3단계) */ scr?: { item: LibItem; geo: RecGeo[] }; cue?: { item: LibItem; geo: RecGeo[] } };
export type LibItem = { id: string; path?: string; name: string; kind: "video" | "image" | "audio"; source: string; fav: boolean; /** 내 폴더 (이름표) */ tags?: string[]; addedAt?: number; credit?: string; duration: number; width: number; height: number; url: string; thumb: string; ready: boolean; /** 레이어별 녹화 (녹화 직후 한 번만) */ rec?: RecExtra };
/** 모션그래픽 틀 고르기 (2026-10-28) */
/** 인트로 글자 — 공실이 있으면 그 정보가 처음 값, 없으면 직접 (place 위 작은 글 · kind 큰 제목 · trade 딱지 · price 강조 · chips 꼬리표 · brand 사무소) */
export type MotionTexts = { place: string; kind: string; trade: string; price: string; chips: string[]; brand: string; /** 끝 화면 — 대표·등록번호·소재지 (표시광고) */ info?: string; phone?: string; /** QR 로 열 주소 */ link?: string };
export type MotionOpts = { template: string; vacancyId: string; ratio: Ratio; font?: string; bg?: string; accent?: string; texts?: MotionTexts };
export type LibTag = { id: string; name: string; count: number };
/** .gss 를 열 때 저장 안 한 고친 내용이 남아 있으면 — [이어서 열기 / 마지막 저장 상태로] 를 묻는다 */
export type Recover = { recover: true; file: string; name: string };
export const isRecover = (x: unknown): x is Recover => Boolean(x && (x as Recover).recover);
export type Folders = { projectDir: string; recordDir: string; exportDir: string; aiAudioDir?: string; defaults: { projectDir: string; recordDir: string; exportDir: string; aiAudioDir?: string } };
export type TrashItem = { id: string; name: string; from: string; at: string; deletedAt: string; thumb: string; ratio: Ratio; duration: number };
export type Recent = { dir: string; name: string; ratio: Ratio; method: Method; updatedAt: string; thumb: string; duration: number; /** 대본 쓰고 편집 작성 중 — 단계 (1 대본 작성 · 2 초안 꾸미기), 0 = 평소 프로젝트 */ draft?: number; /** 편집 방식 — 모르면(옛 것) 없음 */ edit?: "text" | "timeline" | "" };
export type StockItem = { id: string; kind: "image" | "video"; thumb: string; url: string; width: number; height: number; duration?: number; credit: string; source: string };

/** 위치 자동 — 세로(9:16·4:5)는 쇼츠·릴스 아래쪽 글·단추에 안 가리게 중하단, 나머지는 하단 */
export const autoSubPosition = (r?: string): "middle-low" | "bottom" => (r === "9:16" || r === "4:5" ? "middle-low" : "bottom");
export const RATIO_SIZE: Record<Ratio, [number, number]> = { "16:9": [1920, 1080], "9:16": [1080, 1920], "1:1": [1080, 1080], "4:5": [1080, 1350], "4:3": [1440, 1080] };
export const RATIO_LABEL: Record<Ratio, string> = { "16:9": "유튜브", "9:16": "쇼츠·릴스", "1:1": "정방형", "4:5": "인스타그램", "4:3": "클래식" };
/** 고르는 칸에 보이는 비율 — 4:3 클래식은 뺌 (2026-12-23 사장님: "클래식 빼줘"). 예전 4:3 프로젝트는 그대로 열린다 */
export const RATIO_PICK: Ratio[] = ["16:9", "9:16", "1:1", "4:5"];

/* 앱 통로 (preload gongsilStudio.video) */
export type VideoBridge = {
  lib: {
    list: (o?: { kind?: string; fav?: boolean; q?: string; source?: string }) => Promise<LibItem[]>;
    pick: (o?: { kinds?: "media" | "audio" | "any"; source?: "sfx" }) => Promise<(LibItem & { path?: string })[]>;
    /** PC 폴더째 불러오기 — 폴더 이름과 그 안의 사진·영상 (앱 0.1.18부터) */
    pickDir?: () => Promise<{ name: string; items: LibItem[] } | null>;
    /** 윈도우 클립보드 파일 붙여넣기 · 복사 */
    paste?: () => Promise<LibItem[]>;
    /** 영상에 쓰는 사진·영상을 목록에 되살리기 (PC 파일 경로, 2026-12-24) */
    restore?: (files: string[]) => Promise<LibItem[]>;
    copy?: (files: string[]) => Promise<boolean>;
    /** 다운로드 폴더에서 since(ms) 이후 받은 소리 파일 · 내 음악에 넣기 — 0.1.11부터 */
    downloadsAudio?: (since: number) => Promise<{ path: string; name: string; at: number; size: number }[]>;
    addDownloads?: (files: string[], source?: "sfx") => Promise<LibItem[]>;
    fav: (id: string, fav: boolean) => Promise<boolean>;
    /** 내 폴더 (이름표 — 원본 파일은 그대로, 2026-10-22) */
    tags?: () => Promise<LibTag[]>;
    tagAdd?: (name: string) => Promise<LibTag[]>;
    tagRename?: (id: string, name: string) => Promise<LibTag[]>;
    tagRemove?: (id: string) => Promise<LibTag[]>;
    tagSet?: (ids: string[], tag: string, on: boolean) => Promise<LibTag[]>;
    remove: (id: string) => Promise<void>;
    folders: () => Promise<string[]>;
    addFolder: () => Promise<string[]>;
    removeFolder: (dir: string) => Promise<string[]>;
    musicFolder: () => Promise<string>;
    /** AI 그림 모음 폴더 — 문서\공실스튜디오\08 AI생성물\AI이미지 (2026-10-23 번호 폴더) */
    aiFolder?: () => Promise<string>;
    /** 편집기에서 그린 그림(PNG data URL)을 프로젝트에 저장 — 스티커 (앱 0.1.10부터) */
    saveImage?: (dir: string, dataUrl: string, name: string) => Promise<LibItem>;
  };
  project: {
    create: (o: { method: Method; ratio: Ratio; name?: string; vacancyId?: string; folder?: string }) => Promise<Project>;
    /** 새 프로젝트 기본 폴더 (0.1.11부터) */
    defaultDir?: () => Promise<string>;
    open: (dir: string, choice?: "work" | "file") => Promise<Project | Recover>;
    openPick: () => Promise<Project | null>;
    /** 가져오기 — 캡컷 · 클로드(AI) 설계도 (0.1.15부터) */
    importList?: () => Promise<{ inboxDir: string; inbox: { file: string; name: string; kind: "capcut" | "gongsil"; at: number }[]; capcut: { dir: string; name: string; at: number; cover: string }[] }>;
    importAny?: (target: string) => Promise<{ project: Project; skipped: string[] }>;
    importPick?: () => Promise<string>;
    /** 끌어다 놓은 파일의 PC 경로 (2026-12-25) */
    filePath?: (f: File) => string;
    importOpenInbox?: () => Promise<string>;
    importGuide?: () => Promise<string>;
    importText?: (text: string) => Promise<{ project: Project; skipped: string[] }>;
    /** 모션그래픽 틀 굽기 — 공실 정보로 (0.1.15부터) */
    motionRender?: (o: MotionOpts & { dir: string; brand?: string }) => Promise<LibItem>;
    motionOptions?: (vacancyId: string) => Promise<{ templates: { id: string; label: string; desc: string; kind?: string }[]; fonts: { family: string; label: string }[]; photos: { file: string; url: string }[]; photo: string; texts?: MotionTexts }>;
    motionPreview?: (o: MotionOpts) => Promise<{ url: string }>;
    motionPickBg?: () => Promise<{ file: string; url: string; kind: string } | null>;
    motionScene?: (o: { template: string; data: Record<string, unknown>; ratio: Ratio; seconds: number; bg: string; bgStart: number; font?: string; accent?: string; dir: string }) => Promise<LibItem>;
    aiDesignVacancies?: () => Promise<{ id: string; no: string; title: string; photos: number }[]>;
    aiDesign?: (o: { request: string; vacancyId?: string; ratio?: string; seconds?: number }) => Promise<{ project: Project; skipped: string[] }>;
    save: (p: Project) => Promise<{ updatedAt: string; duration: number }>;
    // .gss 파일 (옛 앱에는 없음)
    flush?: (p: Project) => Promise<{ savedAt: string }>;
    discard?: (p: Project) => Promise<boolean>;
    setDirty?: (v: boolean, dir?: string, file?: string) => Promise<boolean>;
    backup?: (p: Project) => Promise<string>;
    backups?: (p: Project) => Promise<{ file: string; at: string; size: number }[]>;
    closeNow?: () => Promise<boolean>;
    onWantClose?: (fn: () => void) => () => void;
    convert?: (p: Project) => Promise<Project>;
    packageInfo?: (p: Project) => Promise<{ count: number; bytes: number; missing: string[] }>;
    makePackage?: (p: Project) => Promise<{ dir: string; file: string; count: number; bytes: number } | null>;
    relink?: (p: Project, assetId: string) => Promise<{ path: string; edit: string; missing: boolean; url: string } | null>;
    pendingFile?: () => Promise<string>;
    onOpenFile?: (fn: (file: string) => void) => () => void;
    saveAs?: (p: Project, name: string, parent?: string) => Promise<Project>; // 앱 0.1.4부터
    pickFolder?: (title: string, defaultPath?: string) => Promise<string | null>;
    recent: () => Promise<Recent[]>;
    // 저장 폴더 설정 — 비어 있으면 기본 폴더 (옛 앱에는 없음)
    folders?: () => Promise<Folders>;
    setFolders?: (patch: Partial<Omit<Folders, "defaults">>) => Promise<Folders>;
    rename?: (dir: string, name: string) => Promise<string>; // 이름만 바꾸기 (폴더는 그대로, 옛 앱에는 없음)
    // 휴지통 (옛 앱에는 없음)
    trash?: (dir: string) => Promise<string>; // 휴지통 항목 id (되돌리기용)
    trashList?: () => Promise<TrashItem[]>;
    restore?: (id: string) => Promise<string>;
    purge?: (id: string | "all") => Promise<number>;
    addAsset: (libId: string) => Promise<Asset>;
    exportText: (p: Project, kind: "srt" | "txt", outFile?: string) => Promise<string>;
    /** 프리미어·다빈치 XML — 고른 자리에 폴더(xml · srt · 자료)를 만든다. skipped = 옮기지 못한 것 (0.1.18부터) */
    exportXml?: (p: Project, outFile: string) => Promise<{ file: string; dir: string; srt: string; skipped: string[] }>;
  };
  /** 내 목소리 성우 — 앱 0.1.10부터 (없으면 앱을 새로 받아야 함) */
  sttWords?: { add: (pairs: { wrong: string; right: string; context?: string }[]) => Promise<number> }; // 받아쓰기 낱말장 (앱 0.1.10부터)
  myVoice?: {
    status: () => Promise<MyVoiceStatus>;
    install: () => Promise<MyVoiceStatus>;
    record: (bytes: ArrayBuffer, text: string) => Promise<MyVoiceStatus>;
    file: () => Promise<MyVoiceStatus | null>;
    sample: () => Promise<MyVoiceStatus>;
    remove: () => Promise<MyVoiceStatus>;
    update?: (patch: { name?: string; text?: string }) => Promise<MyVoiceStatus>;
    onProgress: (fn: (text: string, frac: number) => void) => () => void;
  };
  voiceJoin?: (dir: string, files: string[]) => Promise<{ file: string; url: string; duration: number }>; // 앱 0.1.8부터
  /** 타입캐스트 성우 — 회원 자기 키 (키는 이 PC 에만, 0.1.11부터) */
  typecast?: {
    status: () => Promise<{ has: boolean; masked: string; count: number; at: number }>;
    setKey: (k: string) => Promise<{ has: boolean; masked: string; count: number; at: number }>;
    clear: () => Promise<{ has: boolean; masked: string; count: number; at: number }>;
    voices: (refresh?: boolean) => Promise<TypecastVoice[]>;
  };
  /** 일레븐랩스 성우 — 회원 자기 키 (0.1.11부터). 성우 id 는 "el_…" */
  eleven?: {
    status: () => Promise<{ has: boolean; masked: string; count: number; at: number }>;
    setKey: (k: string) => Promise<{ has: boolean; masked: string; count: number; at: number }>;
    clear: () => Promise<{ has: boolean; masked: string; count: number; at: number }>;
    voices: (refresh?: boolean) => Promise<TypecastVoice[]>;
    /** 세부 설정 들어 보기 (2026-10-20) */
    sample?: (voiceId: string, emotion: string, text?: string) => Promise<string>;
    /** 보이스 라이브러리 인기 한국어 성우를 내 목록에 넣기 (2026-10-30) */
    addPopular?: (n?: number) => Promise<{ added: number; found: number; names: string[]; stop: string }>;
    /** 한국어 인기 순위 50 — mine: 내 목록에 있음 · found: 라이브러리에서 찾음 */
    ranked?: (refresh?: boolean) => Promise<{ rank: number; id: string; name: string; gender: string; age: string; preview: string; mine: boolean; found: boolean }[]>;
    addRanked?: (ids?: string[]) => Promise<{ added: number; todo: number; stop: string }>;
  };
  voice: (dir: string, text: string, voiceId: string, opts?: { fresh?: boolean; emotion?: string; prev?: string; next?: string; edit?: boolean }) => Promise<{ file: string; url: string; duration: number; id: string; text: string; words: Word[] }>;
  /** 성우 요청이 몰려 기다리는 중 — sec 0 = 다시 만드는 중 (2026-10-31). 끄는 함수를 돌려준다 */
  onVoiceWait?: (fn: (d: { who: string; sec: number }) => void) => () => void;
  transcribe: (p: Project, assetId: string) => Promise<{ clips: Clip[] }>;
  // 무음 줄이기 — 영상별 실제 말소리 구간 (PC에서, 옛 앱에는 없음)
  speech?: (p: Project, assetIds: string[]) => Promise<Record<string, { s: number; e: number }[]>>;
  // 상세 편집 — 원본 영상 소리 파형 (1초 rate 칸, data = 0~255 base64, 앱 0.1.8부터)
  peaks?: (p: Project, assetId: string) => Promise<{ rate: number; data: string }>;
  // "음·어" 같은 군말 자리 — 영상별 (PC에서)
  fillers?: (p: Project, assetIds: string[]) => Promise<Record<string, { s: number; e: number }[]>>;
  // [동기화] — b 의 0초가 a 의 몇 초인지 (자료 id 또는 소리 레이어 id). 같은 소리가 아니면 null
  soundSync?: (p: Project, a: string, b: string) => Promise<{ offset: number } | null>;
  // 자막 시각 맞추기 — 글은 그대로, 단어 시각만 실제 말소리에 (무료, 옛 앱에는 없음)
  realign?: (p: Project, items: { id: string; asset: string; s: number; e: number; text: string }[]) => Promise<{ id: string; words: Word[] }[]>;
  // 자동 자막 — 지금 클립은 그대로, 글만 채우기 (옛 앱에는 없음)
  transcribeClips?: (p: Project, targets: { id: string; asset: string; s: number; e: number }[]) => Promise<{ id: string; text: string; words: Word[]; sents?: { text: string; s: number; e: number; words: Word[] }[] }[]>;
  split?: (p: Project, assetId: string) => Promise<{ clips: Clip[] }>; // 받아쓰기 없이 말소리 구간으로만 (무료, 앱 0.1.4부터)
  ai: {
    script: (o: { topic?: string; style?: string; request?: string; chars?: number; vacancy?: unknown; source?: string; /** 이번 대본만 쓸 AI (계정/API 키) */ ai?: { provider: string; mode: "account" | "api" } | null }) => Promise<{ title?: string; scenes: { title: string; lines: { text: string; desc: string; keywords: string; kind: string }[] }[] }>;
    scenes: (lines: string[], opts?: { ai?: unknown }) => Promise<{ desc: string; keywords: string; kind: string }[]>;
    shorts: (clips: Clip[], o: { count: number; maxSec: number; request?: string }) => Promise<{ title: string; start: number; end: number; reason: string }[]>;
    /** 대본 + 내 영상 → 문장마다 장면 (v: 자료 번호, -1 = 없음 · t: 시작 초). 앱 0.1.10부터 */
    footage?: (lines: string[], items: { path: string; kind: string; duration: number }[], opts?: { ai?: unknown; /** 화면 구성(검색어)까지 한 번에 (2026-10-28) */ hints?: boolean }) => Promise<{ v: number; t: number; hint?: { desc: string; keywords: string; kind: string } }[]>;
    /** [AI 편집] 글 AI 의 편집 계획 — 앱 0.1.10부터 */
    edit?: (lines: string[], items: { path: string; kind: string; duration: number }[], opts: { aiMax: number; moods: string[]; screen?: boolean; ratio?: string; catalog?: AiEditCatalog; kind?: string; request?: string; locked?: number[]; stock?: boolean; graphics?: string; sfx?: string; ai?: { provider: string; mode: string } | null; packs?: { id: string; label: string; desc: string }[] }) => Promise<{
      music: string;
      clips: { act: "keep" | "foot" | "ai" | "stock" | "same"; v?: number; t?: number; desc?: string; keywords?: string; title?: string; emph?: boolean; trans?: boolean; sticker?: { text: string; style: string }; sfx?: string }[];
      /** 영상 전체 자막 모양 (catalog 를 보냈을 때) — 0.1.11부터 */
      look?: { preset: string; in: string; out: string; emph: string; wshow: string; whl: string; wcolor: string; lines: number } | null;
      pack?: string; // [자동] 스타일 팩 — AI 가 고른 것
    }>;
    /** opts.ratio — 영상 비율로 그리기 (0.1.11부터) */
    image: (dir: string, prompt: string, opts?: { ratio?: string; files?: string[] /* 참고 사진 (캐릭터 시트) */; ai?: unknown /* 쓸 AI */ }) => Promise<LibItem>;
    /** AI 영상 — 회원 Gemini API 키 (Gemini Omni Flash). image: 첫 장면 그림 파일 (앱 0.1.12부터) */
    video?: (dir: string, prompt: string, opts?: { ratio?: string; image?: string }) => Promise<LibItem>;
    /** AI 음악 — 회원 Gemini API 키 (Lyria, 2026-12-25) */
    music?: (prompt: string, opts?: { seconds?: number; vocal?: boolean }) => Promise<LibItem>;
    /** 클립별 AI 그림 — 클립 글 → 영어 장면 설명 (0.1.11부터) */
    imagePrompts?: (lines: string[], opts: { kinds?: string[]; style?: string; character?: string; modify?: { current: string; request: string }; ai?: unknown }) => Promise<string[]>;
    /** 이미지 + 동영상(움직임) 프롬프트 한 번에 (앱 0.1.12부터) */
    clipPrompts?: (lines: string[], opts: { kinds?: string[]; style?: string; character?: string; extra?: string; ai?: unknown; styles?: { id: string; label: string; desc?: string; character?: string }[] }) => Promise<{ image: string; motion: string }[] | { style: string; clips: { image: string; motion: string }[] }>;
    /** [씬 정리] 클립 글 → 씬 나누기 (from = 시작 클립 번호, 1부터) — 앱 0.1.10부터 */
    group?: (lines: string[]) => Promise<{ title: string; from: number }[]>;
  };
  vacancy: (id: string) => Promise<{ vacancy: { title?: string; fields?: { label: string; value: string }[] }; photos: LibItem[]; /** 공실열람 검증·지도·로드뷰 화면 */ shots?: LibItem[] }>;
  /** 기사·보도자료 화면 캡쳐 — head: 제목 부분 1장, full: 제목부터 몇 장 (2026-10-20) */
  capturePage?: (url: string, opts: { mode: "head" | "full"; title?: string; credit?: string; max?: number; /** 첫 장은 제목부터 (0.1.18부터) */ withTitle?: boolean }) => Promise<LibItem[]>;
  /** 웹 — 주소 사진을 자료로 (뉴스칼럼 사진·화면) */
  photosFrom?: (list: { url: string; name?: string }[]) => Promise<LibItem[]>;
  stock: {
    search: (q: string, type: "photo" | "video" | "drone", orientation: string, page?: number) => Promise<{ success: boolean; items?: StockItem[]; error?: string; needKey?: boolean }>;
    get: (dir: string, item: StockItem) => Promise<LibItem>;
  };
  musicGet: (dir: string, rel: string) => Promise<{ file: string; url: string }>;
  musicUse: (dir: string, libId: string) => Promise<{ file: string; url: string; name: string }>;
  /** 내 효과음 → 프로젝트 assets/sfx 로 복사 (앱 0.1.11부터) */
  sfxUse?: (dir: string, libId: string) => Promise<{ file: string; url: string; name: string }>;
  fonts: { ensure: (family: string) => Promise<{ family: string; url: string }> };
  render: (p: Project, o?: { scope?: string; sceneId?: string; clipIds?: string[]; height?: number; outFile?: string }) => Promise<{ file: string; seconds: number; took: number; encoder: string; url?: string }>;
  /** 이 앱이 완성 영상에 그릴 수 있는 것 — "kf"(키프레임·화면 회전·진하기·초 단위 구간), "adj"(색 보정·필터). 2026-10-20 키프레임 들어간 앱부터 */
  features?: string[];
  /** 애니메이션 칸 그림 저장 (투명 PNG data URL 들) → 폴더 경로. 앱 0.1.10부터 */
  /** 화면 효과를 그려 둔 파일 저장 · 영상 처리 (앱, 2026-12-25) */
  fxSave?: (dir: string, name: string, buf: ArrayBuffer) => Promise<string>;
  proc?: (dir: string, o: { asset: { path: string; edit?: string }; set: import("./clipFx").ProcSet; mask?: ArrayBuffer }) => Promise<{ path: string; url: string; duration: number; width: number; height: number; hasAudio: boolean }>;
  procCancel?: () => Promise<void>;
  onProc?: (cb: (f: number) => void) => () => void;
  animFrames?: (dir: string, key: string, start: number, urls: string[]) => Promise<string>;
  renderCancel: (id: string) => Promise<void>;
  /** [내보내기] 저장할 곳 고르기 — 취소하면 null (0.1.11부터) */
  exportPick?: (p: Project, kind: "mp4" | "mp3" | "wav" | "srt" | "txt" | "xml") => Promise<string | null>;
  /** 대본을 .txt 로 저장 (저장 창) — 고른 파일 경로, 취소면 null */
  saveText?: (name: string, text: string) => Promise<string | null>;
  /** 목소리만 파일로 — 문장마다 AI 목소리를 만들어 쉼을 두고 이어 mp3·wav 하나 (프로젝트 없이, 2026-10-20) */
  voiceSave?: (texts: string[], voiceId: string, opts: { kind: "mp3" | "wav"; outFile: string; speed?: number; gap?: number; emotion?: string; noOverwrite?: boolean; /** 이미 만든 문장 목소리 — 다시 만들지 않고 잇기만 */ files?: string[]; /** 미리 듣기 — 처음 세 문장, 임시 파일 (url 로 돌려줌) */ preview?: boolean }) => Promise<{ file: string; seconds: number; url?: string }>;
  /** 예전 앱(0.1.9 이하)은 파일 경로(string)만, 범위(opts)도 무시 */
  exportAudio: (p: Project, kind: "mp3" | "wav", o?: { scope?: string; sceneId?: string; clipIds?: string[]; outFile?: string }) => Promise<string | { file: string; seconds: number; took: number }>;
  snapshot: (p: Project, file: string, at: number) => Promise<string>;
  /** 플레이어 화면 색 (오실로스코프) — 창 안 자리(px)를 찍어 작은 BGRA 로 (2026-12-25) */
  previewShot?: (r: { x: number; y: number; width: number; height: number }) => Promise<{ data: Uint8Array; w: number; h: number } | null>;
  /** 스틸 프레임 — 그 자리를 scale 배로 또렷하게 (PNG data URL) · 저장 폴더 · 저장 */
  stillShot?: (r: { x: number; y: number; width: number; height: number }, scale: number) => Promise<string>;
  stillDir?: () => Promise<string>;
  stillSave?: (o: { dir: string; name: string; dataUrl: string; add: boolean }) => Promise<{ file: string; item: LibItem | null }>;
  record: {
    sources: () => Promise<{ id: string; name: string; thumb: string }[]>;
    choose: (id: string) => Promise<boolean>;
    start: (name: string, opt?: { dir?: string; fileName?: string }) => Promise<string>;
    // 저장할 곳 (옛 앱에는 없음)
    defaultDir?: () => Promise<string>;
    pickDir?: (cur?: string) => Promise<string>;
    chunk: (token: string, buf: ArrayBuffer) => Promise<boolean>;
    stop: (token: string) => Promise<LibItem>;
    // 녹화 중 작게 하기 (옛 앱에는 없음)
    live?: (on: boolean, startedAt?: number, opt?: { console?: boolean }) => Promise<boolean>;
    // 녹화 조정실 창 (앱 0.1.8부터) — drag-start·drag(dx, dy)·opacity(0.3~1)·min·max(→ 크게인지)·show
    console?: (act: "drag-start" | "drag" | "opacity" | "min" | "max" | "show" | "big" | "place", a?: number, b?: number, c?: number, d?: number, e?: number) => Promise<boolean>;
    // 녹화 중 앱 창을 내렸다·올렸다 — 작은 녹화 창(카톡 크기)을 띄우고 닫으려고 (앱 0.1.8부터)
    onMinimized?: (fn: () => void) => () => void;
    onRestored?: (fn: () => void) => () => void;
    tiny?: () => Promise<boolean>; // [더 작게 하기] — 얇은 막대 (앱 0.1.8부터)
    onTinyExpand?: (fn: () => void) => () => void; // 얇은 막대 [크게 보기] → 작은 창
    minimize?: () => Promise<boolean>;
    onMiniStop?: (fn: () => void) => () => void;
    // 프롬프터 — 녹화하는 모니터 위쪽 대본 창, 녹화에 안 찍힘 (앱 0.1.8부터)
    prompterOpen?: (o: { text: string; cps: number; size: number; opacity: number; mine: { cps: number; size: number } | null; startAt: number; rehearse?: boolean }) => Promise<boolean>;
    prompterClose?: () => Promise<boolean>;
    prompterShow?: () => Promise<boolean>;
    // 판서(F9) · 마우스 강조 — 녹화하는 모니터 위 투명 판 (2026-10-24)
    ink?: (act: "prefs" | "set-prefs" | "try" | "toggle" | "state", arg?: Partial<InkPrefs>) => Promise<any>;
    onPrompterClosed?: (fn: () => void) => () => void;
    onPrompterPrefs?: (fn: (o: { cps: number; size: number; opacity?: number; mine: { cps: number; size: number } | null }) => void) => () => void;
    /** 프롬프터가 지금 읽는 줄 — line: 빈 줄 뺀 몇 번째 줄, f: 그 줄을 읽은 정도 0~1 (앱 0.1.18~) */
    onPrompterPos?: (fn: (o: { line: number; f: number; end?: boolean }) => void) => () => void;
    prompterGoto?: (line: number) => void;
  };
  showFile: (file: string) => Promise<void>;
  /** 완성 영상 SNS 올리기 — 반자동 (앱 0.1.11부터) · [게시]는 회원이 */
  post?: {
    draft: (o: { title: string; lines: string[]; vacancyId?: string; saleKind?: string; ratio: string; seconds: number; /** 이미 올린 채널 — 그 채널 글은 후속 글로 (2026-10-28) */ posted?: string[]; /** 문체 (SNS_TONES id, 내 영상 홍보 2026-10-29) */ tone?: string }) => Promise<PostDraft>;
    thumbs: (o: { file: string; title: string; duration: number }) => Promise<{ at: number; plain: { file: string; url: string }; title: { file: string; url: string } | null }[]>;
    fill: (o: { channel: PostChannel; file: string; title: string; text: string; visibility?: "public" | "unlisted" | "private"; thumb?: string; /** 영상의 공실(또는 칼럼) — 게시한 주소를 홍보현황에 */ vacancyId?: string; /** 내 기사 번호 — 기사 홍보현황에 */ articleNo?: string; /** 스레드 — 이어 쓰는 글 */ posts?: string[] }) => Promise<{ ok: boolean; partial?: string; thumb?: string; vis?: string }>;
    login: (ch: PostChannel) => Promise<boolean>;
    finishLogin: () => Promise<void>;
    open: (ch: PostChannel, what?: "verify") => Promise<boolean>;
    /** 내 영상 홍보 — 올린 게시물 주소 (이 PC, 앱 0.1.17부터) { "<영상 파일 소문자>": { youtube: url, … } } */
    urls?: () => Promise<Record<string, Partial<Record<PostChannel, string>>>>;
    setUrl?: (file: string, ch: PostChannel, url: string) => Promise<boolean>;
    /** [링크체크] — 유튜브 지운 영상은 연결을 풀고 돌려준다 */
    check?: (file: string) => Promise<{ removed: PostChannel[]; urls: Partial<Record<PostChannel, string>> }>;
  };
  openSettings?: (what: "camera" | "microphone") => Promise<void>; // 윈도우 설정 화면 (옛 앱에는 없음)
  openDeviceSettings?: (what: "camera" | "microphone") => Promise<void>; // 윈도우 장치 설정 — 밝기·쓸 장치·입력 크기 (앱 0.1.8부터)
  openPath: (p: string) => Promise<string>;
  onProgress: (fn: (text: string, frac?: number) => void) => () => void;
  /** x — 방금 만든 클립 영상 (진행 창에서 바로 틀기, 2026-10-22) */
  onRender: (fn: (text: string, frac: number, jobId?: string, x?: { clip?: string; i?: number; n?: number; dur?: number }) => void) => () => void;
};

/** 웹 동영상studio — 동영상studio 화면이 열려 있는 동안만 웹 통로를 쓴다 (다른 메뉴는 지금처럼 "앱인가"로 판단, 2026-11-05) */
let webVideoOn = false;
export const setWebVideo = (on: boolean) => { webVideoOn = on; };
export const appVideoBridge = (): VideoBridge | null =>
  typeof window === "undefined" ? null : ((window as unknown as { gongsilStudio?: { video?: VideoBridge } }).gongsilStudio?.video) || null;
export const videoBridge = (): VideoBridge | null => {
  if (typeof window === "undefined") return null;
  return appVideoBridge() || (webVideoOn ? webVideoBridge() : null);
};

export const uid = () => Math.random().toString(36).slice(2, 10);
/** 기본 파일 이름 앞 — 년월일 8자리 (20261021, 2026-10-21 사장님: 연도 2026 을 온전하게) */
export const ymd = (d = new Date()) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
/** 기본 파일 이름 — "20261021 제목" (파일 이름에 못 쓰는 글자는 빼고, 제목은 30자까지) */
export const datedName = (title?: string, d?: Date) => `${ymd(d)} ${String(title || "").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 30) || "무제"}`;
export const errText = (e: unknown) => {
  const m = String(e instanceof Error ? e.message : e);
  // 앱 본체가 영상 기능보다 먼저 켜졌거나(옛 버전) — 화면만 새것이라 통로가 없다
  if (/No handler registered for 'video:/.test(m)) return "앱을 다시 켜 주세요. (앱을 껐다 켜면 새 영상 기능이 연결돼요. 계속 이러면 앱을 최신 버전으로 업데이트해 주세요.)";
  // 스튜디오 크롬(AI 웹 창)이 닫혔을 때 — 사람이 보기 어려운 영어 대신 (2026-10-21)
  if (/Target page, context or browser has been closed|Target closed|browser has been closed|Browser closed/i.test(m)) return "AI 크롬 창이 닫혀 있었어요 — 다시 눌러 주세요. 계속 이러면 [AI 설정]에서 AI를 다시 연결해 주세요.";
  return m.replace(/^Error invoking remote method '[^']+': (Error: )?/, "");
};
/** AI 덮개에서 [중지]를 눌렀다 (앱 ai-busy "중지했어요") — 여러 장 만드는 돌기는 여기서 멈춘다 */
export const isStopped = (e: unknown) => /중지했어요/.test(errText(e));
export const fmtTime = (t: number, cs = true) => {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return cs ? `${String(m).padStart(2, "0")}:${s.toFixed(2).padStart(5, "0")}` : `${String(m).padStart(2, "0")}:${String(Math.floor(s)).padStart(2, "0")}`;
};

/** "#RRGGBB" + 진하기 → CSS rgba (글자 뒤 상자) */
export const rgba = (hex: string | undefined, a: number) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || "#000000");
  const n = parseInt(m ? m[1] : "000000", 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.max(0, Math.min(1, a))})`;
};

/** 오른쪽 자료 칸에서 끌어 놓기 — dataTransfer 종류 이름 */
export const DRAG_MEDIA = "application/x-gsv-media";
/** 끄는 중인 자료의 길이·이름·그림 — 끄는 동안에는 dataTransfer 를 읽을 수 없어서 (타임라인이 그 길이만큼 자리를 그린다, 2026-10-25) */
export const mediaDrag = { len: 0, name: "", thumb: "", /** 소리 파일 — 소리 줄에만 놓인다 (2026-12-25) */ audio: false };
/** 끌 때 브라우저가 띄우는 큰 그림 대신 — 아무것도 안 보이게 (타임라인 자리 표시로 보여 준다) */
export function blankDragImage(e: { dataTransfer: DataTransfer }) {
  if (typeof document === "undefined") return;
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  e.dataTransfer.setDragImage(c, 0, 0);
}
/** 끄는 동안 마우스를 따라오는 작은 그림 — 캡컷처럼 (2026-12-24 사장님 "이미지 드레그하면 드레그 가능하게").
 *  썸네일(이미 불러온 img)을 작게 복사해 띄운다. 여러 개면 개수 딱지. 그림이 없으면 아무것도 안 띄운다 */
export function thumbDragImage(e: { dataTransfer: DataTransfer; currentTarget: EventTarget }, count = 1) {
  if (typeof document === "undefined") return;
  const img = (e.currentTarget as HTMLElement).querySelector?.("img") as HTMLImageElement | null;
  if (!img || !img.complete || !img.naturalWidth) return blankDragImage(e);
  const W = 112, H = 70;
  const box = document.createElement("div");
  box.style.cssText = `position:fixed;left:-1000px;top:-1000px;width:${W}px;height:${H}px;border-radius:6px;overflow:hidden;border:2px solid #14b8c9;background:#000;box-shadow:0 4px 14px rgba(0,0,0,.5)`;
  const im = document.createElement("img");
  im.src = img.currentSrc || img.src;
  im.style.cssText = "width:100%;height:100%;object-fit:cover;display:block";
  box.appendChild(im);
  if (count > 1) {
    const b = document.createElement("span");
    b.textContent = String(count);
    b.style.cssText = "position:absolute;right:4px;top:4px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#14b8c9;color:#fff;font:700 12px sans-serif;display:flex;align-items:center;justify-content:center;box-sizing:border-box";
    box.appendChild(b);
  }
  document.body.appendChild(box);
  e.dataTransfer.setDragImage(box, W / 2, H / 2);
  setTimeout(() => box.remove(), 0);
}
/** 스티커·템플릿 칸에서 끌어 놓기 (2026-10-20 사장님) — 놓는 순간 그림을 그려 넣는다 (make 는 끌기 시작할 때 칸이 채워 둔다) */
export const DRAG_STICKER = "application/x-gsv-sticker";
export type StickerDrop = { item: LibItem; o: { anim?: LayerAnim; w: number; y?: number; spec?: { style: string; text: string; icon?: string; color?: string }; /** 스티커 칸에서 (안의 글을 안 고침) */ pic?: boolean } };
export const stickerDrag: { make: null | (() => Promise<StickerDrop>); /** 글자·말풍선·뉴스 — 그림을 만들지 않고 넣기만 (dragAdd.tsx) */ put?: null | (() => void) } = { make: null };

/** 내 목소리 성우 상태 (앱) */
export type MyVoiceStatus = { engine: boolean; installing: boolean; voice: boolean; registeredAt: string; sampleUrl: string; readText: string; name?: string; text?: string; refUrl?: string };

/** 타입캐스트 성우 (앱이 회원 키로 받아 온 목록) */
export type TypecastVoice = { id: string; name: string; gender: string; age: string; useCases: string[]; preview: string; emotions: string[]; type: string; korean?: boolean };

/** 판서 · 마우스 강조 설정 (앱이 PC 에 기억) */
export type InkPrefs = { enabled: boolean; halo: boolean; haloColor: string; haloSize: number; big: boolean; scale: number };
