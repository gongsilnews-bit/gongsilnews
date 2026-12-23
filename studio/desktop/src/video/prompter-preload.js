// 녹화 중 프롬프터 창 — 읽을 대본·글자 크기·빠르기를 받아 오고, 닫기만 앱에 알린다
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("prompter", {
  init: () => ipcRenderer.invoke("prompter:init"),
  onGoto: (fn) => ipcRenderer.on("prompter:goto", (_e, n) => fn(n)), // 녹화 창 큐시트 칸을 누르면 그 줄로
  close: () => ipcRenderer.send("prompter:close"),
  resizeStart: () => ipcRenderer.send("prompter:resize-start"),
  resize: (dw, dh) => ipcRenderer.send("prompter:resize", dw, dh), // 크기 조절 손잡이
  min: () => ipcRenderer.send("prompter:min"),
  max: () => ipcRenderer.invoke("prompter:max"), // 크게/원래대로 → 지금 크게인지
  prefs: (o) => ipcRenderer.send("prompter:prefs", o),
  pos: (o) => ipcRenderer.send("prompter:pos", o), // 지금 읽는 줄 → 녹화 창 (뉴스 자막이 따라감) // 바꾼 빠르기·글자 크기·내 빠르기 → 녹화 창이 기억
  dragStart: () => ipcRenderer.send("prompter:drag-start"),
  drag: (dx, dy) => ipcRenderer.send("prompter:drag", dx, dy),
});
