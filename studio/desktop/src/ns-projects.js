/**
 * 새 studio 프로젝트 = 내 PC 폴더 하나 (2026-12-18 사장님 "철저하게 로컬에 저장되게")
 *  저장 위치(기본 바탕화면\앱 이름, 설정에서 바꿈) \ 프로젝트 \ 20261218 제목 \
 *    project.json  — 제목·대본·큐시트·길이·참고한 곳 (사람이 열어 봐도 읽히게)
 *    사진·동영상·음악·문서 — 그대로 이 폴더에 (= 자료 폴더, AI 가 직접 열어 본다)
 *  지우기는 휴지통으로 (되살릴 수 있게). 인터넷으로 아무것도 보내지 않는다.
 */
const fs = require("fs");
const path = require("path");
const { shell } = require("electron");
const place = require("./storage-place");

const FILE = "project.json";
const base = () => path.join(place.root(), "프로젝트");
const ids = new Map(); // id → 폴더 (목록 읽을 때 채움)

const stamp = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`; };
const safe = (s) => String(s || "").replace(/[\\/:*?"<>|\r\n\t]/g, " ").replace(/\s+/g, " ").trim().replace(/[. ]+$/, "").slice(0, 40);
function freeName(dir, name) {
  if (!fs.existsSync(path.join(dir, name))) return name;
  const ext = path.extname(name), stem = name.slice(0, name.length - ext.length);
  for (let i = 2; ; i++) { const n = `${stem} (${i})${ext}`; if (!fs.existsSync(path.join(dir, n))) return n; }
}
function writeJson(f, v) {
  const tmp = `${f}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(v, null, 1), "utf8");
  fs.renameSync(tmp, f); // 쓰다 꺼져도 project.json 이 깨지지 않게
}

function list() {
  const b = base();
  fs.mkdirSync(b, { recursive: true });
  ids.clear();
  const out = [];
  for (const e of fs.readdirSync(b, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const dir = path.join(b, e.name);
    try {
      const p = JSON.parse(fs.readFileSync(path.join(dir, FILE), "utf8"));
      if (!p || typeof p.id !== "string") continue;
      ids.set(p.id, dir);
      out.push({ ...p, dir });
    } catch {}
  }
  return out.sort((a, b2) => (b2.updatedAt || 0) - (a.updatedAt || 0));
}
function dirOf(id) {
  if (!ids.has(id)) list();
  const d = ids.get(id);
  if (!d) throw new Error("프로젝트 폴더를 찾지 못했어요.");
  return d;
}
/** 저장 — 처음이면 "날짜 제목" 폴더를 만든다. 돌려주는 값: 폴더 경로 */
function save(p) {
  if (!p || typeof p.id !== "string" || !/^[a-z0-9]+$/i.test(p.id)) throw new Error("잘못된 프로젝트");
  let dir = ids.get(p.id);
  if (!dir || !fs.existsSync(dir)) {
    const b = base();
    fs.mkdirSync(b, { recursive: true });
    const title = safe(p.title || p.topic) || "제목 없는 영상";
    dir = path.join(b, freeName(b, `${stamp(p.createdAt)} ${title}`));
    fs.mkdirSync(dir, { recursive: true });
    ids.set(p.id, dir);
  }
  const { dir: _drop, ...data } = p;
  writeJson(path.join(dir, FILE), data);
  return dir;
}
async function remove(id) {
  const d = dirOf(id);
  await shell.trashItem(d); // 휴지통으로
  ids.delete(id);
}
/** 자료 넣기 — 같은 이름이 있으면 (2) 를 붙인다. 돌려주는 값: 실제 파일 이름 */
function putFile(id, name, bytes) {
  const d = dirOf(id);
  // 긴 이름을 자를 때 확장자는 남긴다 — 잘리면 다시 열 때 사진·영상인지 몰랐다 (2026-12-21, "…465331f0.p")
  const base0 = path.basename(String(name)), ext = /^\.[a-z0-9]{1,5}$/i.test(path.extname(base0)) ? path.extname(base0) : "";
  const n = freeName(d, ((safe(base0.slice(0, base0.length - ext.length)) || "자료") + ext.toLowerCase()));
  fs.writeFileSync(path.join(d, n), Buffer.from(bytes));
  return n;
}
function fileIn(id, name) {
  const d = dirOf(id);
  const f = path.resolve(d, String(name));
  if (path.relative(d, f).startsWith("..")) throw new Error("이 파일은 열 수 없어요.");
  return f;
}
const getFile = (id, name) => fs.readFileSync(fileIn(id, name));
const delFile = async (id, name) => { const f = fileIn(id, name); if (fs.existsSync(f)) await shell.trashItem(f); };
const open = (id) => shell.openPath(id ? dirOf(id) : base());

module.exports = { base, list, save, remove, putFile, getFile, delFile, open, dirOf };
