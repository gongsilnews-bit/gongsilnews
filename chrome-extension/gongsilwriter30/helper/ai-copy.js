/* AI 답 [복사] 알아채기 — 도우미 쪽 (2026-11-23)
   ai-copy-main.js 가 건넨 글을 백그라운드에 보낸다. 공실뉴스 화면이 "답을 기다리는 중"일 때만 백그라운드가 그 화면으로 넘긴다.
   답 모양({ 가 있는 글)만 보낸다. */
(() => {
  if (window.__gsAiCopy) return;
  window.__gsAiCopy = true;
  /* 공실뉴스 스튜디오 앱이 연 AI 창 — 주소 끝 #gs-dock=x,y,w,h 면 백그라운드가 이 탭을 그 자리 창으로 옮긴다 (2026-12-17 사장님: 원모니터는 한쪽에) */
  const dock = /#gs-dock=(-?\d+),(-?\d+),(\d+),(\d+)/.exec(location.hash || "");
  if (dock) {
    try { history.replaceState(history.state, "", location.href.replace(/#gs-dock=[^#]*$/, "")); } catch (_) {}
    const [x, y, w, h] = dock.slice(1).map(Number);
    try { chrome.runtime.sendMessage({ type: "GS_AI_DOCK", x, y, w, h }, () => void chrome.runtime.lastError); } catch (_) {}
  }
  let last = "", lastAt = 0; // 같은 [복사] 한 번에 두 번 오는 것(writeText + copy)만 거른다 — 같은 답을 나중에 다시 복사하면 다시 보낸다 (2026-12-17)
  window.addEventListener("message", (e) => {
    if (e.source !== window || !e.data || e.data.gsAiCopyText !== true) return;
    const text = String(e.data.text || "");
    if (!text.includes("{") || text.length > 400000 || (text === last && Date.now() - lastAt < 2000)) return;
    last = text; lastAt = Date.now();
    try { chrome.runtime.sendMessage({ type: "GS_AI_COPIED", text, site: location.hostname }, () => void chrome.runtime.lastError); } catch (_) {}
  });
})();
