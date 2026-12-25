// 화면 효과 굽기 — 크로마 키 · 마스크 · 피부 보정 · 혼합 모드. 편집 화면 clipFx.ts 와 같은 계산 (2026-12-25)
const fs = require("fs");
const path = require("path");

const n5 = (v) => +Number(v).toFixed(5);
const keyOn = (fx) => (fx && fx.key && !fx.key.off ? fx.key : null);
const maskOn = (fx) => (fx && fx.mask && !fx.mask.off ? fx.mask : null);
const skinOn = (fx) => (fx && fx.skin && !fx.skin.off && (fx.skin.s > 0 || fx.skin.w > 0) ? fx.skin : null);
const hasFx = (fx) => Boolean(keyOn(fx) || maskOn(fx) || skinOn(fx));
const hasAlpha = (fx) => Boolean(keyOn(fx) || maskOn(fx));

function keyRow(hex) {
  const n = parseInt(String(hex || "").replace("#", "").padEnd(6, "0").slice(0, 6), 16) || 0;
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const m = (c[0] + c[1] + c[2]) / 3, u = c.map((v) => v - m), q = u.reduce((s, v) => s + v * v, 0);
  if (q < 0.05) return m > 0.5 ? [1 / 3, 1 / 3, 1 / 3, 0] : [-1 / 3, -1 / 3, -1 / 3, 1];
  return [u[0] / q, u[1] / q, u[2] / q, 0];
}
const c01 = (v) => Math.max(0, Math.min(1, Number(v) || 0));
/** 색 → 회색 한 칸 (계수는 -2~2 안) */
const gray = (r) => `${["r", "g", "b"].map((c) => `${c}r=${n5(r[0])}:${c}g=${n5(r[1])}:${c}b=${n5(r[2])}:${c}a=${n5(r[3])}`).join(":")}`;

/**
 * [inL] 에 효과를 입혀 새 이름을 돌려준다. o: { filters, input(파일)→번호, fx, ccm(색 보정 값 문자열), srcAlpha, width, dur, fps, tag }
 */
function apply(inL, o) {
  const { filters, fx, tag } = o;
  const k = keyOn(fx), sk = skinOn(fx);
  const bk = maskOn(fx) && fx.bake && fx.bake.dir && fs.existsSync(path.join(fx.bake.dir, "00000.png")) ? fx.bake : null;
  const outs = ["c"];
  if (k) outs.push("k");
  if (sk) outs.push("b", "m");
  const keepA = o.srcAlpha && (k || bk);
  if (keepA) outs.push("a");
  const L = (x) => `[fx${tag}${x}]`;
  filters.push(`${inL}${bk ? `scale=${bk.w}:${bk.h},` : ""}setsar=1,format=rgba,split=${outs.length}${outs.map(L).join("")}`);
  let cur = L("c");
  if (sk) {
    const w = c01(sk.w / 100), sg = sk.s > 0 ? (0.0006 + 0.005 * c01(sk.s / 100)) * (bk ? bk.w : o.width || 1920) : 0;
    filters.push(`${L("b")}${sg ? `gblur=sigma=${n5(sg)},` : ""}colorchannelmixer=rr=${n5(1 + 0.1 * w)}:gg=${n5(1 + 0.14 * w)}:bb=${n5(1 + 0.18 * w)}:ra=${n5(0.03 * w)}:ga=${n5(0.03 * w)}:ba=${n5(0.03 * w)}${L("b1")}`);
    filters.push(`${L("m")}colorchannelmixer=${gray([1, -0.5, -0.5, 0])},format=gbrp,extractplanes=g,lut=y='clip((val/255-0.05)/0.12*216.75,0,216.75)'${L("m1")}`);
    filters.push(`${L("b1")}${L("m1")}alphamerge${L("bm")}`);
    filters.push(`${cur}${L("bm")}overlay=0:0:format=rgb:eof_action=pass${L("c1")}`);
    cur = L("c1");
  }
  if (o.ccm) { filters.push(`${cur}format=rgba,colorchannelmixer=${o.ccm}${L("c2")}`); cur = L("c2"); }
  const al = [];
  if (k) {
    const r = keyRow(k.c), T = 1 - 0.9 * c01(k.k / 100), S = 0.05 + 0.45 * c01(k.s / 100);
    filters.push(`${L("k")}colorchannelmixer=${gray(r.map((v) => v / 2))},format=gbrp,extractplanes=g,lut=y='clip((${n5(T)}-val/127.5)/${n5(S)}*255,0,255)'${L("k1")}`);
    al.push(L("k1"));
  }
  if (keepA) { filters.push(`${L("a")}alphaextract,format=gray${L("a1")}`); al.push(L("a1")); }
  if (bk) {
    const n = o.input(["-loop", "1", "-framerate", String(o.fps), "-t", (o.dur + 0.3).toFixed(3), "-i", path.join(bk.dir, "00000.png")]);
    filters.push(`[${n}:v]scale=${bk.w}:${bk.h},format=gbrp,extractplanes=g,setpts=PTS-STARTPTS${o.t0 ? `+${o.t0.toFixed(3)}/TB` : ""}${L("p1")}`);
    al.push(L("p1"));
  }
  if (!al.length) return cur.slice(1, -1);
  let a = al[0];
  for (let i = 1; i < al.length; i++) { filters.push(`${a}${al[i]}blend=all_mode=multiply:eof_action=repeat${L("al" + i)}`); a = L("al" + i); }
  filters.push(`${cur}format=rgba${L("cz")}`);
  filters.push(`${L("cz")}${a}alphamerge${L("o")}`);
  return L("o").slice(1, -1);
}

