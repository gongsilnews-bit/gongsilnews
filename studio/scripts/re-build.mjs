// 부동산 모션그래픽 샘플 만들기 — templates/re/src/*.mjs → compositions/*.html + src/studio/reSamples.json (번호·이름·프롬프트)
//   node scripts/re-build.mjs            화면 파일·목록
//   node scripts/re-build.mjs shot 16-1  정지 그림 3장씩 (점검용, 두 번째 뒤는 번호들 — 없으면 전부)
//   node scripts/re-build.mjs video 16-1 견본 MP4 → public/tpl-re/번호.mp4
//   shot·video 번호 뒤에 c (34-1c) = 컬러 사진 판 → 번호c.mp4 (묶음에 color: 1 이 있는 것만)
import fs from "fs"; import path from "path"; import { fileURLToPath, pathToFileURL } from "url"; import { spawn } from "child_process";
const here = path.dirname(fileURLToPath(import.meta.url)), RE = path.join(here, "..", "templates", "re"), COMP = path.join(RE, "compositions"), PUB = path.join(here, "..", "public", "tpl-re");
const [mode, ...only] = process.argv.slice(2);
/** 달라졌을 때만 쓴다 — 여러 개를 동시에 구울 때 서로 덮지 않게 */
const put = (f, t) => { if (!fs.existsSync(f) || fs.readFileSync(f, "utf8") !== t) fs.writeFileSync(f, t); };
const groups = [];
for (const f of fs.readdirSync(path.join(RE, "src")).filter((x) => /^\d+\.mjs$/.test(x)).sort()) groups.push((await import(pathToFileURL(path.join(RE, "src", f)).href)).default);
fs.mkdirSync(COMP, { recursive: true }); fs.mkdirSync(PUB, { recursive: true });
const LIGHT = "따뜻한 흰색(#fbfaf7)", COOL = "푸른 기가 도는 흰색(#f7fafd)", NAVY = "짙은 남색(#22355c)";
const BGKO = { mustard: LIGHT, cream: LIGHT, gray: COOL, sky: COOL, sage: "아주 옅은 풀빛 흰색(#f8faf8)", lilac: "아주 옅은 보랏빛 흰색(#faf9fd)", orange: NAVY, navy: NAVY, teal: "짙은 청록(#1f4a57)", green: "짙은 녹색(#1f4a43)", red: "짙은 자줏빛 먹색(#3a2f45)", dark: "짙은 먹색(#262c3a)" };
const list = groups.map((g) => ({ no: g.no, title: g.title, items: g.items.map((s, i) => {
  const no = `${g.no}-${i + 1}`, id = `re-${no}`;
  const prompt = `${s.dur}초짜리 부동산 설명용 모션그래픽을 만들어 줘. 1920×1080, 30fps.\n\n바탕: ${BGKO[s.bg]} 바탕이 아래로 갈수록 아주 살짝 어두워진다. 무늬 없이 여백을 넉넉히 둔다. 색은 남색·회청색을 바탕으로 하고 강조색(산호색 #e2574c 또는 옅은 금색 #f3c766)은 한두 군데만 쓴다. 건물은 비스듬히 내려다본 입체로 면마다 은은한 명암을 주고, 사람은 얼굴 표정 없이 단순한 모양으로 그린다. 글자에 테두리를 두르지 않는다.${s.data.title ? ` 위 가운데에 굵은 고딕 제목 "${s.data.title}", 제목 위에 짧은 강조색 줄이 펼쳐진다.` : ""}\n\n화면: ${s.look}\n\n움직임: ${s.move}\n\n마무리: 다 나온 뒤 1초쯤 멈춰서 읽을 시간을 준다. 글자는 프리텐다드 같은 깔끔한 고딕으로 크게, 흐림 효과는 쓰지 않는다.\n\n바꿔 넣을 것: ${s.edit}`;
  const prompt2 = `${s.dur}초짜리 부동산 설명용 모션그래픽을 만들어 줘. 1920×1080, 30fps.\n\n스타일: 한 화면에 하나만 크게 보여 준다. 바탕은 ${s.dark ? "거의 검정(#0c0c0d)" : "거의 흰색(#f4f4f0)"}, 글자는 ${s.dark ? "흰색" : "검정"}, 강조색은 주황(#ff5a1f) 하나만. 글꼴은 프리텐다드 아주 굵게, 글자 사이를 좁혀 아주 크게. 여백을 넉넉히 두고 그림 조각·아이콘·테두리 글자는 쓰지 않는다. 입체는 하얀 건축 모형처럼 그린다.\n\n화면: ${s.look}\n\n움직임: ${s.move} 움직임은 빠르게 출발해 부드럽게 멈춘다(expo). 카메라는 계속 아주 조금씩 움직인다.\n\n마무리: 다 나온 뒤 1초쯤 멈춰 읽을 시간을 준다.\n\n바꿔 넣을 것: ${s.edit}`;
  const tone = (c) => g.color ? prompt2.replace("\n\n화면:", c ? " 사진은 본래 색을 그대로 살린 컬러로 보여 준다.\n\n화면:" : " 사진은 모두 흑백으로 바꿔 보여 준다.\n\n화면:") : prompt2;
  const body = (n) => { const t = s[n].toString(); return /^\(/.test(t) ? `${n}: ${t}` : t.replace(/^\w+\s*\(/, n + "("); };
  const html = `<!doctype html>
<!-- 공실뉴스 부동산 모션그래픽 ${no} ${s.ko} — 아래 D 의 글자·숫자만 바꿔 쓴다. (원본 templates/re/src/${g.no}.mjs) -->
<html lang="ko"><head><meta charset="UTF-8" /><title>${no} ${s.ko}</title></head>
<body style="margin:0;background:#000">
<div id="root" data-composition-id="${id}" data-width="1920" data-height="1080" data-start="0" data-duration="${s.dur}" style="position:relative;width:1920px;height:1080px;overflow:hidden">
<style>
@font-face { font-family: "REHeavy"; src: url("assets/re-xbold.woff2"); }
@font-face { font-family: "REBold"; src: url("assets/re-bold.woff2"); }
</style>
<script src="assets/gsap.min.js"></script>
${g.kit === 2 ? `${s.map ? `<script src="assets/re-map.js"></script>\n` : ""}<script src="assets/re-kit2.js"></script>` : `<script src="assets/re-map.js"></script>
<script src="assets/re-kit.js"></script>`}
<script>
(function () {
const D = ${JSON.stringify(g.color ? { color: false, ...s.data } : s.data, null, 2)};
window.__timelines = window.__timelines || {};
window.__timelines["${id}"] = ${g.kit === 2 ? `RE2.make({ id: "${id}", dark: ${!!s.dark}, push: ${!!(s.cam || (g.push && !s.nopush))}, cam: ${JSON.stringify(s.cam || null)}, css: ${JSON.stringify(s.css || "")}` : `RE.make({ id: "${id}", bg: "${s.bg}"`}, dur: ${s.dur}, data: D,
${["html", "build", "over", "play"].filter((n) => s[n]).map(body).join(",\n")}
});
})();
</script>
</div>
</body></html>
`;
  put(path.join(COMP, `${id}.html`), html);
  return { no, name: id, type: "re", ko: s.ko, use: s.use, dur: s.dur, ...(s.at ? { at: s.at } : {}), prompt: g.kit === 2 ? tone(false) : prompt, ...(g.color ? { promptColor: tone(true) } : {}) };
}) }));
put(path.join(here, "..", "src", "studio", "reSamples.json"), JSON.stringify(list, null, 1));
const all = list.flatMap((g) => g.items);
console.log(list.map((g) => `${g.no}. ${g.title} ${g.items.length}`).join(" · "), "=", all.length);
if (mode) {
  const { chromium } = await import(pathToFileURL(path.join(here, "..", "..", "node_modules", "playwright", "index.mjs")).href);
  const br = await chromium.launch({ channel: "chrome", headless: true });
  const jobs = all.flatMap((s) => s.promptColor ? [s, { ...s, no: s.no + "c", c: true }] : [s]).filter((s) => !only.length || only.includes(s.no));
  const out = process.env.RE_SHOT || path.join(RE, "shots");
  if (mode === "shot") fs.mkdirSync(out, { recursive: true });
  const work = async () => { for (let s; (s = jobs.shift()); ) {
    const p = await br.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
    p.on("pageerror", (e) => console.log("오류", s.no, e.message)); p.on("requestfailed", (r) => console.log("없음", s.no, r.url().slice(-50)));
    // 화면 파일은 assets/ 를 프로젝트 뿌리에서 찾는다 → base 로 맞춘다
    const tmp = path.join(RE, `.tmp-${s.name}${s.c ? "c" : ""}.html`); fs.writeFileSync(tmp, fs.readFileSync(path.join(COMP, `${s.name}.html`), "utf8").replace('"color": false', `"color": ${!!s.c}`));
    try {
      await p.goto(pathToFileURL(tmp).href); await p.addStyleTag({ content: "body{zoom:.5}" }); await p.evaluate(() => document.fonts.load("40px REHeavy", "가").then(() => document.fonts.load("40px REBold", "가")).then(() => document.fonts.ready));
      const seek = (t) => p.evaluate(([id, t]) => { window.__timelines[id].seek(t); }, [s.name, t]);
      if (mode === "shot") for (const [i, r] of [0.3, 0.6, 0.97].entries()) { await seek(s.dur * r); await p.screenshot({ path: path.join(out, `${s.no}-${i}.jpg`), type: "jpeg", quality: 85 }); }
      else {
        const file = path.join(PUB, `${s.no}.mp4`);
        const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-r", "30", "-c:v", "mjpeg", "-i", "-", "-vf", "scale=in_range=full:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-c:v", "libx264", "-crf", "23", "-preset", "slow", "-movflags", "+faststart", file], { stdio: ["pipe", "inherit", "inherit"] });
        for (let i = 0; i < s.dur * 30; i++) { await seek(i / 30); const b = await p.screenshot({ type: "jpeg", quality: 93 }); if (!ff.stdin.write(b)) await new Promise((r) => ff.stdin.once("drain", r)); }
        ff.stdin.end(); await new Promise((r) => ff.on("close", r)); console.log(s.no, Math.round(fs.statSync(file).size / 1024) + "KB");
      }
    } finally { await p.close(); fs.rmSync(tmp, { force: true }); }
  } };
  await Promise.all(Array.from({ length: mode === "shot" ? 4 : 3 }, work));
  await br.close();
}
