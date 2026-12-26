/**
 * 새 studio 데스크톱 앱 (2026-12-18) — 공실뉴스 스튜디오 앱 껍데기에서 복사해, 영상·이미지·녹화만 남긴 가벼운 본체.
 *  - 이름·appId·PC 폴더: ../../brand.json 한 곳
 *  - 화면: STUDIO_BASE_URL (개발 http://localhost:3002)
 *  - 가져온 것: 영상(녹화·프롬프터·편집·굽기) video/ipc · 이미지 photo/ipc · 글꼴 · 화면캡처
 *  - 뺀 것: 공실뉴스 로그인·블로그/SNS 글쓰기·공실 캡처·도우미 확장·자동 업데이트(공실뉴스 주소)
 *  - 더한 것: AI 연결 (ns:ai-detect · ns:ai-run) — PC 의 Claude Code·Codex 를 회원 본인 계정으로 뒤에서 실행 (계획서 2-7·2-11)
 */
const { app, BrowserWindow, ipcMain, screen, shell, dialog, clipboard } = require("electron");
const path = require("path");
const fs = require("fs");
const log = require("electron-log/main");
const brand = require("./brand");

const videoMedia = require("./video/media");
videoMedia.registerScheme();

const BASE_URL = (process.env.STUDIO_BASE_URL || "http://localhost:3002").replace(/\/$/, "");
const BASE_ORIGIN = new URL(BASE_URL).origin;

// 이름·저장 공간 — 공실뉴스 스튜디오와 겹치지 않게 (개발판은 "(개발)")
const dev = !app.isPackaged;
app.setName(dev ? `${brand.name} (개발)` : brand.name);
app.setPath("userData", path.join(app.getPath("appData"), dev ? `${brand.pcFolder} (개발)` : brand.pcFolder));
if (process.platform === "win32") app.setAppUserModelId(brand.appId);

log.initialize();
log.transports.file.level = "info";

let mainWindow = null;

/* ───────── 공실뉴스 로그인 — 크롬에서 연결하기 (예전 앱과 같은 방식, 2026-12-21 사장님) ─────────
 * 크롬의 공실뉴스 /studio/connect?app=new → gongsilnewsstudio://connect?code=… → 앱 화면이 신호를 풀어 로그인
 * 개발 실행은 주소를 등록하지 않는다 (설치판 앱의 연결을 가로채지 않게) — 개발판은 desktop/scripts/dev-connect.mjs 가 실행 인자로 넘긴다 */
const PROTOCOL = brand.protocol || "gongsilnewsstudio";
const SITE_URL = (process.env.STUDIO_SITE_URL || "https://www.gongsilnews.com").replace(/\/$/, "");
if (app.isPackaged) app.setAsDefaultProtocolClient(PROTOCOL);
const deepLinkOf = (argv) => (argv || []).find((a) => typeof a === "string" && a.startsWith(`${PROTOCOL}://`)) || null;
let pendingCode = null; // 화면이 받을 준비가 되기 전에 온 신호
let codeReady = false;
function handleDeepLink(url) {
  try {
    const u = new URL(url);
    const code = u.searchParams.get("code");
    if (u.hostname !== "connect" || !code) return;
    log.info("[연결] 크롬에서 연결 신호를 받음");
    if (mainWindow && codeReady) mainWindow.webContents.send("studio:connect-code", code);
    else pendingCode = code;
  } catch (e) {
    log.warn("[연결] 잘못된 주소", e.message);
  }
}
ipcMain.on("studio:connect-ready", (e) => {
  codeReady = true;
  if (pendingCode) { e.sender.send("studio:connect-code", pendingCode); pendingCode = null; }
});
ipcMain.handle("studio:open-connect", () => shell.openExternal(`${SITE_URL}/studio/connect?app=new`));

/* ───────── 통합회원 구글·카카오 로그인 (2026-12-21 사장님 "연결 말고 그냥 로그인되게") ─────────
 * 구글은 앱 창 안 로그인을 막아서 — 평소 크롬에서 계정만 고르고, 이 PC 안 주소(127.0.0.1:OAUTH_PORT)로 돌아오면
 * 앱이 받아서 화면에 넘긴다 (Zoom·Slack 같은 PC 프로그램 방식). 로그인 확인값(PKCE)은 앱 창에만 있어 다른 곳에서 못 쓴다.
 * Supabase 로그인 설정 Redirect URLs 에 http://127.0.0.1:53682/** 가 있어야 한다 */