/** 혼합 모드 — [ffmpeg 이름, 아무 영향이 없는 색] */
const BLEND = { darken: ["darken", "white"], multiply: ["multiply", "white"], lighten: ["lighten", "black"], screen: ["screen", "black"], overlay: ["overlay", "0x808080"], "hard-light": ["hardlight", "0x808080"], difference: ["difference", "black"], exclusion: ["exclusion", "black"] };
/** from 뒤에 넣은 [base][ov…]overlay 한 줄을 혼합으로 바꾼다 */
function blendAt(filters, from, base, mode, { W, H, dur, fps, tag }) {
  const b = BLEND[mode];
  if (!b) return;
  for (let i = from; i < filters.length; i++) {
    const m = /^\[([^\]]+)\]\[([^\]]+)\]overlay=(.*)\[([^\]]+)\]$/.exec(filters[i]);
    if (!m || m[1] !== base) continue;
    const en = /:enable='[^']*'/.exec(m[3]);
    const args = m[3].replace(/:enable='[^']*'/, "").replace(/:format=\w+/, "").replace(/,setsar=1$/, "");
    filters.splice(i, 1,
      `color=c=${b[1]}:s=${W}x${H}:r=${fps}:d=${(dur + 0.3).toFixed(3)},format=gbrp[bn${tag}]`,
      `[bn${tag}][${m[2]}]overlay=${args}:format=gbrp,format=gbrp[bs${tag}]`,
      `[${base}]format=gbrp[bb${tag}]`,
      `[bb${tag}][bs${tag}]blend=all_mode=${b[0]}:eof_action=pass${en ? en[0] : ""},setsar=1[${m[4]}]`);
    return;
  }
}
/** 클립 화면이 자리 계산(키프레임 길)을 타야 하는지 — timeline.ts clipKeys 와 같다 */
const needKeys = (fx) => Boolean(fx && (keyOn(fx) || maskOn(fx) || fx.al || (fx.cut && !fx.cut.off) || (fx.fix && !fx.fix.off) || fx.blend || (fx.sy && Math.abs(fx.sy - 1) > 1e-3)));
/** 색·투명을 나란히 담은 화면(편집 화면 aiFx.ts bakeFx) → 투명 있는 한 화면. dst = 새 이름 */
function unstack(filters, src, a, dst, tag) {
  const v = a.stack === "v", q = (n) => (v ? `crop=iw:ih/2:0:${n ? "ih/2" : 0}` : `crop=iw/2:ih:${n ? "iw/2" : 0}:0`);
  filters.push(`${src}split=2[us${tag}a][us${tag}b]`, `[us${tag}a]${q(0)},setsar=1,format=rgba[us${tag}c]`, `[us${tag}b]${q(1)},setsar=1,format=gbrp,extractplanes=g[us${tag}m]`, `[us${tag}c][us${tag}m]alphamerge[${dst}]`);
}
module.exports = { unstack, apply, blendAt, hasFx, hasAlpha, needKeys };
