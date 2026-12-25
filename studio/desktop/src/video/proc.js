// 영상 파일 처리 (2026-12-25, 타임라인 [동영상 › 기본]) — 손떨림 보정 · 노이즈 감소 · 선명하게 · 부드러운 움직임 · 깜박임 제거 · 모션 블러 · 지우기
//  원본은 그대로 두고 처리한 사본을 만든다. 같은 원본·같은 설정이면 만들어 둔 것을 다시 쓴다. 길이·시각은 원본과 같다 (자막이 어긋나지 않게)
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawn } = require("child_process");
const ff = require("./ff");

let child = null;
const cancel = () => { if (child) child.kill("SIGKILL"); };
const lv = (v, max) => Math.max(1, Math.min(max, Math.round(Number(v) || 1)));

/** 켠 것 → ffmpeg 필터 줄. mask = 지울 곳 그림 (작업 폴더 안 이름) */
function chain(set, mask, video) {
  const f = [];
  if (video && set.flick) f.push(`deflicker=size=${[5, 9, 15][lv(set.flick, 3) - 1]}:mode=pm`);
  // 영상은 앞뒤 칸을 견줘 지글거림만 줄이고(atadenoise), 강하게·사진은 비슷한 조각 평균(nlmeans)까지. 이 ffmpeg 에는 hqdn3d·vidstab 이 없다
  if (set.noise) { const hard = lv(set.noise, 2) === 2, t = hard ? [0.06, 0.12] : [0.035, 0.07]; if (video) f.push(`atadenoise=${[0, 1, 2].map((i) => `${i}a=${t[0]}:${i}b=${t[1]}`).join(":")}:s=${hard ? 13 : 9}`); if (hard || !video) f.push(`nlmeans=s=${hard ? 4 : 2.5}:p=5:r=7`); }
  if (mask) f.push(`removelogo=f=${mask}`);
  if (video && set.stab) { const r = [16, 32, 64][lv(set.stab, 3) - 1]; f.push(`deshake=rx=${r}:ry=${r}:edge=mirror:blocksize=8:contrast=60`); }
  if (set.q) f.push(`cas=strength=${(Math.min(100, Number(set.q)) / 100 * 0.9).toFixed(2)}`);
  if (video && set.blur) {
    // 앞뒤 칸을 겹쳐 흐르는 느낌 — 세기 = 겹치는 칸 수, 혼합 = 또렷한 지금 칸을 얼마나 남길지
    const n = 2 + Math.round((Math.min(100, Number(set.blur)) / 100) * 6), keep = 1 + (Math.max(0, Math.min(100, Number(set.mix) || 0)) / 100) * n * 2;
    f.push(`tmix=frames=${n}:weights='${Array.from({ length: n }, (_, i) => (i === n - 1 ? keep.toFixed(2) : "1")).join(" ")}'`);
  }
  if (video && set.flow) f.push(`minterpolate=fps=${Number(set.flow) === 50 ? 50 : 60}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1`);
  return f;
}

