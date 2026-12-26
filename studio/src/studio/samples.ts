/**
 * 템플릿보기 — 하이퍼프레임스 공식 틀 모음(hyperframes.heygen.com/catalog)에서 고른 것, 종류별 번호
 *  (2026-12-22 사장님 "MD지침서 위에 샘플보기", "종류별로 샘플을 넘버링해서 모으는 거야", "100개 정도", "200개 정도")
 *  번호(1-2 처럼)로 대화에서 "숫자는 1-2 로" 하고 부른다. 새 것은 종류 칸 끝에 붙여 번호가 바뀌지 않게.
 *  HTML·CSS 원본은 studio/templates/hf (번호별로 정리, INDEX.md) — 여기에 우리 글꼴·색을 입혀 고쳐 쓴다.
 *  21~39 는 1~19번 전부를 같은 뜻으로 세련되게 다시 그린 새 판 256개 (2026-12-26, 새 번호 = 옛 번호 + 20 · 20번 스타일 기준). 옛 번호는 지우거나 바꾸지 않는다.
 *  16~19 는 우리가 그린 부동산 모션그래픽 50개 (2026-12-26) — 원본 templates/re/src/*.mjs, 고친 뒤 node scripts/re-build.mjs (화면·목록) · node scripts/re-build.mjs video (견본 영상)
 */
import RE from "./reSamples.json";

/** re = 우리 부동산 모션그래픽: use 언제 쓰는지 · prompt 어느 AI 에나 붙여 넣는 한국어 프롬프트 */
export type Sample = { no: string; name: string; type: "block" | "component" | "re"; ko: string; use?: string; prompt?: string; promptColor?: string; dur?: number };
/** 카드에 멈춰 보일 시각 — 우리 것은 다 나온 끝 장면 */
export const sampleStill = (s: Sample) => (s.dur ? s.dur - 0.3 : 1);
export type SampleGroup = { no: number; title: string; items: Sample[] };
type Row = [string, "b" | "c", string];

const G = (no: number, title: string, list: Row[]): SampleGroup => ({
  no, title, items: list.map(([name, t, ko], i) => ({ no: `${no}-${i + 1}`, name, type: t === "b" ? "block" : "component", ko })),
});

