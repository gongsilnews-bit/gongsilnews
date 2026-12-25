// 속도 곡선을 따라가는 소리 (2026-12-25) — 높낮이는 그대로, 자리만 곡선대로 (WSOLA)
//  ffmpeg atempo 에 빠르기를 바꿔 넣으면 조금씩 앞서가서(0.1~0.2초) 화면과 어긋났다 → 나올 자리마다 원본 자리를 정확히 계산해 잇는다
const fs = require("fs");
const SR = 48000, CH = 2;
/** inFile·outFile = f32le 48k 스테레오 · at(초) = 그 시각에 들려야 할 원본 초 · dur = 나올 길이 */
function stretch(inFile, outFile, at, dur) {
  const b = fs.readFileSync(inFile), n0 = Math.floor(b.length / 8), x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + n0 * 8));
  const mono = new Float32Array(n0);
  for (let i = 0; i < n0; i++) mono[i] = x[i * 2] + x[i * 2 + 1];
  const N = 1920, H = N / 2, R = 480, n1 = Math.ceil(dur * SR), out = new Float32Array((n1 + N) * CH);
  const win = new Float32Array(N); for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / N);
  let prev = null; // 앞 조각 다음에 자연스럽게 이어질 원본 자리
  for (let o = -H; o < n1; o += H) {
    const want = Math.round(at(Math.max(0, (o + H) / SR)) * SR) - H;
    let p = want;
    if (prev !== null && Math.abs(want - prev) > 1) { // 앞 소리와 결이 맞는 자리를 ±10ms 안에서
      let best = -Infinity;
      const score = (d) => { let s = 0, e = 1e-6; for (let i = 0; i < H; i += 6) { const a = mono[prev + i] || 0, c = mono[want + d + i] || 0; s += a * c; e += c * c; } return s / Math.sqrt(e); };
      let bd = 0;
      for (let d = -R; d <= R; d += 12) { const v = score(d); if (v > best) { best = v; bd = d; } }
      for (let d = bd - 10; d <= bd + 10; d += 2) { const v = score(d); if (v > best) { best = v; bd = d; } }
      p = want + bd;
    } else if (prev !== null) p = prev;
    for (let i = 0; i < N; i++) { const q = p + i, w = o + i; if (q < 0 || q >= n0 || w < 0) continue; out[w * 2] += x[q * 2] * win[i]; out[w * 2 + 1] += x[q * 2 + 1] * win[i]; }
    prev = p + H;
  }
  fs.writeFileSync(outFile, Buffer.from(out.buffer, 0, n1 * 8));
}
module.exports = { stretch };