/* ── 소리 (2026-12-25 사장님 "음성 부분을 이렇게", [오디오]) — 화면은 그대로 두고 소리만 새로 만든다. 길이는 원본과 같다 ── */
const P = (r) => `asetrate=${Math.round(48000 * r)},aresample=48000,atempo=${(1 / r).toFixed(5)}`; // 음높이만 (빠르기 그대로)
const ROOM = (a, b) => `aecho=0.8:0.7:${a}:${b}`;
const BAND = (lo, hi) => `highpass=f=${lo},highpass=f=${lo},lowpass=f=${hi},lowpass=f=${hi}`;
const ROBOT = "afftfilt=real='hypot(re,im)':imag='0':win_size=512:overlap=0.75";
/** 음성 변조 — 이름은 편집 화면 VOICE_FX 와 같다 */
const VOICE = {
  helium: P(1.55), sweet: `${P(1.14)},treble=g=3,bass=g=-2`, clear: "highpass=f=90,equalizer=f=250:t=q:w=1:g=-3,equalizer=f=3500:t=q:w=1:g=4,treble=g=3,acompressor=threshold=0.1:ratio=3:attack=8:release=120:makeup=1.6",
  echo: ROOM("260|520", "0.45|0.25"), reverb: ROOM("37|61|97|149|211|307", "0.42|0.36|0.3|0.24|0.18|0.12"), ghost: `${P(0.86)},${ROOM("90|180|340", "0.5|0.4|0.3")},tremolo=f=5:d=0.4`,
  mic: `${BAND(450, 3200)},acrusher=bits=6:mode=log:mix=0.6`, left: "pan=stereo|c0=0.5*c0+0.5*c1|c1=0*c0", right: "pan=stereo|c0=0*c0|c1=0.5*c0+0.5*c1",
  calm: `${P(0.95)},lowpass=f=6500,${ROOM("60|130", "0.3|0.2")}`, droid: `${ROBOT},${BAND(200, 5000)}`, pulse: "tremolo=f=9:d=0.8,flanger=delay=4:depth=4:regen=40", shake: "vibrato=f=6.5:d=0.6", teen: P(1.22),
  alien: `afreqshift=shift=140,flanger=delay=6:depth=6:regen=50:speed=0.8`, mermaid: "lowpass=f=900,vibrato=f=3:d=0.45,chorus=0.7:0.8:45:0.4:0.3:2", hall: ROOM("80|160|290|430", "0.4|0.32|0.24|0.16"), dark: `${P(0.74)},bass=g=5,${ROOM("50|110", "0.3|0.2")}`,
  market: `${BAND(500, 3000)},acrusher=bits=8:mode=log:mix=0.4,${ROOM("180", "0.35")},volume=1.6`, movie: `${BAND(180, 4200)},acompressor=threshold=0.08:ratio=5:makeup=2,aphaser=in_gain=0.8:out_gain=0.8:delay=2:decay=0.2:speed=0.3`,
  villain: `${P(0.82)},afftfilt=real='hypot(re,im)*cos(random(0)*6.283)':imag='hypot(re,im)*sin(random(1)*6.283)':win_size=512:overlap=0.8,volume=1.5`, baby: `${P(1.42)},treble=g=2`, news50: `${BAND(300, 3400)},acompressor=threshold=0.06:ratio=8:makeup=2.5`,
  space: `${ROBOT},${P(0.9)},${ROOM("70|140", "0.4|0.3")}`, chipmunk: P(1.85), giant: `${P(0.62)},bass=g=4`, phone: BAND(400, 3000), oldtv: `${BAND(350, 3600)},tremolo=f=14:d=0.15,acrusher=bits=9:mode=log:mix=0.3`, whisper: "afftfilt=real='hypot(re,im)*cos(random(0)*6.283)':imag='hypot(re,im)*sin(random(1)*6.283)':win_size=512:overlap=0.8,highpass=f=300,volume=1.6",
};
/** 켠 것 → 소리 필터 줄 (크기 맞추기 앞까지) */
function audioChain(set) {
  const f = ["aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo"];
  if (set.ch === "l") f.push("pan=stereo|c0=c0|c1=c0"); else if (set.ch === "r") f.push("pan=stereo|c0=c1|c1=c1"); else if (set.ch === "swap") f.push("pan=stereo|c0=c1|c1=c0"); else if (set.ch === "mono") f.push("pan=stereo|c0=0.5*c0+0.5*c1|c1=0.5*c0+0.5*c1");
  if (set.nr) f.push("highpass=f=70", "arnndn=m=speech.rnnn:mix=0.95");
  if (set.iso) f.push("arnndn=m=voice.rnnn", "arnndn=m=speech.rnnn", "agate=threshold=0.012:ratio=4:attack=8:release=220:range=0.06");
  if (set.vox) { const k = Math.min(100, Number(set.vox)) / 100, g = (v) => (v * k).toFixed(2); f.push("highpass=f=85", `equalizer=f=280:t=q:w=1.1:g=${g(-4)}`, `equalizer=f=3200:t=q:w=1:g=${g(5)}`, `treble=g=${g(3)}:f=9000`, `deesser=i=${g(0.35)}`, `acompressor=threshold=${(0.35 - 0.25 * k).toFixed(3)}:ratio=${(1 + 3 * k).toFixed(2)}:attack=10:release=160:makeup=${(1 + 0.8 * k).toFixed(2)}`); }
  if (set.vfx && VOICE[set.vfx]) f.push(VOICE[set.vfx]);
  return f;
}
const AKEYS = ["norm", "vox", "nr", "iso", "ch", "vfx"];
const split = (set) => { const v = {}, a = {}; for (const [k, x] of Object.entries(set || {})) if (x) (AKEYS.includes(k) ? a : v)[k] = x; return { v, a }; };

/** 화면 처리 → 소리 처리 (둘 다면 화면 것을 먼저 만들어 두고 다시 쓴다) */
async function run(o, outDir, onProgress = () => {}) {
  const { v, a } = split(o.set), hv = Object.keys(v).length > 0, ha = Object.keys(a).length > 0;
  if (!hv && !ha) throw new Error("켠 것이 없어요.");
  let r = null;
  if (hv) r = await one({ ...o, set: v }, outDir, (f) => onProgress(ha ? f * 0.85 : f));
  if (ha) r = await one({ file: r ? r.path : o.file, set: a, audio: true }, outDir, (f) => onProgress(hv ? 0.85 + f * 0.15 : f));
  return r;
}

