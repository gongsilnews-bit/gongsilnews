/**
 * [동기화] — 두 영상(소리)에 담긴 같은 말소리를 비교해 어긋난 시간을 찾는다 (프리미어 동기화 › 오디오처럼, 2026-12-25 사장님).
 * PC 안에서만, 무료. 짧은 쪽에서 소리가 큰 곳 몇 군데(20초)를 골라 긴 쪽 전체와 맞춰 보고, 여러 군데가 같은 답을 낼 때만 믿는다.
 * 계산은 따로 도는 일꾼(worker)에서 — 앱이 멈추지 않게.
 */
const { Worker, isMainThread, parentPort, workerData } = require("worker_threads");
const { spawn } = require("child_process");
const RATE = 4000; // 말소리 띠(150~1800Hz)면 넉넉하다 — 0.00025초까지 잰다

/** 제자리 FFT (길이는 2의 거듭제곱) */
function maker(n) {
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2), rev = new Uint32Array(n), bits = Math.log2(n);
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos((2 * Math.PI * i) / n); sin[i] = Math.sin((2 * Math.PI * i) / n); }
  for (let i = 0; i < n; i++) rev[i] = (rev[i >> 1] >> 1) | ((i & 1) << (bits - 1));
  return (re, im) => {
    for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let sz = 2; sz <= n; sz <<= 1) {
      const h = sz >> 1, st = n / sz;
      for (let i = 0; i < n; i += sz) for (let j = 0, k = 0; j < h; j++, k += st) {
        const a = i + j, b = a + h, c = cos[k], s = sin[k], x = re[b] * c + im[b] * s, y = im[b] * c - re[b] * s;
        re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
      }
    }
  };
}

/** 짧은 쪽 S 의 0초가 긴 쪽 L 의 몇 초인지. 못 찾으면 null */
function offsetOf(L, S) {
  const M = Math.min(20 * RATE, S.length), N = 1 << 18;
  if (M < 1.5 * RATE) return null;
  // 재 볼 곳 — 짧은 쪽을 고르게 나눠 칸마다 소리가 가장 큰 곳
  const slots = Math.max(1, Math.min(8, Math.floor(S.length / M))), probes = [];
  const cum = new Float64Array(S.length + 1);
  for (let i = 0; i < S.length; i++) cum[i + 1] = cum[i] + Math.abs(S[i]);
  for (let k = 0; k < slots; k++) {
    const a = Math.floor((k * S.length) / slots), z = Math.min(S.length, Math.floor(((k + 1) * S.length) / slots)) - M;
    let best = a, bv = -1;
    for (let i = a; i <= Math.max(a, z); i += RATE / 2) { const v = cum[Math.min(S.length, i + M)] - cum[i]; if (v > bv) { bv = v; best = i; } }
    if (bv / M > 8) probes.push({ at: best, pk: 0, sec: 0, lag: 0 }); // 거의 무음이면 뺀다
  }
  if (!probes.length) return null;
  const fft = maker(N), lo = Math.ceil((150 * N) / RATE), hi = Math.floor((1800 * N) / RATE);
  for (const p of probes) {
    p.re = new Float64Array(N); p.im = new Float64Array(N);
    for (let i = 0; i < M; i++) p.re[i] = S[p.at + i];
    fft(p.re, p.im);
  }
  const re = new Float64Array(N), im = new Float64Array(N), x = new Float64Array(N), y = new Float64Array(N);
  const hop = N - M, near = RATE / 10;
  // 긴 쪽 앞뒤로도 M 만큼 비워 두고 — 끝에 걸친 곳도 찾게
  for (let from = -M; from < L.length; from += hop) {
    for (let i = 0; i < N; i++) { const j = from + i; re[i] = j >= 0 && j < L.length ? L[j] : 0; }
    im.fill(0);
    fft(re, im);
    for (const p of probes) {
      x.fill(0); y.fill(0);
      // 크기는 빼고 때(위상)만 견준다 — 마이크·카메라마다 음색이 달라도 맞게. 되돌리는 FFT 는 켤레로
      for (let f = lo; f <= hi; f++) {
        const a = re[f] * p.re[f] + im[f] * p.im[f], b = im[f] * p.re[f] - re[f] * p.im[f], m = Math.hypot(a, b) + 1e-9;
        x[f] = a / m; y[f] = -b / m;
      }
      fft(x, y);
      for (let i = 0; i < hop; i++) {
        const v = x[i], lag = from + i;
        if (v > p.pk) { if (Math.abs(lag - p.lag) > near) p.sec = p.pk; p.pk = v; p.lag = lag; }
        else if (v > p.sec && Math.abs(lag - p.lag) > near) p.sec = v;
      }
    }
  }
  // 같은 답(0.08초 안)을 낸 곳끼리 — 긴 영상은 카메라 시계가 조금씩 달라 살짝 벌어진다
  const got = probes.map((p) => ({ o: (p.lag - p.at) / RATE, r: p.pk / Math.max(1e-9, p.sec) }));
  let best = [];
  for (const g of got) { const c = got.filter((q) => Math.abs(q.o - g.o) < 0.08); if (c.length > best.length || (c.length === best.length && Math.max(...c.map((q) => q.r)) > Math.max(...best.map((q) => q.r)))) best = c; }
  const top = Math.max(...best.map((q) => q.r));
  if (!(best.length >= 2 ? top > 1.3 : top > 2.2)) return null;
  const os = best.map((q) => q.o).sort((a, b) => a - b);
  return { offset: os[os.length >> 1], agree: best.length, of: got.length, spread: +(os[os.length - 1] - os[0]).toFixed(4), clear: +top.toFixed(2) };
}

function pcm(ff, file) {
  return new Promise((resolve, reject) => {
    const p = spawn(ff, ["-hide_banner", "-loglevel", "error", "-i", file, "-vn", "-ac", "1", "-ar", String(RATE), "-f", "s16le", "-"], { windowsHide: true });
    const out = [];
    let err = "";
    p.stdout.on("data", (d) => out.push(d));
    p.stderr.on("data", (d) => (err += d));
    p.on("error", reject);
    p.on("close", () => {
      const b = Buffer.concat(out);
      if (b.length < 2) return reject(new Error(err.trim() || "소리를 읽지 못했어요."));
      const n = b.length >> 1, a = new Int16Array(n);
      for (let i = 0; i < n; i++) a[i] = b.readInt16LE(i * 2);
      resolve(a);
    });
  });
}

if (!isMainThread && workerData && workerData.soundSync) {
  (async () => {
    const [a, b] = await Promise.all([pcm(workerData.ff, workerData.a), pcm(workerData.ff, workerData.b)]);
    const swap = b.length > a.length, r = swap ? offsetOf(b, a) : offsetOf(a, b);
    parentPort.postMessage({ r: r && { ...r, offset: +(swap ? -r.offset : r.offset).toFixed(4) } });
  })().catch((e) => parentPort.postMessage({ err: String((e && e.message) || e) }));
}

/** b 파일의 0초가 a 파일의 몇 초인지 — { offset } · 같은 소리가 아니면 null */
function soundSync(ff, a, b) {
  return new Promise((resolve, reject) => {
    const w = new Worker(__filename, { workerData: { soundSync: true, ff, a, b } });
    w.once("message", (m) => { void w.terminate(); m.err ? reject(new Error(m.err)) : resolve(m.r); });
    w.once("error", reject);
  });
}
module.exports = { soundSync };