const OAUTH_PORT = 53682;
let oauthServer = null;
const oauthPage = (ok, msg) =>
  '<!doctype html><meta charset="utf-8"><title>' + brand.name + '</title>' +
  '<body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#faf9f7;font-family:Pretendard,sans-serif;color:#16202b">' +
  '<div style="text-align:center;line-height:1.7"><div style="font-size:22px;font-weight:800;margin-bottom:8px">' + (ok ? "로그인되었어요" : "로그인하지 못했어요") + '</div>' +
  '<div style="font-size:15px;color:#6b7684">' + msg + '</div></div><script>setTimeout(function(){window.close()},1500)</script>';
function oauthListen() {
  if (oauthServer) return Promise.resolve();
  return new Promise((ok, no) => {
    const srv = require("http").createServer((req, res) => {
      const u = new URL(req.url, "http://127.0.0.1:" + OAUTH_PORT);
      if (u.pathname !== "/cb") { res.writeHead(404); return res.end(); }
      const code = u.searchParams.get("code") || "";
      const err = u.searchParams.get("error_description") || u.searchParams.get("error") || "";
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(oauthPage(!!code, code ? brand.name + "(으)로 돌아가세요. 이 창은 닫으셔도 돼요." : String(err).replace(/[<>&]/g, "") || "다시 시도해 주세요."));
      log.info("[로그인] 크롬에서 돌아옴 " + (code ? "(코드 받음)" : "(실패) " + err));
      if (mainWindow) {
        mainWindow.webContents.send("studio:oauth-code", { code, error: err });
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.show();
        mainWindow.focus();
      }
    });
    srv.once("error", (e) => no(new Error(e.code === "EADDRINUSE" ? "로그인 주소를 쓰는 다른 프로그램이 있어요. 잠시 뒤 다시 해 주세요." : e.message)));
    srv.listen(OAUTH_PORT, "127.0.0.1", () => { oauthServer = srv; ok(); });
  });
}
ipcMain.handle("studio:oauth-start", async () => { await oauthListen(); return "http://127.0.0.1:" + OAUTH_PORT + "/cb"; });
ipcMain.handle("studio:oauth-open", (_e, url) => {
  // Supabase 로그인 주소만 크롬으로 (엉뚱한 주소를 열지 않게)
  try {
    const u = new URL(url);
    if (u.protocol === "https:" && /\.supabase\.co$/.test(u.hostname) && u.pathname.startsWith("/auth/v1/authorize")) return shell.openExternal(url);
  } catch {}
  throw new Error("로그인 주소가 올바르지 않아요.");
});
app.on("will-quit", () => { try { if (oauthServer) oauthServer.close(); } catch {} });
{ const first = deepLinkOf(process.argv); if (first) handleDeepLink(first); }

if (!app.requestSingleInstanceLock()) app.quit();
else app.on("second-instance", (_e, argv) => {
  const url = deepLinkOf(argv);
  if (url) handleDeepLink(url);
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
});

const videoIpc = require("./video/ipc");
const photoIpc = require("./photo/ipc");
const aiBusy = require("./ai-busy");

