/**
 * ✦ AI 자동편집 — 하이퍼프레임스로 완성 MP4 까지 (2026-12-21 사장님 "편집기로 가는 게 아니라 자동으로 편집되고 하이퍼프레임스로")
 *  사장님 "니가 하지 말고 클로드코드가 하게" — 영상 짜기는 회원 PC 의 Claude Code 가 한다:
 *   1) prepare: 프로젝트 폴더 안 "AI편집" 폴더에 재료(assets: 사진·영상·성우·글꼴) + clips.json + BRIEF.md
 *   2) (화면이 Claude Code 를 그 폴더에서 실행 → index.html 을 짜고 hyperframes check 로 검사)
 *   3) render: 이 PC 에서 `npx hyperframes render` 로 MP4 를 뽑아 "06 완성영상" 에 넣는다
 *  재료는 하드 링크(같은 드라이브면 복사 없이 바로), 안 되면 복사.
 */
const { ipcMain, shell, dialog, BrowserWindow } = require("electron");
const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");
const log = require("electron-log/main");
const media = require("./video/media");
const ff = require("./video/ff");
const sroot = require("./studio-root");

const FONT_DIRS = [path.join(__dirname, "..", "..", "public", "studio-fonts"), process.resourcesPath && path.join(process.resourcesPath, "public", "studio-fonts")].filter(Boolean);
const RE_DIRS = [path.join(__dirname, "..", "..", "templates", "re"), process.resourcesPath && path.join(process.resourcesPath, "templates-re")].filter(Boolean); // 부동산 모션그래픽 50개 (2026-12-26)
const SFX_DIRS = [path.join(__dirname, "..", "..", "public", "studio-sfx"), process.resourcesPath && path.join(process.resourcesPath, "public", "studio-sfx")].filter(Boolean);
const safe = (s) => String(s || "").replace(/[\\/:*?"<>|\r\n\t]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) || "AI 자동편집";
const stamp = () => { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`; };
function freeName(dir, name) {
  if (!fs.existsSync(path.join(dir, name))) return name;
  const ext = path.extname(name), stem = name.slice(0, name.length - ext.length);
  for (let i = 2; ; i++) { const n = `${stem} (${i})${ext}`; if (!fs.existsSync(path.join(dir, n))) return n; }
}
/** 프로젝트 폴더(저장 위치 안)만 */
function okDir(d) {
  const r = path.resolve(sroot.root()).toLowerCase();
  const n = path.resolve(String(d || "")).toLowerCase();
  return n.startsWith(r + path.sep) && fs.existsSync(n);
}
function place(from, to) {
  try { if (fs.existsSync(to)) fs.unlinkSync(to); } catch {}
  try { fs.linkSync(from, to); } catch { fs.copyFileSync(from, to); }
}

let running = null; // 한 번에 하나
let pvWin = null; // 하이퍼프레임스 미리보기 창

/** npx hyperframes 한 번 — 끝나면 { code, out } (2026-12-22 대화로 만들기 준비 점검) */
function npxHf(args, ms = 180000) {
  return new Promise((ok) => {
    const npx = process.platform === "win32" ? "npx.cmd" : "npx";
    let out = "";
    let p;
    // 윈도는 shell 로 돌리므로 빈칸 있는 경로는 따옴표로 (미리보기가 "gongsilnews studio" 폴더에서 안 열리던 것)
    const qa = args.map((x) => (process.platform === "win32" && /\s/.test(String(x)) ? `"${x}"` : x));
    try { p = spawn(npx, ["-y", "hyperframes@latest", ...qa], { shell: process.platform === "win32", windowsHide: true, env: { ...process.env, CI: "1" } }); }
    catch (e) { return ok({ code: -1, out: String(e && e.message || e), noNode: true }); }
    const t = setTimeout(() => { try { p.kill(); } catch {} ok({ code: -2, out }); }, ms);
    p.stdout.on("data", (d) => (out += d.toString()));
    p.stderr.on("data", (d) => (out += d.toString()));
    p.on("error", (e) => { clearTimeout(t); ok({ code: -1, out: String(e.message), noNode: true }); });
    p.on("close", (code) => { clearTimeout(t); ok({ code, out, noNode: code !== 0 && /is not recognized|not found|찾을 수 없/i.test(out) }); });
  });
}
const skillFile = () => path.join(require("os").homedir(), ".claude", "skills", "hyperframes", "SKILL.md");

function register() {
  /** 대화로 만들기 준비 점검 — Node(npx) · 하이퍼프레임스 규칙(스킬) · 굽기 도구(FFmpeg·크롬). 다른 회원 PC 에서도 되게 (2026-12-22 사장님 "다른 사람들이 만들때에도") */
  ipcMain.handle("ns:hf-ready", async () => {
    const r = await npxHf(["doctor", "--json"], 240000);
    if (r.noNode) return { ok: false, node: false, skill: fs.existsSync(skillFile()), tools: [] };
    let checks = [];
    try { const j = JSON.parse(r.out.slice(r.out.indexOf("{"))); checks = Array.isArray(j.checks) ? j.checks : []; } catch {}
    const need = checks.filter((c) => !c.optional && /ffmpeg|ffprobe|chrome|node/i.test(String(c.name)));
    const tools = need.map((c) => ({ name: String(c.name), ok: Boolean(c.ok), hint: String(c.hint || "") }));
    const skill = fs.existsSync(skillFile());
    return { ok: skill && tools.every((t) => t.ok), node: true, skill, tools };
  });
  /** 하이퍼프레임스 규칙(스킬)을 이 PC 의 Claude Code 에 받는다 */
  ipcMain.handle("ns:hf-setup", async () => {
    const r = await npxHf(["skills", "update", "hyperframes"], 300000);
    if (r.noNode) throw new Error("Node.js 가 필요해요. nodejs.org 에서 LTS 를 설치한 뒤 앱을 다시 켜 주세요.");
    if (!fs.existsSync(skillFile())) throw new Error(`하이퍼프레임스 규칙을 받지 못했어요. ${r.out.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "").trim().split(/\r?\n/).slice(-2).join(" ").slice(0, 200)}`);
    return true;
  });

  /** 만드는 중 실시간 보기 — AI 가 찍은 장면(snapshot PNG) 중 since 뒤 것 (2026-12-22 사장님 "계속 만들고 있는 것을 실시간으로") */
  ipcMain.handle("ns:hf-shots", (_e, projDir, since = 0) => {
    if (!okDir(projDir)) return [];
    const root = path.join(projDir, "AI편집", ".hyperframes", "artifacts", "snapshots");
    const out = [];
    const walk = (d, depth) => {
      let ents = [];
      try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
      for (const x of ents) {
        const f = path.join(d, x.name);
        if (x.isDirectory()) { if (depth < 3) walk(f, depth + 1); continue; }
        if (!/\.(png|jpe?g)$/i.test(x.name)) continue;
        let m = 0;
        try { m = fs.statSync(f).mtimeMs; } catch {}
        if (m > Number(since || 0)) out.push({ file: f, m });
      }
    };
    walk(root, 0);
    out.sort((a, b) => b.m - a.m);
    return out.slice(0, 16).map((x) => { media.allow(x.file); return { name: path.basename(x.file), url: media.urlOf(x.file), at: x.m }; });
  });

  /** 미리보기 — 굽지 않고 바로 보는 하이퍼프레임스 화면 (굽기는 맨 나중에, 2026-12-22 사장님). 우리 화면 서버(3002)와 겹치지 않게 3477 */
  ipcMain.handle("ns:hf-preview", async (_e, projDir, hf = false) => {
    if (!okDir(projDir)) throw new Error("프로젝트 폴더를 찾지 못했어요.");
    const work = path.join(projDir, "AI편집");
    if (!fs.existsSync(path.join(work, "index.html"))) throw new Error("아직 미리 볼 영상이 없어요.");
    const view = require("./film-view");
    if (!hf && view.isFilm(work)) return view.open(work); // 샘플 틀로 짠 영상 — 우리 재생기
    let r = await npxHf(["preview", work, "--port", "3477", "--background", "--no-open", "--json"], 120000);
    // 이 영상의 미리보기가 다른 번호로 이미 떠 있으면 그 번호로 연다 (2026-12-26 "미리보기를 열지 못했어요")
    const other = /preview-port-mismatch[\s\S]*?Matching server ports?: (\d+)/.exec(r.out);
    if (other) r = await npxHf(["preview", work, "--port", other[1], "--background", "--no-open", "--json"], 120000);
    const clean = r.out.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "");
    let url = "";
    try { const j = JSON.parse(clean.slice(clean.indexOf("{"))), q = j.result || j; url = q.studioUrl || q.url || (q.server && q.server.url) || ""; /* 열쇠(hf_key)가 붙은 studioUrl 이라야 열린다 (2026-12-26) */ } catch {}
    if (!url) url = (/(https?:\/\/(?:localhost|127\.0\.0\.1):\d+[^\s"']*)/.exec(clean) || [])[1] || "";
    if (!url) { log.warn(`[대화로 만들기] 미리보기 실패: ${clean.slice(-400).replace(/hf_key=[^"#&\s]+/g, "hf_key=…")}`); throw new Error("미리보기를 열지 못했어요."); }
    // 직접 짠 영상 — 하이퍼프레임스 화면은 다른 화면 안에 넣을 수 없어(2026-12 새 버전) 따로 창으로 연다
    if (pvWin && !pvWin.isDestroyed()) pvWin.focus();
    else pvWin = new BrowserWindow({ width: 1280, height: 860, autoHideMenuBar: true, title: "미리보기", webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
    await pvWin.loadURL(url);
    return "window";
  });

  /** 내 스타일 — 마음에 든 영상의 스타일을 MD 로 (05 동영상제작\스타일), 다음 영상에서 안으로 (2026-12-22 사장님 "오늘 만든 것을 MD로 스타일에 저장") */
  const styleDir = () => sroot.dir("vid", "스타일");
  // 2026-12-22 사장님: "내 지침서" — 번호 내1·내2…(한 번 붙으면 그대로, 지운 번호는 다시 안 씀), 파일 "내1 이름.md", 번호표 _번호.json
  const numFile = () => path.join(styleDir(), "_번호.json");
  const nextNo = () => { let n = 1; try { n = Number(JSON.parse(fs.readFileSync(numFile(), "utf8")).next) || 1; } catch {} fs.writeFileSync(numFile(), JSON.stringify({ next: n + 1 })); return n; };
  const oneLine = (s) => String(s || "").replace(/[\r\n]+/g, " ").trim();
  /** 예전 "내 스타일"(맨 위 칸 없는 글) → 지침서 꼴 */
  const asGuide = (no, name, body) => `---\nid: my-${no}\nno: 내${no}\nname: ${oneLine(name)}\ndesc: 대화로 만든 영상에서 저장한 스타일\nmode: free\ntitle: free\nlayout: news\nlength: \nversion: 1\norder: 99\n---\n\n${/^\s*##\s/m.test(body) ? body.trim() : `## 스타일\n${String(body || "").trim()}`}\n`;
  const myList = () => {
    const d = styleDir();
    fs.mkdirSync(d, { recursive: true });
    const out = [];
    for (const x of fs.readdirSync(d).filter((x) => /\.md$/i.test(x)).sort()) {
      let f = path.join(d, x), md = fs.readFileSync(f, "utf8");
      const m = /^내(\d+)\s/.exec(x);
      if (!m || !/^---\s*\r?\n/.test(md)) { // 번호 없는 예전 것 → 번호 붙여 옮김
        const no = m ? Number(m[1]) : nextNo();
        const name = x.replace(/\.md$/i, "").replace(/^내\d+\s*/, "");
        md = asGuide(no, name, md);
        const nf = path.join(d, `내${no} ${safe(name).slice(0, 40)}.md`);
        fs.writeFileSync(nf, md, "utf8");
        if (nf !== f) try { fs.unlinkSync(f); } catch {}
        f = nf;
      }
      out.push({ file: path.basename(f), md: md.slice(0, 20000) });
    }
    return out;
  };
  const setHead = (md, key, val) => {
    const s = String(md || "").replace(/\r/g, "");
    const h = /^---\s*\n([\s\S]*?)\n---/.exec(s);
    if (!h) return s;
    const lines = h[1].split("\n").filter((l) => !new RegExp(`^${key}\\s*:`).test(l));
    return `---\n${key}: ${val}\n${lines.join("\n")}\n---${s.slice(h[0].length)}`;
  };
  /** 저장 — no("내3")가 있으면 그 파일을 고치고, 없으면 새 번호 */
  const mySave = (md, no) => {
    const d = styleDir();
    fs.mkdirSync(d, { recursive: true });
    let n = /^내(\d+)$/.exec(String(no || ""))?.[1];
    const old = n ? fs.readdirSync(d).find((x) => x.startsWith(`내${n} `) && /\.md$/i.test(x)) : null;
    if (!n || !old) n = String(nextNo());
    let out = setHead(setHead(md, "no", `내${n}`), "id", `my-${n}`);
    const name = (/^name:\s*(.*)$/m.exec(out) || [])[1] || "내 지침서";
    if (old) try { fs.unlinkSync(path.join(d, old)); } catch {}
    const f = path.join(d, `내${n} ${safe(name).slice(0, 40)}.md`);
    fs.writeFileSync(f, out, "utf8");
    return `내${n}`;
  };
  // 대화의 <<<스타일저장>>> — 같은 이름이 있으면 그 지침서의 "스타일" 칸을 바꾸고, 없으면 새 내 지침서
  ipcMain.handle("ns:style-save", (_e, name, md) => {
    const nm = oneLine(name).slice(0, 40) || "내 스타일";
    const hit = myList().find((x) => (/^name:\s*(.*)$/m.exec(x.md) || [])[1]?.trim() === nm);
    const no = hit ? (/^no:\s*(.*)$/m.exec(hit.md) || [])[1]?.trim() : "";
    const body = /^---\s*\n/.test(String(md || "")) ? String(md) : asGuide(0, nm, String(md || ""));
    return mySave(body, no || undefined);
  });
  ipcMain.handle("ns:style-list", () => { try { return myList().map((x) => ({ name: x.file.replace(/\.md$/i, ""), md: x.md })); } catch { return []; } });
  ipcMain.handle("ns:my-guide-list", () => myList());
  ipcMain.handle("ns:my-guide-save", (_e, md, no) => mySave(md, no));
  ipcMain.handle("ns:my-guide-del", async (_e, no) => {
    const d = styleDir();
    const f = fs.readdirSync(d).find((x) => x.startsWith(`${String(no)} `) && /^내\d+ /.test(x) && /\.md$/i.test(x));
    if (f) await shell.trashItem(path.join(d, f)); // 휴지통으로
    return true;
  });
  /** 대화용 — 모든 지침서를 프로젝트 폴더\지침서 에 적어 둔다 (AI 가 "지침 3"·"내1" 을 말하면 읽는다) */
  ipcMain.handle("ns:guides-put", (_e, projDir, files) => {
    if (!okDir(projDir)) return false;
    const d = path.join(projDir, "지침서");
    fs.mkdirSync(d, { recursive: true });
    for (const x of fs.readdirSync(d)) if (/\.md$/i.test(x)) try { fs.unlinkSync(path.join(d, x)); } catch {}
    for (const f of (Array.isArray(files) ? files : []).slice(0, 200)) fs.writeFileSync(path.join(d, `${safe(String(f.name)).slice(0, 60)}.md`), String(f.md || ""), "utf8");
    return true;
  });

  /** 대화에 보여 줄 그림 — AI 가 만든 시안 (프로젝트 폴더\AI편집 안만) */
  ipcMain.handle("ns:hf-file-url", (_e, projDir, rel) => {
    if (!okDir(projDir)) return null;
    const base = path.resolve(projDir, "AI편집");
    const f = path.resolve(base, String(rel || ""));
    if (!f.toLowerCase().startsWith(base.toLowerCase() + path.sep) || !/\.(png|jpe?g|webp|mp4)$/i.test(f) || !fs.existsSync(f)) return null;
    media.allow(f);
    return media.urlOf(f);
  });

  /** 참고 영상 넣기 — 고른 파일을 프로젝트 폴더\참고영상 에 (AI 가 장면을 뽑아 보고 스타일을 따라 한다, 2026-12-22 사장님 "참고영상도 넣게") */
  ipcMain.handle("ns:hf-pick-ref", async (e, projDir) => {
    if (!okDir(projDir)) throw new Error("프로젝트 폴더를 찾지 못했어요.");
    const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { title: "참고 영상 고르기", properties: ["openFile", "multiSelections"], filters: [{ name: "영상·사진", extensions: ["mp4", "mov", "m4v", "webm", "mkv", "jpg", "jpeg", "png", "webp"] }] });
    if (r.canceled || !r.filePaths.length) return [];
    const dir = path.join(projDir, "참고영상");
    fs.mkdirSync(dir, { recursive: true });
    const out = [];
    for (const f of r.filePaths.slice(0, 5)) {
      const name = freeName(dir, path.basename(f));
      place(f, path.join(dir, name));
      out.push(`참고영상/${name}`);
    }
    return out;
  });

  /** 재료 길이(초) — 동영상이 clip 보다 짧으면 이어 붙여 반복하려고 */
  ipcMain.handle("ns:hf-probe", async (_e, files) => {
    const out = {};
    for (const f of Array.isArray(files) ? files.slice(0, 200) : []) {
      try { out[f] = (await ff.probe(String(f))).duration || 0; } catch { out[f] = 0; }
    }
    return out;
  });

  /** 재료 놓기 — opts: { projDir, assets: [{ from, as }], fonts: [파일 이름], files: { "clips.json": "...", "BRIEF.md": "..." } } → 작업 폴더 */
  ipcMain.handle("ns:hf-prepare", async (_e, opts = {}) => {
    const projDir = String(opts.projDir || "");
    if (!okDir(projDir)) throw new Error("프로젝트 폴더를 찾지 못했어요.");
    const work = path.join(projDir, "AI편집");
    // 지난번 index.html 은 지운다 — 새로 짜게 (남아 있으면 AI 가 고치기만 하려 든다)
    // 대화로 만들기(keep)는 그대로 둔다 — 대본이 바뀌어도 AI 가 짜 둔 영상을 고쳐 쓴다 (2026-12-22)
    if (!opts.keep) {
      try { fs.rmSync(path.join(work, "assets"), { recursive: true, force: true }); } catch {}
      try { fs.unlinkSync(path.join(work, "index.html")); } catch {}
    } else {
      // 목소리를 새로 넣을 때만 지난 목소리를 지운다 (사진·음악만 넣을 때는 그대로)
      const newVoice = (Array.isArray(opts.assets) ? opts.assets : []).some((x) => /^assets\/v\d+\.wav$/i.test(String(x.as || "")));
      if (newVoice) try { for (const f of fs.readdirSync(path.join(work, "assets"))) if (/^v\d+\.wav$/i.test(f)) fs.unlinkSync(path.join(work, "assets", f)); } catch {}
    }
    fs.mkdirSync(path.join(work, "assets"), { recursive: true });
    for (const a of Array.isArray(opts.assets) ? opts.assets : []) {
      const from = path.resolve(String(a.from || ""));
      const as = String(a.as || "").replace(/\\/g, "/");
      if (!/^assets\/[^/]+$/.test(as) || !fs.existsSync(from)) continue;
      place(from, path.join(work, as));
    }
    for (const name of Array.isArray(opts.fonts) ? opts.fonts : []) {
      const n = path.basename(String(name));
      const src = FONT_DIRS.map((d) => path.join(d, n)).find((f) => fs.existsSync(f));
      if (src) place(src, path.join(work, "assets", n));
    }
    // 효과음 — 앱에 든 것 전부 assets/sfx-이름.mp3 (대화로 만들기, 2026-12-22 사장님 "효과음도 없고")
    if (opts.sfx) {
      const d = SFX_DIRS.find((x) => fs.existsSync(x));
      if (d) for (const f of fs.readdirSync(d)) if (/\.mp3$/i.test(f)) place(path.join(d, f), path.join(work, "assets", `sfx-${f}`));
    }
    // 부동산 모션그래픽 원본 — 템플릿 16~39번. AI 가 고쳐도 원본이 안 바뀌게 잇지 않고 복사한다
    if (opts.keep) {
      const d = RE_DIRS.find((x) => fs.existsSync(path.join(x, "compositions")));
      if (d) for (const [from, to] of [["compositions", "re"], ["assets", "assets"]]) {
        fs.mkdirSync(path.join(work, to), { recursive: true });
        for (const f of fs.readdirSync(path.join(d, from))) fs.copyFileSync(path.join(d, from, f), path.join(work, to, f));
      }
    }
    for (const [name, text] of Object.entries(opts.files || {})) {
      if (!/^[\w.-]+\.(md|json)$/.test(name)) continue;
      fs.writeFileSync(path.join(work, name), String(text), "utf8");
    }
    return work;
  });

  // 영상 샘플 — 고른 번호의 방식으로 만들기 (2026-12-26). 엔진 놓기 · data.json → index.html
  ipcMain.handle("ns:film-put", (_e, projDir, no) => {
    if (!okDir(projDir)) throw new Error("프로젝트 폴더를 찾지 못했어요.");
    const work = path.join(projDir, "AI편집");
    fs.mkdirSync(work, { recursive: true });
    return require("./film").put(work, no);
  });
  ipcMain.handle("ns:film-build", (_e, projDir) => {
    if (!okDir(projDir)) throw new Error("프로젝트 폴더를 찾지 못했어요.");
    return require("./film").build(path.join(projDir, "AI편집"));
  });

  /** 굽기 — Claude Code 가 짠 AI편집/index.html → MP4. opts: { projDir, title } → { file, url } */
  ipcMain.handle("ns:hf-render", async (e, opts = {}) => {
    if (running) throw new Error("다른 영상을 만드는 중이에요. 끝난 뒤 다시 눌러 주세요.");
    const projDir = String(opts.projDir || "");
    if (!okDir(projDir)) throw new Error("프로젝트 폴더를 찾지 못했어요.");
    const work = path.join(projDir, "AI편집");
    if (!fs.existsSync(path.join(work, "index.html"))) throw new Error("Claude Code 가 영상 파일(index.html)을 만들지 못했어요. 다시 눌러 주세요.");

    const doneDir = sroot.dir("done");
    fs.mkdirSync(doneDir, { recursive: true });
    const out = path.join(doneDir, freeName(doneDir, `${stamp()} ${safe(opts.title)}.mp4`));
    const send = (line) => { if (!e.sender.isDestroyed()) e.sender.send("ns:hf-progress", line); };
    log.info(`[AI자동편집] 하이퍼프레임스 굽기 시작 → ${out}`);
    send("영상 굽기를 시작해요 (처음 한 번은 크롬을 받느라 더 걸려요)");
    await new Promise((ok, no) => {
      const npx = process.platform === "win32" ? "npx.cmd" : "npx";
      // 윈도는 shell 로 돌리므로 빈칸 있는 경로는 따옴표로 ("gongsilnews studio" 폴더)
      const q = (x) => (process.platform === "win32" && /\s/.test(x) ? `"${x}"` : x);
      const p = spawn(npx, ["-y", "hyperframes@latest", "render", q(work), "-o", q(out), "--quality", "looks"], { cwd: work, shell: process.platform === "win32", windowsHide: true, env: { ...process.env, CI: "1" } });
      running = p;
      let tail = "";
      const onData = (d) => {
        const s = d.toString();
        tail = (tail + s).slice(-4000);
        for (const l of s.split(/\r?\n|\r/)) { const t = l.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "").trim(); if (t) send(t.slice(0, 200)); }
      };
      p.stdout.on("data", onData);
      p.stderr.on("data", onData);
      const timer = setTimeout(() => { try { p.kill(); } catch {} no(new Error("영상 굽기가 너무 오래 걸려요 (60분).")); }, 60 * 60 * 1000);
      p.on("error", (err) => { clearTimeout(timer); no(new Error(`하이퍼프레임스를 실행하지 못했어요 (Node.js 가 필요해요): ${err.message}`)); });
      p.on("close", (code) => {
        clearTimeout(timer);
        if (code === 0 && fs.existsSync(out)) ok();
        else { log.warn(`[AI자동편집] 굽기 실패 ${code}: ${tail.slice(-800)}`); no(new Error(`영상을 굽지 못했어요 (${code}). ${tail.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "").trim().split(/\r?\n/).slice(-3).join(" ").slice(0, 300)}`)); }
      });
    }).finally(() => { running = null; });
    media.allow(out);
    log.info(`[AI자동편집] 완성 ${out}`);
    return { file: out, url: media.urlOf(out) };
  });

  /** 만든 MP4 를 다시 열 때 — 재생 주소 (06 완성영상 안만) */
  ipcMain.handle("ns:hf-url", (_e, file) => {
    const f = path.resolve(String(file || ""));
    if (!f.toLowerCase().startsWith(path.resolve(sroot.dir("done")).toLowerCase() + path.sep) || !fs.existsSync(f)) return null;
    media.allow(f);
    return media.urlOf(f);
  });
  ipcMain.handle("ns:hf-show", (_e, file) => {
    const f = path.resolve(String(file || ""));
    if (f.toLowerCase().startsWith(path.resolve(sroot.dir("done")).toLowerCase() + path.sep) && fs.existsSync(f)) shell.showItemInFolder(f);
  });
  // 대화 첨부 사진 — 오류 화면·참고 그림을 AI 에게 보여 주기 → AI편집/첨부/att-NN.ext (2026-12-22 사장님 "하단에 사진 첨부")
  ipcMain.handle("ns:hf-attach", (_e, projDir, name, bytes) => {
    if (!okDir(projDir)) throw new Error("프로젝트 폴더를 찾지 못했어요.");
    const ext = (path.extname(String(name || "")).toLowerCase().match(/^\.(png|jpe?g|webp)$/) || [".png"])[0];
    const buf = Buffer.from(bytes || []);
    if (!buf.length || buf.length > 20 * 1024 * 1024) throw new Error("사진이 비었거나 너무 커요 (20MB 까지).");
    const dir = path.join(projDir, "AI편집", "첨부");
    fs.mkdirSync(dir, { recursive: true });
    let n = 1;
    while (fs.readdirSync(dir).some((x) => x.startsWith(`att-${String(n).padStart(2, "0")}.`))) n++;
    const as = `att-${String(n).padStart(2, "0")}${ext}`;
    fs.writeFileSync(path.join(dir, as), buf);
    return { rel: `첨부/${as}`, full: path.join(dir, as) };
  });
  // 회원 자료 넣기 — 음악 하나 또는 사진·영상 여러 개를 AI편집/assets 로 (사장님 "넣고 싶은 영상 또는 사진을 달라고 먼저 요청")
  ipcMain.handle("ns:hf-pick-own", async (e, projDir, kind) => {
    if (!okDir(projDir)) throw new Error("프로젝트 폴더를 찾지 못했어요.");
    const music = kind === "music";
    const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), {
      title: music ? "넣을 음악 고르기" : "넣을 사진·영상 고르기",
      ...(music && fs.existsSync(require("./songs").DIR()) ? { defaultPath: require("./songs").DIR() } : {}), // 음악만들기 곡이 있으면 그 폴더부터
      properties: music ? ["openFile"] : ["openFile", "multiSelections"],
      filters: [music ? { name: "음악", extensions: ["mp3", "wav", "m4a", "aac", "ogg"] } : { name: "사진·영상", extensions: ["jpg", "jpeg", "png", "webp", "mp4", "mov", "m4v", "webm"] }],
    });
    if (r.canceled || !r.filePaths.length) return [];
    const assets = path.join(projDir, "AI편집", "assets");
    fs.mkdirSync(assets, { recursive: true });
    const out = [];
    if (music) {
      const f = r.filePaths[0];
      for (const x of fs.readdirSync(assets)) if (/^music\.(mp3|wav|m4a|aac|ogg)$/i.test(x)) try { fs.unlinkSync(path.join(assets, x)); } catch {}
      const as = `music${path.extname(f).toLowerCase()}`;
      place(f, path.join(assets, as));
      out.push({ as: `assets/${as}`, name: path.basename(f) });
      return out;
    }
    let n = 1;
    for (const f of r.filePaths.slice(0, 20)) {
      const ext = path.extname(f).toLowerCase();
      while (fs.readdirSync(assets).some((x) => x.startsWith(`mine-${String(n).padStart(2, "0")}.`))) n++;
      const as = `mine-${String(n).padStart(2, "0")}${ext}`;
      place(f, path.join(assets, as));
      out.push({ as: `assets/${as}`, name: path.basename(f) });
    }
    return out;
  });
  // 무료 음원 받기 — Openverse 가 알려 준 주소(자멘도·프리사운드·cc믹스터·위키미디어)만 → AI편집/assets/music.mp3
  ipcMain.handle("ns:hf-music-get", async (_e, projDir, url) => {
    if (!okDir(projDir)) throw new Error("프로젝트 폴더를 찾지 못했어요.");
    let host = "";
    try { const u = new URL(String(url)); if (u.protocol !== "https:") throw 0; host = u.hostname; } catch { throw new Error("음악 주소가 맞지 않아요."); }
    if (!/(^|\.)(jamendo\.com|freesound\.org|ccmixter\.org|wikimedia\.org)$/i.test(host)) throw new Error("받을 수 없는 곳의 음악이에요.");
    const { net } = require("electron");
    const res = await net.fetch(String(url));
    if (!res.ok) throw new Error(`음악을 받지 못했어요 (${res.status}).`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 20000) throw new Error("음악 파일이 너무 작아요.");
    const assets = path.join(projDir, "AI편집", "assets");
    fs.mkdirSync(assets, { recursive: true });
    for (const x of fs.readdirSync(assets)) if (/^music\.(mp3|wav|m4a|aac|ogg)$/i.test(x)) try { fs.unlinkSync(path.join(assets, x)); } catch {}
    fs.writeFileSync(path.join(assets, "music.mp3"), buf);
    return "assets/music.mp3";
  });
  // 편집할 영상 — 영상은 복사하지 않고 자리(경로)만 (사장님 "편집할 영상은 그냥 폴더에 넣고 링크를 주면", 무거워서)
  //  폴더: 05 동영상제작\편집할 영상 — 여기 넣어 두면 [＋] 목록에 먼저 뜬다
  const VID_EXT = /\.(mp4|mov|m4v|webm|mkv|avi)$/i;
  const editDir = () => { const d = sroot.dir("vid", "편집할 영상"); try { fs.mkdirSync(d, { recursive: true }); } catch {} return d; };
  const vinfo = (f) => { try { const st = fs.statSync(f); return { file: f, name: path.basename(f), size: st.size, at: st.mtimeMs }; } catch { return null; } };
  ipcMain.handle("ns:hf-edit-list", () => {
    const d = editDir();
    let l = [];
    try { l = fs.readdirSync(d).filter((x) => VID_EXT.test(x)).map((x) => vinfo(path.join(d, x))).filter(Boolean); } catch {}
    return { dir: d, list: l.sort((a, b) => b.at - a.at) };
  });
  ipcMain.handle("ns:hf-edit-open", () => shell.openPath(editDir()));
  ipcMain.handle("ns:hf-pick-edit", async (e) => {
    const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { title: "편집할 영상 고르기", defaultPath: editDir(), properties: ["openFile", "multiSelections"], filters: [{ name: "영상", extensions: ["mp4", "mov", "m4v", "webm", "mkv", "avi"] }] });
    if (r.canceled) return [];
    return r.filePaths.slice(0, 5).map(vinfo).filter(Boolean);
  });
  // 프로젝트 AI편집/assets/src-NN 로 잇기 — 같은 드라이브면 하드 링크(복사 없음), 다른 드라이브면 어쩔 수 없이 복사
  ipcMain.handle("ns:hf-link-src", (_e, projDir, files) => {
    if (!okDir(projDir)) throw new Error("프로젝트 폴더를 찾지 못했어요.");
    const assets = path.join(projDir, "AI편집", "assets");
    fs.mkdirSync(assets, { recursive: true });
    const out = [];
    (Array.isArray(files) ? files : []).slice(0, 5).forEach((f, i) => {
      const src = path.resolve(String(f || ""));
      if (!VID_EXT.test(src) || !fs.existsSync(src)) throw new Error(`영상을 찾지 못했어요: ${path.basename(src)}`);
      const as = `src-${String(i + 1).padStart(2, "0")}${path.extname(src).toLowerCase()}`;
      let copied = false;
      const to = path.join(assets, as);
      try { if (fs.existsSync(to)) fs.unlinkSync(to); } catch {}
      try { fs.linkSync(src, to); } catch { fs.copyFileSync(src, to); copied = true; }
      out.push({ as: `assets/${as}`, name: path.basename(src), from: src, copied });
    });
    return out;
  });
  // 받아쓰기 — 앱에 든 Whisper(한국어, PC 안에서·무료)로 AI편집/assets/src-NN → AI편집/transcript.json + transcript.txt
  //  (2026-12-22 사장님 "음성분석을 못하네?" — AI 가 소리를 못 듣는다며 건너뜀, hyperframes transcribe 는 whisper 가 없어 안 됨)
  ipcMain.handle("ns:hf-transcribe", async (_e, projDir, rels) => {
    if (!okDir(projDir)) throw new Error("프로젝트 폴더를 찾지 못했어요.");
    const w = require("./video/whisper");
    if (!w.ready()) throw new Error("받아쓰기 프로그램(Whisper)이 없어요.");
    const work = path.join(projDir, "AI편집");
    const mmss = (t) => `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
    const all = [];
    const txt = [];
    for (const rel of (Array.isArray(rels) ? rels : []).slice(0, 5)) {
      const f = path.resolve(work, String(rel));
      if (!f.toLowerCase().startsWith(work.toLowerCase() + path.sep) || !fs.existsSync(f)) continue;
      const info = {};
      const segs = await w.segments(f, { lang: "auto", info }); // 무슨 말이든 알아듣고 그 말 그대로 (번역은 AI 가)
      all.push({ file: rel, lang: info.lang || "", segments: segs });
      txt.push(`# ${rel} · 말: ${info.lang || "알 수 없음"}`, ...segs.map((s) => `[${mmss(s.start)}~${mmss(s.end)}] ${s.text}`), "");
    }
    fs.writeFileSync(path.join(work, "transcript.json"), JSON.stringify(all, null, 1));
    fs.writeFileSync(path.join(work, "transcript.txt"), txt.join("\n"));
    return { text: txt.join("\n"), n: all.reduce((a, x) => a + x.segments.length, 0), langs: [...new Set(all.map((x) => x.lang).filter(Boolean))] };
  });
  // 완성 영상 지우기 — 06 완성영상 안의 mp4 만, 윈도우 휴지통으로 (되살릴 수 있게)
  ipcMain.handle("ns:hf-trash", async (_e, file) => {
    const f = path.resolve(String(file || ""));
    if (!/\.mp4$/i.test(f) || !f.toLowerCase().startsWith(path.resolve(sroot.dir("done")).toLowerCase() + path.sep)) throw new Error("지울 수 없는 파일이에요.");
    if (fs.existsSync(f)) await shell.trashItem(f);
    return true;
  });
}

module.exports = { register };
