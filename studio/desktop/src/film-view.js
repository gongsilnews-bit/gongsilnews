/**
 * 미리보기 재생기 — 샘플 틀로 짠 영상(AI편집\index.html)을 앱 안에서 바로 본다 (2026-12-26)
 *  하이퍼프레임스 미리보기는 새 버전부터 다른 화면 안에 넣는 것을 막아서(frame-ancestors) 까맣게 나왔다. 우리 틀은 스스로 움직이므로 재생 단추만 붙이면 된다.
 *  이 PC 안(127.0.0.1)에서만, 앱을 켤 때마다 바뀌는 주소로, 그 프로젝트의 AI편집 폴더만 보여 준다.
 */
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".css": "text/css", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".m4a": "audio/mp4", ".mp4": "video/mp4", ".ttf": "font/ttf", ".otf": "font/otf", ".woff": "font/woff", ".woff2": "font/woff2" };
const dirs = new Map(); // 열쇠 → AI편집 폴더
let port = 0, starting = null;

const PLAYER = `
<style>
html,body{height:100%;overflow:hidden;background:#111!important}
#film{position:absolute!important;transform-origin:0 0}
#pv{position:fixed;left:0;right:0;bottom:0;height:48px;display:flex;align-items:center;gap:12px;padding:0 14px;background:#1b1b1b;color:#eee;font:13px sans-serif;z-index:99999}
#pv button{width:34px;height:34px;border:0;border-radius:8px;background:#3a5a8c;color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center}
#pv input{flex:1;accent-color:#7ea2d6}
</style>
<div id="pv"><button type="button" aria-label="재생"><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path/></svg></button><input type="range" min="0" step="0.05" value="0" aria-label="재생 위치"><span></span></div>
<script>
(function () {
  var film = document.getElementById("film"), W = +film.dataset.width, H = +film.dataset.height, total = +film.dataset.duration, tl = window.__timelines.film;
  var box = document.getElementById("pv"), b = box.querySelector("button"), p = box.querySelector("path"), r = box.querySelector("input"), s = box.querySelector("span");
  var au = [].slice.call(document.querySelectorAll("audio[data-start]")).map(function (a) { a.preload = "auto"; return { a: a, at: +a.dataset.start, end: +a.dataset.start + +a.dataset.duration }; });
  var t = 0, on = false, last = 0;
  r.max = total; tl.pause();
  function mm(x) { x = Math.floor(x); return Math.floor(x / 60) + ":" + ("0" + (x % 60)).slice(-2); }
  function fit() { var h = innerHeight - 48, k = Math.min(innerWidth / W, h / H); film.style.transform = "scale(" + k + ")"; film.style.left = (innerWidth - W * k) / 2 + "px"; film.style.top = (h - H * k) / 2 + "px"; }
  function draw() { tl.seek(!on && t === 0 ? Math.min(1.5, total / 2) : t); r.value = t; s.textContent = mm(t) + " / " + mm(total); p.setAttribute("d", on ? "M3 2h4v12H3zM9 2h4v12H9z" : "M4 2l10 6-10 6z"); }
  function sound(jump) { au.forEach(function (x) { var inn = on && t >= x.at && t < x.end; if (!inn) { if (!x.a.paused) x.a.pause(); return; } if (jump || x.a.paused || Math.abs(x.a.currentTime - (t - x.at)) > 0.25) x.a.currentTime = t - x.at; if (x.a.paused) x.a.play().catch(function () {}); }); }
  function tick(n) { if (!on) return; t += Math.min(0.25, (n - last) / 1000); last = n; if (t >= total) { t = total; on = false; } draw(); sound(); requestAnimationFrame(tick); }
  function go(v) { on = v; if (on && t >= total - 0.05) t = 0; last = performance.now(); draw(); sound(true); if (on) requestAnimationFrame(tick); }
  b.onclick = function () { go(!on); }; film.onclick = b.onclick;
  r.oninput = function () { t = +r.value; draw(); sound(true); };
  addEventListener("keydown", function (e) { if (e.code === "Space") { e.preventDefault(); go(!on); } });
  addEventListener("resize", fit); fit(); draw();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
})();
</script>
`;

function serve(req, res) {
  const no = (c) => { res.writeHead(c); res.end(); };
  if (!/^(127\.0\.0\.1|localhost):\d+$/.test(String(req.headers.host || ""))) return no(403);
  let parts;
  try { parts = decodeURIComponent(new URL(req.url, "http://x").pathname).split("/").filter(Boolean); } catch { return no(400); }
  const root = dirs.get(parts.shift());
  if (!root || req.method !== "GET") return no(404);
  const file = path.resolve(root, parts.join("/") || "index.html"), type = MIME[path.extname(file).toLowerCase()];
  if (!file.toLowerCase().startsWith(root.toLowerCase() + path.sep) || !type) return no(404);
  let st;
  try { st = fs.statSync(file); if (!st.isFile()) throw 0; } catch { return no(404); }
  const head = { "Content-Type": type, "Cache-Control": "no-store" };
  if (file === path.join(root, "index.html")) {
    const html = fs.readFileSync(file, "utf8"), i = html.lastIndexOf("</body>");
    res.writeHead(200, head);
    return res.end(html.slice(0, i) + PLAYER + html.slice(i));
  }
  // 소리·영상은 가운데부터 달라고 할 수 있다 (끌어서 옮길 때)
  const m = /^bytes=(\d+)-(\d*)$/.exec(String(req.headers.range || ""));
  const a = m ? Number(m[1]) : 0, z = m && m[2] ? Math.min(Number(m[2]), st.size - 1) : st.size - 1;
  if (m && a > z) return no(416);
  res.writeHead(m ? 206 : 200, { ...head, "Accept-Ranges": "bytes", "Content-Length": Math.max(0, z - a + 1), ...(m ? { "Content-Range": `bytes ${a}-${z}/${st.size}` } : {}) });
  if (!st.size) return res.end();
  fs.createReadStream(file, { start: a, end: z }).on("error", () => res.destroy()).pipe(res);
}

/** 우리 틀로 짠 영상인가 */
const isFilm = (work) => { try { return fs.readFileSync(path.join(work, "index.html"), "utf8").includes("FILM.make("); } catch { return false; } };
/** AI편집 폴더 → 미리보기 주소 */
async function open(work) {
  starting = starting || new Promise((ok, bad) => { const s = http.createServer(serve); s.on("error", (e) => { starting = null; bad(e); }); s.listen(0, "127.0.0.1", () => { port = s.address().port; s.unref(); ok(); }); });
  await starting;
  const root = path.resolve(work);
  let key = [...dirs].find(([, d]) => d === root)?.[0];
  if (!key) { key = crypto.randomBytes(16).toString("hex"); dirs.set(key, root); }
  return `http://127.0.0.1:${port}/${key}/`;
}
module.exports = { open, isFilm };
