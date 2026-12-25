// 내 API 키(Gemini · ChatGPT · Claude) — 새 studio 앱의 화면 ↔ 본체 통로 (2026-12-25 사장님 "보안에 신경써서 로컬에서만")
//  - 키는 화면 → 본체로만 간다. 본체는 키를 돌려주지 않고 "있음 · 끝 4자리"만 알려 준다
//  - 저장은 ai/api.js — 윈도우 보안 저장소로 잠가 이 PC 에만. 키를 보내는 곳은 그 AI 회사 주소뿐 (공실뉴스 서버로 안 보냄)
//  - 우리 화면의 맨 바깥 창에서 온 요청만 받는다 (안에 끼운 다른 사이트 화면은 거절)
const { ipcMain, BrowserWindow } = require("electron");

function register(baseOrigin) {
  const conn = () => require("../ai-connect");
  const api = () => require("./api");
  const on = (channel, fn) => ipcMain.handle(channel, (e, ...args) => {
    const f = e.senderFrame;
    let origin = "";
    try { origin = new URL(f.url).origin; } catch {}
    if (!f || f.parent || origin !== baseOrigin) throw new Error("이 화면에서는 API 키를 다룰 수 없어요.");
    return fn(...args);
  });
  const changed = () => {
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send("studio:ai-writer-changed");
    return conn().list();
  };
  on("studio:ai-list", () => conn().list());
  on("studio:ai-set-key", async (id, key) => { await api().setKey(id, key); return changed(); });
  on("studio:ai-test-key", async (id) => { await api().test(id); return conn().list(); });
  on("studio:ai-clear-key", (id) => { api().clear(id); return changed(); });
}
module.exports = { register };
