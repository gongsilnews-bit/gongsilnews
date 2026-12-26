// 영상 샘플 200 만들기 — samples200/*.mjs (번호·그림체·장면) → public/film/data/번호.json · public/film-samples/번호.mp4·jpg
//   node scripts/film.mjs                 자료(JSON)·목록(src/studio/filmSamples.json)만
//   node scripts/film.mjs shot S001 L003  장면마다 한 장씩 이어 붙인 점검 그림 (FILM_OUT 폴더)
//   node scripts/film.mjs video S001-S100 영상 (효과음·음악 포함, ENC=qsv 면 인텔 그래픽으로 압축, 여러 창에서 같은 목록을 돌리면 나눠 굽는다. 중간에 끈 뒤에는 *.lock 을 지운다). 이미 만든 것은 건너뜀, 다시 만들려면 FORCE=1
import fs from "fs"; import path from "path"; import { fileURLToPath, pathToFileURL } from "url"; import { spawn, spawnSync } from "child_process";
const here = path.dirname(fileURLToPath(import.meta.url)), ST = path.join(here, ".."), FILM = path.join(ST, "public", "film"), OUT = path.join(ST, "public", "film-samples"), SRC = path.join(ST, "samples200");
const [mode, ...args] = process.argv.slice(2);
fs.mkdirSync(path.join(FILM, "data"), { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
const all = [];
for (const f of fs.readdirSync(SRC).filter((x) => /^[a-z].*\.mjs$/.test(x)).sort()) { try { all.push(...(await import(pathToFileURL(path.join(SRC, f)).href)).default); } catch (e) { console.log("파일 오류", f, e.message); } }
all.sort((a, b) => (a.no[0] === b.no[0] ? a.no.localeCompare(b.no) : a.no[0] === "S" ? -1 : 1));
const ids = new Set(); for (const s of all) { if (ids.has(s.no)) console.log("번호 겹침", s.no); ids.add(s.no); s.W = s.no[0] === "S" ? 1080 : 1920; s.H = s.no[0] === "S" ? 1920 : 1080; }
const put = (f, t) => { if (!fs.existsSync(f) || fs.readFileSync(f, "utf8") !== t) fs.writeFileSync(f, t); };
for (const s of all) put(path.join(FILM, "data", s.no + ".json"), JSON.stringify(s));
if (!mode) { // 앱에서 고르는 목록
  const list = all.filter((s) => +s.no.slice(1) <= 500).map((s) => ({ no: s.no, name: s.name, kind: s.kind, desc: s.desc, topic: s.topic }));
  put(path.join(ST, "src", "studio", "filmSamples.json"), "[\n" + list.map((x) => JSON.stringify(x)).join(",\n") + "\n]\n"); console.log("목록", list.length);
}
const want = new Set(args.flatMap((a) => { const m = /^([SL])(\d+)-[SL]?(\d+)$/.exec(a); return m ? Array.from({ length: m[3] - m[2] + 1 }, (_, i) => m[1] + String(+m[2] + i).padStart(3, "0")) : [a]; }));
const jobs = want.size ? [...want].map((n) => all.find((s) => s.no === n)).filter(Boolean) : [...all]; // 적은 순서대로
if (mode) {
  const { chromium } = await import(pathToFileURL(path.join(ST, "..", "node_modules", "playwright", "index.mjs")).href);
  const br = await chromium.launch({ channel: "chrome", headless: true, args: ["--allow-file-access-from-files", ...(process.env.ENC === "qsv" ? ["--force_low_power_gpu"] : [])] });
  const shotDir = process.env.FILM_OUT || path.join(ST, "samples200", "shots"); if (mode === "shot") fs.mkdirSync(shotDir, { recursive: true });
  const work = async () => { for (let s; (s = jobs.shift()); ) {
    const file = path.join(OUT, s.no + ".mp4"); if (mode === "video" && fs.existsSync(file) && !process.env.FORCE) continue;
    // 여러 줄이 같은 목록을 나눠 굽게 — 먼저 잡은 쪽만, 자료는 굽기 직전에 다시 읽는다
    const lock = file + ".lock"; if (mode === "video") { try { fs.closeSync(fs.openSync(lock, "wx")); } catch { continue; } s = JSON.parse(fs.readFileSync(path.join(FILM, "data", s.no + ".json"), "utf8")); }
    const t0 = Date.now(), cx = await br.newContext({ viewport: { width: s.W, height: s.H }, deviceScaleFactor: 1 }), p = await cx.newPage();
    p.on("pageerror", (e) => console.log("오류", s.no, e.message)); p.on("console", (m) => m.type() === "error" && console.log("오류", s.no, m.text().slice(0, 160)));
    try {
      await p.goto(pathToFileURL(path.join(FILM, "player.html")).href);
      const info = await p.evaluate(async (data) => { const root = document.getElementById("root"); root.style.width = data.W + "px"; root.style.height = data.H + "px"; const tl = FILM.make({ root, data }); window.__timelines = { film: tl }; await Promise.all([...document.fonts].map((f) => f.load().catch(() => console.error("글꼴 " + f.family)))); await Promise.all([...document.images].map((i) => i.decode().catch(() => console.error("그림 " + i.src.slice(-20))))); return { total: window.__total, cues: window.__cues, plan: window.__plan }; }, s);
      const cdp = await cx.newCDPSession(p);
      const grab = async (t, q = 90) => { await p.evaluate((t) => { window.__timelines.film.seek(t, false); }, t); return Buffer.from((await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: q, optimizeForSpeed: true })).data, "base64"); };
      if (mode === "shot") {
        const dir = path.join(shotDir, s.no); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); let n = 0;
        // 장면마다 거의 끝날 때 한 장
        for (const [t, d, k] of info.plan) { try { fs.writeFileSync(path.join(dir, `${String(n++).padStart(2, "0")}.jpg`), await grab(t + d * 0.86)); } catch (e) { throw new Error(`${k} ${t}: ${e.message}`); } }
        spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", path.join(dir, "%02d.jpg"), "-frames:v", "1", "-vf", `scale=${s.W > s.H ? 480 : 270}:-1,tile=${s.W > s.H ? 4 : 7}x${Math.ceil(n / (s.W > s.H ? 4 : 7))}:padding=4`, "-q:v", "3", path.join(shotDir, s.no + ".jpg")]); fs.rmSync(dir, { recursive: true, force: true });
        console.log(s.no, info.total + "초", n + "장면");
      } else {
        const cueF = info.cues.filter((c) => fs.existsSync(path.join(ST, "public", "studio-sfx", c[1] + ".mp3"))), tmp = file.replace(".mp4", ".part.mp4");
        const names = [...new Set(cueF.map((c) => c[1]))], inA = names.flatMap((n) => ["-i", path.join(ST, "public", "studio-sfx", n + ".mp3")]);
        const cnt = Object.fromEntries(names.map((n) => [n, cueF.filter((c) => c[1] === n).length])), use = {};
        const flt = names.map((n, i) => `[${i + 2}:a]aformat=sample_rates=44100:channel_layouts=stereo,asplit=${cnt[n]}${Array.from({ length: cnt[n] }, (_, k) => `[x${i}_${k}]`).join("")}`);
        cueF.forEach(([t, n, v], j) => { const i = names.indexOf(n), k = (use[n] = (use[n] ?? -1) + 1); flt.push(`[x${i}_${k}]volume=${v},adelay=${Math.round(t * 1000)}:all=1[c${j}]`); });
        flt.push(`${cueF.map((_, j) => `[c${j}]`).join("")}amix=inputs=${cueF.length}:normalize=0:duration=longest[sx]`);
        flt.push(`[1:a]aformat=sample_rates=44100:channel_layouts=stereo,atrim=${s.bs || 0}:${(s.bs || 0) + info.total},asetpts=PTS-STARTPTS,loudnorm=I=-21:TP=-3,aresample=44100,afade=t=in:d=0.4,afade=t=out:st=${info.total - 1.6}:d=1.6[bg]`, `[bg][sx]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.92,apad[a]`);
        const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-r", "30", "-c:v", "mjpeg", "-i", "-", "-stream_loop", "-1", "-i", path.join(ST, "public", "reels-assets", "bgm", "lib", s.bgm + ".mp3"), ...inA, "-filter_complex", flt.join(";"), "-map", "0:v", "-map", "[a]", "-t", String(info.total), "-vf", "scale=in_range=full:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", ...(process.env.ENC === "qsv" ? ["-c:v", "h264_qsv", "-preset", "slower", "-global_quality", "22", "-look_ahead", "0"] : ["-c:v", "h264_nvenc", "-preset", "p6", "-rc", "vbr", "-cq", "28", "-b:v", "0", "-maxrate", "6M", "-bufsize", "12M"]), "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", tmp], { stdio: ["pipe", "ignore", "pipe"] });
        let err = ""; ff.stderr.on("data", (d) => (err += d)); ff.stdin.on("error", () => {});
        ff.setMaxListeners(0); const N = Math.round(info.total * 30), done = new Promise((r) => ff.on("close", r));
        for (let i = 0; i < N; i++) { const b = await grab(i / 30, 92); if (ff.exitCode !== null) break; if (!ff.stdin.write(b)) await Promise.race([done, new Promise((r) => ff.stdin.once("drain", r))]); }
        ff.stdin.end(); const code = await done;
        if (code) { console.log("실패", s.no, err.slice(-400)); fs.rmSync(tmp, { force: true }); }
        else { fs.renameSync(tmp, file); const [a, b] = info.plan[s.still ?? 0]; fs.writeFileSync(path.join(OUT, s.no + ".jpg"), await grab(a + b * 0.8, 84)); console.log("완료", s.no, info.total + "초", Math.round(fs.statSync(file).size / 1e5) / 10 + "MB", Math.round((Date.now() - t0) / 1000) + "초 걸림", "효과음 " + cueF.length); }
      }
    } catch (e) { console.log("실패", s.no, e.message.slice(0, 300)); } finally { if (mode === "video") fs.rmSync(lock, { force: true }); await cx.close(); }
  } };
  await Promise.all(Array.from({ length: +(process.env.N || (mode === "shot" ? 6 : 4)) }, work)); await br.close();
}