export const SAMPLES: SampleGroup[] = [
  G(1, "숫자 카운팅", [
    ["count-up", "c", "숫자가 올라가다 탁 멈춤"], ["number-wheel", "c", "숫자가 슬롯처럼 돌아감"], ["apple-money-count", "b", "돈 액수가 올라감"], ["split-flap-board", "b", "공항 전광판처럼 넘어감"],
    ["number-pop-in", "c", "숫자가 한 자씩 톡 튀어나옴"], ["slot-machine-roll", "c", "슬롯머신 릴처럼 굴러감"], ["mk-progress-stat", "b", "큰 숫자 + 진행 막대가 참"], ["conic-progress-ring", "c", "원형 링이 차오르며 숫자"],
    ["mk-usage-arc", "c", "가는 원형 게이지 + 퍼센트"], ["star-rating-fill", "c", "별점이 차오름"], ["ticker-takeover", "c", "글자가 돌다 한 단어에 딱 멈춤"],
  ]),
  G(2, "그래프", [
    ["bar-chart-race", "b", "막대 순위 경주"], ["mk-line-graph", "b", "꺾은선이 그려짐"], ["data-chart", "b", "막대+꺾은선 함께"], ["animated-bar-chart", "c", "작은 막대 카드"],
    ["chart-story", "c", "그래프가 순서대로 쌓이며 설명"], ["decline-chart", "c", "숫자가 떨어지는 하락 그래프"],
  ]),
  G(3, "비교", [
    ["comparison-split", "c", "화면 둘로 나눠 비교(VS)"], ["before-after-wipe", "c", "전·후 가르는 선이 움직임"], ["split-tilt-cards", "c", "두 카드가 책처럼 펼쳐 비교"], ["grade-split-reveal", "c", "같은 사진 전·후 선 긋기"],
    ["focus-swap", "c", "두 카드 중 하나로 눈길 옮기기"],
  ]),
  G(4, "지도", [
    ["nyc-paris-flight", "b", "지도 위 비행 경로"], ["world-map", "b", "세계 지도 나라별 색칠"], ["us-map", "b", "미국 지도 주별 색칠"], ["us-map-bubble", "b", "도시별 크기 동그라미"],
    ["us-map-flow", "b", "도시 사이 연결 곡선"], ["north-korea-locked-down", "b", "지도 확대 + 빨간 동그라미 표시"], ["spain-map", "b", "나라 지도 지역별 색칠"], ["us-map-hex", "b", "육각형 칸 지도"],
  ]),
  G(5, "줌 전환", [
    ["zoom-through-transition", "c", "한 점으로 파고드는 줌 스루"], ["cinematic-zoom", "b", "영화 같은 줌인"], ["parallax-zoom", "c", "가운데 카드가 커지며 화면 채움"], ["parallax-unzoom", "c", "꽉 찬 화면이 줄어들며 빠짐(줌아웃)"],
    ["camera-dolly-zoom", "b", "현기증 줌(돌리 줌)"], ["push-in", "c", "천천히 밀고 들어가기"], ["pull-back-reveal", "c", "숫자 클로즈업에서 뒤로 빠지며 전체"], ["yt-camera-move", "c", "줌·밀기·기울이기 카메라"], ["scroll-camera-story", "c", "긴 화면을 카메라가 훑어 내려감"], ["pan-stations", "c", "옆으로 카메라가 이동하며 항목 소개"], ["camera-rig-depth-stack", "c", "카드 더미 사이를 3D 카메라가 이동"],
  ]),
  G(6, "전환", [
    ["whip-pan", "b", "휙 넘기기"], ["flash-through-white", "b", "흰 번쩍임 전환"], ["whip-pan-cut", "c", "옆으로 휙 날아가는 컷"], ["match-cut", "c", "동그라미로 이어지는 매치컷"],
    ["text-match-cut", "c", "글자가 다른 글자로 이어지는 컷"], ["iris-reveal", "c", "동그랗게 열리는 전환"], ["curtain-reveal", "c", "무대 커튼이 열림"], ["torn-paper-rip", "c", "종이 찢으며 넘어감"],
    ["hw-scribble-transition", "b", "낙서로 덮으며 넘어감"], ["transitions-3d", "b", "3D 뒤집기 전환 모음"], ["transitions-push", "b", "밀어내기 전환 모음"], ["transitions-light", "b", "빛·번쩍임 전환 모음"], ["directional-wipe", "c", "한쪽으로 밀어내기"], ["chromatic-aberration-wipe", "c", "RGB 갈라지며 밀기"], ["grid-pixelate-wipe", "c", "네모 칸으로 부서지며 넘어감"], ["mk-clone-wall-transition", "b", "글자 벽이 덮으며 넘어감"], ["ridged-burn", "b", "불타듯 번지며 넘어감"], ["swirl-vortex", "b", "소용돌이 전환"], ["transitions-destruction", "b", "부서지는 전환 모음"], ["beat-freeze-cut", "b", "박자에 멈췄다 컷"], ["transitions-cover", "b", "덮고 걷는 전환 모음"], ["transitions-grid", "b", "칸 나누기 전환 모음"], ["transitions-mechanical", "b", "셔터·조리개 전환 모음"], ["transitions-radial", "b", "원형으로 쓸어 넘기기 모음"], ["transitions-scale", "b", "커지고 작아지는 전환 모음"], ["transitions-distortion", "b", "일그러지는 전환 모음"], ["chromatic-radial-split", "b", "가운데서 RGB로 갈라짐"], ["cross-warp-morph", "b", "휘어지며 섞이는 전환"], ["halftone-dissolve", "c", "망점으로 번지며 넘어감"], ["type-match-cut", "c", "제목이 갈라지며 다음 화면"], ["ink-bleed-reveal", "c", "잉크가 번지며 열림"],
  ]),
  G(7, "화려한 효과", [
    ["light-leak", "b", "빛 번짐"], ["glitch", "b", "화면 찢김"], ["rgb-glitch-text", "c", "글자 RGB 찢김"], ["camera-shake", "c", "화면 흔들림"], ["confetti", "c", "반짝이 터짐"],
    ["beat-accent", "c", "쿵 하는 순간 번쩍+튕김"], ["editorial-flash-overlay", "b", "카메라 플래시 터짐"], ["organic-light-leak-overlay", "b", "필름 빛 번짐 덮개"], ["shimmer-sweep", "c", "금속 광택이 훑고 지나감"],
    ["gloss-sweep", "c", "카드가 쾅 + 광택"], ["vfx-anamorphic-flare", "b", "가로로 긴 렌즈 플레어"], ["spring-pop", "c", "딱지가 튕기며 등장"], ["grain-overlay", "c", "필름 입자 질감"], ["yt-screen-warp", "c", "주사선·화면 휘어짐"], ["light-sweep-pass", "c", "조명이 화면을 쓸고 지나감"], ["echo-trail", "c", "움직임에 잔상 여러 개"], ["freeze-frame-dressing", "b", "정지 화면에 종이·테이프 꾸밈"], ["svg-mask-reveal", "c", "글자 모양 구멍으로 영상 보임"], ["vfx-shatter", "b", "화면이 유리처럼 깨짐"], ["vfx-portal", "b", "포털이 열리는 효과"], ["logo-outro", "b", "로고가 조립되며 빛남(끝 화면)"],
  ]),
  G(8, "큰 글자", [
    ["headline-slam", "c", "큰 제목이 쾅"], ["char-slam-explode", "c", "글자가 쾅 박히고 터짐"], ["caption-kinetic-slam", "c", "한 단어씩 화면 가득 쾅"], ["logo-sting", "c", "이름이 쾅 + 원형 충격파"],
    ["weight-wave", "b", "글자 굵기가 파도치듯"], ["kinetic-center-build", "c", "단어가 밀고 들어와 문장 완성"], ["glass-shard-title", "b", "유리 조각이 모여 제목"], ["canopy-part-title", "b", "나뭇잎이 걷히며 제목"],
    ["matrix-decode", "c", "글자가 뒤섞이다 풀림"], ["scramble-reveal", "c", "해커처럼 글자가 돌다 고정"], ["particle-text-dissolve", "c", "입자가 모여 글자가 됨"], ["wireframe-portal-title", "b", "포털이 열리며 제목 등장"], ["extruded-logo", "b", "3D 글자가 한 자씩 세워짐"], ["texture-mask-text", "c", "글자 속에 질감 무늬"], ["typewriter", "c", "타자기처럼 한 자씩"], ["top-down-letters", "c", "글자가 계단처럼 위에서 내려옴"], ["staggered-fade-up", "c", "단어가 하나씩 올라옴"], ["line-by-line-slide", "c", "줄마다 옆에서 밀려 들어옴"], ["per-word-rise", "c", "단어가 차례로 솟아오름"], ["variable-axis-type", "c", "한 단어만 굵게 변신"], ["morph-text", "c", "단어가 녹듯이 다른 단어로"], ["colorama-wipe", "c", "색 번짐 띠로 제목 열림"], ["scan-band", "c", "사선 띠가 훑으며 글자 드러남"], ["text-shimmer", "c", "제목에 광택 한 번"], ["kinetic-type-swap", "c", "문장 속 한 단어만 바뀜"], ["shutter-slam", "c", "한 단어가 셔터처럼 쾅"], ["logo-brand-close", "c", "이름이 한 자씩 떨어져 완성"], ["cta-close", "c", "마지막 한마디 크게(구독·문의)"],
  ]),
  G(9, "강조", [
    ["marker-highlight", "c", "형광펜 칠하기"], ["inline-highlight", "c", "글자 뒤 형광 띠"], ["hw-callout-circle", "c", "손으로 그린 동그라미"], ["hw-arrow", "c", "손으로 그린 화살표"],
    ["hw-underline", "c", "손으로 그은 밑줄·취소선"], ["vox-annotate", "c", "문장 속 단어에 펜 표시(복스 스타일)"], ["yt-circle-pointer", "c", "동그라미 표시 + 카운트다운"], ["outline-draw", "c", "테두리가 그려지며 강조"],
    ["strikethrough-replace", "c", "줄 긋고 새 글자로 바꾸기"], ["mk-callout-highlight", "b", "문장 속 단어가 차례로 강조"], ["hw-box-label", "c", "손으로 그린 네모 표시"], ["yt-feather-highlight", "c", "한 곳만 밝게 비추기"], ["tracing-beam", "c", "빛나는 선이 따라가며 가리킴"], ["svg-stroke-trace", "c", "선이 그려지며 모양 완성"], ["radial-surround", "c", "가운데 대상 둘레로 꼬리표가 모임"],
  ]),
  G(10, "이름 자막", [
    ["lt-bold-block", "b", "굵은 이름 자막"], ["lower-third-bild", "b", "뉴스식 이름 자막"], ["lt-color-block", "b", "색 상자가 튕기며 들어옴"], ["lt-mask-reveal", "b", "띠가 지나가며 이름이 열림"],
    ["lt-kicker-name", "b", "작은 꼬리표 + 큰 이름"], ["lt-stack-bars", "b", "두 줄 막대 이름 자막"], ["lt-neon-border", "b", "빛이 테두리를 도는 자막"], ["news-ticker", "b", "뉴스 속보 띠"], ["lt-accent-underline", "b", "이름 + 색 밑줄"], ["lt-clean-bar", "b", "흰 카드 이름 자막"], ["lt-dark-card", "b", "어두운 카드 이름 자막"], ["lt-side-rule", "b", "세로 막대 + 이름"], ["lt-soft-pill", "b", "둥근 알약 이름 자막"],
  ]),
  G(11, "자막 스타일", [
    ["caption-highlight", "c", "말하는 단어에 빨간 띠(틱톡식)"], ["caption-pill-karaoke", "c", "알약 모양 노래방 자막"], ["caption-emoji-pop", "c", "이모지 + 굵은 테두리 자막"], ["caption-gradient-fill", "c", "그라데이션 글자가 튕김"],
    ["caption-neon-glow", "c", "네온 빛 자막"], ["caption-particle-burst", "c", "핵심 단어에 입자 터짐"], ["caption-editorial-emphasis", "c", "강조 단어만 크게(잡지식)"], ["caption-glitch-rgb", "c", "찢어지는 RGB 자막"], ["caption-clip-wipe", "c", "단어가 왼쪽부터 열림"], ["caption-matrix-decode", "c", "뒤섞이다 풀리는 자막"], ["caption-neon-accent", "c", "여러 색 네온 강조"], ["caption-texture", "c", "용암·물결 무늬 큰 자막"], ["caption-weight-shift", "c", "굵기가 바뀌는 자막"], ["caption-parallax-layers", "c", "사람 뒤로 깔리는 입체 자막"],
  ]),
  G(12, "소셜·카드", [
    ["x-post", "b", "X(트위터) 글 카드"], ["yt-comment-card", "b", "유튜브 댓글이 써짐"], ["instagram-follow", "b", "인스타 팔로우 카드"], ["yt-lower-third", "b", "유튜브 구독 자막"],
    ["testimonial-card", "c", "후기·인용 카드"], ["reddit-post", "b", "레딧 글 카드"], ["tiktok-follow", "b", "틱톡 팔로우 카드"], ["x-follow-card", "c", "팔로우 카드 + 숫자"], ["testimonial-proof-card", "c", "후기 카드 줄마다 열림"], ["thread-message-stack", "b", "메신저 대화가 쌓임"], ["macos-notification", "b", "알림 배너"], ["social-proof-card", "c", "별점·평가 끝 카드"],
  ]),
  G(13, "손글씨·설명", [
    ["hw-title", "b", "손글씨 제목 + 형광 칠"], ["hw-pipeline", "b", "손으로 그린 상자·화살표 흐름도"], ["marker-checklist-card", "c", "손글씨 체크리스트 카드"], ["mk-specs-list", "b", "항목이 하나씩 체크되는 목록"], ["flowchart", "b", "갈림길 흐름도"], ["hw-frame", "b", "손그림 테두리 사진·영상"], ["hw-text-cloud", "b", "손그림 말풍선"], ["hw-write-title", "b", "손글씨가 써지는 제목"], ["hw-path-text", "b", "곡선 따라 써지는 글씨"], ["whiteboard-ink", "c", "화이트보드에 펜으로 그림"], ["constellation-hub", "c", "점들이 선으로 이어지며 밝아짐"],
  ]),
  G(14, "사진·갤러리", [
    ["carousel-circle-1", "b", "사진 카드가 원을 돎"], ["carousel-orbit-1", "b", "사진이 3D 공 모양으로 돎"], ["carousel-path-1", "b", "사진이 곡선 길 따라 흐름"], ["carousel-vision-1", "b", "큰 사진 카드가 줄지어 돎"], ["carousel-text-circle-1", "b", "제목 + 사진 원 모임"], ["cuboid-carousel", "b", "입체 상자가 파도치며 넘김"], ["mk-placeholder-grid", "b", "사진 2·3·4칸 배치"], ["stagger-cascade", "c", "사진 칸이 차례로 들어옴"], ["grid-card-assemble", "c", "카드가 모여 칸 완성"], ["cinemagraph", "b", "사진 한 곳만 움직임"], ["particle-image-reveal", "c", "입자가 모여 사진이 됨"], ["paper-collage-reveal", "c", "찢은 종이 콜라주로 사진"],
  ]),
  G(15, "3D·배경", [
    ["glass-hero", "b", "유리 물체가 큰 제목 앞에서 돎"], ["product-turntable", "b", "물건이 받침 위에서 한 바퀴"], ["exploded-stack", "b", "층이 분리되며 설명"], ["aurora-drift", "c", "오로라 배경"], ["mesh-gradient-bg", "c", "색이 흐르는 배경"], ["mk-background", "b", "부드러운 색 덩어리 배경"], ["starfield", "b", "반짝이는 별 배경"], ["snow", "b", "눈 내리는 덮개"],
  ]),
  ...(RE as SampleGroup[]),
];

/** color — 사진 틀(promptColor 가 있는 것)의 컬러 판 */
export const sampleVideo = (s: Sample, color = false) => s.type === "re" ? `/tpl-re/${s.no}${color && s.promptColor ? "c" : ""}.mp4` : `https://static.heygen.ai/hyperframes-oss/docs/images/catalog/${s.type}s/${s.name}.mp4`;
/** HTML·CSS 원본이 있는 곳 — studio/templates/hf/INDEX.md 목록표에 번호별로 (블록은 compositions/이름.html 또는 compositions/이름/이름.html, 부품은 compositions/components/이름.html) */

/** AI 에게 주는 번호표 — 회원이 "1-2 로" 하면 그 틀을 쓴다 */
export const sampleTable = () =>
  SAMPLES.map((g) => `${g.no}. ${g.title}: ${g.items.map((s) => (s.type === "re" ? `${s.no} ${s.ko} [${s.use}]` : `${s.no} ${s.name}(${s.ko})`)).join(" · ")}`).join("\n");