/** o: { file, set, mask(PNG 바이트) } → { path, duration, width, height, hasAudio } */
async function one(o, outDir, onProgress = () => {}) {
  if (child) throw new Error("다른 영상을 처리하는 중이에요. 끝난 뒤에 다시 해 주세요.");
  const set = o.set || {}, st = fs.statSync(o.file), info = await ff.probe(o.file), video = info.kind === "video";
  if (o.audio && !info.hasAudio) throw new Error("소리가 없는 영상이에요.");
  const mask = o.mask ? Buffer.from(o.mask) : null;
  const key = crypto.createHash("md5").update(JSON.stringify([o.file, st.size, st.mtimeMs, set])).update(mask || "").digest("hex").slice(0, 12);
  fs.mkdirSync(outDir, { recursive: true });
  const name = path.basename(o.file).replace(/\.[^.]+$/, "").replace(/_처리[0-9a-f]{12}$/, "").slice(0, 60);
  const out = path.join(outDir, `${name}_처리${key}.${video ? "mp4" : info.kind === "audio" ? "m4a" : "png"}`);
  if (!fs.existsSync(out)) {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "gsproc-")), part = out.replace(/(\.\w+)$/, ".part$1");
    try {
      if (mask) fs.writeFileSync(path.join(cwd, "mask.png"), mask);
      const f = o.audio ? audioChain(set) : chain(set, mask ? "mask.png" : "", video);
      if (!f.length) throw new Error("켠 것이 없어요.");
      const enc = video && !o.audio ? await ff.encoder() : null;
      const head = ["-y", "-hide_banner", "-progress", "pipe:1"], tail = ["-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", part];
      let args;
      if (o.audio) {
        for (const m of ["speech.rnnn", "voice.rnnn"]) if (f.some((x) => x.includes(m))) fs.writeFileSync(path.join(cwd, m), fs.readFileSync(path.join(__dirname, "models", m)));
        if (set.norm) { // 먼저 재고(1번), 잰 값으로 고르게 맞춘다(2번) — 목표 -14 LUFS (유튜브 기준)
          const { err } = await ff.run(ff.ff(), ["-hide_banner", "-nostats", "-i", o.file, "-vn", "-af", `${f.join(",")},loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json`, "-f", "null", "-"], { cwd });
          const j = /\{[^{}]*"input_i"[^{}]*\}/.exec(err), q = j ? JSON.parse(j[0]) : null;
          if (!q || !isFinite(Number(q.input_i))) throw new Error("소리가 거의 없어 크기를 맞출 수 없어요.");
          f.push(`loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${q.input_i}:measured_TP=${q.input_tp}:measured_LRA=${q.input_lra}:measured_thresh=${q.input_thresh}:offset=${q.target_offset}:linear=true`, "aresample=48000");
        }
        f.push("alimiter=limit=0.95:level=false", "apad", `atrim=duration=${info.duration.toFixed(3)}`); // 길이는 원본과 똑같이
        args = [...head, "-loglevel", "error", "-i", o.file, ...(video ? ["-map", "0:v:0", "-c:v", "copy"] : []), "-map", "0:a:0", "-af", f.join(","), ...tail];
      } else args = [...head, "-loglevel", "error", "-i", o.file, "-map", "0:v:0", ...(video ? ["-map", "0:a:0?"] : []), "-vf", `${f.join(",")}${video ? ",format=yuv420p" : ""}`,
        ...(video ? [...enc.args("fast"), "-g", "30", ...tail] : ["-frames:v", "1", part])];
      await new Promise((res, rej) => {
        let err = "";
        const p = (child = spawn(ff.ff(), args, { windowsHide: true, cwd }));
        p.stdout.on("data", (d) => { for (const m of String(d).matchAll(/out_time_us=(\d+)/g)) if (info.duration) onProgress(Math.min(0.999, Number(m[1]) / 1e6 / info.duration)); });
        p.stderr.on("data", (d) => { err = (err + d).slice(-4000); });
        p.on("error", (e) => { child = null; rej(e); });
        p.on("close", (code, sig) => { child = null; if (code === 0) res(); else rej(new Error(sig ? "멈췄어요." : `영상을 처리하지 못했습니다. ${err.split(/\r?\n/).filter(Boolean).slice(-2).join(" / ")}`)); });
      });
      fs.renameSync(part, out);
    } finally {
      child = null;
      fs.rmSync(part, { force: true });
      fs.rmSync(cwd, { recursive: true, force: true });
    }
  }
  const r = await ff.probe(out);
  return { path: out, duration: r.duration, width: r.width, height: r.height, hasAudio: Boolean(r.hasAudio) };
}
module.exports = { run, cancel, chain, VOICE };