/* ───────── 화면이 쓰는 기본 통로 ───────── */
ipcMain.on("studio:base-origin", (e) => { e.returnValue = BASE_ORIGIN; });
require("./ai/key-ipc").register(BASE_ORIGIN); // 내 API 키 — Gemini·ChatGPT·Claude (2026-12-25)
ipcMain.handle("studio:info", () => ({ version: app.getVersion(), baseUrl: BASE_URL, name: brand.name }));
ipcMain.handle("studio:open-external", (_e, url) => { if (typeof url === "string" && /^https?:\/\//i.test(url)) shell.openExternal(url); });
ipcMain.handle("studio:storage-get", () => require("./storage-place").info());
ipcMain.handle("studio:storage-choose", (e) => require("./storage-place").choose(BrowserWindow.fromWebContents(e.sender)));
ipcMain.handle("studio:storage-open", () => require("./storage-place").openFolder());
ipcMain.handle("studio:save-file", (_e, opts) => require("./out-folder").saveFile(opts));
ipcMain.handle("studio:open-out-folder", () => require("./out-folder").openRoot());
ipcMain.handle("studio:busy-hold", (_e, text, sub) => aiBusy.hold(text, sub));
ipcMain.handle("studio:busy-text", (_e, text, sub) => aiBusy.holdText(text, sub));
ipcMain.handle("studio:busy-release", () => aiBusy.release());

/* ───────── AI 연결 — PC 프로그램(Claude Code·Codex·앞으로 나올 것) ─────────
 * 명령은 화면이 아니라 이 앱이 studio/ai/*.json 에서 직접 읽는다 (화면은 id 만 보냄 — 엉뚱한 명령이 실행되지 않게).
 * 자동 찾기: ① detect 명령(PATH) → ② where 자리(환경 변수·버전 폴더 *) 차례로. 찾은 자리는 기억해 둔다.
 * 지시문은 stdin 으로. 앱이 회원 대신 로그인하지 않는다 — 회원이 그 프로그램에 로그인해 둔 계정 그대로 */
const { spawn } = require("child_process");
const AI_DIRS = [path.join(__dirname, "..", "..", "ai"), process.resourcesPath && path.join(process.resourcesPath, "ai")].filter(Boolean);
function aiConf(id) {
  if (!/^[a-z0-9-]+$/i.test(String(id || ""))) return null;
  for (const d of AI_DIRS) {
    const f = path.join(d, `${id}.json`);
    try { if (fs.existsSync(f)) { const c = JSON.parse(fs.readFileSync(f, "utf8")); return c.kind === "cli" && Array.isArray(c.command) && c.command.length ? c : null; } } catch {}
  }
  return null;
}
const expand = (p) => p.replace(/%([^%]+)%/g, (m, k) => process.env[k] || process.env[k.toUpperCase()] || m);
/** "C:\a\*\b.exe" 처럼 * 한 칸까지 — 여러 개면 가장 최근 것 */
function globOne(p) {
  const parts = expand(p).split(/[\\/]/);
  const i = parts.indexOf("*");
  if (i < 0) return fs.existsSync(parts.join(path.sep)) ? parts.join(path.sep) : null;
  const base = parts.slice(0, i).join(path.sep);
  let dirs = [];
  try { dirs = fs.readdirSync(base).map((n) => path.join(base, n)); } catch { return null; }
  const hits = dirs.map((d) => path.join(d, ...parts.slice(i + 1))).filter((f) => fs.existsSync(f));
  hits.sort((x, y) => fs.statSync(y).mtimeMs - fs.statSync(x).mtimeMs);
  return hits[0] || null;
}
function runCmd(exe, args, input, timeoutMs, opts = {}) {
  return new Promise((resolve, reject) => {
    // 빈 작업 폴더에서 실행 — PC 의 다른 프로젝트 파일을 읽거나 고치지 않게
    const cwd = path.join(app.getPath("userData"), "ai-work");
    fs.mkdirSync(cwd, { recursive: true });
    // .exe 는 바로, 이름만·.cmd 는 윈도우 명령창으로 (경로 빈칸은 따옴표)
    const viaShell = process.platform === "win32" && !/\.exe$/i.test(exe);
    const q = (a) => (/[\s"&|<>^()]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a);
    const p = spawn(viaShell ? q(exe) : exe, viaShell ? args.map(q) : args, { cwd: opts.cwd || cwd, shell: viaShell, windowsHide: true, env: process.env });
    if (opts.onSpawn) try { opts.onSpawn(p); } catch {}
    let out = "", err = "";
    const t = setTimeout(() => { p.kill(); reject(new Error("AI 답이 너무 오래 걸려요 (5분). 다시 눌러 주세요.")); }, timeoutMs);
    let buf = "";
    p.stdout.on("data", (d) => {
      const t = d.toString("utf8");
      out += t;
      if (!opts.onLine) return;
      // 한 줄씩 (실시간 진행 — JSON 줄)
      buf += t;
      let i;
      while ((i = buf.indexOf("\n")) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (line) try { opts.onLine(line); } catch {} }
    });
    p.stderr.on("data", (d) => (err += d.toString("utf8")));
    p.on("error", (e) => { clearTimeout(t); reject(e); });
    p.on("close", (code) => {
      clearTimeout(t);
      // [■ 정지] 로 멈춘 것 — 오류가 아니라 회원이 멈춘 것 (2026-12-23)
      if (p.__nsCancelled) return reject(new Error("NS_CANCELLED"));
      if (buf.trim() && opts.onLine) try { opts.onLine(buf.trim()); } catch {}
      if (opts.final) { const f = opts.final(); if (code === 0 && f.text) return resolve(f.text.trim()); if (f.error) return reject(Object.assign(new Error(f.error.slice(0, 400)), { code })); }
      if (code === 0 && out.trim()) resolve(out.trim());
      else reject(Object.assign(new Error((err || out || `종료 코드 ${code}`).trim().slice(0, 400)), { code }));
    });
    if (input != null) p.stdin.end(input, "utf8");
    else p.stdin.end();
  });
}
const found = new Map(); // id → 찾은 실행 파일
async function findExe(c) {
  if (found.has(c.id)) return found.get(c.id);
  const detectArgs = Array.isArray(c.detect) ? c.detect.slice(1) : ["--version"];
  const tries = [c.command[0], ...(Array.isArray(c.where) ? c.where.map(globOne).filter(Boolean) : [])];
  for (const exe of tries) {
    try {
      await runCmd(exe, detectArgs, null, 15000);
      found.set(c.id, exe);
      log.info(`[AI] ${c.id} 찾음: ${exe}`);
      return exe;
    } catch {}
  }
  return null;
}
const LOGIN_RE = /log ?in|logged|sign ?in|unauthori[sz]ed|\b401\b|credential|api key|로그인/i;

/* AI 설정 — 이 PC 에만 (userData/ns-ai.json). best: 가장 좋은 모델·깊게 생각 · full: 전체 권한(고급) */
const aiSetFile = () => path.join(app.getPath("userData"), "ns-ai.json");
function aiSettings() {
  try { return { best: true, full: false, ...JSON.parse(fs.readFileSync(aiSetFile(), "utf8")) }; } catch { return { best: true, full: false }; }
}
ipcMain.handle("ns:ai-settings", () => aiSettings());
// 지시문 복사 — 화면(navigator.clipboard)은 창 초점을 잃으면 조용히 실패해서 앱 본체가 직접 복사
ipcMain.handle("ns:copy", (_e, t) => { clipboard.writeText(String(t || "")); return clipboard.readText() === String(t || ""); });
ipcMain.handle("ns:ai-set", (e, patch) => {
  const cur = aiSettings();
  const next = { ...cur };
  if (typeof patch?.best === "boolean") next.best = patch.best;
  if (typeof patch?.full === "boolean") {
    // 전체 권한은 화면이 아니라 이 창에서 회원이 직접 확인해야 켜진다
    if (patch.full && !cur.full) {
      const r = dialog.showMessageBoxSync(BrowserWindow.fromWebContents(e.sender), {
        type: "warning", buttons: ["켜기", "취소"], defaultId: 1, cancelId: 1, title: brand.name,
        message: "AI 전체 권한을 켤까요?",
        detail: "Claude Code·Codex 가 확인 없이 이 PC 의 파일을 만들고 고치고 지우거나 명령을 실행할 수 있어요.\n웹에서 읽은 글에 나쁜 지시가 섞여 있으면 그대로 따를 수도 있어요.\n내 PC 이고 무엇을 하는지 알 때만 켜 주세요. (끄면 웹 검색·자료 읽기만)",
      });
      if (r !== 0) return cur;
    }
    next.full = patch.full;
  }
  fs.writeFileSync(aiSetFile(), JSON.stringify(next, null, 1));
  return next;
});

/** 짧은 글 한 번 묻기 — 포토studio 문구 쓰기·고치기 등 (예전 앱의 ChatGPT 창 대신, 2026-12-22 사장님 "AI설정은 어떻게").
 *  설정 › AI 연결에서 고른 PC AI (Claude Code → Codex 차례로 있는 것). 파일·명령 권한 없이 글만 */
global.__nsAsk = async (prompt, opts = {}) => {
  for (const id of [opts.id, "claude-code", "codex"].filter(Boolean)) {
    const conf = aiConf(id);
    if (!conf) continue;
    const exe = await findExe(conf);
    if (!exe) continue;
    const arr = (k) => (Array.isArray(conf[k]) ? conf[k] : []);
    // 함께 볼 그림(장면 모음 등) — 그 폴더만 읽게 열고, 지시문 끝에 파일 자리를 적는다
    const files = (Array.isArray(opts.files) ? opts.files : []).map(String).filter((f) => f && fs.existsSync(f)).slice(0, 20);
    const dirs = [...new Set(files.map((f) => path.dirname(f)))];
    const args = [...conf.command.slice(1).filter((a) => a !== "{prompt}"), ...arr("safe"), ...dirs.flatMap((d) => arr("folder").map((a) => a.replace("{folder}", d))), ...arr("lock"), ...arr("tail")];
    const q = files.length ? `${prompt}\n\n[함께 볼 그림 — Read 도구로 열어 보고 답하세요]\n${files.join("\n")}` : String(prompt || "");
    log.info(`[AI] ${conf.id} 짧게 묻기 (${q.length}자${files.length ? ` · 그림 ${files.length}장` : ""})`);
    try { return await runCmd(exe, args, q, 10 * 60 * 1000); }
    catch (e) { const msg = e instanceof Error ? e.message : String(e); if (LOGIN_RE.test(msg)) throw new Error(conf.login || `${conf.name} 에 로그인되어 있지 않아요.`); throw new Error(`${conf.name} 가 답하지 못했어요: ${msg.slice(0, 200)}`); }
  }
  throw new Error("이 PC 에 쓸 수 있는 AI 가 없어요. 설정 › AI 연결에서 Claude Code 를 연결해 주세요.");
};
ipcMain.handle("ns:ai-detect", async (_e, c) => {
  const conf = aiConf(c && c.id);
  return Boolean(conf && (await findExe(conf)));
});
/* ── 실시간 진행 — Claude Code(stream-json)·Codex(--json) 의 한 줄 한 줄을 화면용 한 줄로 ──
 * k: search(웹 검색) · read(웹 페이지) · file(폴더 파일) · look(폴더 살피기) · think(생각) · say(AI 가 한 말) · write(쓰는 중, n=글자) · cmd(명령) */
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return String(u || "").slice(0, 60); } };
function eventReader(kind, chat) {
  const st = { text: "", error: "", chars: 0, lastWrite: 0, session: "" };
  const read = (line, emit) => {
    let j;
    try { j = JSON.parse(line); } catch { return; }
    if (kind === "claude") {
      // 대화로 만들기 — 이어 갈 대화 번호를 화면에 (2026-12-22)
      if (chat && j.session_id && j.session_id !== st.session) { st.session = j.session_id; emit({ k: "session", t: j.session_id }); }
      if (j.type === "stream_event" && j.event?.type === "content_block_delta" && j.event.delta?.type === "text_delta") {
        if (chat) emit({ k: "text", t: j.event.delta.text }); // 대화창에 글자가 바로바로
        st.chars += j.event.delta.text.length;
        const now = Date.now();
        if (now - st.lastWrite > 250) { st.lastWrite = now; emit({ k: "write", n: st.chars }); }
        return;
      }
      // 대화로 만들기 — 파일을 쓰는 동안(도구 입력)도 "쓰는 중 N자"가 올라가게 (12-22 사장님 화면이 멈춰 보임)
      if (chat && j.type === "stream_event" && j.event?.type === "content_block_delta" && j.event.delta?.type === "input_json_delta") {
        st.chars += String(j.event.delta.partial_json || "").length;
        const now = Date.now();
        if (now - st.lastWrite > 500) { st.lastWrite = now; emit({ k: "write", n: st.chars }); }
        return;
      }
      if (j.type === "stream_event" && j.event?.type === "message_start") { st.chars = 0; return; }
      if (j.type === "assistant" && Array.isArray(j.message?.content)) {
        for (const c of j.message.content) {
          if (c.type !== "tool_use") continue;
          const i = c.input || {};
          if (c.name === "WebSearch") emit({ k: "search", t: i.query || "" });
          else if (c.name === "WebFetch") emit({ k: "read", t: host(i.url) });
          else if (c.name === "Read") emit({ k: "file", t: path.basename(String(i.file_path || "")) });
          else if (c.name === "Glob" || c.name === "Grep") emit({ k: "look", t: i.pattern || "" });
          else if (c.name === "Bash") emit({ k: "cmd", t: String(i.description || i.command || "").slice(0, 80) });
          else if (chat && (c.name === "Write" || c.name === "Edit" || c.name === "MultiEdit")) emit({ k: "file", t: `${c.name === "Write" ? "만듦" : "고침"} ${path.basename(String(i.file_path || ""))}` });
          else if (chat && c.name === "Skill") emit({ k: "file", t: `안내 읽기 ${i.skill || ""}` });
        }
        return;
      }
      if (j.type === "result") { if (j.is_error || j.subtype !== "success") st.error = String(j.result || j.error || j.subtype || "AI 오류"); else st.text = String(j.result || ""); }
      return;
    }
    if (kind === "codex") {
      const it = j.item || {};
      if (j.type === "item.started" && it.type === "web_search") emit({ k: "search", t: it.query || it.action?.query || "" });
      else if (j.type === "item.started" && it.type === "command_execution") emit({ k: "cmd", t: String(it.command || "").slice(0, 80) });
      else if (j.type === "item.completed" && it.type === "reasoning") emit({ k: "think" });
      else if (j.type === "item.completed" && it.type === "agent_message" && it.text) {
        st.text = it.text; // 마지막 말이 답
        if (it.text.length < 120) emit({ k: "say", t: it.text });
        else emit({ k: "write", n: it.text.length });
      } else if (j.type === "turn.failed" || j.type === "error") st.error = String(j.error?.message || j.message || "AI 오류");
    }
  };
  return { read, final: () => st };
}

/* [■ 정지] — 돌고 있는 AI 를 멈춘다 (2026-12-23 사장님 "정지하기 기능도"). runId → 실행 중인 AI 프로그램.
 * 윈도우에선 명령창 아래 자식까지 같이 끄려고 taskkill /T. 앱 자체는 끄지 않는다 */
const aiRuns = new Map();
ipcMain.handle("ns:ai-cancel", (_e, runId) => {
  const p = aiRuns.get(String(runId || ""));
  if (!p) return false;
  p.__nsCancelled = true;
  try {
    if (process.platform === "win32" && p.pid) spawn("taskkill", ["/pid", String(p.pid), "/T", "/F"], { windowsHide: true });
    else p.kill();
  } catch {}
  log.info(`[AI] 정지 (${runId})`);
  return true;
});

/** opts.folder: 이 영상의 자료 폴더 — AI 가 그 안의 사진·문서를 직접 열어 본다 (그 폴더에서 실행) */
ipcMain.handle("ns:ai-run", async (e, c, prompt, opts = {}) => {
  const conf = aiConf(c && c.id);
  if (!conf) throw new Error("이 AI 는 바로 실행할 수 없어요.");
  const exe = await findExe(conf);
  if (!exe) throw new Error(`이 PC 에서 ${conf.name} 를 찾지 못했어요. 설치한 뒤 앱을 다시 켜 주세요.`);
  const st = aiSettings();
  const folder = typeof opts.folder === "string" && opts.folder && allowedFolder(opts.folder) ? opts.folder : "";
  const arr = (k) => (Array.isArray(conf[k]) ? conf[k] : []);
  // ✦ AI 자동편집 — 그 작업 폴더 안에서 파일을 쓰고 하이퍼프레임스 검사까지 (2026-12-21). 쓸 수 있는 곳은 그 폴더뿐
  const edit = Boolean(opts.edit && folder && arr("edit").length);
  if (opts.edit && !edit) throw new Error(`${conf.name} 로는 아직 자동편집을 못 해요. Claude Code 를 골라 주세요.`);
  // ✦ 대화로 만들기 — 주제부터 대본·영상·수정까지 한 대화 (2026-12-22 사장님 "챗GPT와 같이 계속 대화"). 그 프로젝트 폴더 안에서만 쓰기
  const chat = Boolean(opts.chat && folder && arr("chat").length);
  if (opts.chat && !chat) throw new Error(`${conf.name} 로는 아직 대화로 만들기를 못 해요. Claude Code 를 골라 주세요.`);
  const session = chat && /^[0-9a-f-]{36}$/i.test(String(opts.session || "")) ? String(opts.session) : "";
  const args = [
    ...conf.command.slice(1).filter((a) => a !== "{prompt}"),
    ...(st.best ? arr("best") : []),
    ...(chat ? arr("chat") : edit ? arr("edit") : st.full ? arr("full") : arr("safe")),
    ...(session ? arr("resume").map((a) => a.replace("{session}", session)) : []),
    ...(folder ? arr("folder").map((a) => a.replace("{folder}", folder)) : []),
    ...arr("lock"),
    ...arr("stream"),
    ...arr("tail"),
  ];
  // 실시간 진행 — 화면이 준 runId 로 그 AI 칸에만 보낸다
  const reader = conf.events && conf.stream ? eventReader(conf.events, chat) : null;
  const runId = String(opts.runId || "");
  const emit = (ev) => { if (runId && !e.sender.isDestroyed()) e.sender.send("ns:ai-progress", runId, ev); };
  log.info(`[AI] ${conf.id} 실행 (${String(prompt).length}자) best=${st.best} full=${st.full} 폴더=${folder ? "있음" : "없음"}`);
  try {
    return await runCmd(exe, args, String(prompt || ""), (edit || chat ? 40 : 10) * 60 * 1000, { cwd: folder || undefined, onSpawn: (p) => { if (runId) aiRuns.set(runId, p); }, ...(reader ? { onLine: (l) => reader.read(l, emit), final: reader.final } : {}) });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg === "NS_CANCELLED") throw e;
    log.warn(`[AI] ${conf.id} 실패: ${msg}`);
    if (/오래 걸려요/.test(msg)) throw new Error(`AI 답이 너무 오래 걸려요 (${edit || chat ? 40 : 10}분). 다시 눌러 주세요.`);
    if (session && /no conversation found/i.test(msg)) throw new Error("NS_SESSION_LOST");
    if (LOGIN_RE.test(msg)) throw new Error(conf.login || `${conf.name} 에 로그인되어 있지 않아요. 로그인한 뒤 다시 눌러 주세요.`);
    throw new Error(`${conf.name} 가 답하지 못했어요: ${msg.slice(0, 200)}`);
  } finally {
    if (runId) aiRuns.delete(runId);
  }
});

/* ───────── 자료 폴더 — 영상마다 PC 폴더 하나 (사진·동영상·음악·문서) ─────────
 * 회원이 [폴더 고르기]로 고른 폴더만 읽는다 (userData/ns-folders.json 에 기억). 화면이 아무 경로나 읽지 못하게 */
const folderFile = () => path.join(app.getPath("userData"), "ns-folders.json");
const folders = () => { try { const v = JSON.parse(fs.readFileSync(folderFile(), "utf8")); return Array.isArray(v) ? v : []; } catch { return []; } };
const norm = (p) => path.resolve(String(p)).toLowerCase();
function allowedFolder(p) {
  const n = norm(p);
  // 회원이 고른 폴더 + 저장 위치(프로젝트 폴더들) 안
  return [...folders(), require("./storage-place").root()].some((f) => n === norm(f) || n.startsWith(norm(f) + path.sep));
}
const KIND = { image: /\.(jpe?g|png|webp|gif|bmp|heic|avif)$/i, video: /\.(mp4|mov|webm|mkv|avi|m4v)$/i, audio: /\.(mp3|wav|m4a|aac|ogg|flac)$/i, doc: /\.(txt|md|pdf|docx?|hwpx?|pptx?|xlsx?|csv|json)$/i };
const kindOf = (n) => Object.keys(KIND).find((k) => KIND[k].test(n)) || "other";
ipcMain.handle("ns:pick-folder", async (e) => {
  const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { title: "이 영상의 자료 폴더 고르기", properties: ["openDirectory"] });
  if (r.canceled || !r.filePaths[0]) return null;
  const dir = r.filePaths[0];
  const list = folders().filter((f) => norm(f) !== norm(dir));
  fs.writeFileSync(folderFile(), JSON.stringify([dir, ...list].slice(0, 200)));
  return dir;
});
/** 폴더 안 파일 목록 (두 단계 아래까지, 300개까지) — 이름은 폴더 기준 상대 경로 */
ipcMain.handle("ns:list-folder", (_e, dir) => {
  if (!dir || !allowedFolder(dir) || !fs.existsSync(dir)) return null;
  const out = [];
  const walk = (d, depth) => {
    let ents = [];
    try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const x of ents) {
      if (out.length >= 300 || x.name.startsWith(".")) continue;
      const f = path.join(d, x.name);
      if (x.isDirectory()) { if (depth < 2) walk(f, depth + 1); continue; }
      let size = 0;
      try { size = fs.statSync(f).size; } catch {}
      out.push({ name: path.relative(dir, f), kind: kindOf(x.name), size });
    }
  };
  walk(dir, 0);
  return out;
});
/** 자료 하나 읽기 (큐시트 자료로 넣을 때) — 고른 폴더 안, 1GB 까지 */
ipcMain.handle("ns:read-file", (_e, dir, name) => {
  const f = path.resolve(String(dir), String(name));
  if (!allowedFolder(dir) || !allowedFolder(f) || !fs.existsSync(f)) throw new Error("이 파일은 열 수 없어요.");
  if (fs.statSync(f).size > 1024 * 1024 * 1024) throw new Error("1GB 넘는 파일은 큐시트에 바로 못 넣어요. 녹화·편집 창에서 넣어 주세요.");
  return fs.readFileSync(f);
});
ipcMain.handle("ns:open-folder", (_e, dir) => { if (dir && allowedFolder(dir)) shell.openPath(dir); });

