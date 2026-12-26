/* 덧붙이는 전환·카메라·글자 등장·자막·바탕 (2026-12-26 롱폼 L101~L500) */
FILM.ext(({ CAM, TR, TE, CAP, PATS, TXS, D, clip, cover, add, lum }) => {
  const S = (f, sfx) => Object.assign(f, { sfx });
  /* ── 전환 ── */
  Object.assign(TR, {
    blinds: S((tl, a, b, o, t) => { const n = 8, w = 100 / n, poly = (k) => "polygon(" + Array.from({ length: n }, (_, i) => { const y0 = i * w, y1 = y0 + w * k; return `0 ${y0}%,100% ${y0}%,100% ${y1}%,0 ${y1}%`; }).join(",") + ")"; tl.fromTo(b, { clipPath: poly(0) }, { clipPath: poly(1.02), duration: D, ease: "power2.inOut" }, t).set(b, { clipPath: "none" }, t + D + 0.02); }, "swish"),
    clock: S((tl, a, b, o, t) => { const v = { k: 0 }; tl.fromTo(v, { k: 0 }, { k: 1, duration: 0.55, ease: "power2.inOut", onUpdate: () => { if (v.k >= 1) { b.style.clipPath = "none"; return; } const p = ["50% 50%", "50% -60%"]; for (let i = 1; i <= 24; i++) { const g = Math.min(v.k, i / 24) * Math.PI * 2; p.push(`${50 + Math.sin(g) * 130}% ${50 - Math.cos(g) * 130}%`); } b.style.clipPath = `polygon(${p.join(",")})`; } }, t); }, "tick"),
    door: S((tl, a, b, o, t) => { tl.set(a, { zIndex: 40 }, t).to(a, { rotationY: -100, transformOrigin: "0 50%", z: 0, duration: 0.55, ease: "power2.in" }, t).fromTo(b, { scale: 0.82 }, { scale: 1, duration: 0.6, ease: "power2.out" }, t).set(a, { opacity: 0 }, t + 0.55); }, "whoosh"),
    cube: S((tl, a, b, o, t) => { tl.to(a, { rotationY: -80, xPercent: -52, transformOrigin: "100% 50%", duration: D, ease: "power2.inOut" }, t).fromTo(b, { rotationY: 80, xPercent: 52, transformOrigin: "0 50%" }, { rotationY: 0, xPercent: 0, duration: D, ease: "power2.inOut" }, t); }, "whoosh"),
    stairs: S(cover((tl, o, t) => { for (let i = 0; i < 6; i++) { const e = add(o, `left:0;right:0;top:${(i / 6) * 100}%;height:17%;background:${["var(--ac)", "var(--ac2)", "var(--fg)"][i % 3]}`); tl.fromTo(e, { xPercent: -101 }, { xPercent: 0, duration: 0.2, ease: "power3.in" }, t + i * 0.012).to(e, { xPercent: 101, duration: 0.24, ease: "power3.out" }, t + 0.29 + i * 0.018); } }, "swish"), "swish"),
    circles: S(cover((tl, o, t) => { [["22%", "30%"], ["78%", "64%"], ["52%", "50%"]].forEach(([x, y], i) => { const e = add(o, `left:${x};top:${y};width:210vmax;height:210vmax;margin:-105vmax;border-radius:50%;background:${["var(--ac2)", "var(--fg)", "var(--ac)"][i]}`); tl.fromTo(e, { scale: 0 }, { scale: 1, duration: 0.24, ease: "power2.in" }, t + i * 0.015).to(e, { scale: 0, duration: 0.3, ease: "power3.out" }, t + 0.29 + (2 - i) * 0.02); }); }, "bubble"), "bubble"),
    frame: S(cover((tl, o, t) => { ["left:0;right:0;top:0;height:51%;--k:Y;transform-origin:top", "left:0;right:0;bottom:0;height:51%;transform-origin:bottom"].forEach((st) => { const e = add(o, `${st};background:var(--bg)`); tl.fromTo(e, { scaleY: 0 }, { scaleY: 1, duration: 0.22, ease: "power3.in" }, t).to(e, { scaleY: 0, duration: 0.3, ease: "power3.out" }, t + 0.29); }); const l = add(o, "left:0;right:0;top:49.6%;height:.8%;background:var(--ac)"); tl.fromTo(l, { scaleX: 0 }, { scaleX: 1, duration: 0.22, ease: "power2.out" }, t).to(l, { opacity: 0, duration: 0.12 }, t + 0.42); }), "whoosh"),
    bounce: S((tl, a, b, o, t) => { tl.to(a, { yPercent: 16, scale: 0.86, duration: 0.24, ease: "power2.in" }, t).fromTo(b, { yPercent: 104 }, { yPercent: 0, duration: 0.6, ease: "back.out(1.25)" }, t + 0.06); }, "whoosh"),
    stretch: S((tl, a, b, o, t) => { tl.to(a, { scaleX: 3.2, opacity: 0, duration: 0.3, ease: "power3.in" }, t).fromTo(b, { scaleX: 0.16, opacity: 0 }, { scaleX: 1, opacity: 1, duration: 0.42, ease: "expo.out" }, t + 0.14); }, "whoosh-short"),
    slit: S((tl, a, b, o, t) => { tl.fromTo(b, { clipPath: "inset(49.6% 0 49.6% 0)" }, { clipPath: "inset(49.4% 0% 49.4% 0%)", duration: 0.12 }, t).to(b, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.42, ease: "expo.inOut" }, t + 0.12); }, "rise"),
    star: Object.assign(clip("polygon(50% 50%,50% 50%,50% 50%,50% 50%,50% 50%,50% 50%,50% 50%,50% 50%,50% 50%,50% 50%)", "polygon(50% -190%,110% -30%,290% -30%,140% 80%,200% 260%,50% 150%,-100% 260%,-40% 80%,-190% -30%,-10% -30%)"), { sfx: "sparkle" }),
    wave: S((tl, a, b, o, t) => { const v = { k: 0 }; tl.fromTo(v, { k: 0 }, { k: 1, duration: 0.6, ease: "power1.inOut", onUpdate: () => { if (v.k >= 1) { b.style.clipPath = "none"; return; } const y = 112 - v.k * 126, p = []; for (let i = 0; i <= 20; i++) p.push(`${i * 5}% ${(y + Math.sin(i * 0.75 + v.k * 9) * 6 * (1 - v.k * 0.5)).toFixed(1)}%`); b.style.clipPath = `polygon(${p.join(",")},100% 130%,0 130%)`; } }, t); }, "swish"),
    checker: S(cover((tl, o, t) => { for (let i = 0; i < 32; i++) { const x = i % 8, y = Math.floor(i / 8), e = add(o, `left:${x * 12.5}%;top:${y * 25}%;width:12.7%;height:25.2%;background:${(x + y) % 2 ? "var(--ac)" : "var(--fg)"}`), k = (x + y) * 0.013; tl.fromTo(e, { rotationY: 90 }, { rotationY: 0, duration: 0.13 }, t + k).to(e, { rotationY: -90, duration: 0.15 }, t + 0.29 + k); } }, "blip"), "blip"),
    beam: S((tl, a, b, o, t) => { const e = add(o, "top:-20%;bottom:-20%;width:26%;left:-30%;background:linear-gradient(90deg,transparent,#fff 45%,#fff 55%,transparent);transform:skewX(-14deg)"); tl.fromTo(b, { clipPath: "polygon(0 0,0 0,-20% 100%,-20% 100%)" }, { clipPath: "polygon(0 0,125% 0,105% 100%,-20% 100%)", duration: 0.5, ease: "power2.inOut" }, t).fromTo(e, { left: "-24%" }, { left: "112%", duration: 0.5, ease: "power2.inOut" }, t); }, "magic"),
  });
  /* ── 카메라 ── */
  Object.assign(CAM, {
    rack: (tl, e, t, d) => tl.fromTo(e, { scale: 1.36, xPercent: 7 }, { scale: 1.1, xPercent: 0, duration: Math.min(1.1, d * 0.4), ease: "power3.out" }, t).to(e, { scale: 1.18, xPercent: -2, duration: d - Math.min(1.1, d * 0.4), ease: "none" }, t + Math.min(1.1, d * 0.4)),
    arc: (tl, e, t, d) => tl.fromTo(e, { scale: 1.3, rotationY: 13, xPercent: -4 }, { scale: 1.2, rotationY: -8, xPercent: 3, duration: d, ease: "sine.inOut" }, t),
    crane: (tl, e, t, d) => tl.fromTo(e, { scale: 1.42, yPercent: -13, rotationX: -8 }, { scale: 1.12, yPercent: 3, rotationX: 0, duration: d, ease: "sine.inOut" }, t),
    dolly: (tl, e, t, d) => tl.fromTo(e, { scale: 1.08, xPercent: 4 }, { scale: 1.34, xPercent: -4, duration: d, ease: "power1.inOut" }, t),
    snap2: (tl, e, t, d) => { tl.set(e, { scale: 1.08, xPercent: 0 }, t).to(e, { scale: 1.12, duration: d * 0.5 - 0.02, ease: "none" }, t).set(e, { scale: 1.5, xPercent: 5 }, t + d * 0.5).to(e, { scale: 1.42, xPercent: 3, duration: d * 0.5 - 0.02, ease: "none" }, t + d * 0.5 + 0.01); },
    diagcam: (tl, e, t, d) => tl.fromTo(e, { scale: 1.24, xPercent: 7, yPercent: 6 }, { scale: 1.24, xPercent: -7, yPercent: -6, duration: d, ease: "none" }, t),
    sway: (tl, e, t, d) => { tl.fromTo(e, { scale: 1.2, rotation: -1.6, xPercent: -2 }, { scale: 1.23, rotation: 1.6, xPercent: 2, duration: d * 0.5, ease: "sine.inOut" }, t).to(e, { scale: 1.26, rotation: -0.8, xPercent: -1, duration: d * 0.5, ease: "sine.inOut" }, t + d * 0.5); },
    pullback: (tl, e, t, d) => tl.fromTo(e, { scale: 2.1 }, { scale: 1.12, duration: Math.min(1.4, d * 0.5), ease: "expo.out" }, t).to(e, { scale: 1.04, duration: d - Math.min(1.4, d * 0.5), ease: "none" }, t + Math.min(1.4, d * 0.5)),
  });
  /* ── 글자 등장 ── */
  Object.assign(TE, {
    wipe: (tl, e, t) => tl.fromTo(e, { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(-10% -4% -10% 0)", duration: 0.45, ease: "power3.inOut", stagger: 0.09 }, t),
    swing: (tl, e, t) => tl.fromTo(e, { rotation: -28, transformOrigin: "0 100%", opacity: 0 }, { rotation: 0, opacity: 1, duration: 0.7, ease: "elastic.out(1,.55)", stagger: 0.08 }, t),
    stretchin: (tl, e, t) => tl.fromTo(e, { scaleX: 2.6, opacity: 0 }, { scaleX: 1, opacity: 1, duration: 0.45, ease: "expo.out", stagger: 0.07 }, t),
    updown: (tl, e, t) => e.forEach((x, i) => tl.fromTo(x, { yPercent: i % 2 ? -140 : 140, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.5, ease: "expo.out" }, t + i * 0.07)),
    turn: (tl, e, t) => tl.fromTo(e, { rotationY: 100, opacity: 0 }, { rotationY: 0, opacity: 1, duration: 0.5, ease: "back.out(1.5)", stagger: 0.08 }, t),
    far: (tl, e, t) => tl.fromTo(e, { scale: 0.2, yPercent: 40, opacity: 0 }, { scale: 1, yPercent: 0, opacity: 1, duration: 0.55, ease: "expo.out", stagger: 0.09 }, t),
  });
  /* ── 자막 ── */
  Object.assign(CAP, {
    under: ["color:#fff;padding:0 .1em .06em;border-bottom:.12em solid var(--ac);text-shadow:0 .05em 0 #000,0 0 .3em #000b", "color:var(--cem)"],
    tab: ["background:var(--fg);color:var(--bg);padding:.2em .7em .2em .55em;border-left:.32em solid var(--ac)", "color:inherit;box-shadow:inset 0 -.32em 0 color-mix(in srgb,var(--ac) 55%,transparent)"],
    split2: ["background:linear-gradient(90deg,var(--ac) .5em,#101318 .5em);color:#fff;padding:.2em .6em .2em .95em", "color:var(--cem)"],
    soft: ["background:rgba(255,255,255,.93);color:#22252b;padding:.24em .8em;border-radius:.45em", "color:#1f5fd0"],
    glass: ["background:rgba(20,24,32,.62);color:#fff;padding:.26em .85em;border-radius:.5em;border:.03em solid rgba(255,255,255,.35)", "color:var(--cem)"],
    comic: ["background:#fff;color:#111;padding:.18em .65em;border:.09em solid #111;border-radius:.7em .7em .7em .12em;box-shadow:.1em .1em 0 #111", "color:#e0301e;font-size:1.12em"],
    pen: ["color:#fff;-webkit-text-stroke:.13em #14161b;paint-order:stroke fill", "color:#14161b;-webkit-text-stroke:0;background:linear-gradient(transparent 12%,var(--cem) 12% 92%,transparent 92%);padding:0 .14em"],
    slab: ["background:#111;color:#fff;padding:.12em .5em;transform:skewX(-8deg);box-shadow:.14em .14em 0 var(--ac)", "color:var(--cem)"],
    pop2: ["color:#fff;-webkit-text-stroke:.2em #111;paint-order:stroke fill;font-size:1.08em", "color:var(--cem);font-size:1.3em;-webkit-text-stroke:.2em #111;paint-order:stroke fill"],
    quiet: ["color:#fff;font-size:.86em;text-shadow:0 .05em .06em #000c,0 0 .5em #000a;letter-spacing:.02em", "color:#fff;border-bottom:.07em solid var(--cem)"],
  });
  /* ── 바탕 무늬 (look.pat) ── */
  const mix = (a, p, b) => `color-mix(in srgb,${a} ${p}%,${b})`;
  const svg = (w, h, x) => `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${x}</svg>`)}")`;
  Object.assign(PATS, {
    halfs: (L) => `linear-gradient(90deg,${L.bg} 50%,${L.bg2 || L.bg} 50%)`,
    slant: (L) => `linear-gradient(118deg,${L.bg} 0 58%,${L.bg2 || L.bg} 58% 100%)`,
    corner: (L) => `radial-gradient(circle at 100% 0,${L.bg2 || L.bg} 0 38%,transparent 38.2%),radial-gradient(circle at 0 100%,${mix(L.ac, 22, L.bg)} 0 24%,transparent 24.2%),${L.bg}`,
    rings: (L) => `repeating-radial-gradient(circle at 50% 46%,${L.bg} 0 90px,${mix(L.fg, 5, L.bg)} 90px 93px)`,
    iso: (L) => `${svg(120, 120, `<path d='M60 6L114 60L60 114L6 60Z' fill='none' stroke='${L.fg}' stroke-opacity='.1' stroke-width='3'/>`)},${L.bg}`,
    pin: (L) => `repeating-linear-gradient(90deg,${mix(L.fg, 7, L.bg)} 0 2px,transparent 2px 46px),${L.bg}`,
    note: (L) => `linear-gradient(90deg,transparent 7%,${mix("#e24b4b", 45, L.bg)} 7% 7.15%,transparent 7.15%),repeating-linear-gradient(${L.bg} 0 62px,${mix(L.fg, 16, L.bg)} 62px 64px)`,
    blobs: (L) => `radial-gradient(circle at 16% 22%,${mix(L.ac, 20, L.bg)} 0,transparent 34%),radial-gradient(circle at 86% 74%,${mix(L.ac2, 22, L.bg)} 0,transparent 38%),${L.bg}`,
    horizon: (L) => `linear-gradient(${L.bg} 0 66%,${L.bg2 || L.bg} 66% 66.4%,${mix(L.bg2 || L.bg, 55, L.bg)} 66.4%)`,
    cross: (L) => `${svg(84, 84, `<path d='M42 33V51M33 42H51' stroke='${L.fg}' stroke-opacity='.17' stroke-width='3'/>`)},${L.bg}`,
  });
  /* ── 덧씌움 (look.tx) ── */
  Object.assign(TXS, {
    edge: "box-shadow:inset 0 0 0 1.4vmin var(--ac)",
    warm: "background:linear-gradient(160deg,rgba(255,176,82,.2),transparent 55%,rgba(120,40,90,.16))",
    cold: "background:linear-gradient(200deg,rgba(60,150,255,.18),transparent 55%,rgba(8,20,60,.28))",
    dotfade: "background:radial-gradient(rgba(255,255,255,.5) 18%,transparent 20%) 0 0/16px 16px;-webkit-mask-image:linear-gradient(200deg,#000,transparent 34%);opacity:.5",
  });
});
