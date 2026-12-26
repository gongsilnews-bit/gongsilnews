# 공실뉴스 템플릿 목록표 (HTML·CSS 원본)

하이퍼프레임스 공식 틀 모음(https://hyperframes.heygen.com/catalog)에서 고른 것의 원본이에요. 앱 [템플릿보기] 번호와 같아요.
- 번호표 원본: `src/studio/samples.ts` (새 틀은 종류 끝에 붙여 번호가 안 바뀌게)
- 우리 글꼴·색을 입혀 고칠 때는 이 폴더의 파일을 고쳐요. 이 폴더는 하이퍼프레임스 프로젝트라 `npx hyperframes preview` 로 바로 볼 수 있어요.

모두 206개 · 종류 15가지 (16~39번 우리가 그린 틀 312개는 `studio/templates/re`, 설명은 `studio/docs/re-motion-samples.md`)

| 종류 | 개수 |
|---|---|
| 1. 숫자 카운팅 | 11 |
| 2. 그래프 | 6 |
| 3. 비교 | 5 |
| 4. 지도 | 8 |
| 5. 줌 전환 | 11 |
| 6. 전환 | 31 |
| 7. 화려한 효과 | 21 |
| 8. 큰 글자 | 28 |
| 9. 강조 | 15 |
| 10. 이름 자막 | 13 |
| 11. 자막 스타일 | 14 |
| 12. 소셜·카드 | 12 |
| 13. 손글씨·설명 | 11 |
| 14. 사진·갤러리 | 12 |
| 15. 3D·배경 | 8 |

## 1. 숫자 카운팅 (11개)

| 번호 | 설명 | 이름 | 원본 파일 | 미리보기 |
|---|---|---|---|---|
| 1-1 | 숫자가 올라가다 탁 멈춤 | count-up | `compositions/components/count-up.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/count-up.mp4) |
| 1-2 | 숫자가 슬롯처럼 돌아감 | number-wheel | `compositions/components/number-wheel.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/number-wheel.mp4) |
| 1-3 | 돈 액수가 올라감 | apple-money-count | `compositions/apple-money-count.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/apple-money-count.mp4) |
| 1-4 | 공항 전광판처럼 넘어감 | split-flap-board | `compositions/split-flap-board.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/split-flap-board.mp4) |
| 1-5 | 숫자가 한 자씩 톡 튀어나옴 | number-pop-in | `compositions/components/number-pop-in.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/number-pop-in.mp4) |
| 1-6 | 슬롯머신 릴처럼 굴러감 | slot-machine-roll | `compositions/components/slot-machine-roll.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/slot-machine-roll.mp4) |
| 1-7 | 큰 숫자 + 진행 막대가 참 | mk-progress-stat | `compositions/mk-progress-stat.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/mk-progress-stat.mp4) |
| 1-8 | 원형 링이 차오르며 숫자 | conic-progress-ring | `compositions/components/conic-progress-ring.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/conic-progress-ring.mp4) |
| 1-9 | 가는 원형 게이지 + 퍼센트 | mk-usage-arc | `compositions/components/mk-usage-arc.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/mk-usage-arc.mp4) |
| 1-10 | 별점이 차오름 | star-rating-fill | `compositions/components/star-rating-fill.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/star-rating-fill.mp4) |
| 1-11 | 글자가 돌다 한 단어에 딱 멈춤 | ticker-takeover | `compositions/components/ticker-takeover.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/ticker-takeover.mp4) |

## 2. 그래프 (6개)

| 번호 | 설명 | 이름 | 원본 파일 | 미리보기 |
|---|---|---|---|---|
| 2-1 | 막대 순위 경주 | bar-chart-race | `compositions/bar-chart-race.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/bar-chart-race.mp4) |
| 2-2 | 꺾은선이 그려짐 | mk-line-graph | `compositions/mk-line-graph.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/mk-line-graph.mp4) |
| 2-3 | 막대+꺾은선 함께 | data-chart | `compositions/data-chart.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/data-chart.mp4) |
| 2-4 | 작은 막대 카드 | animated-bar-chart | `compositions/components/animated-bar-chart.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/animated-bar-chart.mp4) |
| 2-5 | 그래프가 순서대로 쌓이며 설명 | chart-story | `compositions/components/chart-story.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/chart-story.mp4) |
| 2-6 | 숫자가 떨어지는 하락 그래프 | decline-chart | `compositions/components/decline-chart.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/decline-chart.mp4) |

## 3. 비교 (5개)

| 번호 | 설명 | 이름 | 원본 파일 | 미리보기 |
|---|---|---|---|---|
| 3-1 | 화면 둘로 나눠 비교(VS) | comparison-split | `compositions/components/comparison-split.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/comparison-split.mp4) |
| 3-2 | 전·후 가르는 선이 움직임 | before-after-wipe | `compositions/components/before-after-wipe.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/before-after-wipe.mp4) |
| 3-3 | 두 카드가 책처럼 펼쳐 비교 | split-tilt-cards | `compositions/components/split-tilt-cards.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/split-tilt-cards.mp4) |
| 3-4 | 같은 사진 전·후 선 긋기 | grade-split-reveal | `compositions/components/grade-split-reveal.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/grade-split-reveal.mp4) |
| 3-5 | 두 카드 중 하나로 눈길 옮기기 | focus-swap | `compositions/components/focus-swap.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/focus-swap.mp4) |

