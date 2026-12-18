/* ══════════════════════════════════════════════════════════════
   공실뉴스 AI 기사작성기 — 백그라운드

   하는 일은 둘뿐이다.
   1) 아이콘을 누르면 작업창을 연다 (페이지를 옮기지 않는다)
   2) 이미 열어 둔 새 기사쓰기 탭에 작업창의 초안을 넘긴다

   판단은 전부 작업창(panel.js)이 한다. 여기는 문을 여닫기만 한다.
   ══════════════════════════════════════════════════════════════ */

importScripts("shared/config.js", "shared/write-page.js", "helper/bg-app.js", "helper/bg-web.js"); // helper/bg-web.js — 웹 도우미 일감 (2026-11-04) · helper/bg-app.js — 공실마케팅 앱 일감 (2026-11-11 앱용 도우미 합침)

/* ── 작업창을 아이콘 클릭으로 연다 ──
   tabId 를 주지 않고 전역으로 설정한다.
   탭별로 설정하면 탭을 옮길 때 작업창이 닫힌다. */
chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((e) => console.error("[공실뉴스] 작업창 설정 실패:", e));
});

/* 서비스워커가 잠들었다 깨어난 경우에도 한 번 더 걸어 둔다 */
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch(() => {});

/* ── AI 답 [복사] → 기다리는 공실뉴스 화면으로 (2026-11-23 사장님: "AI 에서 복사하기만 클릭하면 자동으로") ──
   공실뉴스 화면이 GS_AI_WAIT 로 "기다리는 중"을 알린 탭에만 보낸다 (30분 지나면 잊는다). 잠들었다 깨도 남게 storage.session */
const AI_WAIT_KEY = "gsAiWait";
/* ── 유튜브 장면 캡쳐 (2026-12-17 사장님: 내 자료 › 캡쳐) ──
   helper/yt-capture.js 가 보낸 장면을 ① 앱이 켜져 있으면 앱 창구(/gs-helper/capture)에 → PC 07 녹화파일\화면캡쳐
   ② 웹 동영상studio 가 가져가도록 여기 모아 둔다 (최근 40장, 웹이 가져가면 지운다) */
const YT_CAP_KEY = "gsYtCaps";
/* 앱이 꺼져 있을 때 — 열려 있는 공실뉴스 화면에 "받아 가세요" 알림 → 그 화면이 웹 저장 폴더(공실뉴스\07 녹화파일)에 저장
   (2026-12-17 사장님: "녹화하면 공실뉴스 화면녹화로 가도록") */
async function ytInboxPing() {
  const tabs = await chrome.tabs.query({ url: ["https://gongsilnews.com/*", "https://www.gongsilnews.com/*", "http://localhost/*"] }).catch(() => []);
  for (const t of tabs) chrome.tabs.sendMessage(t.id, { type: "GS_YT_INBOX" }).catch(() => {});
}
async function ytCapture(msg) {
  let app = false;
  try { const j = self.gsApp ? await self.gsApp.call("/gs-helper/capture", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dataUrl: msg.dataUrl, meta: msg.meta }) }) : null; app = Boolean(j && j.ok); } catch (_) {}
  const o = await chrome.storage.local.get(YT_CAP_KEY).catch(() => ({}));
  const list = ((o && o[YT_CAP_KEY]) || []).concat([{ dataUrl: msg.dataUrl, meta: msg.meta, at: Date.now(), app }]).slice(-40);
  await chrome.storage.local.set({ [YT_CAP_KEY]: list }).catch(() => {});
  if (!app) ytInboxPing();
  return { ok: true, app };
}
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === "GS_YT_CAPTURE" && typeof msg.dataUrl === "string" && msg.dataUrl.startsWith("data:image/")) {
    planOk().then((ok) => (ok ? ytCapture(msg) : { ok: false, locked: true })).then(sendResponse, () => sendResponse({ ok: false }));
    return true;
  }
  // 웹 동영상studio 가 모아 둔 장면을 가져간다 — 공실뉴스 주소 탭에서만
  if (msg && msg.type === "GS_YT_TAKE") {
    const from = String((sender && (sender.url || (sender.tab && sender.tab.url))) || "");
    if (!/^https?:\/\/((www\.)?gongsilnews\.com|localhost)(:\d+)?\//.test(from)) { sendResponse({ items: [] }); return false; }
    chrome.storage.local.get(YT_CAP_KEY).then(async (o) => {
      const items = (o && o[YT_CAP_KEY]) || [];
      await chrome.storage.local.remove(YT_CAP_KEY);
      sendResponse({ items });
    }, () => sendResponse({ items: [] }));
    return true;
  }
  return false;
});

