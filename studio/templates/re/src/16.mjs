// 16. 부동산 그래프 — 숫자는 모두 자리 표시용 "예시". 쓸 때 실제 확인한 값과 출처로 바꾼다.
export default { no: 16, title: "부동산 그래프", items: [
{ ko: "도넛 그래프가 갈라지며 딱지", use: "둘로 나눈 비율(수도권·비수도권, 아파트·비아파트)", bg: "mustard", dur: 6,
  look: "가운데 왼쪽에 큰 도넛 그래프, 오른쪽에 항목 딱지 두 개. 도넛 한가운데에 전체 숫자가 크게 있다.",
  move: "도넛이 12시부터 시계 방향으로 빠르게 채워지고, 다 차면 작은 조각이 바깥으로 툭 떨어져 나온다. 조각마다 % 숫자가 튀어나오고, 선이 그어지며 이름과 값이 적힌 딱지가 나온다. 가운데 숫자는 0부터 올라간다.",
  edit: "제목, 두 항목의 이름과 값, 단위, 출처.",
  data: { title: "지역별 미분양", source: "예시 숫자 — 실제 통계와 출처로 바꾸세요", unit: "호", items: [{ name: "수도권", v: 25 }, { name: "비수도권", v: 75 }] },
  build(k, D) { const sum = D.items[0].v + D.items[1].v, a = D.items[0].v / sum, C = k.C, at = (t, r) => [Math.sin(t * 6.283) * r, -Math.cos(t * 6.283) * r], m1 = at(a / 2, 222), m2 = at(a + (1 - a) / 2, 222);
    return k.g("donut", 660, 590, `<ellipse cx="0" cy="24" rx="330" ry="330" fill="rgba(20,28,45,.15)"/>` + `<g class="p2"><path class="s2" fill="${C.navy}"/></g><g class="p1"><path class="s1" fill="${C.red}"/></g>` + k.circ(0, 0, 135, "#fff") + k.t(0, 0, "전체", { s: 40, c: C.gray }) + k.t(0, 62, sum.toLocaleString(), { s: 66, cls: "sum" }))
      + k.g("n1", 660 + m1[0] * 1.13, 590 + m1[1] * 1.13 + 24, k.t(0, 0, Math.round(a * 100) + "%", { s: 60, c: "#fff" })) + k.g("n2", 660 + m2[0], 590 + m2[1] + 24, k.t(0, 0, Math.round((1 - a) * 100) + "%", { s: 66, c: "#fff" }))
      + k.path("l1", "M960 400 L1090 360 H1160", C.ink, 6) + k.path("l2", "M980 730 L1090 790 H1160", C.ink, 6)
      + D.items.map((x, i) => k.g("tg" + (i + 1), 1180, i ? 790 : 360, k.card(0, -95, 520, 190) + k.rect(0, -95, 22, 190, i ? C.navy : C.red, 11) + k.t(60, -18, x.name, { s: 50, a: "start" }) + k.t(480, 60, x.v.toLocaleString() + D.unit, { s: 78, a: "end", c: i ? C.navy : C.red }))).join(""); },
  play(tl, k, D) { const s = D.items[0].v + D.items[1].v, a = D.items[0].v / s; k.pop("donut", 0.3, { e: "power3.out" }); k.sweep("s1", 310, 0, 0, a, 0.6, 0.45, "power1.in"); k.sweep("s2", 310, 0, a, 1, 1.05, 0.8, "power2.out"); k.count("sum", 0, s, 0.6, 1.25);
    tl.to(k.q("p1"), { x: Math.sin(a * 3.1416) * 42, y: -Math.cos(a * 3.1416) * 42, duration: 0.45, ease: "back.out(2.5)" }, 1.95); k.pop("n1", 2.1); k.pop("n2", 2.25); k.draw("l1", 2.4, { d: 0.4 }); k.slide("tg1", 2.65, { x: 80 }); k.draw("l2", 3, { d: 0.4 }); k.slide("tg2", 3.25, { x: 80 }); } },

{ ko: "전국 지도에서 원그래프로", use: "전국 이야기를 지역 비율로 넘길 때", bg: "orange", dur: 7,
  look: "전국 시도 지도. 말하려는 지역(수도권)만 노란색이고 나머지는 흰색. 뒤에 오른쪽으로 큰 원그래프와 지역별 말풍선 딱지.",
  move: "수도권을 크게 확대한 지도로 시작해 전국으로 빠르게 줌아웃한다. 지도가 왼쪽으로 밀리면서 오른쪽에 원그래프가 돌며 채워지고, 말풍선 딱지가 지도와 그래프 위에 하나씩 톡톡 튀어나온다.",
  edit: "제목, 칠할 시도, 두 지역 이름과 비율, 출처.",
  data: { title: "어디에 몰려 있나", source: "예시 숫자 · 지도 Natural Earth", hot: ["11", "28", "41"], a: { name: "수도권", v: 30 }, b: { name: "비수도권", v: 70 } },
  build(k, D) { const C = k.C; return k.g("kr", 0, 0, `<g transform="translate(12 16)" opacity=".22">${k.map(() => C.ink, { st: C.ink })}</g>` + k.map((id) => (D.hot.includes(id) ? C.yellow : "#fff"), { st: "#9fb0cc", sw: 3 }))
    + k.g("pie", 1330, 590, `<circle cx="0" cy="18" r="300" fill="rgba(20,28,45,.2)"/><path class="w1" fill="${C.yellow}"/><path class="w2" fill="#fff"/>`)
    + k.g("v1", 1330 + 170, 590 - 120, k.t(0, 0, D.a.v + "%", { s: 84 })) + k.g("v2", 1330 - 90, 590 + 130, k.t(0, 0, D.b.v + "%", { s: 110 }))
    + k.g("b1", 480, 330, k.bubble(D.a.name, { s: 48, bg: C.ink, c: C.yellow })) + k.g("b2", 620, 690, k.bubble(D.b.name, { s: 48, bg: C.ink, c: "#fff" })); },
  play(tl, k, D) { const t = D.a.v / (D.a.v + D.b.v); const K = k.q("kr"); tl.fromTo(K, { x: 960 - 175 * 3.4, y: 690 - 205 * 3.4, scale: 3.4, svgOrigin: "0 0" }, { x: 960 - 290 * 0.84, y: 170, scale: 0.84, duration: 1.1, ease: "power3.inOut" }, 0.7);
    tl.to(K, { x: 330, duration: 0.8, ease: "power3.inOut" }, 2.1); k.pop("pie", 2.3); k.sweep("w1", 300, 0, 0, t, 2.6, 0.5, "power1.in"); k.sweep("w2", 300, 0, t, 1, 3.1, 0.8, "power2.out"); k.pop("b1", 3.3); k.pop("b2", 3.6); k.pop("v1", 3.9); k.pop("v2", 4.1); } },

{ ko: "연도 막대 + 마지막에 손 동그라미", use: "해마다 늘고 준 것", bg: "gray", dur: 6,
  look: "흰 판 위에 연도별 굵은 막대 여섯 개. 마지막 막대만 빨간색이고 나머지는 남색, 막대 위에 숫자.",
  move: "막대가 왼쪽부터 하나씩 통통 튀어 오르고 숫자가 따라 올라간다. 마지막 빨간 막대가 솟으면 빨간 손글씨 동그라미가 숫자를 감싸 그려지고, 옆에 말풍선이 뜬다.",
  edit: "제목, 연도와 값, 단위, 마지막 말풍선 문구, 출처.",
  data: { title: "연도별 거래량", source: "예시 숫자 — 실제 통계와 출처로 바꾸세요", unit: "만 건", note: "가장 적어요", items: [["1년", 98], ["2년", 84], ["3년", 72], ["4년", 61], ["5년", 50], ["6년", 33]] },
  build(k, D) { const C = k.C, mx = Math.max(...D.items.map((x) => x[1])), n = D.items.length, st = 1500 / n; return k.card(150, 190, 1620, 790) + k.line(220, 880, 1700, 880, "#b9c3cf", 5) + D.items.map((x, i) => { const h = (x[1] / mx) * 520, cx = 210 + st * (i + 0.5), last = i === n - 1, c = last ? C.red : C.navy; return k.g("bar", cx, 880, k.rect(-68, -h, 136, h, c, 12) + k.rect(-68, -h, 30, h, k.shade(c, 0.18), 12) + k.rect(-68, -14, 136, 14, c)) + k.g("num", cx, 880 - h - 24, k.t(0, 0, x[1], { s: last ? 72 : 54, c, cls: "c" + i })) + k.t(cx, 940, x[0], { s: 38, c: last ? C.red : C.ink }); }).join("") + k.t(250, 270, "(" + D.unit + ")", { s: 32, b: 1, c: C.gray, a: "start" })
    + (() => { const h = (D.items[n - 1][1] / mx) * 520, cx = 210 + st * (n - 0.5); return `<g transform="translate(${cx} ${880 - h - 48})">${k.hand("ring", 92, 62, C.red, 9)}</g>` + k.g("say", cx, 880 - h - 128, k.bubble(D.note, { s: 44, bg: C.red, c: "#fff", dx: -40 })); })(); },
  play(tl, k, D) { D.items.forEach((x, i) => k.count("c" + i, 0, x[1], 0.6 + i * 0.22, 0.6)); k.grow("bar", 0.6, { st: 0.22 }); k.pop("num", 0.75, { st: 0.22 }); const e = 0.8 + D.items.length * 0.22; k.punch("num:last-child", e); k.draw("ring", e + 0.3, { d: 0.7 }); k.pop("say", e + 1); } },

{ ko: "시세 꺾은선 + 정점 표시", use: "가격이 오르내린 흐름", bg: "navy", dur: 7,
  look: "남색 바탕에 옅은 가로 눈금, 노란 굵은 꺾은선과 아래쪽 옅은 면. 가장 높은 점과 지금 점에 딱지.",
  move: "선이 왼쪽에서 오른쪽으로 한 번에 그려지고 선 끝에 동그란 점이 따라 달린다. 정점을 지나는 순간 '최고' 딱지가 튀어나오고, 끝에 닿으면 '지금' 딱지와 함께 정점에서 지금까지 내려온 폭이 빨간 화살표로 표시된다.",
  edit: "제목, 시점과 값, 단위, 정점·지금 딱지 문구, 출처.",
  data: { title: "아파트 매매가 흐름", source: "예시 숫자 — 실제 실거래가로 바꾸세요", unit: "억", peak: "최고", now: "지금", x: ["1년 전", "", "", "6개월 전", "", "", "지금"], v: [6.2, 6.8, 7.9, 9.4, 8.6, 7.7, 7.4] },
  build(k, D) { const C = k.C, mn = Math.min(...D.v) * 0.85, mx = Math.max(...D.v) * 1.06, n = D.v.length, P = D.v.map((v, i) => [230 + (i * 1380) / (n - 1), 880 - ((v - mn) / (mx - mn)) * 580]), d = "M" + P.map((p) => p.join(" ")).join("L"), pk = D.v.indexOf(Math.max(...D.v)), a = P[pk], b = P[n - 1];
    return [0, 1, 2, 3, 4].map((i) => k.line(190, 880 - i * 145, 1680, 880 - i * 145, "rgba(255,255,255,.16)", 3)).join("") + `<clipPath id="lineclip"><rect class="cut" x="200" y="150" width="1480" height="800"/></clipPath><path clip-path="url(#lineclip)" d="${d}L${b[0]} 880L${P[0][0]} 880Z" fill="${C.yellow}" opacity=".2"/>` + k.path("ln", d, C.yellow, 14) + D.x.map((t, i) => (t ? k.t(P[i][0], 945, t, { s: 36, c: "#cfd9ee" }) : "")).join("")
      + `<g class="dot">${k.circ(0, 0, 22, "#fff") + k.circ(0, 0, 12, C.red)}</g>` + k.g("pk", a[0], a[1] - 34, k.bubble(`${D.peak} ${D.v[pk]}${D.unit}`, { s: 52, bg: C.yellow })) + k.path("gap0", `M${a[0] + 30} ${a[1]}H${b[0] + 40}`, "#fff", 4) + k.path("gap", `M${b[0] + 40} ${a[1] + 8}V${b[1] - 40}M${b[0] + 14} ${b[1] - 70}L${b[0] + 40} ${b[1] - 40}L${b[0] + 66} ${b[1] - 70}`, C.red, 12) + k.g("now", b[0], b[1] + 100, k.tag(`${D.now} ${D.v[n - 1]}${D.unit}`, { s: 48, bg: "#fff", c: C.ink })) + k.g("df", b[0] + 90, (a[1] + b[1]) / 2 + 6, k.t(0, 0, "-" + (Math.max(...D.v) - D.v[n - 1]).toFixed(1) + D.unit, { s: 54, c: "#ff8d80", a: "start" })); },
  play(tl, k, D) { const ln = k.q("ln")[0], n = D.v.length, pk = D.v.indexOf(Math.max(...D.v)), pts = ln.getAttribute("d").slice(1).split("L").map((s) => s.split(" ").map(Number)), L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const T = L[n - 1];
    k.val(0, 1, 0.6, 2.4, (t) => { ln.setAttribute("stroke-dashoffset", 1.001 - t); let i = 1; while (i < n - 1 && L[i] < t * T) i++; const r = (t * T - L[i - 1]) / (L[i] - L[i - 1]), x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * r, y = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * r; gsap.set(k.q("dot"), { x, y }); k.q("cut")[0].setAttribute("width", Math.max(0, x - 200)); }, "none");
    k.pop("pk", 0.6 + (2.4 * L[pk]) / T); k.pop("now", 3.05); k.draw("gap0", 3.5, { d: 0.5 }); k.draw("gap", 3.9, { d: 0.5 }); k.pop("df", 4.3); } },

{ ko: "두 선 사이가 벌어지고 좁아짐", use: "매매가와 전세가, 갭 이야기", bg: "sky", dur: 7,
  look: "매매가(빨강)와 전세가(파랑) 두 선. 두 선 사이는 옅은 색으로 채워지고, 가장 벌어진 곳과 좁은 곳에 세로 자와 딱지.",
  move: "두 선이 동시에 왼쪽부터 그려지며 사이 색이 따라 채워진다. 벌어진 곳에 세로 자가 그어지고 '갭 큼', 좁아진 곳에 '갭 작음' 딱지가 튀어나온다.",
  edit: "제목, 두 선 이름과 값, 표시할 두 시점, 딱지 문구, 출처.",
  data: { title: "매매가와 전세가의 간격", source: "예시 숫자 — 실제 시세로 바꾸세요", a: { name: "매매가", v: [5, 5.6, 6.8, 7.6, 7, 6.2, 5.8] }, b: { name: "전세가", v: [3.6, 3.8, 4, 4.2, 4.5, 4.8, 5] }, wide: 3, near: 6, wideText: "갭이 크다", nearText: "갭이 작다" },
  build(k, D) { const C = k.C, Y = (v) => 900 - (v - 2.8) * 135, X = (i) => 210 + i * 215, pa = D.a.v.map((v, i) => [X(i), Y(v)]), pb = D.b.v.map((v, i) => [X(i), Y(v)]), j = (p) => p.map((q) => q.join(" ")).join("L"); const rul = (cls, i, t, c) => { const x = X(i), y1 = Y(D.a.v[i]) + 14, y2 = Y(D.b.v[i]) - 14; return k.path(cls + "l", `M${x} ${y1}V${y2}M${x - 20} ${y1}H${x + 20}M${x - 20} ${y2}H${x + 20}`, C.ink, 7) + k.g(cls, x, Y(D.b.v[i]) + 104, k.tag(t, { s: 44, bg: c })); };
    return k.card(120, 185, 1680, 800) + `<clipPath id="gapclip"><rect class="cut" x="200" y="180" width="1300" height="800"/></clipPath><g clip-path="url(#gapclip)"><path d="M${j(pa)}L${j(pb.slice().reverse())}Z" fill="${C.yellow}" opacity=".42"/><path d="M${j(pa)}" fill="none" stroke="${C.red}" stroke-width="14" stroke-linejoin="round"/><path d="M${j(pb)}" fill="none" stroke="${C.blue}" stroke-width="14" stroke-linejoin="round"/></g>` + rul("w", D.wide, D.wideText, C.ink) + rul("e", D.near, D.nearText, C.red) + k.g("na", X(6) + 26, pa[6][1] - 34, k.t(0, 0, D.a.name, { s: 50, c: C.red, a: "start" })) + k.g("nb", X(6) + 26, pb[6][1] + 24, k.t(0, 0, D.b.name, { s: 50, c: C.blue, a: "start" })) + k.line(180, 930, 1560, 930, "#c5ced8", 5); },
  play(tl, k) { tl.from(k.q("cut"), { attr: { width: 0 }, duration: 2, ease: "power1.inOut" }, 0.5); k.slide("na", 2.3, { x: -30 }); k.slide("nb", 2.45, { x: -30 }); k.draw("wl", 2.9, { d: 0.4 }); k.pop("w", 3.2); k.draw("el", 3.9, { d: 0.4 }); k.pop("e", 4.2); k.punch("e", 4.9); } },

{ ko: "아파트 층이 쌓이는 막대 그래프", use: "단지·지역 가격이나 세대수 비교", bg: "teal", dur: 6,
  look: "막대 대신 입체 아파트 네 동. 값이 클수록 층이 높다. 아래에 이름, 위에 숫자 딱지. 가장 높은 동만 주황 띠.",
  move: "아파트가 층마다 차곡차곡 위로 쌓여 올라가고 숫자가 함께 올라간다. 가장 높은 동이 다 쌓이면 딱지가 한 번 크게 튄다.",
  edit: "제목, 네 항목 이름과 값, 단위, 출처.",
  data: { title: "㎡당 가격 비교", source: "예시 숫자 — 실제 시세로 바꾸세요", unit: "만원", items: [["가 단지", 620], ["나 단지", 780], ["다 단지", 1150], ["라 단지", 900]] },
  build(k, D) { const C = k.C, mx = Math.max(...D.items.map((x) => x[1])); return `<ellipse cx="960" cy="890" rx="880" ry="120" fill="rgba(0,0,0,.14)"/>` + D.items.map((x, i) => { const h = (x[1] / mx) * 520, X = 330 + i * 420, top = x[1] === mx; return `<clipPath id="fc${i}"><rect class="fl${i}" x="-200" y="${-h - 160}" width="400" height="${h + 300}"/></clipPath>` + k.g("ap", X, 850, `<g clip-path="url(#fc${i})">${k.apt({ w: 170, d: 100, h, ac: top ? C.orange : "#5b7fb8", no: String(101 + i) })}</g>`) + k.g("lb", X, 985, k.t(0, 0, x[0], { s: 44, c: "#fff" })) + k.g("tg" + (top ? " best" : ""), X, 850 - h - 96, k.rect(-120, -40, 240, 80, top ? C.yellow : "#fff", 40) + k.t(0, 17, x[1], { s: 46, cls: "c" + i, c: C.ink })); }).join("") + k.t(1770, 240, "(단위 " + D.unit + ")", { s: 32, b: 1, c: "#d8f1ef", a: "end" }); },
  play(tl, k, D) { const mx = Math.max(...D.items.map((x) => x[1])); D.items.forEach((x, i) => { const h = (x[1] / mx) * 520, at = 0.6 + i * 0.35; tl.from(k.q("fl" + i), { attr: { y: 60 }, duration: 1.2, ease: "steps(12)" }, at); k.count("c" + i, 0, x[1], at, 1.2); tl.from(k.q("tg")[i], { y: h - 20, duration: 1.2, ease: "steps(12)" }, at); tl.from(k.q("tg")[i], { opacity: 0, duration: 0.2 }, at); }); k.fade("lb", 0.5, { st: 0.35 }); k.punch("best", 3.1, { k: 1.3 }); } },

{ ko: "10채 가운데 N채", use: "비율을 집 개수로 쉽게", bg: "green", dur: 6,
  look: "똑같은 작은 집 열 채가 두 줄로 서 있고, 해당하는 집만 빨간 지붕, 나머지는 회색으로 바뀐다. 오른쪽 위에 '10채 중 N채' 큰 글자.",
  move: "집 열 채가 도미노처럼 차례로 튀어나온다. 해당하지 않는 집이 회색으로 가라앉고, 해당하는 집은 한 번씩 껑충 뛴다. 숫자가 0에서 N까지 올라가며 크게 찍힌다.",
  edit: "제목, N, 끝 문장, 출처.",
  data: { title: "열 채 가운데 몇 채?", source: "예시 숫자 — 실제 비율로 바꾸세요", n: 3, tail: "가 비어 있어요" },
  build(k, D) { const C = k.C; let s = ""; for (let i = 0; i < 10; i++) { const on = i < D.n; s += k.g("hs" + (on ? " hit" : " no"), 330 + (i % 5) * 315, i < 5 ? 510 : 760, k.house({ w: 122, d: 100, h: 76, rc: C.red }) + (on ? "" : `<g class="gr" opacity="0">${k.house({ w: 122, d: 100, h: 76, rc: "#8d9aa0", c: "#d3dad8", noShadow: 1 })}</g>`)); }
    const a = `10채 중 `, b = `채`, S = 84; return s + k.g("ln", 960, 955, k.t(-300, 0, a, { s: S, c: "#fff" }) + k.t(-60, 12, D.n, { s: 150, c: C.yellow, cls: "n", st: "#1d5f3c", sw: 16 }) + k.t(30, 0, b + D.tail, { s: S, c: "#fff", a: "start" })); },
  play(tl, k, D) { k.pop("hs", 0.5, { st: 0.09 }); tl.to(k.q("gr"), { opacity: 1, duration: 0.35, stagger: 0.05, ease: "none" }, 1.9); tl.to(k.q("hit"), { y: -46, duration: 0.24, ease: "power2.out", yoyo: true, repeat: 1, stagger: 0.28 }, 2.5); k.slide("ln", 2.3, { y: 50 }); k.count("n", 0, D.n, 2.5, 0.28 * D.n, undefined, "none"); } },

{ ko: "순위 가로 막대가 달리기", use: "지역·단지 순위", bg: "cream", dur: 6,
  look: "가로 막대 다섯 줄. 왼쪽에 순위 동그라미와 이름, 막대 끝에 숫자. 1위만 빨간색.",
  move: "막대가 아래 순위부터 차례로 오른쪽으로 뻗어 나가고 숫자가 함께 올라간다. 1위 막대가 맨 마지막에 힘 있게 치고 나가 끝에서 튕기고, 1위 표시가 붙는다.",
  edit: "제목, 다섯 항목 이름과 값, 단위, 출처.",
  data: { title: "많이 오른 지역", source: "예시 숫자 — 실제 통계와 출처로 바꾸세요", unit: "%", items: [["가 지역", 4.8], ["나 지역", 3.9], ["다 지역", 3.1], ["라 지역", 2.4], ["마 지역", 1.6]] },
  build(k, D) { const C = k.C, mx = D.items[0][1]; return D.items.map((x, i) => { const y = 270 + i * 148, w = (x[1] / mx) * 1020, c = i ? [0, "#36507f", "#5673a6", "#8098c0", "#a5b6d3"][i] : C.red; return k.g("rk", 200, y, k.circ(0, 0, 46, i ? C.ink : C.red) + k.t(0, 19, i + 1, { s: 54, c: "#fff" })) + k.g("nm", 280, y + 18, k.t(0, 0, x[0], { s: 52, a: "start" })) + k.g("br b" + i, 510, y, k.rect(0, -44, w, 100, "rgba(20,28,45,.13)", 14) + k.rect(0, -50, w, 100, c, 14) + k.rect(0, -50, w, 26, k.shade(c, 0.16), 14)) + `<g class="v${i}" transform="translate(${510 + w + 30} ${y + 24})">${k.t(0, 0, x[1], { s: i ? 62 : 88, c: i ? C.ink : C.red, a: "start", cls: "c" + i })}</g>`; }).join(""); },
  play(tl, k, D) { const mx = D.items[0][1]; k.pop("rk", 0.4, { st: 0.07 }); k.slide("nm", 0.5, { x: -40, st: 0.07 }); D.items.forEach((x, i) => { const at = i ? 0.9 + (4 - i) * 0.22 : 2.1, d = i ? 0.8 : 1, w = (x[1] / mx) * 1020, e = i ? "power3.out" : "back.out(1.25)"; k.wide("b" + i, at, { d, e }); k.val(0, 1, at, d, (t) => { const g = k.q("v" + i)[0]; g.setAttribute("transform", `translate(${510 + w * t + 30} ${294 + i * 148})`); g.querySelector("text").textContent = (x[1] * Math.min(1, t)).toFixed(1) + D.unit; }, e); }); k.punch("rk:first-child", 3.1); k.shake(3.05, 8); } },

{ ko: "지도 색이 지역별로 물들기", use: "지역별 시세·분양 열기 비교", bg: "gray", dur: 6,
  look: "전국 시도 지도가 가운데, 값이 클수록 진한 빨강. 왼쪽에 색 단계표, 오른쪽에 가장 높은 지역 딱지 세 개.",
  move: "하얀 지도가 떠오른 뒤 북쪽부터 차례로 색이 물든다. 다 물들면 높은 지역에서 선이 이어지며 오른쪽 딱지가 하나씩 나온다.",
  edit: "제목, 시도별 단계(1~5), 딱지에 쓸 지역 셋, 출처.",
  data: { title: "지역별 가격 온도", source: "예시 색 — 실제 통계로 바꾸세요 · 지도 Natural Earth", lv: { 11: 5, 41: 4, 28: 3, 50: 4, 30: 3, 43: 2, 44: 2, 42: 1, 47: 1, 27: 2, 45: 1, 46: 1, 29: 2, 48: 2, 31: 3, 26: 4, 49: 2 }, top: [["11", "서울"], ["50", "세종"], ["26", "부산"]] },
  build(k, D) { const C = k.C, S = 0.86, X = 700, Y = 165; return `<g transform="translate(${X} ${Y}) scale(${S})"><g class="kr"><g transform="translate(10 16)" opacity=".18">${k.map(() => C.ink, { st: C.ink })}</g>${k.map(() => "#fff", { st: "#9aa6b4", sw: 2.5 })}</g></g>`
    + ["#fde3d3", "#fbb894", "#f58559", "#e24a33", "#a81a1a"].map((c, i) => k.g("lg", 240, 830 - i * 82, k.rect(0, 0, 96, 82, c) + (i === 0 || i === 4 ? k.t(126, 56, i ? "높음" : "낮음", { s: 42, a: "start" }) : ""))).join("")
    + D.top.map((t, i) => { const p = k.at(t[0]), y = 330 + i * 230, x0 = X + p[0] * S, y0 = Y + p[1] * S; return k.path("ld" + i, `M${x0} ${y0}L1250 ${y}H1330`, C.ink, 5) + k.g("dt" + i, x0, y0, k.circ(0, 0, 12, C.ink) + k.circ(0, 0, 5, "#fff")) + k.g("tg" + i, 1350, y, k.card(0, -62, 360, 124, { r: 62 }) + k.circ(62, 0, 40, C.red) + k.t(62, 17, i + 1, { s: 48, c: "#fff" }) + k.t(126, 20, t[1], { s: 56, a: "start" })); }).join(""); },
  play(tl, k, D) { const col = ["", "#fde3d3", "#fbb894", "#f58559", "#e24a33", "#a81a1a"]; k.slide("kr", 0.3, { y: 60 }); k.wide("lg", 0.6, { st: 0.08 }); Object.keys(D.lv).sort((a, b) => k.k.at(a)[1] - k.k.at(b)[1]).forEach((id, i) => tl.to(k.q("kr > path.m-" + id), { attr: { fill: col[D.lv[id]] }, duration: 0.3, ease: "none" }, 1 + i * 0.08)); D.top.forEach((t, i) => { const at = 2.7 + i * 0.55; k.pop("dt" + i, at, { d: 0.3 }); k.draw("ld" + i, at + 0.1, { d: 0.35 }); k.slide("tg" + i, at + 0.4, { x: 60 }); }); } },

{ ko: "금리 계단과 이자 동전 더미", use: "금리가 오르면 이자가 느는 설명", bg: "navy", dur: 7,
  look: "왼쪽 아래에서 오른쪽 위로 오르는 금리 계단. 계단마다 동전 더미가 놓이고 위로 갈수록 커진다. 사람이 계단을 오른다.",
  move: "계단이 한 칸씩 솟고, 칸마다 금리 숫자가 붙는다. 사람이 한 칸씩 뛰어오를 때마다 등 뒤 동전 더미가 커지고, 맨 위에서 고개를 숙이며 '이자도 같이 오른다' 말풍선.",
  edit: "제목, 단계별 금리, 말풍선 문구, 출처.",
  data: { title: "금리가 한 칸 오를 때마다", source: "예시 금리 — 실제 금리로 바꾸세요", rate: ["2%", "3%", "4%", "5%"], say: "이자도 같이 올라요" },
  build(k, D) { const C = k.C, c = ["#5f7fbd", "#8b8fc0", "#d99a86", "#e2574c"]; return D.rate.map((r, i) => k.g("st", 260 + i * 350, 960, k.rect(0, -(110 + i * 118), 350, 110 + i * 118, c[i]) + k.rect(0, -(110 + i * 118), 350, 22, k.shade(c[i], 0.35)) + k.t(175, -(110 + i * 118) + 88, r, { s: 70, c: "#fff" }))).join("")
      + `<g class="me"><g class="ok">${k.person({ c: C.yellow, s: 1.25 })}</g><g class="wo" opacity="0">${k.person({ c: C.yellow, s: 1.25, mood: "sad" })}</g><g transform="translate(92 0)"><g class="bg">${k.bag("이자", { ts: 34 })}</g></g><g transform="translate(-10 -190)"><g class="say">${k.bubble(D.say, { s: 46, dx: -170 })}</g></g></g>`; },
  play(tl, k) { k.grow("st", 0.4, { st: 0.15 }); const Y = (i) => 960 - 110 - i * 118, X = (i) => 390 + i * 350; gsap.set(k.q("me"), { x: X(0), y: Y(0) }); tl.from(k.q("me"), { opacity: 0, duration: 0.2 }, 1.1); gsap.set(k.q("bg"), { scale: 0.6, svgOrigin: "0 0" }); for (let i = 1; i < 4; i++) { const at = 1 + i * 0.85; tl.to(k.q("me"), { x: X(i), duration: 0.5, ease: "power1.inOut" }, at); tl.to(k.q("me"), { keyframes: [{ y: Y(i) - 90, ease: "power2.out" }, { y: Y(i), ease: "power2.in" }], duration: 0.5 }, at); tl.to(k.q("bg"), { scale: 0.6 + i * 0.32, svgOrigin: "0 0", duration: 0.3, ease: "back.out(3)" }, at + 0.45); } tl.set(k.q("ok"), { opacity: 0 }, 4.1); tl.set(k.q("wo"), { opacity: 1 }, 4.1); k.pop("say", 4.4); } },

{ ko: "거래량 막대 위로 가격선", use: "거래가 먼저, 가격은 뒤따름", bg: "dark", dur: 7,
  look: "짙은 바탕. 아래에 거래량 막대 열 개(청록), 위에 가격선(노랑). 거래량이 꺾인 자리와 가격이 꺾인 자리에 세로 점선.",
  move: "막대가 먼저 차르륵 올라오고, 이어 가격선이 그려진다. 거래량이 꺾인 자리에 '거래 먼저', 몇 칸 뒤 가격이 꺾인 자리에 '가격은 나중' 딱지가 뜨고 두 점선 사이를 화살표가 잇는다.",
  edit: "제목, 거래량·가격 값, 꺾인 자리 두 곳, 딱지 문구, 출처.",
  data: { title: "거래량과 가격", source: "예시 숫자 — 실제 통계로 바꾸세요", vol: [30, 42, 60, 78, 90, 70, 50, 38, 30, 26], price: [40, 43, 49, 57, 66, 74, 80, 77, 69, 62], a: 4, b: 6, at: "거래 먼저", bt: "가격은 나중", names: ["거래량", "가격"] },
  build(k, D) { const C = k.C, X = (i) => 260 + i * 156, V = (v) => v * 3.6, Yp = (v) => 760 - v * 5.2; return k.line(170, 920, 1750, 920, "#5d6880", 5) + D.vol.map((v, i) => k.g("vb", X(i), 920, k.rect(-48, -V(v), 96, V(v), i === D.a ? C.yellow : "#6f95c9", 8))).join("") + k.path("pr", "M" + D.price.map((v, i) => X(i) + " " + Yp(v)).join("L"), "#f0927c", 13) + k.g("nv", 190, 975, k.circ(0, -13, 15, "#6f95c9") + k.t(30, 0, D.names[0], { s: 38, c: "#fff", a: "start" })) + k.g("np", 400, 975, k.circ(0, -13, 15, "#f0927c") + k.t(30, 0, D.names[1], { s: 38, c: "#fff", a: "start" }))
      + [["a", D.a, D.at, C.yellow, C.ink], ["b", D.b, D.bt, "#f0927c", "#fff"]].map(([n, i, t, bg, c]) => k.line(X(i), 290, X(i), 915, bg, 5, `stroke-dasharray="4 16" class="dl${n}"`) + k.g("t" + n, X(i) + (n === "a" ? -90 : 110), 250, k.tag(t, { s: 48, bg, c }))).join("") + k.g("ar", X(D.a) + 22, 345, k.arrow((D.b - D.a) * 156 - 44, 26, "#fff")); },
  play(tl, k) { k.grow("vb", 0.5, { st: 0.07, d: 0.5 }); k.fade("nv", 0.6); k.draw("pr", 1.4, { d: 1.6 }); k.fade("np", 1.4); k.fade("dla", 3.1); k.pop("ta", 3.2); k.wide("ar", 3.8); k.fade("dlb", 4.2); k.pop("tb", 4.3); } },

{ ko: "시장 온도계 바늘", use: "매수·매도 분위기 한 장면", bg: "cream", dur: 6,
  look: "반원 계기판이 파랑(차가움)에서 빨강(뜨거움)까지 다섯 칸. 굵은 바늘과 아래 큰 결과 글자. 양쪽에 집 살 사람·집 팔 사람.",
  move: "반원이 왼쪽부터 칸칸이 채워지고 바늘이 좌우로 크게 흔들리다가 결과 자리에서 멈춘다. 멈추는 순간 결과 글자가 쾅 찍힌다.",
  edit: "제목, 바늘 위치(0~100), 결과 글자, 출처.",
  data: { title: "지금 시장 온도는", source: "예시 — 실제 지수로 바꾸세요", v: 72, word: "따뜻해지는 중", l: "차가움", r: "뜨거움" },
  build(k, D) { const C = k.C, c = ["#4a70c4", "#93b3e0", "#ecd9a6", "#eba582", "#e2574c"]; return `<g transform="translate(960 760)">${c.map((x, i) => `<g class="sg"><path d="${k.sector(520, 330, -0.25 + i * 0.1 + 0.002, -0.25 + (i + 1) * 0.1 - 0.002)}" fill="${x}"/></g>`).join("")}<g class="nd">${k.poly([[-20, 0], [20, 0], [5, -440], [-5, -440]], C.ink)}</g>${k.circ(0, 0, 54, C.ink) + k.circ(0, 0, 24, "#fff")}</g>` + k.g("lr", 520, 820, k.t(0, 0, D.l, { s: 46, c: C.blue })) + k.g("lr", 1400, 820, k.t(0, 0, D.r, { s: 46, c: C.red })) + k.g("wd", 960, 930, k.tag(D.word, { s: 76, bg: C.ink, c: C.yellow }))
      + k.g("pp", 250, 900, k.person({ c: C.blue, s: 1.5, mood: "flat" })) + k.g("pp", 1670, 900, k.person({ c: C.red, s: 1.5, arm: "up", long: 1 })); },
  play(tl, k, D) { k.pop("sg", 0.3, { st: 0.12 }); k.fade("lr", 1); k.pop("pp", 1, { st: 0.15 }); const n = k.q("nd"), R = (v) => -90 + v * 1.8; gsap.set(n, { rotation: -90, svgOrigin: "0 0" }); [[96, 0.6], [22, 0.55], [D.v + 9, 0.5], [D.v - 4, 0.3], [D.v, 0.25]].reduce((at, [v, d]) => { tl.to(n, { rotation: R(v), svgOrigin: "0 0", duration: d, ease: "sine.inOut" }, at); return at + d; }, 1.2); k.slam("wd", 3.45); } },
] };