## 4. 지도 (8개)

| 번호 | 설명 | 이름 | 원본 파일 | 미리보기 |
|---|---|---|---|---|
| 4-1 | 지도 위 비행 경로 | nyc-paris-flight | `compositions/nyc-paris-flight.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/nyc-paris-flight.mp4) |
| 4-2 | 세계 지도 나라별 색칠 | world-map | `compositions/world-map.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/world-map.mp4) |
| 4-3 | 미국 지도 주별 색칠 | us-map | `compositions/us-map.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/us-map.mp4) |
| 4-4 | 도시별 크기 동그라미 | us-map-bubble | `compositions/us-map-bubble.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/us-map-bubble.mp4) |
| 4-5 | 도시 사이 연결 곡선 | us-map-flow | `compositions/us-map-flow.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/us-map-flow.mp4) |
| 4-6 | 지도 확대 + 빨간 동그라미 표시 | north-korea-locked-down | `compositions/north-korea-locked-down.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/north-korea-locked-down.mp4) |
| 4-7 | 나라 지도 지역별 색칠 | spain-map | `compositions/spain-map.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/spain-map.mp4) |
| 4-8 | 육각형 칸 지도 | us-map-hex | `compositions/us-map-hex.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/us-map-hex.mp4) |

## 5. 줌 전환 (11개)