/* ── 유튜브 녹화 (2026-12-17 사장님: "유튜브 녹화도 되게 해줘" · 공개된 예고편만) ──
   helper/yt-capture.js 가 녹화본을 4MB 조각(GS_YT_REC_PART)으로 보낸다 → 이 확장의 IndexedDB 에 모았다가
   마지막 조각이 오면 ① 앱 창구(/gs-helper/record)에 통째로 → 07 녹화파일\화면녹화 (그러면 여기서 지움)
   ② 앱이 꺼져 있으면 남겨 두고 웹 동영상studio 가 조각으로 가져간다 (최근 5개) */
const REC_DB = "gsYtRec";
function recDb() {
  return new Promise((ok, no) => {
    const q = indexedDB.open(REC_DB, 1);
    q.onupgradeneeded = () => { q.result.createObjectStore("parts"); q.result.createObjectStore("recs", { keyPath: "id" }); };
    q.onsuccess = () => ok(q.result);
    q.onerror = () => no(q.error);
  });
}
async function recTx(store, mode, fn) {
  const db = await recDb();
  return new Promise((ok, no) => {
    const t = db.transaction(store, mode);
    const r = fn(t.objectStore(store));
    t.oncomplete = () => { db.close(); ok(r && "result" in r ? r.result : undefined); };
    t.onerror = () => { db.close(); no(t.error); };
  });
}
const fromB64 = (s) => { const b = atob(s); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
async function recDrop(id, n) {
  await recTx("parts", "readwrite", (st) => { for (let i = 0; i < n; i++) st.delete(`${id}:${i}`); });
  await recTx("recs", "readwrite", (st) => st.delete(id));
}
async function ytRecPart(m) {
  await recTx("parts", "readwrite", (st) => st.put(fromB64(m.b64), `${m.id}:${m.i}`));
  if (m.i !== m.n - 1) return { ok: true };
  const parts = [];
  for (let i = 0; i < m.n; i++) parts.push(await recTx("parts", "readonly", (st) => st.get(`${m.id}:${i}`)));
  const meta = m.meta || {};
  const blob = new Blob(parts, { type: meta.mime || "video/webm" });
  let app = false;
  try {
    const ext = /mp4/.test(meta.mime || "") ? "mp4" : "webm";
    const j = self.gsApp ? await self.gsApp.call(`/gs-helper/record?ext=${ext}&meta=${encodeURIComponent(JSON.stringify(meta))}`, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: blob }) : null;
    app = Boolean(j && j.ok);
  } catch (_) {}
  if (app) { await recDrop(m.id, m.n); return { ok: true, app }; }
  await recTx("recs", "readwrite", (st) => st.put({ id: m.id, n: m.n, meta, size: blob.size, at: Date.now() }));
  const all = (await recTx("recs", "readonly", (st) => st.getAll())) || [];
  all.sort((x, y) => y.at - x.at);
  for (const old of all.slice(5)) await recDrop(old.id, old.n);
  ytInboxPing();
  return { ok: true, app };
}
// 여러 공실뉴스 탭이 같은 녹화본을 두 번 받지 않게 — 내준 것은 2분 동안 다시 안 내준다
const recClaimed = new Map();
async function recClaim() {
  const now = Date.now();
  const items = ((await recTx("recs", "readonly", (st) => st.getAll())) || []).filter((r) => !(recClaimed.get(r.id) > now - 120000));
  items.forEach((r) => recClaimed.set(r.id, now));
  return { items };
}
/* 회원 등급 — 공실뉴스 화면(로그인)이 알려 준다. 유튜브 [캡쳐]·[녹화]는 공실뉴스부동산(유료)만 (2026-12-17 사장님)
   알려 준 지 30일이 지나면 다시 공실뉴스에 들어와야 한다 (기간이 끝난 회원이 계속 쓰지 않게) */
