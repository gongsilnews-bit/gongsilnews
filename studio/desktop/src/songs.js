// 음악만들기 — 만든 곡을 내 PC 에 (2026-12-26 사장님). 문서\공실마케팅\08 AI생성물\AI음악\ 에 mp3 와 같은 이름의 json(제목·가사·만든 말)
const { ipcMain, shell } = require("electron");
const fs = require("fs");
const path = require("path");
const sroot = require("./studio-root");
const media = require("./video/media");

const DIR = () => sroot.dir("ai", "AI음악");
const EXT = /\.(mp3|wav)$/i;
const inside = (f) => {
  const p = path.resolve(String(f || ""));
  if (!EXT.test(p) || path.dirname(p).toLowerCase() !== path.resolve(DIR()).toLowerCase() || !fs.existsSync(p)) throw new Error("음악 파일을 찾지 못했어요.");
  return p;
};
const jsonOf = (f) => f.replace(EXT, ".json");
const row = (f) => {
  let m = {};
  try { m = JSON.parse(fs.readFileSync(jsonOf(f), "utf8")); } catch {}
  media.allow(f);
  return { ...m, id: f, file: f, url: media.urlOf(f), title: m.title || path.basename(f).replace(EXT, ""), at: m.at || fs.statSync(f).mtimeMs };
};

function register() {
  ipcMain.handle("ns:song-list", () => {
    if (!fs.existsSync(DIR())) return [];
    return fs.readdirSync(DIR()).filter((x) => EXT.test(x)).map((x) => row(path.join(DIR(), x))).sort((a, b) => b.at - a.at);
  });
  ipcMain.handle("ns:song-save", (_e, bytes, meta = {}) => {
    const buf = Buffer.from(bytes);
    if (!buf.length || buf.length > 80e6) throw new Error("음악 파일을 저장하지 못했어요.");
    fs.mkdirSync(DIR(), { recursive: true });
    const d = new Date();
    const day = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
    const base = `${day} ${String(meta.title || "음악").replace(/[\\/:*?"<>|\x00-\x1f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 50).replace(/[. ]+$/, "") || "음악"}`;
    const ext = /wav/i.test(String(meta.mime || "")) ? ".wav" : ".mp3";
    let n = 1, f;
    do { f = path.join(DIR(), `${base}${n > 1 ? ` (${n})` : ""}${ext}`); n++; } while (fs.existsSync(f) || fs.existsSync(jsonOf(f)));
    fs.writeFileSync(f, buf);
    fs.writeFileSync(jsonOf(f), JSON.stringify(meta, null, 1));
    return row(f);
  });
  ipcMain.handle("ns:song-trash", async (_e, file) => {
    const f = inside(file);
    await shell.trashItem(f);
    if (fs.existsSync(jsonOf(f))) await shell.trashItem(jsonOf(f)).catch(() => {});
    return true;
  });
  ipcMain.handle("ns:song-show", (_e, file) => { shell.showItemInFolder(inside(file)); return true; });
}
module.exports = { register, DIR };