| 번호 | 설명 | 이름 | 원본 파일 | 미리보기 |
|---|---|---|---|---|
| 5-1 | 한 점으로 파고드는 줌 스루 | zoom-through-transition | `compositions/components/zoom-through-transition.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/zoom-through-transition.mp4) |
| 5-2 | 영화 같은 줌인 | cinematic-zoom | `compositions/cinematic-zoom.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/cinematic-zoom.mp4) |
| 5-3 | 가운데 카드가 커지며 화면 채움 | parallax-zoom | `compositions/components/parallax-zoom.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/parallax-zoom.mp4) |
| 5-4 | 꽉 찬 화면이 줄어들며 빠짐(줌아웃) | parallax-unzoom | `compositions/components/parallax-unzoom.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/parallax-unzoom.mp4) |
| 5-5 | 현기증 줌(돌리 줌) | camera-dolly-zoom | `compositions/camera-dolly-zoom.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/camera-dolly-zoom.mp4) |
| 5-6 | 천천히 밀고 들어가기 | push-in | `compositions/components/push-in.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/push-in.mp4) |
| 5-7 | 숫자 클로즈업에서 뒤로 빠지며 전체 | pull-back-reveal | `compositions/components/pull-back-reveal.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/pull-back-reveal.mp4) |
| 5-8 | 줌·밀기·기울이기 카메라 | yt-camera-move | `compositions/components/yt-camera-move.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/yt-camera-move.mp4) |
| 5-9 | 긴 화면을 카메라가 훑어 내려감 | scroll-camera-story | `compositions/components/scroll-camera-story.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/scroll-camera-story.mp4) |
| 5-10 | 옆으로 카메라가 이동하며 항목 소개 | pan-stations | `compositions/components/pan-stations.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/pan-stations.mp4) |
| 5-11 | 카드 더미 사이를 3D 카메라가 이동 | camera-rig-depth-stack | `compositions/components/camera-rig-depth-stack.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/camera-rig-depth-stack.mp4) |

## 6. 전환 (31개)

| 번호 | 설명 | 이름 | 원본 파일 | 미리보기 |
|---|---|---|---|---|
| 6-1 | 휙 넘기기 | whip-pan | `compositions/whip-pan.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/whip-pan.mp4) |
| 6-2 | 흰 번쩍임 전환 | flash-through-white | `compositions/flash-through-white.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/flash-through-white.mp4) |
| 6-3 | 옆으로 휙 날아가는 컷 | whip-pan-cut | `compositions/components/whip-pan-cut.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/whip-pan-cut.mp4) |
| 6-4 | 동그라미로 이어지는 매치컷 | match-cut | `compositions/components/match-cut.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/match-cut.mp4) |
| 6-5 | 글자가 다른 글자로 이어지는 컷 | text-match-cut | `compositions/components/text-match-cut.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/text-match-cut.mp4) |
| 6-6 | 동그랗게 열리는 전환 | iris-reveal | `compositions/components/iris-reveal.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/iris-reveal.mp4) |
| 6-7 | 무대 커튼이 열림 | curtain-reveal | `compositions/components/curtain-reveal.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/curtain-reveal.mp4) |
| 6-8 | 종이 찢으며 넘어감 | torn-paper-rip | `compositions/components/torn-paper-rip.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/torn-paper-rip.mp4) |
| 6-9 | 낙서로 덮으며 넘어감 | hw-scribble-transition | `compositions/hw-scribble-transition.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/hw-scribble-transition.mp4) |
| 6-10 | 3D 뒤집기 전환 모음 | transitions-3d | `compositions/transitions-3d.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/transitions-3d.mp4) |
| 6-11 | 밀어내기 전환 모음 | transitions-push | `compositions/transitions-push.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/transitions-push.mp4) |
| 6-12 | 빛·번쩍임 전환 모음 | transitions-light | `compositions/transitions-light.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/transitions-light.mp4) |
| 6-13 | 한쪽으로 밀어내기 | directional-wipe | `compositions/components/directional-wipe.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/directional-wipe.mp4) |
| 6-14 | RGB 갈라지며 밀기 | chromatic-aberration-wipe | `compositions/components/chromatic-aberration-wipe.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/chromatic-aberration-wipe.mp4) |
| 6-15 | 네모 칸으로 부서지며 넘어감 | grid-pixelate-wipe | `compositions/components/grid-pixelate-wipe.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/grid-pixelate-wipe.mp4) |
| 6-16 | 글자 벽이 덮으며 넘어감 | mk-clone-wall-transition | `compositions/mk-clone-wall-transition.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/mk-clone-wall-transition.mp4) |
| 6-17 | 불타듯 번지며 넘어감 | ridged-burn | `compositions/ridged-burn.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/ridged-burn.mp4) |
| 6-18 | 소용돌이 전환 | swirl-vortex | `compositions/swirl-vortex.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/swirl-vortex.mp4) |
| 6-19 | 부서지는 전환 모음 | transitions-destruction | `compositions/transitions-destruction.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/transitions-destruction.mp4) |
| 6-20 | 박자에 멈췄다 컷 | beat-freeze-cut | `compositions/beat-freeze-cut.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/beat-freeze-cut.mp4) |
| 6-21 | 덮고 걷는 전환 모음 | transitions-cover | `compositions/transitions-cover.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/transitions-cover.mp4) |
| 6-22 | 칸 나누기 전환 모음 | transitions-grid | `compositions/transitions-grid.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/transitions-grid.mp4) |
| 6-23 | 셔터·조리개 전환 모음 | transitions-mechanical | `compositions/transitions-mechanical.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/transitions-mechanical.mp4) |
| 6-24 | 원형으로 쓸어 넘기기 모음 | transitions-radial | `compositions/transitions-radial.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/transitions-radial.mp4) |
| 6-25 | 커지고 작아지는 전환 모음 | transitions-scale | `compositions/transitions-scale.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/transitions-scale.mp4) |
| 6-26 | 일그러지는 전환 모음 | transitions-distortion | `compositions/transitions-distortion.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/transitions-distortion.mp4) |
| 6-27 | 가운데서 RGB로 갈라짐 | chromatic-radial-split | `compositions/chromatic-radial-split.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/chromatic-radial-split.mp4) |
| 6-28 | 휘어지며 섞이는 전환 | cross-warp-morph | `compositions/cross-warp-morph.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/cross-warp-morph.mp4) |
| 6-29 | 망점으로 번지며 넘어감 | halftone-dissolve | `compositions/components/halftone-dissolve.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/halftone-dissolve.mp4) |
| 6-30 | 제목이 갈라지며 다음 화면 | type-match-cut | `compositions/components/type-match-cut.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/type-match-cut.mp4) |
| 6-31 | 잉크가 번지며 열림 | ink-bleed-reveal | `compositions/components/ink-bleed-reveal.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/ink-bleed-reveal.mp4) |