const PLAN_KEY = "gsPlan";
async function planOk() {
  const o = await chrome.storage.local.get(PLAN_KEY).catch(() => ({}));
  const p = o && o[PLAN_KEY];
  return Boolean(p && p.paid && Date.now() - (p.at || 0) < 30 * 864e5);
}
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === "GS_SET_PLAN") {
    if (fromSite(sender)) chrome.storage.local.set({ [PLAN_KEY]: { paid: msg.paid === true, at: Date.now() } }).catch(() => {});
    sendResponse({ ok: true });
    return false;
  }
  if (msg && msg.type === "GS_PLAN_OK") { planOk().then((ok) => sendResponse({ ok }), () => sendResponse({ ok: false })); return true; }
  return false;
});
function fromSite(sender) { return /^https?:\/\/((www\.)?gongsilnews\.com|localhost)(:\d+)?\//.test(String((sender && (sender.url || (sender.tab && sender.tab.url))) || "")); }
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg.type !== "string" || !msg.type.startsWith("GS_YT_REC_")) return false;
  const job = msg.type === "GS_YT_REC_PART" && typeof msg.b64 === "string" ? planOk().then((ok) => (ok ? ytRecPart(msg) : { ok: false, locked: true }))
    : !fromSite(sender) ? Promise.resolve(null)
    : msg.type === "GS_YT_REC_LIST" ? recClaim()
    : msg.type === "GS_YT_REC_GET" ? recTx("parts", "readonly", (st) => st.get(`${msg.id}:${msg.i}`)).then((u) => { if (!u) return null; let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return { b64: btoa(s) }; })
    : msg.type === "GS_YT_REC_DEL" ? recDrop(msg.id, Number(msg.n) || 0).then(() => ({ ok: true }))
    : Promise.resolve(null);
  job.then(sendResponse, () => sendResponse({ ok: false }));
  return true;
});

/* ── 앱이 연 AI 탭을 정한 자리 창으로 (2026-12-17 사장님: 원모니터는 앱 옆에 · 두 모니터는 다른 모니터에) ──
   ai-copy.js 가 주소의 #gs-dock 를 보고 GS_AI_DOCK 를 보낸다. 지난번 AI 창이 아직 있으면 그 창을 다시 쓴다 (창이 쌓이지 않게) */
