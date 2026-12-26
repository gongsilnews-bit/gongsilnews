/**
 * 영상 샘플 — 샘플 번호(S001~S100 쇼츠 · L001~L100 롱폼)의 방식 그대로 회원 주제로 영상 만들기 (2026-12-26 사장님 "샘플번호를 클릭하면 영상이 만들어지는 거")
 *  1) put: 엔진(public/film)과 고른 샘플 자료를 프로젝트\AI편집\film 에 놓는다
 *  2) AI 는 AI편집\data.json (그림체·장면·자막)만 쓴다
 *  3) build: 숨은 창에서 한 번 돌려 오류·길이·효과음 자리를 얻고, 성우 길이에 맞춘 AI편집\index.html 과 소리(음악+효과음)를 만든다
 */
const { BrowserWindow } = require("electron");
const path = require("path");
const fs = require("fs");
const { pathToFileURL } = require("url");
const ff = require("./video/ff");

const pub = (...a) => [path.join(__dirname, "..", "..", "public", ...a), process.resourcesPath && path.join(process.resourcesPath, "public", ...a)].filter(Boolean).find((d) => fs.existsSync(d));
const NO = /^[SL]\d{3}$/;
function place(from, to) {
  try { if (fs.existsSync(to)) fs.unlinkSync(to); } catch {}
  try { fs.linkSync(from, to); } catch { fs.copyFileSync(from, to); }
}