## 7. 화려한 효과 (21개)

| 번호 | 설명 | 이름 | 원본 파일 | 미리보기 |
|---|---|---|---|---|
| 7-1 | 빛 번짐 | light-leak | `compositions/light-leak.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/light-leak.mp4) |
| 7-2 | 화면 찢김 | glitch | `compositions/glitch.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/glitch.mp4) |
| 7-3 | 글자 RGB 찢김 | rgb-glitch-text | `compositions/components/rgb-glitch-text.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/rgb-glitch-text.mp4) |
| 7-4 | 화면 흔들림 | camera-shake | `compositions/components/camera-shake.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/camera-shake.mp4) |
| 7-5 | 반짝이 터짐 | confetti | `compositions/components/confetti.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/confetti.mp4) |
| 7-6 | 쿵 하는 순간 번쩍+튕김 | beat-accent | `compositions/components/beat-accent.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/beat-accent.mp4) |
| 7-7 | 카메라 플래시 터짐 | editorial-flash-overlay | `compositions/editorial-flash-overlay.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/editorial-flash-overlay.mp4) |
| 7-8 | 필름 빛 번짐 덮개 | organic-light-leak-overlay | `compositions/organic-light-leak-overlay.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/organic-light-leak-overlay.mp4) |
| 7-9 | 금속 광택이 훑고 지나감 | shimmer-sweep | `compositions/components/shimmer-sweep.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/shimmer-sweep.mp4) |
| 7-10 | 카드가 쾅 + 광택 | gloss-sweep | `compositions/components/gloss-sweep.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/gloss-sweep.mp4) |
| 7-11 | 가로로 긴 렌즈 플레어 | vfx-anamorphic-flare | `compositions/vfx-anamorphic-flare.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/vfx-anamorphic-flare.mp4) |
| 7-12 | 딱지가 튕기며 등장 | spring-pop | `compositions/components/spring-pop.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/spring-pop.mp4) |
| 7-13 | 필름 입자 질감 | grain-overlay | `compositions/components/grain-overlay.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/grain-overlay.mp4) |
| 7-14 | 주사선·화면 휘어짐 | yt-screen-warp | `compositions/components/yt-screen-warp.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/yt-screen-warp.mp4) |
| 7-15 | 조명이 화면을 쓸고 지나감 | light-sweep-pass | `compositions/components/light-sweep-pass.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/light-sweep-pass.mp4) |
| 7-16 | 움직임에 잔상 여러 개 | echo-trail | `compositions/components/echo-trail.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/echo-trail.mp4) |
| 7-17 | 정지 화면에 종이·테이프 꾸밈 | freeze-frame-dressing | `compositions/freeze-frame-dressing.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/freeze-frame-dressing.mp4) |
| 7-18 | 글자 모양 구멍으로 영상 보임 | svg-mask-reveal | `compositions/components/svg-mask-reveal.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/svg-mask-reveal.mp4) |
| 7-19 | 화면이 유리처럼 깨짐 | vfx-shatter | `compositions/vfx-shatter.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/vfx-shatter.mp4) |
| 7-20 | 포털이 열리는 효과 | vfx-portal | `compositions/vfx-portal.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/vfx-portal.mp4) |
| 7-21 | 로고가 조립되며 빛남(끝 화면) | logo-outro | `compositions/logo-outro.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/logo-outro.mp4) |

## 8. 큰 글자 (28개)

| 번호 | 설명 | 이름 | 원본 파일 | 미리보기 |
|---|---|---|---|---|
| 8-1 | 큰 제목이 쾅 | headline-slam | `compositions/components/headline-slam.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/headline-slam.mp4) |
| 8-2 | 글자가 쾅 박히고 터짐 | char-slam-explode | `compositions/components/char-slam-explode.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/char-slam-explode.mp4) |
| 8-3 | 한 단어씩 화면 가득 쾅 | caption-kinetic-slam | `compositions/components/caption-kinetic-slam.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/caption-kinetic-slam.mp4) |
| 8-4 | 이름이 쾅 + 원형 충격파 | logo-sting | `compositions/components/logo-sting.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/logo-sting.mp4) |
| 8-5 | 글자 굵기가 파도치듯 | weight-wave | `compositions/weight-wave.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/weight-wave.mp4) |
| 8-6 | 단어가 밀고 들어와 문장 완성 | kinetic-center-build | `compositions/components/kinetic-center-build.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/kinetic-center-build.mp4) |
| 8-7 | 유리 조각이 모여 제목 | glass-shard-title | `compositions/glass-shard-title/glass-shard-title.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/glass-shard-title.mp4) |
| 8-8 | 나뭇잎이 걷히며 제목 | canopy-part-title | `compositions/canopy-part-title/canopy-part-title.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/canopy-part-title.mp4) |
| 8-9 | 글자가 뒤섞이다 풀림 | matrix-decode | `compositions/components/matrix-decode.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/matrix-decode.mp4) |
| 8-10 | 해커처럼 글자가 돌다 고정 | scramble-reveal | `compositions/components/scramble-reveal.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/scramble-reveal.mp4) |
| 8-11 | 입자가 모여 글자가 됨 | particle-text-dissolve | `compositions/components/particle-text-dissolve.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/particle-text-dissolve.mp4) |
| 8-12 | 포털이 열리며 제목 등장 | wireframe-portal-title | `compositions/wireframe-portal-title/wireframe-portal-title.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/wireframe-portal-title.mp4) |
| 8-13 | 3D 글자가 한 자씩 세워짐 | extruded-logo | `compositions/extruded-logo.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/extruded-logo.mp4) |
| 8-14 | 글자 속에 질감 무늬 | texture-mask-text | `compositions/components/texture-mask-text/texture-mask-text.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/texture-mask-text.mp4) |
| 8-15 | 타자기처럼 한 자씩 | typewriter | `compositions/components/typewriter.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/typewriter.mp4) |
| 8-16 | 글자가 계단처럼 위에서 내려옴 | top-down-letters | `compositions/components/top-down-letters.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/top-down-letters.mp4) |
| 8-17 | 단어가 하나씩 올라옴 | staggered-fade-up | `compositions/components/staggered-fade-up.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/staggered-fade-up.mp4) |
| 8-18 | 줄마다 옆에서 밀려 들어옴 | line-by-line-slide | `compositions/components/line-by-line-slide.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/line-by-line-slide.mp4) |
| 8-19 | 단어가 차례로 솟아오름 | per-word-rise | `compositions/components/per-word-rise.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/per-word-rise.mp4) |
| 8-20 | 한 단어만 굵게 변신 | variable-axis-type | `compositions/components/variable-axis-type.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/variable-axis-type.mp4) |
| 8-21 | 단어가 녹듯이 다른 단어로 | morph-text | `compositions/components/morph-text.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/morph-text.mp4) |
| 8-22 | 색 번짐 띠로 제목 열림 | colorama-wipe | `compositions/components/colorama-wipe.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/colorama-wipe.mp4) |
| 8-23 | 사선 띠가 훑으며 글자 드러남 | scan-band | `compositions/components/scan-band.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/scan-band.mp4) |
| 8-24 | 제목에 광택 한 번 | text-shimmer | `compositions/components/text-shimmer.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/text-shimmer.mp4) |
| 8-25 | 문장 속 한 단어만 바뀜 | kinetic-type-swap | `compositions/components/kinetic-type-swap.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/kinetic-type-swap.mp4) |
| 8-26 | 한 단어가 셔터처럼 쾅 | shutter-slam | `compositions/components/shutter-slam.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/shutter-slam.mp4) |
| 8-27 | 이름이 한 자씩 떨어져 완성 | logo-brand-close | `compositions/components/logo-brand-close.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/logo-brand-close.mp4) |
| 8-28 | 마지막 한마디 크게(구독·문의) | cta-close | `compositions/components/cta-close.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/cta-close.mp4) |

## 9. 강조 (15개)

| 번호 | 설명 | 이름 | 원본 파일 | 미리보기 |
|---|---|---|---|---|
| 9-1 | 형광펜 칠하기 | marker-highlight | `compositions/components/marker-highlight.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/marker-highlight.mp4) |
| 9-2 | 글자 뒤 형광 띠 | inline-highlight | `compositions/components/inline-highlight.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/inline-highlight.mp4) |
| 9-3 | 손으로 그린 동그라미 | hw-callout-circle | `compositions/components/hw-callout-circle.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/hw-callout-circle.mp4) |
| 9-4 | 손으로 그린 화살표 | hw-arrow | `compositions/components/hw-arrow.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/hw-arrow.mp4) |
| 9-5 | 손으로 그은 밑줄·취소선 | hw-underline | `compositions/components/hw-underline.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/hw-underline.mp4) |
| 9-6 | 문장 속 단어에 펜 표시(복스 스타일) | vox-annotate | `compositions/components/vox-annotate.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/vox-annotate.mp4) |
| 9-7 | 동그라미 표시 + 카운트다운 | yt-circle-pointer | `compositions/components/yt-circle-pointer.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/yt-circle-pointer.mp4) |
| 9-8 | 테두리가 그려지며 강조 | outline-draw | `compositions/components/outline-draw.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/outline-draw.mp4) |
| 9-9 | 줄 긋고 새 글자로 바꾸기 | strikethrough-replace | `compositions/components/strikethrough-replace.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/strikethrough-replace.mp4) |
| 9-10 | 문장 속 단어가 차례로 강조 | mk-callout-highlight | `compositions/mk-callout-highlight.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/mk-callout-highlight.mp4) |
| 9-11 | 손으로 그린 네모 표시 | hw-box-label | `compositions/components/hw-box-label.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/hw-box-label.mp4) |
| 9-12 | 한 곳만 밝게 비추기 | yt-feather-highlight | `compositions/components/yt-feather-highlight.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/yt-feather-highlight.mp4) |
| 9-13 | 빛나는 선이 따라가며 가리킴 | tracing-beam | `compositions/components/tracing-beam.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/tracing-beam.mp4) |
| 9-14 | 선이 그려지며 모양 완성 | svg-stroke-trace | `compositions/components/svg-stroke-trace.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/svg-stroke-trace.mp4) |
| 9-15 | 가운데 대상 둘레로 꼬리표가 모임 | radial-surround | `compositions/components/radial-surround.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/radial-surround.mp4) |

