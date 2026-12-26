# 엔진에 새 화면 덧붙이기 (film-*.js)

`public/film/film.js` 의 엔진은 고치지 않는다. 새 화면 종류는 `public/film/film-<이름>.js` 한 파일에 쓴다.

```js
FILM.ext(({ K, U, fs, fit, rich, esc, area, back, head, hdIn, pop, rise, each, count, step, img, cutImg, rng, f2, wid, longest, css, ... }) => {
  K.이름 = { still: true(선택: 배경 카메라를 안 흔듦), hold: 0.6(선택: 이 화면에 더 줄 초),
    h: (c, s) => `HTML`,                    // c.P 세로인지, c.W 가로 폭(U 단위, 가로 영상이면 177 안팎), c.free 자막과 안 겹치는 배치, c.i 장면 번호, c.no
    p: (tl, q, t, d, c, s) => { ... } };    // GSAP 타임라인에 t 초부터 d 초 동안 움직임. q(".이름") = 이 장면 안 원소 배열
});
```
먼저 film.js 의 K.bars, K.flip, K.receipt, K.plan, K.phone, K.map 처럼 비슷한 것을 읽고 같은 방식으로 쓴다.

## 규칙
- 크기는 `U(숫자)`(화면 짧은 변의 %), 글자 크기는 `fs(숫자)`·`fit(글자, 최대, 폭U)`. px 는 쓰지 않는다. 가로(1920×1080)가 기본이고 세로(1080×1920)에서도 깨지지 않게 `c.P` 로 가른다.
- 색은 `var(--bg --fg --ac --ac2 --on --on2 --card --cfg --rad --bgi)` 와 `color-mix`. 번호마다 색·글꼴이 바뀌니 고정색은 물건 고유색(신호등·벽돌 등)에만. 밝은 바탕·어두운 바탕 모두에서 글자가 읽혀야 한다.
- 내용은 `area(c)` 안(아래 20%는 자막 자리). `.ct` 상자는 넘치면 저절로 줄어든다. 바탕은 `back(c, s)`(s.img 가 있으면 뒤에 옅게), 제목은 `head(c, s)` + `hdIn`.
- 움직임은 타임라인(tl)에만. setTimeout·CSS animation·Math.random 금지(`rng(c.no + c.i)` 를 쓴다). 아무 때로 건너뛰어도(seek) 같은 화면이어야 한다: from 값이 있는 `fromTo` 를 쓰고, onUpdate 는 값만 보고 그리게.
- 장면 처음부터 끝까지 볼거리가 이어지게: 등장(0~0.8초) → 핵심이 차례로 나타남(d 에 맞춰 나눔) → 끝까지 아주 천천히 움직이는 것 하나. 다 나온 뒤 멈춰 있는 화면 금지.
- 효과음 `c.fx(초, 이름, 크기 0~1)`. 이름은 public/studio-sfx 의 파일 이름. 나타날 때마다 하나씩, 너무 많지 않게. 세게 부딪힐 때 `c.shake(tl, 초)`.
- blur 필터·이모지·영어 문장·실제 상표 금지. SVG 는 viewBox 로 그린다. 무거운 그림자·필터 금지(1초에 30장씩 찍는다).
- 보기에 세련돼야 한다: 단정한 정렬, 넉넉한 여백, 굵기·크기 대비, 두께가 있는 그림(명암 두세 단계), 촌스러운 그라데이션·테두리 금지. 유튜브에서 돈 버는 채널의 모션그래픽 수준.
- 이미 있는 종류 이름(kinds.md)과 겹치지 않는 짧은 영어 이름.

## 확인
`samples200/z-<이름>.mjs` 에 시험 자료를 쓴다(번호는 배정받은 X번호. export default [...] 형식은 다른 파일과 같음. `bgm` 필요). 밝은 look 하나, 어두운 look 하나로 가로 두 편에 자기 종류를 모두 넣는다.
`FILM_OUT=<자기 임시 폴더> N=2 node scripts/film.mjs shot X101 X102` → `<폴더>/X101.jpg` 를 Read 로 열어 눈으로 본다(장면마다 86% 지점 한 장). 등장 중간이 궁금하면 한 장면만 있는 자료로 시간을 바꿔 본다. 글자 넘침·겹침·자막과 부딪침·빈 화면·너무 작은 글자를 고친다. 세로도 S 로 시작하는 번호(S9xx)로 한 번 본다.
끝나면 `samples200/z-<이름>.mjs` 와 `public/film/data/` 의 자기 시험 번호 json 을 지운다. 영상 굽기(video)·커밋·다른 파일 고치기 금지. `scripts/film.mjs` 를 인자 없이 돌리지 않는다.

## 설명서
`samples200/kinds/<이름>.md` 에 kinds.md 와 같은 짧은 식으로 종류마다 한 줄: `이름{값들}(무엇이 어떻게 보이는지, 개수·글자 수 한도, 언제 쓰면 좋은지)` + 실제 예 하나.
