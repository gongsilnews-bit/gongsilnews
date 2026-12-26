/* 부동산 모션그래픽 새 디자인 도구 (2026-12-26) — 한 화면에 하나만 크게 · 흰색 또는 검정 바탕 · 강조색 하나 · 입체는 CSS 3D 건축 모형
 * window.__timelines[id] = RE2.make({ id, dark, dur, data, css, html(h, D), play(tl, h, D) }) */
(function () {
  if (window.RE2) return;
  const A = "#ff5a1f", f = (n) => Math.round(n * 100) / 100;
  const h = {
    A,
    /** 입체 상자 — 바닥 왼쪽 위 (x,y,z). c = [윗면, 앞면, 옆면], 면마다 배경을 따로 줄 수 있다 */
    box: (x, y, z, w, d, ht, c, cls = "") => { const F = (ww, hh, tr, bg) => `<i style="width:${f(ww)}px;height:${f(hh)}px;transform:${tr};background:${bg}"></i>`; return `<b class="bx ${cls}" style="transform:translate3d(${f(x)}px,${f(y)}px,${f(z)}px)">${F(w, d, `translateZ(${f(ht)}px)`, c[0])}${F(w, ht, `translate3d(0,${f(d)}px,${f(ht)}px) rotateX(-90deg)`, c[1])}${F(d, ht, `translate3d(${f(w)}px,${f(d)}px,${f(ht)}px) rotateZ(-90deg) rotateX(-90deg)`, c[2])}${F(d, ht, `translate3d(0,0,${f(ht)}px) rotateZ(90deg) rotateX(-90deg)`, c[2])}</b>`; },
    /** 건축 모형 한 층 — 유리 몸통 + 얇은 바닥판 */
    floor: (x, y, z, w, d, ht, on, cls = "") => { const m = (c1, c2) => `repeating-linear-gradient(90deg,${c1} 0 2px,transparent 2px 26px),${c2}`, g = on ? [["#ff7a45", "#ff7a45", "#e14a12"], m("rgba(255,255,255,.45)", "#ff6a30"), m("rgba(255,255,255,.3)", "#dc4a14")] : [["#fff"], m("rgba(255,255,255,.5)", "linear-gradient(#59636f,#7c8793)"), m("rgba(255,255,255,.28)", "linear-gradient(#39424d,#55606c)")], s = on ? ["#ff8a5a", "#ff7038", "#d9480f"] : ["#fdfdfc", "#f1f1ee", "#cfd1d1"];
      return `<b class="fl ${cls}">${h.box(x + 7, y + 7, z, w - 14, d - 14, ht - 9, ["#fff", g[1], g[2]])}${h.box(x, y, z + ht - 9, w, d, 9, s)}</b>`; },
    /** 가려진 채 솟는 글자. o: c 색 · a "c"|"r" 맞춤 기준 · b 보통 굵기 · o 흐리기 · cap 묶음 이름 */
    T: (x, y, size, text, cls = "t", o = {}) => `<div class="p ${o.cap || ""}" style="left:${x}px;top:${y}px;font-size:${size}px;line-height:1.2;white-space:nowrap;${o.b ? 'font-family:REBold;letter-spacing:-.02em;' : ""}${o.c ? `color:${o.c};` : ""}${o.o ? `opacity:${o.o};` : ""}${o.a ? `transform:translateX(${o.a === "c" ? -50 : -100}%);` : ""}"><span class="mk"><span class="${cls}">${text}</span></span></div>`,
    /** 큰 숫자 + 단위 */
    N: (x, y, size, unit, cls = "nn", c = "") => `<div class="p" style="left:${x}px;top:${y}px;font-size:${size}px;line-height:1.05;white-space:nowrap;font-variant-numeric:tabular-nums;${c ? `color:${c};` : ""}"><span class="${cls}">0</span><span class="nu" style="font-size:.5em;margin-left:.04em">${unit}</span></div>`,
    svg: (s, st = "") => `<svg class="p" style="left:0;top:0;overflow:visible;${st}" width="1920" height="1080" viewBox="0 0 1920 1080">${s}</svg>`,
    /** 건물 — 하얀 모형(.a)과 주황 모형(.b)을 겹쳐 둔다. m.on(".이름", 시각) 으로 켠다 */
    tw: (x, y, w, n, ht, cls, d = w) => { const g = (c) => Array.from({ length: n }, (_, j) => h.floor(0, 0, j * ht, w, d, ht, c)).join(""); return `<b class="w3" style="transform:translate3d(${x}px,${y}px,0)">${h.sh(w, d)}<b class="w3 ${cls}"><b class="w3 a">${g(false)}</b><b class="w3 b" style="opacity:0">${g(true)}</b></b></b>`; },
    sh: (w, d = w, p = 90, o = 0.28) => `<b class="bx"><i style="width:${w + p * 2}px;height:${d + p * 2}px;transform:translate3d(${-p}px,${-p}px,-1px);background:radial-gradient(closest-side,rgba(40,40,36,${o}),rgba(40,40,36,0))"></i></b>`,
    /** 땅판 */
    land: (w, d = w, c = "linear-gradient(135deg,#fafaf7,#ecece7)") => `<b class="w3" style="transform:translateZ(-18px)">${h.sh(w, d, 180)}</b>${h.box(0, 0, -18, w, d, 18, [c, "#dcdcd6", "#c2c3bf"])}`,
    /** 서 있는 글자판 — 앞을 본다 */
    sign: (x, y, z, w, size, text, cls = "sg", c = "") => `<i class="p ${cls}" style="font-style:normal;left:0;top:0;width:${w}px;text-align:center;white-space:nowrap;font-size:${size}px;line-height:1.2;${c ? `color:${c};` : ""}transform-origin:0 0;transform:translate3d(${x}px,${y}px,${z}px) rotateX(-90deg)">${text}</i>`,
    /** 입체 무대 — 화면 (cx,cy)에 w×d 바닥 가운데를 둔다. m.view 로 돌린다 */
    st: (cx, cy, w, d, s, pp = 3600) => `<div class="p" style="left:${cx}px;top:${cy}px;perspective:${pp}px"><b class="w3 orb"><b class="w3 spin"><b class="w3" style="transform:translate3d(${-w / 2}px,${-d / 2}px,0)">${s}</b></b></b></div>`,
    /** 가운데 글자 */
    C: (y, size, text, cls = "t", o = {}) => h.T(960, y, size, text, cls, { a: "c", ...o }),
    /** 가림 없는 가운데 줄 — 크기·위치를 통째로 움직일 때 */
    W: (y, size, text, cls = "w", o = {}) => `<div class="p ${cls}" style="left:0;top:${y}px;width:1920px;text-align:center;font-size:${size}px;line-height:1.15;white-space:nowrap;${o.c ? `color:${o.c};` : ""}${o.b ? "font-family:REBold;letter-spacing:-.02em;" : ""}">${text}</div>`,
    /** 화면 가득 한 겹 */
    F: (s = "", cls = "f", st = "") => `<div class="p ${cls}" style="left:0;top:0;width:1920px;height:1080px;${st}">${s}</div>`,
    /** 같은 그림을 n 줄로 썬 것 — v 면 세로로 썬다 */
    SL: (n, s, cls = "sl", v = 0) => Array.from({ length: n }, (_, i) => { const a = f((i * 100) / n - 0.05), b = f(100 - ((i + 1) * 100) / n - 0.05); return h.F(s, cls, `clip-path:inset(${v ? `0 ${b}% 0 ${a}%` : `${a}% 0 ${b}% 0`})`); }).join(""),
    /** 사진 색 — 흑백이 기본, D.color 가 true 면 컬러 그대로. x = 덧붙일 filter */
    color: false,
    pf: (x = "") => `${h.color ? "contrast(1.02)" : "grayscale(1) contrast(1.06)"}${x}`,
    /** 사진 — 이름은 assets/p-이름.jpg (apt bldg offi office one sale villa). 다른 사진은 "주소.jpg" 를 그대로 */
    ph: (n, st = "inset:0", cls = "", dim = 0) => `<div class="p ph ${cls}" style="${st};background:${dim ? `linear-gradient(rgba(12,12,13,${dim}),rgba(12,12,13,${dim})),` : ""}url(${/[./]/.test(n) ? n : `assets/p-${n}.jpg`}) center/cover;filter:${h.pf()}"></div>`,
    /** 전환용 두 화면 — .A(사진+흰 글자) .B(밝은 바탕+검정 글자). D: a, b, pa, bg("light"|"dark"|"orange"|사진 이름) */
    AB: (D) => { const bg = D.bg || "light", t = (x, c, cls) => `<div class="p" style="left:0;top:0;width:1920px;height:1080px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:230px;line-height:1.15;white-space:nowrap;color:${c}"><span class="mk"><span class="${cls}">${x}</span></span></div>`, L = { light: ["radial-gradient(1300px 900px at 50% 42%,#f8f8f5,#e9e9e4)", "#111"], dark: ["radial-gradient(1200px 800px at 50% 42%,#1f1f21,#0c0c0d)", "#f4f3ef"], orange: [A, "#fff"] }[bg];
      return `<div class="p B" style="left:0;top:0;width:1920px;height:1080px;overflow:hidden;background:${L ? L[0] : "#111"}">${L ? "" : h.ph(bg, "inset:0", "bi", 0.35)}${t(D.b, L ? L[1] : "#fff", "tb")}</div><div class="p A" style="left:0;top:0;width:1920px;height:1080px;overflow:hidden;background:#111">${h.ph(D.pa || "apt", "inset:0", "ai", 0.38)}${t(D.a, "#fff", "ta")}</div>`; },
    /** 굵은 선 그림 — check · x · arrow · play · bell · heart */
    ic: (n, s = 60, c = "currentColor", w = 9) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 60 60" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${{ check: '<path d="M12 32L26 45L49 17"/>', x: '<path d="M15 15L45 45M45 15L15 45"/>', arrow: '<path d="M10 30H49M34 15L50 30L34 45"/>', play: `<path d="M18 12L48 30L18 48Z" fill="${c}"/>`, bell: '<path d="M14 42V28a16 16 0 0 1 32 0V42H8H52M26 52H34"/>', heart: `<path d="M30 50C-6 26 14 4 30 19C46 4 66 26 30 50Z" fill="${c}"/>` }[n]}</svg>`,
    /** 서류 한 장 */
    page: (x, y, w, ht, s) => `<div class="p" style="left:${x}px;top:${y}px;perspective:2400px"><div class="pg" style="position:relative;width:${w}px;height:${ht}px;background:#fff;color:#111;border-radius:18px;box-shadow:0 70px 110px -30px rgba(30,30,25,.35),0 8px 22px rgba(30,30,25,.1)">${s}</div></div>`,
    chars: (t, cls = "ch") => [...t].map((c) => `<span class="mk"><span class="${cls}">${c === " " ? "&nbsp;" : c}</span></span>`).join(""),
  };
  function make(o) {
    const root = [...document.querySelectorAll("[data-composition-id]")].filter((e) => e.getAttribute("data-composition-id") === o.id).pop(), D = o.data || {}, st = document.createElement("div"), k = "r2-" + o.id;
    h.color = !!D.color;
    st.className = "r2 " + k; st.style.cssText = `position:absolute;inset:0;overflow:hidden;color:${o.dark ? "#f4f3ef" : "#111"};background:${o.dark ? "radial-gradient(1200px 800px at 50% 42%,#1b1b1d,#0c0c0d)" : "radial-gradient(1300px 900px at 50% 42%,#f8f8f5,#e9e9e4)"}`;
    const [wa, wb] = o.push ? [`<div class="p sc" style="left:0;top:0;width:1920px;height:1080px">`, "</div>"] : ["", ""];
    st.innerHTML = `<style>.r2{font-family:"REHeavy",sans-serif;letter-spacing:-.045em}.r2 *{box-sizing:border-box}.${k} .s{font-family:"REBold";letter-spacing:-.02em}.${k} .p{position:absolute}.${k} .mk{display:inline-block;overflow:hidden;vertical-align:top}.${k} .mk>span{display:inline-block}.${k} .bx,.${k} .fl,.${k} .w3{position:absolute;left:0;top:0;transform-style:preserve-3d}.${k} .bx i{position:absolute;left:0;top:0;transform-origin:0 0}.${k} .src{position:absolute;right:64px;bottom:46px;font:24px "REBold";letter-spacing:-.02em;opacity:.42}${o.css || ""}</style>${wa}${o.html(h, D)}${wb}${D.source ? `<div class="src">${D.source}</div>` : ""}`;
    root.appendChild(st);
    const tl = gsap.timeline({ paused: true }), q = (s) => st.querySelectorAll(s);
    const Z = new Map(), m = { q, A, h,
      val: (a, b, at, d, fn, e = "power3.out") => { let c = a; const t = { get v() { return c; }, set v(x) { c = x; fn(x); } }; fn(a); tl.fromTo(t, { v: a }, { v: b, duration: d, ease: e }, at); },
      num: (s, a, b, at, d, fmt = (n) => Math.round(n), e) => m.val(a, b, at, d, (n) => q(s).forEach((x) => { x.textContent = fmt(n); }), e),
      rise: (s, at, o2 = {}) => tl.from(q(s), { yPercent: 110, duration: o2.d || 0.8, ease: "expo.out", stagger: o2.st ?? 0.035 }, at),
      out: (s, at) => tl.to(q(s), { yPercent: -110, duration: 0.4, ease: "power3.in" }, at),
      on: (s, at, up = 0) => { tl.set(q(s + ">.b"), { opacity: 1 }, at); tl.set(q(s + ">.a"), { opacity: 0 }, at); if (up) tl.to(q(s), { z: "+=" + up, duration: 0.5, ease: "back.out(2)" }, at); },
      view: (x0, x1, z0, z1, d, at = 0, e = "sine.inOut") => { tl.fromTo(q(".orb"), { rotationX: x0 }, { rotationX: x1, duration: d, ease: e, immediateRender: !at }, at); tl.fromTo(q(".spin"), { rotationZ: z0 }, { rotationZ: z1, duration: d, ease: e, immediateRender: !at }, at); },
      up: (s, at, st = 0.1) => tl.from(q(s), { scaleZ: 0.01, duration: 0.9, ease: "expo.out", stagger: st }, at),
      /** 높이만 늘이고 줄이기 — GSAP 3 는 scaleZ 를 그리지 않아 직접 쓴다. rz = 바닥에서 솟기 */
      sz: (s, a, b, at, d, e = "expo.out", st = 0) => q(s).forEach((x, i) => { if (!Z.has(x)) Z.set(x, []); Z.get(x).push([at + i * st, d, a, b, gsap.parseEase(e)]); }),
      rz: (s, at, st = 0.1) => m.sz(s, 0.001, 1, at, 0.9, "expo.out", st),
      pop: (s, at, o2 = {}) => tl.from(q(s), { scale: 0, transformOrigin: o2.o || "50% 50%", duration: o2.d || 0.6, ease: "back.out(1.7)", stagger: o2.st || 0 }, at),
      to: (s, v, at, d = 0.8, e = "expo.inOut") => tl.to(q(s), { ...v, duration: d, ease: e }, at),
      from: (s, v, at, d = 0.8, e = "expo.out", st = 0) => tl.from(q(s), { ...v, duration: d, ease: e, stagger: st }, at),
      set: (s, v, at) => (at ? tl.set(q(s), v, at) : gsap.set(q(s), v)),
      cut: (s, a, b, at, d = 0.8, e = "expo.inOut") => tl.fromTo(q(s), { clipPath: a }, { clipPath: b, duration: d, ease: e, immediateRender: true }, at),
      ab: () => { tl.fromTo(q(".ai"), { scale: 1.12 }, { scale: 1, duration: 3, ease: "none" }, 0); tl.from(q(".ta"), { yPercent: 110, duration: 0.7, ease: "expo.out" }, 0.05); },
      gx: (s, at, o2 = {}) => tl.from(q(s), { scaleX: 0, transformOrigin: o2.o || "0 50%", duration: o2.d || 0.9, ease: o2.e || "expo.out", stagger: o2.st || 0 }, at),
      gy: (s, at, o2 = {}) => tl.from(q(s), { scaleY: 0, transformOrigin: "50% 100%", duration: o2.d || 0.9, ease: "expo.out", stagger: o2.st || 0 }, at),
      draw: (s, at, d = 1.2, e = "power2.inOut") => q(s).forEach((x) => { const L = x.getTotalLength(); x.style.strokeDasharray = L + " " + (L + 9); tl.fromTo(x, { strokeDashoffset: L + 1 }, { strokeDashoffset: 0, duration: d, ease: e }, at); }),
      fade: (s, at, o2 = {}) => tl.from(q(s === ".nn" ? ".nn,.nu" : s), { opacity: 0, y: o2.y ?? 18, duration: o2.d || 0.6, ease: "power3.out", stagger: o2.st || 0 }, at) };
    // 카메라 — cam: [[0,x,y,배율],[시각,x,y,배율,걸리는 시간]…]. 빨리 출발해 부드럽게 서고, 멈춘 동안에도 3.5% 다가간다
    if (o.push) { const K = o.cam || [[0, 960, 540, 1.5], [0.15, 960, 540, 1, 1]], sc = q(".sc")[0]; sc.style.transformOrigin = "0 0";
      m.val(0, o.dur, 0, o.dur, (t) => { let [, x, y, s] = K[0]; for (const [a, X, Y, S, d] of K.slice(1)) { const u = Math.min(1, Math.max(0, (t - a) / d)), p = 0.45 * (1 - 2 ** (-10 * u)) / (1 - 2 ** -10) + 0.55 * u * u * u * (u * (6 * u - 15) + 10); x += (X - x) * p; y += (Y - y) * p; s *= (S / s) ** p; } s *= 1 + (0.035 * t) / o.dur; sc.style.transform = `translate(${960 - x * s}px,${540 - y * s}px) scale(${s})`; }, "none"); }
    o.play(tl, m, D);
    if (Z.size) m.val(0, o.dur, 0, o.dur, (t) => Z.forEach((L, x) => { let v = L[0][2]; for (const [at, d, a, b, e] of L) if (t >= at) v = a + (b - a) * e(Math.min(1, (t - at) / d)); x.style.scale = `1 1 ${Math.max(0.001, v)}`; }), "none");
    tl.set({}, {}, o.dur); return tl;
  }
  window.RE2 = { make, h };
})();