## 10. 이름 자막 (13개)

| 번호 | 설명 | 이름 | 원본 파일 | 미리보기 |
|---|---|---|---|---|
| 10-1 | 굵은 이름 자막 | lt-bold-block | `compositions/lt-bold-block.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/lt-bold-block.mp4) |
| 10-2 | 뉴스식 이름 자막 | lower-third-bild | `compositions/lower-third-bild.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/lower-third-bild.mp4) |
| 10-3 | 색 상자가 튕기며 들어옴 | lt-color-block | `compositions/lt-color-block.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/lt-color-block.mp4) |
| 10-4 | 띠가 지나가며 이름이 열림 | lt-mask-reveal | `compositions/lt-mask-reveal.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/lt-mask-reveal.mp4) |
| 10-5 | 작은 꼬리표 + 큰 이름 | lt-kicker-name | `compositions/lt-kicker-name.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/lt-kicker-name.mp4) |
| 10-6 | 두 줄 막대 이름 자막 | lt-stack-bars | `compositions/lt-stack-bars.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/lt-stack-bars.mp4) |
| 10-7 | 빛이 테두리를 도는 자막 | lt-neon-border | `compositions/lt-neon-border.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/lt-neon-border.mp4) |
| 10-8 | 뉴스 속보 띠 | news-ticker | `compositions/news-ticker.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/news-ticker.mp4) |
| 10-9 | 이름 + 색 밑줄 | lt-accent-underline | `compositions/lt-accent-underline.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/lt-accent-underline.mp4) |
| 10-10 | 흰 카드 이름 자막 | lt-clean-bar | `compositions/lt-clean-bar.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/lt-clean-bar.mp4) |
| 10-11 | 어두운 카드 이름 자막 | lt-dark-card | `compositions/lt-dark-card.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/lt-dark-card.mp4) |
| 10-12 | 세로 막대 + 이름 | lt-side-rule | `compositions/lt-side-rule.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/lt-side-rule.mp4) |
| 10-13 | 둥근 알약 이름 자막 | lt-soft-pill | `compositions/lt-soft-pill.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/lt-soft-pill.mp4) |

## 11. 자막 스타일 (14개)

| 번호 | 설명 | 이름 | 원본 파일 | 미리보기 |
|---|---|---|---|---|
| 11-1 | 말하는 단어에 빨간 띠(틱톡식) | caption-highlight | `compositions/components/caption-highlight.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/caption-highlight.mp4) |
| 11-2 | 알약 모양 노래방 자막 | caption-pill-karaoke | `compositions/components/caption-pill-karaoke.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/caption-pill-karaoke.mp4) |
| 11-3 | 이모지 + 굵은 테두리 자막 | caption-emoji-pop | `compositions/components/caption-emoji-pop.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/caption-emoji-pop.mp4) |
| 11-4 | 그라데이션 글자가 튕김 | caption-gradient-fill | `compositions/components/caption-gradient-fill.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/caption-gradient-fill.mp4) |
| 11-5 | 네온 빛 자막 | caption-neon-glow | `compositions/components/caption-neon-glow.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/caption-neon-glow.mp4) |
| 11-6 | 핵심 단어에 입자 터짐 | caption-particle-burst | `compositions/components/caption-particle-burst.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/caption-particle-burst.mp4) |
| 11-7 | 강조 단어만 크게(잡지식) | caption-editorial-emphasis | `compositions/components/caption-editorial-emphasis.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/caption-editorial-emphasis.mp4) |
| 11-8 | 찢어지는 RGB 자막 | caption-glitch-rgb | `compositions/components/caption-glitch-rgb.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/caption-glitch-rgb.mp4) |
| 11-9 | 단어가 왼쪽부터 열림 | caption-clip-wipe | `compositions/components/caption-clip-wipe.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/caption-clip-wipe.mp4) |
| 11-10 | 뒤섞이다 풀리는 자막 | caption-matrix-decode | `compositions/components/caption-matrix-decode.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/caption-matrix-decode.mp4) |
| 11-11 | 여러 색 네온 강조 | caption-neon-accent | `compositions/components/caption-neon-accent.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/caption-neon-accent.mp4) |
| 11-12 | 용암·물결 무늬 큰 자막 | caption-texture | `compositions/components/caption-texture.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/caption-texture.mp4) |
| 11-13 | 굵기가 바뀌는 자막 | caption-weight-shift | `compositions/components/caption-weight-shift.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/caption-weight-shift.mp4) |
| 11-14 | 사람 뒤로 깔리는 입체 자막 | caption-parallax-layers | `compositions/components/caption-parallax-layers.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/caption-parallax-layers.mp4) |

## 12. 소셜·카드 (12개)

| 번호 | 설명 | 이름 | 원본 파일 | 미리보기 |
|---|---|---|---|---|
| 12-1 | X(트위터) 글 카드 | x-post | `compositions/x-post.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/x-post.mp4) |
| 12-2 | 유튜브 댓글이 써짐 | yt-comment-card | `compositions/yt-comment-card.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/yt-comment-card.mp4) |
| 12-3 | 인스타 팔로우 카드 | instagram-follow | `compositions/instagram-follow.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/instagram-follow.mp4) |
| 12-4 | 유튜브 구독 자막 | yt-lower-third | `compositions/yt-lower-third.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/yt-lower-third.mp4) |
| 12-5 | 후기·인용 카드 | testimonial-card | `compositions/components/testimonial-card.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/testimonial-card.mp4) |
| 12-6 | 레딧 글 카드 | reddit-post | `compositions/reddit-post.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/reddit-post.mp4) |
| 12-7 | 틱톡 팔로우 카드 | tiktok-follow | `compositions/tiktok-follow.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/tiktok-follow.mp4) |
| 12-8 | 팔로우 카드 + 숫자 | x-follow-card | `compositions/components/x-follow-card.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/x-follow-card.mp4) |
| 12-9 | 후기 카드 줄마다 열림 | testimonial-proof-card | `compositions/components/testimonial-proof-card.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/testimonial-proof-card.mp4) |
| 12-10 | 메신저 대화가 쌓임 | thread-message-stack | `compositions/thread-message-stack.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/thread-message-stack.mp4) |
| 12-11 | 알림 배너 | macos-notification | `compositions/macos-notification.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/macos-notification.mp4) |
| 12-12 | 별점·평가 끝 카드 | social-proof-card | `compositions/components/social-proof-card.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/social-proof-card.mp4) |

## 13. 손글씨·설명 (11개)

| 번호 | 설명 | 이름 | 원본 파일 | 미리보기 |
|---|---|---|---|---|
| 13-1 | 손글씨 제목 + 형광 칠 | hw-title | `compositions/hw-title.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/hw-title.mp4) |
| 13-2 | 손으로 그린 상자·화살표 흐름도 | hw-pipeline | `compositions/hw-pipeline.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/hw-pipeline.mp4) |
| 13-3 | 손글씨 체크리스트 카드 | marker-checklist-card | `compositions/components/marker-checklist-card.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/marker-checklist-card.mp4) |
| 13-4 | 항목이 하나씩 체크되는 목록 | mk-specs-list | `compositions/mk-specs-list.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/mk-specs-list.mp4) |
| 13-5 | 갈림길 흐름도 | flowchart | `compositions/flowchart.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/flowchart.mp4) |
| 13-6 | 손그림 테두리 사진·영상 | hw-frame | `compositions/hw-frame.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/hw-frame.mp4) |
| 13-7 | 손그림 말풍선 | hw-text-cloud | `compositions/hw-text-cloud.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/hw-text-cloud.mp4) |
| 13-8 | 손글씨가 써지는 제목 | hw-write-title | `compositions/hw-write-title.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/hw-write-title.mp4) |
| 13-9 | 곡선 따라 써지는 글씨 | hw-path-text | `compositions/hw-path-text.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/hw-path-text.mp4) |
| 13-10 | 화이트보드에 펜으로 그림 | whiteboard-ink | `compositions/components/whiteboard-ink.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/whiteboard-ink.mp4) |
| 13-11 | 점들이 선으로 이어지며 밝아짐 | constellation-hub | `compositions/components/constellation-hub.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/constellation-hub.mp4) |