function put(work, no) {
  if (!NO.test(String(no))) throw new Error("샘플 번호를 알 수 없어요.");
  const src = pub("film"), json = src && path.join(src, "data", `${no}.json`);
  if (!json || !fs.existsSync(json)) throw new Error(`샘플 ${no} 를 찾지 못했어요.`);
  const to = path.join(work, "film");
  for (const d of ["img", "cut", "fonts"]) {
    fs.mkdirSync(path.join(to, d), { recursive: true });
    for (const f of fs.readdirSync(path.join(src, d))) place(path.join(src, d, f), path.join(to, d, f));
  }
  for (const f of ["film.js", "gsap.min.js", "kinds.md", ...fs.readdirSync(src).filter((x) => /^film-[a-z]+\.js$/.test(x))]) fs.copyFileSync(path.join(src, f), path.join(to, f));
  // 글꼴 — 엔진이 부르는 것만
  const fonts = pub("studio-fonts"), names = new Set(fs.readFileSync(path.join(src, "film.js"), "utf8").match(/[\w가-힣.-]+\.(?:ttf|otf|woff)(?=")/g) || []);
  if (fonts) for (const n of names) if (fs.existsSync(path.join(fonts, n))) place(path.join(fonts, n), path.join(to, "fonts", n));
  fs.mkdirSync(path.join(work, "assets"), { recursive: true });
  // 샘플 없이 만들던 영상이 있으면 AI편집\이전 에 남긴다 (영상을 새로 짜면 index.html 이 바뀐다)
  const old = path.join(work, "index.html");
  if (fs.existsSync(old) && !fs.readFileSync(old, "utf8").includes("FILM.make(")) { fs.mkdirSync(path.join(work, "이전"), { recursive: true }); fs.copyFileSync(old, path.join(work, "이전", "index.html")); }
  fs.writeFileSync(path.join(to, "sample.json"), JSON.stringify(JSON.parse(fs.readFileSync(json, "utf8")), null, 1), "utf8");
  return true;
}

const f3 = (n) => Math.round(n * 1000) / 1000;
/** data.json 검사 + 성우에 맞춘 장면 길이 → { data, voices, errs } */
function read(work) {
  const errs = [];
  let data;
  try { data = JSON.parse(fs.readFileSync(path.join(work, "data.json"), "utf8")); } catch (e) { return { errs: [`data.json 을 읽지 못함: ${e.message}`] }; }
  if (!Array.isArray(data.scenes) || !data.scenes.length) return { errs: ["scenes 가 비었음"] };
  let sample = {};
  try { sample = JSON.parse(fs.readFileSync(path.join(work, "film", "sample.json"), "utf8")); } catch {}
  data.no = data.no || sample.no || "S000";
  data.look = { ...(sample.look || {}), ...(data.look || {}) };
  if (!data.W || !data.H) { data.W = sample.W || 1080; data.H = sample.H || 1920; }
  data.fontRe = "film/fonts/";
  let clips = [];
  try { clips = JSON.parse(fs.readFileSync(path.join(work, "clips.json"), "utf8")); } catch {}
  clips = clips.filter((c) => c && c.file && fs.existsSync(path.join(work, c.file)));
  const voices = [];
  if (clips.length) {
    let want = 1, t = 0;
    data.scenes.forEach((s, i) => {
      const v = [].concat(s.vo ?? (Array.isArray(s.v) ? s.v : [])).map(Number); // vo = 목소리 번호 (v 는 num·clock 등의 화면 값)
      let at = 0.12;
      for (const n of v) {
        const c = clips.find((x) => x.n === n);
        if (!c) { errs.push(`${i + 1}번째 장면: 목소리 ${n}번이 없음`); continue; }
        if (n !== want) errs.push(`${i + 1}번째 장면: 목소리는 순서대로 한 번씩 (지금 ${n}번, 나올 차례는 ${want}번)`);
        want = n + 1;
        voices.push({ n, file: c.file, at: f3(t + at), sec: c.sec });
        at += c.sec + 0.14;
      }
      if (v.length) s.sec = Math.max(1.8, Math.round((at + 0.1) * 100) / 100);
      else if (!s.sec) s.sec = 2.4;
      t = Math.round((t + s.sec) * 100) / 100;
    });
    if (want <= clips.length) errs.push(`목소리 ${want}~${clips.length}번이 어느 장면에도 없음`);
  }
  const need = { num: ["v"], dots: ["v"], clock: ["v"], route: ["a", "b"], big: ["w"], quote: ["t"], quiz: ["t", "d"], vs: ["a", "b"], scale: ["a", "b"], ba: ["a", "b"], flip: ["a", "b"], bars: ["d"], hbars: ["d"], line: ["d"], donut: ["d"], race: ["d"], time: ["d"], list: ["d"], steps: ["d"], flow: ["d"], tree: ["d"], photo: ["img"], title: ["t"], point: ["img", "xy"], tags: ["img", "d"], rank: ["img"], actor: ["img"], grid: ["imgs"], slash: ["imgs"], film: ["imgs"], polaroid: ["imgs"], cork: ["imgs"], cctv: ["imgs"] };
  data.scenes.forEach((s, i) => {
    for (const k of need[s.k] || []) if (s[k] == null || s[k] === "" || (k === "v" && Array.isArray(s.v))) errs.push(`${i + 1}번째 장면(${s.k}): ${k} 값이 없음`);
    const nums = s.k === "num" || s.k === "dots" ? [s.v] : /^(bars|hbars|line|donut|race)$/.test(s.k) ? (s.d || []).flatMap((x) => x.slice(1, s.k === "race" ? 3 : 2)) : [];
    if (nums.some((x) => x != null && !Array.isArray(x) && !Number.isFinite(+x))) errs.push(`${i + 1}번째 장면(${s.k}): 값은 숫자만 (단위는 u 에)`);
  });
  // 그림 — 회원 그림은 assets/… 경로, 샘플 그림은 이름
  const seen = new Set(), pics = (x) => { if (Array.isArray(x)) return x.forEach(pics); if (typeof x === "string" && x) seen.add(x); };
  for (const s of data.scenes) { pics(s.img); (s.imgs || []).forEach((x) => pics(Array.isArray(x) ? x[0] : x)); if (s.k === "ba") { pics([s.a, s.b].map((x) => (Array.isArray(x) ? x[0] : x))); } for (const x of [s.a, s.b]) if (x && x.img) pics(x.img); }
  for (const n of seen) {
    const f = /[./]/.test(n) ? path.resolve(work, n) : path.join(work, "film", "img", `${n}.jpg`);
    if (!f.toLowerCase().startsWith(path.resolve(work).toLowerCase() + path.sep) || !fs.existsSync(f)) errs.push(`그림 ${n} 이 없음`);
  }
  return { data, voices, errs, soft: dull(data, sample, voices), own: [...seen].filter((n) => /[./]/.test(n)) };
}

const hasPic = (s) => Boolean(s.img || (s.imgs && s.imgs.length) || s.k === "ba" || (s.a && s.a.img) || (s.b && s.b.img));
/** 단조로움 점검 — 2026-12-26 사장님 "왜 우리 프로젝트에서 만들면 샘플과 다르게 촌스럽고 단조로운 것 같지?" (장면이 길고 그림이 없던 것) */
function dull(data, sample, voices) {
  const out = [], sc = data.scenes, n = sc.length, short = data.H > data.W;
  const sec = new Map(voices.map((v) => [v.n, v.sec]));
  sc.forEach((s, i) => {
    if (!(s.sec > 7.5)) return;
    const v = [].concat(s.vo ?? []).map(Number);
    if (v.length > 1) out.push(`${i + 1}번째 장면이 ${s.sec.toFixed(1)}초로 길어요. 목소리 ${v.join("·")}번을 장면 둘로 나눠 주세요 (한 장면 3~6초)`);
    else if (s.sec > 9 && sec.has(v[0])) out.push(`${i + 1}번째 장면은 한 문장이 ${s.sec.toFixed(1)}초예요. 대본의 그 문장을 짧은 문장 둘로 나누고 <<<대본>>> 과 <<<목소리>>> 를 다시 해 주세요`);
  });
  for (let i = 1; i < n; i++) if (sc[i].k === sc[i - 1].k && sc[i].k !== "photo") out.push(`${i}·${i + 1}번째 장면이 같은 화면(${sc[i].k})이에요. 하나를 다른 종류로 바꿔 주세요`);
  const kinds = new Set(sc.map((s) => s.k)).size, wantK = Math.min(Math.ceil(n * 0.6), short ? 8 : 11);
  if (kinds < wantK) out.push(`화면 종류가 ${kinds}가지뿐이에요. ${wantK}가지 이상으로 늘려 주세요`);
  // 그림은 고른 샘플만큼 (그림 없이 그려서 보여 주는 샘플은 그대로)
  const ss = sample.scenes || [], rate = ss.length ? ss.filter(hasPic).length / ss.length : 0.3;
  const has = sc.filter(hasPic).length, wantP = rate > 0 ? Math.max(1, Math.floor(n * Math.min(rate, 0.5) * 0.7)) : 0;
  if (has < wantP) out.push(`사진·그림이 든 장면이 ${has}개뿐이에요. 고른 샘플처럼 ${wantP}개 이상으로 늘려 주세요 (회원 사진 → <<<사진찾기>>> → <<<그림>>> 순서로 구해요)`);
  return out.slice(0, 12);
}

const page = (data, total, more = []) => `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><title>${String(data.name || data.no).replace(/[<&]/g, "")}</title>
<script src="film/gsap.min.js"></script>
<script src="film/film.js"></script>
${more.map((x) => `<script src="film/${x}"></script>`).join("\n")}
<style>html,body{margin:0;background:#000}#film{position:relative;overflow:hidden;width:${data.W}px;height:${data.H}px}</style></head>
<body>
<div id="film" data-composition-id="film" data-start="0" data-duration="${total}" data-width="${data.W}" data-height="${data.H}">
<!--소리-->
</div>
<script>
window.__timelines = window.__timelines || {};
window.__timelines["film"] = FILM.make({ root: document.getElementById("film"), base: "film/", fontBase: "film/fonts/", data: ${JSON.stringify(data).replace(/</g, "\\u003c")} });
</script>
</body></html>
`;

/** 음악 + 효과음 → assets/film-sound.mp3 (소리 태그 수백 개 대신 하나) */
async function sound(work, cues, total, voiced) {
  const dir = pub("studio-sfx"), out = path.join(work, "assets", "film-sound.mp3");
  const music = ["mp3", "m4a", "wav", "ogg"].map((x) => path.join(work, "assets", `music.${x}`)).find((f) => fs.existsSync(f));
  const list = cues.filter((c) => dir && fs.existsSync(path.join(dir, `${c[1]}.mp3`)));
  if (!list.length && !music) { try { fs.unlinkSync(out); } catch {} return false; }
  const names = [...new Set(list.map((c) => c[1]))], args = ["-y", "-loglevel", "error"], flt = [], mix = [];
  names.forEach((n) => args.push("-i", path.join(dir, `${n}.mp3`)));
  names.forEach((n, i) => {
    const mine = list.filter((c) => c[1] === n);
    flt.push(`[${i}:a]aformat=sample_rates=44100:channel_layouts=stereo,asplit=${mine.length}${mine.map((_, k) => `[x${i}_${k}]`).join("")}`);
    mine.forEach(([t, , v], k) => { flt.push(`[x${i}_${k}]volume=${f3(v * (voiced ? 0.55 : 1))},adelay=${Math.round(t * 1000)}:all=1[c${i}_${k}]`); mix.push(`[c${i}_${k}]`); });
  });
  if (music) {
    args.push("-stream_loop", "-1", "-i", music);
    flt.push(`[${names.length}:a]aformat=sample_rates=44100:channel_layouts=stereo,atrim=0:${total},asetpts=PTS-STARTPTS,loudnorm=I=${voiced ? -33 : -21}:TP=-3,aresample=44100,afade=t=in:d=0.4,afade=t=out:st=${f3(Math.max(0, total - 1.8))}:d=1.8[bg]`);
    mix.push("[bg]");
  }
  flt.push(`${mix.join("")}amix=inputs=${mix.length}:normalize=0:duration=longest,alimiter=limit=0.92,apad[a]`);
  const script = path.join(work, "film", "sound.txt");
  fs.writeFileSync(script, flt.join(";\n"), "utf8"); // 효과음이 많으면 명령 줄이 너무 길어져서 파일로
  await ff.run(ff.ff(), [...args, "-filter_complex_script", script, "-map", "[a]", "-t", String(total), "-c:a", "libmp3lame", "-b:a", "192k", out], { timeoutMs: 300000 });
  return true;
}

/** data.json → index.html. 돌려줌: { ok, errs, total, scenes } */
async function build(work) {
  const { data, voices = [], errs, soft = [], own = [] } = read(work);
  if (errs.length) return { ok: false, errs: errs.slice(0, 20) };
  const file = path.join(work, "index.html"), tmp = path.join(work, "film-check.html");
  const win = new BrowserWindow({ show: false, width: 800, height: 600, webPreferences: { sandbox: true, contextIsolation: false, nodeIntegration: false } });
  const more = fs.readdirSync(path.join(work, "film")).filter((x) => /^film-[a-z]+\.js$/.test(x)).sort();
  const bad = [];
  try {
    win.webContents.on("console-message", (e, level, message) => { const l = e && e.level !== undefined ? e.level : level, m = (e && e.message) || message; if (l === 3 || l === "error") bad.push(String(m).slice(0, 200)); });
    const open = async () => { fs.writeFileSync(tmp, page(data, 1, more), "utf8"); const u = pathToFileURL(tmp).href; await win.loadURL(u).catch(async () => { await new Promise((r) => setTimeout(r, 1500)); await win.loadURL(u); }); };
    await open();
    if (own.length) { // 회원 그림의 가로÷세로 (화살표·이름표 자리)
      data.ar = await win.webContents.executeJavaScript(`Promise.all(${JSON.stringify(own)}.map((n) => new Promise((r) => { const i = new Image(); i.onload = () => r([n, +(i.naturalWidth / i.naturalHeight).toFixed(3)]); i.onerror = () => r([n, 1.778]); i.src = n; }))).then(Object.fromEntries)`);
      bad.length = 0; await open();
    }
    const r = await win.webContents.executeJavaScript(`({ total: window.__total, cues: window.__cues, plan: window.__plan })`);
    // 이름을 잘못 쓴 전환·카메라·자막·글꼴은 화면에 조용히 다른 것으로 나오므로 여기서 알려 준다
    const L = await win.webContents.executeJavaScript(`({ tr: FILM.trs, cam: FILM.cams, cap: FILM.caps, font: FILM.fonts })`);
    const ck = (where, kind, v) => { for (const x of [].concat(v || [])) if (!L[kind].includes(x)) errs.push(`${where}: ${x} 은 없는 이름 (쓸 수 있는 것: ${L[kind].join(" ")})`); };
    const lk = data.look;
    ck("look.tr", "tr", lk.tr); ck("look.cam", "cam", lk.cam); ck("look.cap", "cap", lk.cap); for (const k of ["hf", "bf", "cf"]) ck(`look.${k}`, "font", lk[k]);
    data.scenes.forEach((s, i) => { ck(`${i + 1}번째 장면 tr`, "tr", s.tr); ck(`${i + 1}번째 장면 cam`, "cam", s.cam); });
    bad.push(...errs);
    if (!r.total) bad.push("장면을 만들지 못함");
    if (bad.length) return { ok: false, errs: [...new Set(bad)].slice(0, 20) };
    const snd = await sound(work, r.cues, r.total, voices.length > 0), au = [];
    for (const v of voices) au.push(`<audio id="v${v.n}" src="${v.file}" data-start="${v.at}" data-duration="${f3(v.sec)}" data-track-index="1" data-volume="1"></audio>`);
    if (snd) au.push(`<audio id="film-sound" src="assets/film-sound.mp3" data-start="0" data-duration="${r.total}" data-track-index="2" data-volume="1"></audio>`);
    fs.writeFileSync(file, page(data, r.total, more).replace("<!--소리-->", au.join("\n")), "utf8");
    return { ok: true, errs: [], soft, total: r.total, scenes: r.plan.length, plan: r.plan };
  } finally { win.destroy(); try { fs.unlinkSync(tmp); } catch {} }
}
module.exports = { put, build };