const AI_DOCK_KEY = "gsAiDockWin";
async function aiDock(tab, m) {
  const bounds = { left: m.x, top: m.y, width: Math.max(480, m.w), height: Math.max(400, m.h) };
  const o = await chrome.storage.session.get(AI_DOCK_KEY).catch(() => ({}));
  const prevId = o && o[AI_DOCK_KEY];
  const mine = await chrome.windows.get(tab.windowId, { populate: true }).catch(() => null);
  if (prevId && prevId !== tab.windowId) {
    const prev = await chrome.windows.get(prevId, { populate: true }).catch(() => null);
    if (prev) {
      await chrome.tabs.move(tab.id, { windowId: prev.id, index: -1 });
      await chrome.tabs.update(tab.id, { active: true });
      for (const t of prev.tabs || []) if (t.id !== tab.id) chrome.tabs.remove(t.id).catch(() => {});
      await chrome.windows.update(prev.id, { state: "normal" }).catch(() => {});
      await chrome.windows.update(prev.id, { ...bounds, focused: true });
      return;
    }
  }
  if (mine && (mine.tabs || []).length === 1) { // 크롬이 꺼져 있다 새로 켜진 창 — 그 창을 옮긴다
    await chrome.windows.update(mine.id, { state: "normal" }).catch(() => {});
    await chrome.windows.update(mine.id, { ...bounds, focused: true });
    await chrome.storage.session.set({ [AI_DOCK_KEY]: mine.id });
    return;
  }
  const win = await chrome.windows.create({ tabId: tab.id, type: "popup", ...bounds, focused: true });
  await chrome.storage.session.set({ [AI_DOCK_KEY]: win.id });
}
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg.type === "GS_AI_DOCK" && sender.tab && sender.tab.id != null && [msg.x, msg.y, msg.w, msg.h].every(Number.isFinite)) {
    aiDock(sender.tab, msg).catch(() => {});
  }
});

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg.type === "GS_AI_WAIT" && sender.tab && sender.tab.id != null) {
    chrome.storage.session.get(AI_WAIT_KEY).then((o) => {
      const w = (o && o[AI_WAIT_KEY]) || {};
      if (msg.on) w[sender.tab.id] = Date.now(); else delete w[sender.tab.id];
      return chrome.storage.session.set({ [AI_WAIT_KEY]: w });
    }).catch(() => {});
  }
  if (msg.type === "GS_AI_COPIED" && typeof msg.text === "string") {
    chrome.storage.session.get(AI_WAIT_KEY).then((o) => {
      const w = (o && o[AI_WAIT_KEY]) || {};
      for (const [id, at] of Object.entries(w)) {
        if (Date.now() - at > 30 * 60 * 1000) continue;
        chrome.tabs.sendMessage(Number(id), { type: "GS_AI_COPIED", text: msg.text }).catch(() => {});
      }
    }).catch(() => {});
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  /* ── 기사쓰기 폼으로 넘기기 ── */
  if (msg.type === "GW_SEND_TO_GONGSIL") {
    let writeTab;

    chrome.tabs
      .query({ currentWindow: true })
      .then((tabs) => {
        writeTab = GWWritePage.selectWriteTab(tabs);
        if (!writeTab) {
          throw new Error("먼저 공실뉴스에 로그인하고 새 기사쓰기 화면을 열어 주세요.");
        }

        return chrome.tabs.update(writeTab.id, { active: true });
      })
      /* 확장을 다시 로드한 뒤 탭을 새로고침하지 않은 경우를 먼저 잡는다. */
      .then(() => chrome.tabs.sendMessage(writeTab.id, { type: "GW_PING_WRITE_PAGE" }))
      .then((reply) => {
        if (!reply?.ok) {
          throw new Error("선택한 화면이 새 기사쓰기 화면이 아닙니다.");
        }

        return chrome.storage.local.set({
          [GW.KEY.DRAFT]: {
            article: msg.article,
            media: msg.media || [],
            vacancyId: msg.vacancyId || null,
            saleKind: msg.saleKind || null,
            createdAt: Date.now(),
          },
        });
      })
      .then(() => chrome.tabs.sendMessage(writeTab.id, { type: "GW_APPLY_PENDING_DRAFT" }))
      .then((reply) => {
        if (!reply?.ok) {
          throw new Error(reply?.error || "기사쓰기 폼에 초안을 넣지 못했습니다.");
        }
        sendResponse({ ok: true, tabId: writeTab.id, stage: "applied" });
      })
      .catch(async (e) => {
        /* 실패한 초안이 나중에 뜻하지 않게 입력되지 않도록 전송함을 비운다. */
        await chrome.storage.local.remove(GW.KEY.DRAFT).catch(() => {});
        const disconnected = /Receiving end does not exist|Could not establish connection/i.test(e.message || "");
        sendResponse({
          ok: false,
          error: disconnected
            ? "기사쓰기 탭을 새로고침(F5)한 뒤 다시 눌러 주세요."
            : e.message,
        });
      });

    return true;
  }

  return false;
});
