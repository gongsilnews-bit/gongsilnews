/* 공실뉴스 부동산 모션그래픽 그림 도구 (2026-12-26) — 아파트·주택·사람·돈주머니·말풍선·도장·그래프를 전부 코드(SVG)로 그린다.
 * 그림·글꼴 모두 상업 사용 가능: 그림은 우리가 그린 것, 지도는 Natural Earth(퍼블릭 도메인), 글꼴은 공고딕·프리텐다드.
 * 쓰는 법: window.__timelines[id] = RE.make({ id, bg, title, source, data, build(k, D) → SVG 글, play(tl, k, D) }) */
(function () {
  if (window.RE) return;
  const C = { ink: "#182338", white: "#ffffff", red: "#e2574c", orange: "#e98a5b", yellow: "#f3c766", green: "#3f9b78", teal: "#2f8f93", blue: "#3e6fd0", navy: "#223a66", sky: "#cfe0f3", cream: "#f7f4ee", gray: "#8a94a6", light: "#eceff4", brown: "#8d7463", purple: "#6f66b8", pink: "#e6a6a0" };
  // 바탕: [위, 아래, 글자, 괄호]
  const BG = {
    mustard: ["#fbfaf7", "#f0ece3", C.ink, C.orange], cream: ["#fbfaf7", "#f0ece3", C.ink, C.red], gray: ["#f9fafc", "#e9edf3", C.ink, C.blue], sky: ["#f7fafd", "#e2ebf6", C.ink, C.blue], sage: ["#f8faf8", "#e5ede8", C.ink, C.green], lilac: ["#faf9fd", "#e9e7f4", C.ink, C.purple],
    orange: ["#2c3b5c", "#1a2540", "#fff", C.orange], teal: ["#1f4a57", "#122e39", "#fff", C.yellow], green: ["#1f4a43", "#122f2b", "#fff", C.yellow], navy: ["#22355c", "#141f3a", "#fff", C.yellow], red: ["#3a2f45", "#211a2b", "#fff", C.red], dark: ["#262c3a", "#141822", "#fff", C.yellow],
  };
  const NOISE = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .9 -.32"/></filter><rect width="320" height="320" filter="url(#n)"/></svg>');
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const f1 = (n) => Math.round(n * 10) / 10;
  const pts = (a) => a.map((p) => f1(p[0]) + "," + f1(p[1])).join(" ");
  const shade = (hex, k) => { // k<0 어둡게, k>0 밝게
    if (hex.length === 4) hex = "#" + [...hex.slice(1)].map((c) => c + c).join(""); const n = parseInt(hex.slice(1), 16), t = k < 0 ? 0 : 255, a = Math.abs(k);
    return "#" + [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (t - v) * a).toString(16).padStart(2, "0")).join("");
  };
  const tw = (t, s) => [...String(t)].reduce((a, c) => a + (/[가-힣ㄱ-ㅎ]/.test(c) ? 0.88 : /[0-9]/.test(c) ? 0.6 : /[ .,:·!']/.test(c) ? 0.32 : /[%₩＋]/.test(c) ? 0.85 : /[A-Z]/.test(c) ? 0.74 : 0.62), 0) * s;

  const k = { C, shade, tw, f1 };
  /** 자리(x,y)에 놓고 cls 로 움직이는 묶음 — 움직임의 중심은 늘 (0,0) */
  k.g = (cls, x, y, inner, extra = "") => `<g transform="translate(${f1(x)} ${f1(y)})"><g class="${cls}" ${extra}>${inner}</g></g>`;
  /** 글자 o: s 크기, c 색, a 맞춤, b 프리텐다드(작은 설명), st·sw 테두리, cls */
  k.t = (x, y, text, o = {}) => `<text x="${f1(x)}" y="${f1(y)}" class="${o.cls || ""}" font-size="${o.s || 40}" fill="${o.c || C.ink}" text-anchor="${o.a || "middle"}" font-family="${o.b ? "REBold" : "REHeavy"}" letter-spacing="-.02em" ${o.x || ""}>${esc(text)}</text>`;
  k.rect = (x, y, w, h, c, r = 0, ex = "") => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${r}" fill="${c}" ${ex}/>`;
  k.circ = (x, y, r, c, ex = "") => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${c}" ${ex}/>`;
  k.poly = (a, c, ex = "") => `<polygon points="${pts(a)}" fill="${c}" ${ex}/>`;
  k.line = (x1, y1, x2, y2, c = C.ink, w = 6, ex = "") => `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${ex}/>`;
  /** 그어지는 선 — k.draw 로 움직인다 */
  k.path = (cls, d, c = C.ink, w = 8, ex = "") => `<path class="${cls}" d="${d}" pathLength="1" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 1.02" ${ex}/>`;
  /** 딱지 — 가운데 (0,0) */
  k.tag = (text, o = {}) => { const s = o.s || 40, w = o.w || tw(text, s) + s * 1.3, h = o.h || s * 1.75; return k.rect(-w / 2, -h / 2 + 7, w, h, "rgba(20,30,55,.12)", o.r ?? h / 2) + k.rect(-w / 2, -h / 2, w, h, o.bg || C.ink, o.r ?? h / 2, o.st ? `stroke="${o.st}" stroke-width="5"` : "") + k.t(0, s * 0.36, text, { s, c: o.c || "#fff", cls: o.cls, b: o.b }); };
  /** 말풍선 — 꼬리 끝이 (0,0), 위로 뜬다. o.lines 여러 줄 */
  k.bubble = (text, o = {}) => { const L = [].concat(text), s = o.s || 38, w = o.w || Math.max(...L.map((t) => tw(t, s))) + s * 1.5, h = L.length * s * 1.3 + s * 0.85, x = o.dx || 0, bg = o.bg || "#fff";
    return `<g>${k.rect(-w / 2 + x, -h - 26 + 8, w, h, "rgba(20,30,55,.12)", 22)}${k.poly([[-14, -34], [22, -34], [0, 0]], bg)}${k.rect(-w / 2 + x, -h - 26, w, h, bg, 22)}${L.map((t, i) => k.t(x, -h - 26 + s * 1.28 + i * s * 1.3, t, { s, c: o.c || C.ink })).join("")}</g>`; };
  /** 카드(흰 판) — 왼쪽 위 (x,y) */
  k.card = (x, y, w, h, o = {}) => k.rect(x, y + 12, w, h, "rgba(20,30,55,.07)", o.r ?? 26) + k.rect(x, y, w, h, o.c || "#fff", o.r ?? 26, o.st ? `stroke="${o.st}" stroke-width="${o.sw || 6}"` : "");
  k.shadow = (w, h = w * 0.22, y = 0) => `<ellipse cx="0" cy="${y}" rx="${w}" ry="${h}" fill="rgba(16,26,50,.12)"/>`;

  /* ── 입체 상자 (비스듬히 위에서) — 바닥 가운데가 (0,0) ── */
  const iso = (w, d) => (a, b, z) => [(a - w / 2 - (b - d / 2)) * 0.866, (a - w / 2 + (b - d / 2)) * 0.5 - z];
  k.iso = iso;
  const LT = (p, a) => k.poly(p, `url(#re-g${a})`);
  k.box = (w, d, h, c, o = {}) => { const P = iso(w, d), L = [P(0, d, 0), P(w, d, 0), P(w, d, h), P(0, d, h)], R = [P(w, d, 0), P(w, 0, 0), P(w, 0, h), P(w, d, h)]; return k.poly(L, o.l || shade(c, -0.03)) + (o.l ? "" : LT(L, "l")) + k.poly(R, o.r || shade(c, -0.2)) + (o.r ? "" : LT(R, "r")) + k.poly([P(0, d, h), P(w, d, h), P(w, 0, h), P(0, 0, h)], o.t || shade(c, 0.45)); };
  const skewL = (P, w, d, a, z) => { const p = P(a, d, z); return `transform="matrix(.866 .5 0 1 ${f1(p[0])} ${f1(p[1])})"`; };
  const skewR = (P, w, d, b, z) => { const p = P(w, b, z); return `transform="matrix(.866 -.5 0 1 ${f1(p[0])} ${f1(p[1])})"`; };
  /** 아파트 — o: w d h fl(층) cols c(벽색) ac(띠색) no(동 번호) lit(0~1 불 켜진 비율) night. 창문 class = win */
  k.apt = (o = {}) => {
    const w = o.w || 170, d = o.d || 90, h = o.h || 340, fl = o.fl || Math.round(h / 34), cols = o.cols || 4, c = o.c || "#eef1f6", ac = o.ac || C.orange, P = iso(w, d), glass = o.glass || "#6f8fbe";
    let s = o.noShadow ? "" : k.poly([P(-18, d + 18, 0), P(w + 18, d + 18, 0), P(w + 18, -14, 0), P(-18, -14, 0)], "rgba(16,26,50,.13)");
    s += k.box(w, d, h, c);
    const fh = (h - 26) / fl, cw = (w - 20) / cols;
    for (let f = 0; f < fl; f++) for (let i = 0; i < cols; i++) {
      const a = 10 + i * cw + 1.5, b = a + cw - 3, z = 10 + f * fh, zt = z + fh * 0.62;
      const on = o.lit != null ? ((f * 7 + i * 13 + f * i * 3) % 10) / 10 < o.lit : false;
      s += k.poly([P(a, d, z), P(b, d, z), P(b, d, zt), P(a, d, zt)], on ? "#ffd65a" : glass, `class="win" data-f="${f}"`);
      if (!o.plain) s += k.poly([P(a - 2, d, z), P(b + 2, d, z), P(b + 2, d, z + fh * 0.2), P(a - 2, d, z + fh * 0.2)], "rgba(255,255,255,.55)");
    }
    // 옆벽 띠 + 동 번호
    s += k.poly([P(w, d * 0.2, 0), P(w, d * 0.12, 0), P(w, d * 0.12, h), P(w, d * 0.2, h)], ac);
    if (o.no) s += `<g ${skewR(P, w, d, d * 0.96, h - 62)}>${k.t(d * 0.3, 32, o.no, { s: Math.min(34, d * 0.34), c: shade(ac, -0.25) })}</g>`;
    // 옥상
    s += `<g transform="translate(0 ${f1(-h)})">${k.box(w * 0.34, d * 0.42, 24, shade(c, -0.05))}</g>`;
    return s;
  };
  /** 단독주택(세모 지붕) */
  k.house = (o = {}) => { const w = o.w || 130, d = o.d || 110, h = o.h || 82, c = o.c || "#f4f5f8", rc = o.rc || "#5f78ab", P = iso(w, d), rh = o.rh || 62, m = d / 2, e = 12;
    const face = (a0, a1, z0, z1, col) => k.poly([P(a0, d, z0), P(a1, d, z0), P(a1, d, z1), P(a0, d, z1)], col);
    return (o.noShadow ? "" : k.poly([P(-14, d + 16, 0), P(w + 16, d + 16, 0), P(w + 16, -10, 0), P(-14, -10, 0)], "rgba(16,26,50,.13)")) + k.box(w, d, h, c) + k.poly([P(w, d, h), P(w, 0, h), P(w, m, h + rh)], shade(c, -0.26)) + face(w * 0.14, w * 0.4, 0, h * 0.68, C.brown) + face(w * 0.55, w * 0.85, h * 0.3, h * 0.7, "#6f8fbe")
      + (() => { const p = (b, z) => P(w, b, z); return k.poly([p(d * 0.68, h * 0.35), p(d * 0.32, h * 0.35), p(d * 0.32, h * 0.75), p(d * 0.68, h * 0.75)], "#587aac"); })()
      + k.poly([P(-e, d + e, h - 8), P(w + e, d + e, h - 8), P(w + e, m, h + rh + 4), P(-e, m, h + rh + 4)], rc) + k.poly([P(w + 5, m, h + rh + 5), P(w + 5, -e, h - 9), P(w + 5, -e, h - 23), P(w + 5, m, h + rh - 11), P(w + 5, d + e, h - 22), P(w + 5, d + e, h - 8)], shade(rc, -0.3)); };
  /** 간판 건물 — kind: bank(기둥)·corp(유리 빌딩)·shop(차양 상가)·office(구청·법원) */
  k.biz = (kind, name, o = {}) => {
    if (kind === "corp") { const w = o.w || 150, d = o.d || 130, h = o.h || 300, P = iso(w, d), c = o.c || "#5b7fb8"; let s = k.poly([P(-18, d + 18, 0), P(w + 18, d + 18, 0), P(w + 18, -14, 0), P(-18, -14, 0)], "rgba(16,26,50,.13)") + k.box(w, d, h, c);
      for (let z = 24; z < h - 74; z += 26) s += k.poly([P(8, d, z), P(w - 8, d, z), P(w - 8, d, z + 15), P(8, d, z + 15)], "#bfe0f2") + k.poly([P(w, d - 8, z), P(w, 8, z), P(w, 8, z + 15), P(w, d - 8, z + 15)], "#93bfd8");
      return s + `<g ${skewL(P, w, d, 0, h - 8)}>${k.rect(6, 0, w - 12, 48, "#fff", 6)}${k.t(w / 2, 36, name, { s: Math.min(34, (w - 24) / Math.max(1, tw(name, 1))), c: shade(c, -0.4) })}</g>`; }
    if (kind === "shop") { const w = o.w || 170, d = o.d || 110, h = o.h || 118, c = o.c || "#f7e3c4", ac = o.ac || C.teal, P = iso(w, d); let s = k.poly([P(-14, d + 22, 0), P(w + 14, d + 22, 0), P(w + 14, -10, 0), P(-14, -10, 0)], "rgba(16,26,50,.13)") + k.box(w, d, h, c) + k.poly([P(12, d, 4), P(w - 12, d, 4), P(w - 12, d, 62), P(12, d, 62)], o.glass || "#9ed4ec", 'class="win"') + k.poly([P(w * 0.42, d, 0), P(w * 0.62, d, 0), P(w * 0.62, d, 58), P(w * 0.42, d, 58)], shade(ac, -0.3));
      const n = 7; for (let i = 0; i < n; i++) s += k.poly([P((w * i) / n, d, 84), P((w * (i + 1)) / n, d, 84), P((w * (i + 1)) / n, d + 24, 60), P((w * i) / n, d + 24, 60)], i % 2 ? "#fff" : ac);
      return s + `<g ${skewL(P, w, d, 0, h - 3)}>${k.rect(8, 0, w - 16, 30, ac, 4)}${k.t(w / 2, 23, name, { s: 23, c: "#fff" })}</g>`; }
    // 은행·관청 — 앞에서 본 기둥 건물
    const w = o.w || 260, h = o.h || 150, c = o.c || "#f4efe4", ac = o.ac || C.teal; let s = k.shadow(w * 0.62, 20) + k.rect(-w / 2 - 14, -18, w + 28, 18, shade(c, -0.22), 3) + k.rect(-w / 2, -h, w, h - 18, shade(c, -0.1));
    for (let i = 0; i < 5; i++) { const x = -w / 2 + 20 + (i * (w - 40)) / 4; s += k.rect(x - 13, -h + 34, 26, h - 52, "#fff", 4); }
    s += k.rect(-w / 2 - 12, -h - 14, w + 24, 48, ac, 5) + k.t(0, -h + 23, name, { s: 34, c: "#fff" }) + k.poly([[-w / 2 - 22, -h - 14], [w / 2 + 22, -h - 14], [0, -h - 84]], shade(c, -0.04)) + (kind === "bank" ? k.circ(0, -h - 40, 19, C.yellow) + k.t(0, -h - 31, "₩", { s: 25, c: C.brown }) : k.circ(0, -h - 38, 15, ac));
    return s;
  };
  k.crane = (c = C.yellow, h = 420) => { let s = ""; for (let z = 0; z < h; z += 34) s += k.line(-11, -z, 11, -z - 34, c, 4) + k.line(11, -z, -11, -z - 34, c, 4); return s + k.line(-12, 0, -12, -h, c, 6) + k.line(12, 0, 12, -h, c, 6) + k.line(-120, -h, 300, -h, c, 10) + k.line(0, -h - 60, -118, -h, c, 4) + k.line(0, -h - 60, 290, -h, c, 4) + k.line(0, -h - 60, 0, -h, c, 8) + k.rect(-124, -h, 44, 34, shade(c, -0.4), 3) + k.line(230, -h, 230, -h + 110, C.ink, 3) + `<path d="M222 ${-h + 110}h16v14a10 10 0 1 1-18 6" fill="none" stroke="${C.ink}" stroke-width="5"/>`; };
  /** 나무 */
  k.tree = (s = 1, c = "#7fae95") => `<g transform="scale(${s})">${k.shadow(28, 8)}${k.rect(-5, -34, 10, 34, C.brown, 2)}${k.circ(0, -62, 34, shade(c, -0.12))}${k.circ(-7, -69, 25, c)}</g>`;
  /** 사람 — 발끝이 (0,0), 키 약 150. o: c 옷 hair skin mood(smile·sad·worry) arm(up) hat(안전모) */
  k.person = (o = {}) => { const c = o.c || C.blue, sk = o.skin || "#efc4a4", hr = o.hair || "#2b3246", s = o.s || 1, sad = o.mood === "sad";
    return `<g transform="scale(${s})">${k.shadow(26, 6)}<path d="M-13-66H13L11-3Q11 0 8 0H4Q2 0 1.600-3L0-48-1.600-3Q-2 0-4 0H-8Q-11 0-11-3Z" fill="${shade(c, -0.62)}"/><path d="M-21-52V-92Q-21-110-4-110H4Q21-110 21-92V-52Q21-48 17-48H-17Q-21-48-21-52Z" fill="${c}"/><path d="M-21-52V-92Q-21-110-4-110H4Q21-110 21-92V-52Q21-48 17-48H-17Q-21-48-21-52Z" fill="url(#re-gl)"/>${o.arm === "up" ? `<path d="M-17-98-33-128M17-98 33-128" stroke="${c}" stroke-width="10" stroke-linecap="round"/>${k.circ(-34, -132, 5.5, sk)}${k.circ(34, -132, 5.5, sk)}` : `<path d="M-19-97-25-66M19-97 25-66" stroke="${shade(c, -0.14)}" stroke-width="10" stroke-linecap="round"/>${k.circ(-26, -61, 5.5, sk)}${k.circ(26, -61, 5.5, sk)}`}
      <g transform="translate(0 ${sad ? 5 : 0}) rotate(${sad ? 14 : 0} 0 -110)">${k.rect(-5, -118, 10, 12, shade(sk, -0.12), 3)}${o.long ? `<path d="M-20-108V-132a20 21 0 0 1 40 0v24z" fill="${hr}"/>` : ""}${k.circ(0, -130, 16.500, sk)}${o.hat ? `<path d="M-19-132a19 19 0 0 1 38 0z" fill="${C.yellow}"/>${k.rect(-22, -134, 44, 5, shade(C.yellow, -0.15), 2)}` : `<path d="M-17.500-128a17.500 18.500 0 0 1 35 0q-4-8-10-9-14 1-19-3-4 5-6 12z" fill="${hr}"/>`}</g></g>`; };
  /** 돈주머니 — 바닥 가운데 (0,0), 높이 약 110 */
  k.bag = (t = "₩", o = {}) => { const s = o.s || 1, c = o.c && o.c !== "#d9a441" ? C.yellow : C.yellow; let q = k.shadow(48, 9, -2); const disc = (x, y) => `<path d="M${x - 27} ${y}v-11h54v11a27 9 0 0 1-54 0z" fill="${shade(c, -0.22)}"/><ellipse cx="${x}" cy="${y - 11}" rx="27" ry="9" fill="${c}"/><ellipse cx="${x}" cy="${y - 11}" rx="19" ry="5.500" fill="${shade(c, 0.3)}"/>`;
    for (const [x, n] of [[-24, 4], [26, 5], [0, 3]]) for (let i = 0; i < n; i++) q += disc(x, (x ? -12 : -4) - i * 12);
    const lab = t !== "₩", f = Math.min(o.ts || 26, 27); return `<g transform="scale(${s})">${q}${lab ? k.rect(-(tw(t, f) + 22) / 2, -44, tw(t, f) + 22, f * 1.55, "#fff", 9) + k.t(0, -44 + f * 1.12, t, { s: f, c: C.ink }) : ""}</g>`; };
  k.coin = (r = 34, t = "₩") => k.circ(0, 5, r, "#c98a12") + k.circ(0, 0, r, C.yellow) + k.circ(0, 0, r * 0.77, "none", `stroke="#e3a51d" stroke-width="${f1(r * 0.1)}"`) + k.t(0, r * 0.36, t, { s: r, c: "#8a5a10" });
  k.bill = (o = {}) => k.rect(-48, -27, 96, 54, "#3f9a6b", 6) + k.rect(-41, -20, 82, 40, "none", 3, 'stroke="#bfe6cf" stroke-width="3"') + k.circ(0, 0, 14, "#bfe6cf") + k.t(0, 8, "₩", { s: 21, c: "#2c7a52" });
  /** 도장 — 가운데 (0,0) */
  k.stamp = (t, o = {}) => { const s = (o.s || 120) * 0.92, w = tw(t, s) + s * 0.9, h = s * 1.5, c = o.c || C.red; return `<g transform="rotate(${o.r ?? -5})">${k.rect(-w / 2, -h / 2 + 10, w, h, "rgba(16,26,50,.16)", h / 5)}${k.rect(-w / 2, -h / 2, w, h, c, h / 5)}${k.t(0, s * 0.35, t, { s, c: "#fff" })}</g>`; };
  /** 서류 — 왼쪽 위 (0,0) */
  k.doc = (w = 300, h = 400, title = "", o = {}) => { let s = k.rect(8, 12, w, h, "rgba(16,26,50,.12)", 10) + k.rect(0, 0, w, h, "#fff", 10) + (title ? k.t(w / 2, 58, title, { s: o.s || 38 }) : ""); if (!o.blank) for (let y = 100; y < h - 40; y += 34) s += k.rect(30, y, (w - 60) * (0.72 + ((y * 7) % 28) / 100), 10, "#d6dde5", 5); return s; };
  k.check = (r = 34, c = C.green) => k.circ(0, 0, r, c) + `<path d="M${-r * 0.45} ${r * 0.02}l${r * 0.32} ${r * 0.34} ${r * 0.6} ${-r * 0.66}" fill="none" stroke="#fff" stroke-width="${f1(r * 0.24)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  k.cross = (r = 34, c = C.red) => k.circ(0, 0, r, c) + `<path d="M${-r * 0.36} ${-r * 0.36}L${r * 0.36} ${r * 0.36}M${r * 0.36} ${-r * 0.36}L${-r * 0.36} ${r * 0.36}" stroke="#fff" stroke-width="${f1(r * 0.24)}" stroke-linecap="round"/>`;
  k.sun = (r = 60, c = C.yellow) => { let s = ""; for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; s += k.line(Math.cos(a) * r * 1.25, Math.sin(a) * r * 1.25, Math.cos(a) * r * 1.55, Math.sin(a) * r * 1.55, c, 10); } return s + k.circ(0, 0, r, c); };
  /** 화살표 (굵은 덩어리) — 왼쪽 끝이 (0,0), 오른쪽으로 len */
  k.arrow = (len, th, c) => { const hw = th * 1.05; return k.poly([[0, -th / 2], [len - hw, -th / 2], [len - hw, -th], [len, 0], [len - hw, th], [len - hw, th / 2], [0, th / 2]], c); };
  /** 점선 길 — 점이 차례로 찍힌다. 길 위 점 목록 fn(0~1) → [x,y] */
  k.dots = (cls, fn, n, c = "#fff", r = 7) => { let s = ""; for (let i = 0; i < n; i++) { const p = fn(i / (n - 1)); s += `<g transform="translate(${f1(p[0])} ${f1(p[1])})">${`<circle class="${cls}" r="${r}" fill="${c}"/>`}</g>`; } return s; };
  k.lerp = (a, b) => (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  k.arc3 = (a, m, b) => (t) => [0, 1].map((i) => (1 - t) * (1 - t) * a[i] + 2 * t * (1 - t) * m[i] + t * t * b[i]);
  /** 고리·부채꼴 길 — 각도 0 = 12시, 시계 방향, 1 = 한 바퀴 */
  k.sector = (r, r0, a, b) => { if (b - a < 0.0005) return "M0 0"; b = Math.min(b, a + 0.9999); const p = (rr, t) => f1(Math.sin(t * 2 * Math.PI) * rr) + " " + f1(-Math.cos(t * 2 * Math.PI) * rr), big = b - a > 0.5 ? 1 : 0; return `M${p(r, a)}A${r} ${r} 0 ${big} 1 ${p(r, b)}` + (r0 ? `L${p(r0, b)}A${r0} ${r0} 0 ${big} 0 ${p(r0, a)}Z` : "L0 0Z"); };
  /** 전국 지도 — fill(코드) → 색. 폭 약 520 × 높이 1000, 조각 class = m m-41 */
  k.map = (fill = () => "#fff", o = {}) => Object.entries(window.RE_MAP || {}).map(([id, m]) => `<path class="m m-${id.slice(3)}" d="${m[3]}" fill="${fill(id.slice(3), m[0])}" stroke="${o.st || "#fff"}" stroke-width="${o.sw || 3}" stroke-linejoin="round"/>`).join("");
  k.at = (id) => { const m = (window.RE_MAP || {})["KR-" + id]; return m ? [m[1], m[2]] : [0, 0]; };
  /** 손으로 그린 동그라미 */
  k.hand = (cls, rx, ry, c = C.red, w = 10) => k.path(cls, `M${-rx * 0.5} ${-ry * 0.95}C${-rx * 1.45} ${-ry * 0.5} ${-rx * 1.1} ${ry * 1.15} ${rx * 0.1} ${ry * 1.02}S${rx * 1.35} ${-ry * 0.6} ${rx * 0.35} ${-ry * 1.02}C${-rx * 0.1} ${-ry * 1.2} ${-rx * 0.6} ${-ry * 1.05} ${-rx * 0.85} ${-ry * 0.72}`, c, w);

  /* ── 움직임 ── q("이름") = 이 장면 안의 class 이름 */
  const moves = (tl, root) => {
    const q = (s) => (typeof s === "string" ? root.querySelectorAll(s.split(",").map((x) => (/^[.#]/.test(x.trim()) ? x : "." + x.trim())).join(",")) : s);
    const m = {
      q,
      pop: (s, at, o = {}) => tl.from(q(s), { scale: 0, svgOrigin: "0 0", duration: o.d || 0.55, ease: o.e || "back.out(1.9)", stagger: o.st || 0 }, at),
      grow: (s, at, o = {}) => tl.from(q(s), { scaleY: 0, svgOrigin: "0 0", duration: o.d || 0.7, ease: o.e || "back.out(1.4)", stagger: o.st || 0 }, at),
      wide: (s, at, o = {}) => tl.from(q(s), { scaleX: 0, svgOrigin: "0 0", duration: o.d || 0.7, ease: o.e || "power3.out", stagger: o.st || 0 }, at),
      drop: (s, at, o = {}) => tl.from(q(s), { y: o.y || -900, duration: o.d || 0.65, ease: o.e || "bounce.out", stagger: o.st || 0 }, at),
      slide: (s, at, o = {}) => tl.from(q(s), { x: o.x || 0, y: o.y || 0, opacity: 0, duration: o.d || 0.55, ease: o.e || "power3.out", stagger: o.st || 0 }, at),
      fade: (s, at, o = {}) => tl.from(q(s), { opacity: 0, duration: o.d || 0.4, ease: "none", stagger: o.st || 0 }, at),
      out: (s, at, o = {}) => tl.to(q(s), { opacity: 0, duration: o.d || 0.35, ease: "none", stagger: o.st || 0 }, at),
      draw: (s, at, o = {}) => tl.fromTo(q(s), { strokeDashoffset: 1.01 }, { strokeDashoffset: 0, duration: o.d || 0.8, ease: o.e || "power2.inOut", stagger: o.st || 0 }, at),
      punch: (s, at, o = {}) => tl.to(q(s), { scale: o.k || 1.16, svgOrigin: "0 0", duration: 0.14, ease: "power2.out", yoyo: true, repeat: 1 }, at),
      /** 도장 쾅 + 화면 흔들림 */
      slam: (s, at) => { tl.from(q(s), { scale: 3.2, opacity: 0, svgOrigin: "0 0", duration: 0.26, ease: "power4.in" }, at); m.shake(at + 0.26); },
      shake: (at, n = 12) => tl.to(q("shaker"), { keyframes: [{ x: -n, y: n * 0.6 }, { x: n * 0.8, y: -n * 0.5 }, { x: -n * 0.5, y: n * 0.3 }, { x: 0, y: 0 }], duration: 0.3, ease: "none" }, at),
      /** 카메라 — 화면 속 (cx,cy)를 가운데로, s배 */
      cam: (cx, cy, s, at, d = 1, e = "power3.inOut") => { const a = m.now || [960, 540, 1], b = [cx, cy, s]; m.now = b; m.val(0, 1, at, d, (t) => m.camAt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t), e); if (m.first) m.camAt(...m.first); },
      camSet: (cx, cy, s) => { m.first = m.now = [cx, cy, s]; m.camAt(cx, cy, s); },
      camAt: (cx, cy, s) => q("cam")[0].setAttribute("transform", `translate(${960 - cx * s} ${540 - cy * s}) scale(${s})`),
      /** 값 하나를 움직이며 그리기 (되감아도 같은 그림) */
      val: (from, to, at, d, fn, e = "power2.out") => { let c = from; const o = { get v() { return c; }, set v(x) { c = x; fn(x); } }; fn(from); tl.fromTo(o, { v: from }, { v: to, duration: d, ease: e }, at); },
      count: (s, from, to, at, d = 1, fmt = (n) => Math.round(n).toLocaleString("ko-KR"), e = "power2.out") => m.val(from, to, at, d, (n) => q(s).forEach((el) => { el.textContent = fmt(n); }), e),
      sweep: (s, r, r0, a, b, at, d = 1, e = "power2.inOut") => m.val(a, b, at, d, (n) => q(s).forEach((el) => el.setAttribute("d", k.sector(r, r0, a, n))), e),
      /** 길 fn 을 따라 움직이기 */
      ride: (s, fn, at, d = 1, e = "power1.inOut") => { const p0 = fn(0); q(s).forEach((el) => m.val(0, 1, at, d, (t) => { const p = fn(t); gsap.set(el, { x: p[0], y: p[1] }); }, e)); void p0; },
      color: (s, c, at, o = {}) => tl.to(q(s), { attr: { fill: c }, duration: o.d || 0.4, ease: "none", stagger: o.st || 0 }, at),
    };
    return m;
  };

  function make(o) {
    const root = [...document.querySelectorAll("[data-composition-id]")].filter((e) => e.getAttribute("data-composition-id") === o.id).pop(), D = o.data || {}, bg = BG[o.bg] || BG.gray, tone = { text: bg[2], accent: bg[3], bg: bg[0], bg2: bg[1] };
    const holder = document.createElement("div");
    holder.className = "re-stage";
    holder.style.cssText = "position:absolute;inset:0;overflow:hidden;background:linear-gradient(180deg," + bg[0] + " 30%," + bg[1] + ")";
    const kk = Object.assign({ tone }, k), title = D.title ?? o.title, ts = 60, w = title ? tw(title, ts) : 0;
    holder.innerHTML = `<div style="position:absolute;inset:0;opacity:.035;background:url('${NOISE}')"></div><svg width="1920" height="1080" viewBox="0 0 1920 1080" style="position:absolute;inset:0;display:block"><defs><linearGradient id="re-gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#1b2a4d" stop-opacity=".12"/></linearGradient><linearGradient id="re-gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2a4d" stop-opacity="0"/><stop offset="1" stop-color="#1b2a4d" stop-opacity=".28"/></linearGradient></defs><g class="shaker"><g class="cam">${o.build(kk, D)}</g><g class="over">${o.over ? o.over(kk, D) : ""}</g></g>${title ? `<g transform="translate(960 116)"><g class="re-title">${k.t(0, 0, title, { s: ts, c: bg[2] })}</g><g class="re-bl">${k.rect(-32, -84, 64, 8, bg[3], 4)}</g></g>` : ""}${D.source ? `<g class="re-src">${k.t(1868, 1046, D.source, { s: 26, a: "end", b: 1, c: bg[2], x: 'opacity=".78"' })}</g>` : ""}</svg>`;
    root.appendChild(holder);
    const tl = gsap.timeline({ paused: true }), m = moves(tl, holder);
    if (title) { tl.from(m.q("re-title"), { opacity: 0, y: 24, duration: 0.45, ease: "power3.out" }, 0.1); tl.from(m.q("re-bl"), { scaleX: 0, svgOrigin: "0 0", duration: 0.5, ease: "power3.out" }, 0); }
    o.play(tl, Object.assign(m, { C, k: kk, sector: k.sector }), D);
    tl.set({}, {}, o.dur);
    return tl;
  }
  window.RE = { make, k, C, BG };
})();