## 14. 사진·갤러리 (12개)

| 번호 | 설명 | 이름 | 원본 파일 | 미리보기 |
|---|---|---|---|---|
| 14-1 | 사진 카드가 원을 돎 | carousel-circle-1 | `compositions/carousel-circle-1.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/carousel-circle-1.mp4) |
| 14-2 | 사진이 3D 공 모양으로 돎 | carousel-orbit-1 | `compositions/carousel-orbit-1.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/carousel-orbit-1.mp4) |
| 14-3 | 사진이 곡선 길 따라 흐름 | carousel-path-1 | `compositions/carousel-path-1.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/carousel-path-1.mp4) |
| 14-4 | 큰 사진 카드가 줄지어 돎 | carousel-vision-1 | `compositions/carousel-vision-1.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/carousel-vision-1.mp4) |
| 14-5 | 제목 + 사진 원 모임 | carousel-text-circle-1 | `compositions/carousel-text-circle-1.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/carousel-text-circle-1.mp4) |
| 14-6 | 입체 상자가 파도치며 넘김 | cuboid-carousel | `compositions/cuboid-carousel/cuboid-carousel.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/cuboid-carousel.mp4) |
| 14-7 | 사진 2·3·4칸 배치 | mk-placeholder-grid | `compositions/mk-placeholder-grid.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/mk-placeholder-grid.mp4) |
| 14-8 | 사진 칸이 차례로 들어옴 | stagger-cascade | `compositions/components/stagger-cascade.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/stagger-cascade.mp4) |
| 14-9 | 카드가 모여 칸 완성 | grid-card-assemble | `compositions/components/grid-card-assemble.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/grid-card-assemble.mp4) |
| 14-10 | 사진 한 곳만 움직임 | cinemagraph | `compositions/cinemagraph.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/cinemagraph.mp4) |
| 14-11 | 입자가 모여 사진이 됨 | particle-image-reveal | `compositions/components/particle-image-reveal.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/particle-image-reveal.mp4) |
| 14-12 | 찢은 종이 콜라주로 사진 | paper-collage-reveal | `compositions/components/paper-collage-reveal.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/paper-collage-reveal.mp4) |

## 15. 3D·배경 (8개)

| 번호 | 설명 | 이름 | 원본 파일 | 미리보기 |
|---|---|---|---|---|
| 15-1 | 유리 물체가 큰 제목 앞에서 돎 | glass-hero | `compositions/glass-hero.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/glass-hero.mp4) |
| 15-2 | 물건이 받침 위에서 한 바퀴 | product-turntable | `compositions/product-turntable.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/product-turntable.mp4) |
| 15-3 | 층이 분리되며 설명 | exploded-stack | `compositions/exploded-stack.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/exploded-stack.mp4) |
| 15-4 | 오로라 배경 | aurora-drift | `compositions/components/aurora-drift.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/aurora-drift.mp4) |
| 15-5 | 색이 흐르는 배경 | mesh-gradient-bg | `compositions/components/mesh-gradient-bg.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/components/mesh-gradient-bg.mp4) |
| 15-6 | 부드러운 색 덩어리 배경 | mk-background | `compositions/mk-background.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/mk-background.mp4) |
| 15-7 | 반짝이는 별 배경 | starfield | `compositions/starfield.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/starfield.mp4) |
| 15-8 | 눈 내리는 덮개 | snow | `compositions/snow.html` | [영상](https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/snow.mp4) |
