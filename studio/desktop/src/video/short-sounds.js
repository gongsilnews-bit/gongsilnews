/**
 * "음·어"일 수 있는 짧은 소리 찾기 — 말 사이에 혼자 떨어진, 목청이 울린 소리(0.12~0.7초)만 (PC에서, 계산만, 2026-12-25)
 *  무슨 말인지는 가리지 않는다 — "네"처럼 필요한 말일 수 있어 회원이 들어 보고 고른다. 받아쓰기(Whisper)로 가리는 것은 시험해 보니 맞지 않았다.
 *  돌려줌: [{ s, e }] (원본 초)
 */
const { spawn } = require("child_process");
const ff = require("./ff");
const RATE = 8000, F = 160; // 한 칸 0.02초

function pcm(file) {
  return new Promise((resolve, reject) => {
    const p = spawn(ff.ff(), ["-hide_banner", "-loglevel", "error", "-i", file, "-vn", "-ac", "1", "-ar", String(RATE), "-f", "s16le", "-"], { windowsHide: true }), out = [];
    p.stdout.on("data", (d) => out.push(d));
    p.stderr.resume();
    p.on("error", reject);
    p.on("close", () => { const b = Buffer.concat(out), a = new Int16Array(b.length >> 1); for (let i = 0; i < a.length; i++) a[i] = b.readInt16LE(i * 2); resolve(a); });
  });
}
/** 목청이 울린 소리인지 (숨·입소리·책상 소리는 아님) — 0.04초 칸마다 되풀이되는 결(70~400Hz) */
function voiced(x, a, b) {
  const N = 320, vs = [];
  for (let i = a; i + N * 2 <= b + N; i += F) {
    if (i + N * 2 > x.length) break;
    let best = 0;
    for (let lag = 20; lag <= 114; lag++) { let q = 0, p = 1e-6, r = 1e-6; for (let k = 0; k < N; k++) { const u = x[i + k], v = x[i + k + lag]; q += u * v; p += u * u; r += v * v; } best = Math.max(best, q / Math.sqrt(p * r)); }
    vs.push(best);
  }
  vs.sort((p, q) => p - q);
  return vs.length ? vs[vs.length >> 1] : 0;
}
async function shortSounds(file) {
  const x = await pcm(file), lv = [];
  for (let i = 0; i + F <= x.length; i += F) { let q = 0; for (let k = 0; k < F; k++) q += (x[i + k] / 32768) ** 2; lv.push(10 * Math.log10(q / F + 1e-10)); }
  if (!lv.length) return [];
  // 방 소음이 영상마다 달라서 — 이 영상에서 가장 조용한 때를 기준으로
  const st = [...lv].sort((p, q) => p - q), th = Math.max(-52, Math.min(-28, st[Math.floor(st.length * 0.08)] + 9)), runs = [];
  lv.forEach((v, i) => { if (v < th) return; const t = i * 0.02, l = runs[runs.length - 1]; if (l && t - l.e < 0.1) l.e = t + 0.02; else runs.push({ s: t, e: t + 0.02 }); });
  const real = runs.filter((r) => r.e - r.s >= 0.06); // 톡 튀는 잡음은 쉼으로 본다
  return real.filter((r, i) => {
    const len = r.e - r.s, a = i ? r.s - real[i - 1].e : 9, z = i + 1 < real.length ? real[i + 1].s - r.e : 9;
    return len >= 0.12 && len <= 0.7 && Math.min(a, z) >= 0.12 && Math.max(a, z) >= 0.25 && voiced(x, Math.floor(r.s * RATE), Math.floor(r.e * RATE)) > 0.6;
  }).map((r) => ({ s: +r.s.toFixed(3), e: +r.e.toFixed(3) }));
}
module.exports = { shortSounds };