/* ───────── 프로젝트 = 내 PC 폴더 (ns-projects.js) ───────── */
const store = require("./ns-projects");
ipcMain.handle("ns:store-info", () => ({ ...require("./storage-place").info(), projects: store.base() }));
ipcMain.handle("ns:store-list", () => store.list());
ipcMain.handle("ns:store-save", (_e, p) => store.save(p));
ipcMain.handle("ns:store-remove", (_e, id) => store.remove(id));
ipcMain.handle("ns:store-put", (_e, id, name, bytes) => store.putFile(id, name, bytes));
ipcMain.handle("ns:store-get", (_e, id, name) => store.getFile(id, name));
ipcMain.handle("ns:store-del", (_e, id, name) => store.delFile(id, name));
ipcMain.handle("ns:store-open", (_e, id) => store.open(id));

/* ───────── 창 ───────── */
async function createWindow() {
  const work = screen.getPrimaryDisplay().workArea;
  mainWindow = new BrowserWindow({
    x: work.x, y: work.y, width: Math.min(1440, work.width), height: Math.min(920, work.height),
    show: false, minWidth: 1024, minHeight: 640,
    title: `${brand.name} v${app.getVersion()}${dev ? " (개발)" : ""}`,
    icon: path.join(__dirname, "..", "build", "icon.png"),
    backgroundColor: "#faf9f7",
    webPreferences: { preload: path.join(__dirname, "preload-studio.js"), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  mainWindow.setMenuBarVisibility(false);
  mainWindow.webContents.on("did-start-navigation", (_e, _u, inPage, isMain) => { if (isMain && !inPage) codeReady = false; }); // 화면을 새로 읽으면 다시 준비될 때까지 신호를 붙잡아 둔다
  mainWindow.on("page-title-updated", (e) => e.preventDefault());
  mainWindow.once("ready-to-show", () => { mainWindow.maximize(); mainWindow.show(); });
  setTimeout(() => { if (mainWindow && !mainWindow.isVisible()) { mainWindow.maximize(); mainWindow.show(); } }, 1500);

  // 다른 사이트는 평소 브라우저로 (AI 새 탭 등)
  mainWindow.webContents.on("will-navigate", (e, url) => {
    try { if (new URL(url).origin !== BASE_ORIGIN) { e.preventDefault(); shell.openExternal(url); } } catch {}
  });
  mainWindow.webContents.setWindowOpenHandler(({ url, frameName }) => {
    // 녹화 조정실·작은 녹화 창 (video/ipc.js 가 맡는다)
    if (url === "about:blank" && String(frameName).startsWith("gsv-console")) return { action: "allow", overrideBrowserWindowOptions: videoIpc.consoleOptions(mainWindow) };
    if (url === "about:blank" && String(frameName).startsWith("gsv-mini")) return { action: "allow", overrideBrowserWindowOptions: videoIpc.consoleOptions(mainWindow, "mini") };
    if (url === "about:blank" || url.startsWith(BASE_ORIGIN)) return { action: "allow", overrideBrowserWindowOptions: { autoHideMenuBar: true } };
    shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("did-create-window", (win, { frameName }) => {
    if (/^gsv-(console|mini)/.test(String(frameName))) videoIpc.setConsole(win, mainWindow, String(frameName).startsWith("gsv-mini") ? "mini" : "console");
  });
  // 저장 안 한 영상·이미지 — 닫을 때 묻는다
  mainWindow.on("close", (e) => {
    if (photoIpc.dirtyCount() > 0) {
      const r = dialog.showMessageBoxSync(mainWindow, { type: "question", buttons: ["저장하지 않고 닫기", "취소"], defaultId: 1, cancelId: 1, title: brand.name, message: `포토studio에 저장하지 않은 파일이 ${photoIpc.dirtyCount()}개 있어요.` });
      if (r === 1) return e.preventDefault();
      photoIpc.clearDirty();
    }
    if (!videoIpc.wantsAsk()) return;
    e.preventDefault();
    mainWindow.show();
    mainWindow.focus();
    mainWindow.webContents.send("video:want-close");
  });
  mainWindow.webContents.on("will-prevent-unload", (e) => {
    if (!videoIpc.wantsAsk()) return e.preventDefault();
    const r = dialog.showMessageBoxSync(mainWindow, { type: "question", buttons: ["저장하고 나가기", "저장 안 함", "취소"], defaultId: 0, cancelId: 2, title: brand.name, message: "동영상studio에 저장하지 않은 내용이 있어요." });
    if (r === 2) return;
    videoIpc.leave(r === 0);
    e.preventDefault();
  });
  aiBusy.setWindow(() => mainWindow);
  aiBusy.attach(mainWindow);
  // 앱 창을 닫으면 앱도 끝낸다 — 판서 판·프롬프터 같은 창이 남아 앱이 계속 떠 있지 않게 (2026-12-21)
  mainWindow.on("closed", () => { mainWindow = null; app.quit(); });
  await mainWindow.loadURL(BASE_URL).catch((e) => log.warn(`[창] ${BASE_URL} 열기 실패: ${e.message}`));
}

app.whenReady().then(async () => {
  try { await require("./storage-place").startup(); } catch (e) { log.warn(`[저장 위치] ${e.message}`); }
  videoMedia.handle();
  videoIpc.register(BASE_URL);
  photoIpc.register();
  require("./songs").register(); // 음악만들기 (2026-12-26)
  require("./hf").register(); // ✦ AI 자동편집 — 하이퍼프레임스로 완성 MP4 (2026-12-21)
  try { require("./fonts-pc").register(); } catch (e) { log.warn(`[PC 글꼴] ${e.message}`); }
  try { require("./snap/snap").register(() => mainWindow); } catch (e) { log.warn(`[화면캡처] ${e.message}`); }
  videoIpc.setupCapture();
  await createWindow();
  log.info(`[시작] ${brand.name} v${app.getVersion()} ${BASE_URL}`);
});
app.on("window-all-closed", () => app.quit());
