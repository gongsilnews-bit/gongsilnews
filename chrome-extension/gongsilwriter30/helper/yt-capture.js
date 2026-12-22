/* 유튜브 장면 캡쳐 (2026-12-17 사장님: "캡쳐 버튼이 생겨서 내 자료의 캡쳐에 나올 수 있게")
   재생바 오른쪽 단추 줄 맨 앞에 [캡쳐] 단추 — 누르면 지금 장면을 원본 화질로 찍어 백그라운드에 보낸다.
   백그라운드가 공실뉴스 스튜디오 앱(PC 07 녹화파일\화면캡쳐)과 웹(동영상studio를 열면)에 넘긴다.
   사진마다 출처(채널·영상 주소·시각)를 붙인다. 재생바·광고·자막 같은 화면 장식은 찍히지 않는다 (영상 그림만)
   [녹화] (2026-12-17 사장님: "유튜브 녹화도 되게 해줘" · 공개된 예고편(트레일러)만 쓸 것) — 캡쳐 옆 단추.
   영상 그림+소리를 그대로 담는다(video.captureStream, 공유 창 없음). 멈춤·광고 동안은 건너뛴다. 최대 10분.
   끝나면 조각으로 나눠 백그라운드에 보낸다 → 앱이 켜져 있으면 07 녹화파일\화면녹화, 아니면 웹 동영상studio 내 자료 › 녹화 */
(() => {
  if (window.__gsYtCap) return;
  // [녹화] 단추는 웹스토어판에서 끔 (2026-12-22 사장님) — 웹스토어는 스트리밍 영상 내려받기·녹화 확장을 금지한다. [캡쳐]만 둔다.
  const REC_ON = false;
  window.__gsYtCap = true;

  const ICON = '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none"><path d="M4 8.5h3l1.6-2.2h6.8L17 8.5h3v10H4z" transform="translate(0 -1)"/><circle cx="12" cy="12.5" r="3.4"/></svg>';

  const toast = (msg, bad) => {
    const host = document.querySelector("#movie_player") || document.body;
    let t = host.querySelector(".gs-ytcap-toast");
    if (!t) {
      t = document.createElement("div");
      t.className = "gs-ytcap-toast";
      Object.assign(t.style, { position: "absolute", top: "16px", left: "50%", transform: "translateX(-50%)", zIndex: 99, padding: "8px 14px", borderRadius: "8px", font: "600 14px/1.4 'Malgun Gothic',sans-serif", color: "#fff", pointerEvents: "none", transition: "opacity .3s" });
      host.appendChild(t);
    }
    t.textContent = msg;
    t.style.background = bad ? "rgba(185,28,28,.92)" : "rgba(15,23,42,.88)";
    t.style.opacity = "1";
    clearTimeout(t._h);
    t._h = setTimeout(() => { t.style.opacity = "0"; }, 2600);
  };

  const text = (sel) => { const el = document.querySelector(sel); return el ? String(el.textContent || "").trim() : ""; };
  const mmss = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(x).padStart(2, "0")}`; };

  /* 공실뉴스부동산(유료) 회원만 — 백그라운드가 공실뉴스 로그인 때 받은 등급을 본다 (2026-12-17 사장님) */
  const LOCK_MSG = "공실뉴스부동산 회원 전용이에요. 공실뉴스(gongsilnews.com)에 로그인한 뒤 다시 눌러 주세요.";
  const planOk = () => new Promise((ok) => { try { chrome.runtime.sendMessage({ type: "GS_PLAN_OK" }, (r) => ok(!chrome.runtime.lastError && Boolean(r && r.ok))); } catch (_) { ok(false); } });

  /* 아직 한 번도 재생하지 않은 영상(0:00, 표지 그림만 보임)은 그림이 없다 — 잠깐 재생해 첫 장면을 받아 온다
     (2026-12-17 사장님: "영상이 아직 준비되지 않았다고 하네") */
  async function ready(v, keepPlaying) {
    if (v.videoWidth && v.readyState >= 2) return true;
    const was = v.paused;
    try { await v.play(); } catch (_) {}
    for (let i = 0; i < 50 && !(v.videoWidth && v.readyState >= 2 && !document.querySelector("#movie_player.ad-showing")); i++) await new Promise((r) => setTimeout(r, 100));
    if (was && !keepPlaying && !document.querySelector("#movie_player.ad-showing")) v.pause();
    return Boolean(v.videoWidth && v.readyState >= 2);
  }

  async function shoot() {
    const v = mainVideo();
    if (!v) return toast("영상을 찾지 못했어요.", true);
    if (!(await planOk())) return toast(LOCK_MSG, true);
    if (!(await ready(v, false))) return toast(document.querySelector("#movie_player.ad-showing") ? "광고가 끝난 뒤 눌러 주세요." : "영상을 불러오지 못했어요. 재생한 뒤 다시 눌러 주세요.", true);
    if (document.querySelector("#movie_player.ad-showing")) return toast("광고 중에는 찍지 않아요. 광고가 끝난 뒤 눌러 주세요.", true);
    let dataUrl = "";
    try {
      const c = document.createElement("canvas");
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
      dataUrl = c.toDataURL("image/jpeg", 0.92);
    } catch (_) {
      return toast("이 영상은 장면을 찍을 수 없어요.", true);
    }
    const id = new URLSearchParams(location.search).get("v") || "";
    const sec = Math.floor(v.currentTime || 0);
    const title = text("ytd-watch-metadata h1 yt-formatted-string") || document.title.replace(/ - YouTube$/, "");
    const channel = text("ytd-watch-metadata ytd-channel-name a") || text("#owner ytd-channel-name a") || "유튜브";
    const url = id ? `https://www.youtube.com/watch?v=${id}&t=${sec}s` : location.href;
    const meta = { title: title.slice(0, 120), channel: channel.slice(0, 60), url, time: mmss(sec), width: c0(v.videoWidth), height: c0(v.videoHeight) };
    try {
      chrome.runtime.sendMessage({ type: "GS_YT_CAPTURE", dataUrl, meta }, (r) => {
        if (chrome.runtime.lastError) return toast("도우미가 새로 고쳐졌어요. 이 화면을 새로고침(F5)한 뒤 다시 눌러 주세요.", true);
        toast(r && r.app ? `담았어요 · ${meta.time} — 공실뉴스\\07 녹화파일\\화면캡쳐` : `담았어요 · ${meta.time} — 열린 공실뉴스 화면이 07 녹화파일\\화면캡쳐에 저장해요`);
      });
    } catch (_) {
      toast("도우미가 새로 고쳐졌어요. 이 화면을 새로고침(F5)한 뒤 다시 눌러 주세요.", true);
    }
  }
  const c0 = (n) => Number(n) || 0;
  /* 본 영상 — 옆 목록에 마우스를 올리면 생기는 미리보기 영상도 같은 이름이라, 꼭 큰 재생기(#movie_player) 안의 것을 고른다 */
  const mainVideo = () => document.querySelector("#movie_player video.html5-main-video") || document.querySelector("#movie_player video");

  /* ── 녹화 ── */
  const REC_ICON = '<svg viewBox="0 0 24 24" width="100%" height="100%" style="pointer-events:none"><circle cx="12" cy="12" r="7.2" fill="none" stroke="#fff" stroke-width="1.8"/><circle cx="12" cy="12" r="3.6" fill="#ff3b30"/></svg>';
  const STOP_ICON = '<svg viewBox="0 0 24 24" width="100%" height="100%" style="pointer-events:none"><circle cx="12" cy="12" r="8" fill="#ff3b30"/><rect x="9" y="9" width="6" height="6" rx="1" fill="#fff"/></svg>';
  const MAX_SEC = 600;
  let rec = null; // { mr, parts, v, meta, sec, tick, vid, sending }
  const metaNow = (v) => {
    const id = new URLSearchParams(location.search).get("v") || "";
    const sec = Math.floor(v.currentTime || 0);
    return {
      title: (text("ytd-watch-metadata h1 yt-formatted-string") || document.title.replace(/ - YouTube$/, "")).slice(0, 120),
      channel: (text("ytd-watch-metadata ytd-channel-name a") || text("#owner ytd-channel-name a") || "유튜브").slice(0, 60),
      url: id ? `https://www.youtube.com/watch?v=${id}&t=${sec}s` : location.href, time: mmss(sec), vid: id,
    };
  };
  const badge = () => {
    const host = document.querySelector("#movie_player") || document.body;
    let t = host.querySelector(".gs-ytrec-badge");
    if (!t) {
      t = document.createElement("div");
      t.className = "gs-ytrec-badge";
      Object.assign(t.style, { position: "absolute", top: "14px", left: "14px", zIndex: 99, padding: "5px 11px", borderRadius: "999px", background: "rgba(185,28,28,.92)", color: "#fff", font: "700 13px/1.4 'Malgun Gothic',sans-serif", pointerEvents: "none" });
      host.appendChild(t);
    }
    return t;
  };
  const setBtns = () => document.querySelectorAll(".gs-ytrec-btn").forEach((b) => {
    b.innerHTML = `<span style="display:block;width:26px;height:26px">${rec ? STOP_ICON : REC_ICON}</span>`;
    b.title = rec ? "녹화 끝 (공실뉴스)" : "녹화 시작 (공실뉴스)";
  });
  const pickType = () => ['video/mp4;codecs="avc1.640028,mp4a.40.2"', "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || "";

  async function startRec() {
    const v = mainVideo();
    if (!v) return toast("영상을 찾지 못했어요.", true);
    if (!(await planOk())) return toast(LOCK_MSG, true);
    if (!(await ready(v, true))) return toast(document.querySelector("#movie_player.ad-showing") ? "광고가 끝난 뒤 눌러 주세요." : "영상을 불러오지 못했어요. 재생한 뒤 다시 눌러 주세요.", true);
    if (rec) return;
    if (document.querySelector("#movie_player.ad-showing")) return toast("광고가 끝난 뒤 눌러 주세요.", true);
    let stream;
    try { stream = v.captureStream(); } catch (_) { return toast("이 영상은 녹화할 수 없어요.", true); }
    const type = pickType();
    let mr;
    try { mr = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 4e6, audioBitsPerSecond: 160e3 }); } catch (_) { return toast("이 크롬에서는 녹화할 수 없어요.", true); }
    const r = { mr, parts: [], v, meta: metaNow(v), sec: 0, type: mr.mimeType || type || "video/webm" };
    rec = r;
    mr.ondataavailable = (e) => { if (e.data && e.data.size) r.parts.push(e.data); };
    mr.onstop = () => finish(r);
    mr.start(1000);
    if (v.paused) v.play().catch(() => mr.pause()); // 누르면 바로 재생하며 녹화
    // 멈춤·광고·다른 영상으로 넘어감을 0.5초마다 살핀다 — 녹화한 시간만 센다
    r.tick = setInterval(() => {
      const ad = Boolean(document.querySelector("#movie_player.ad-showing"));
      const vid = new URLSearchParams(location.search).get("v") || "";
      if (vid !== r.meta.vid) { toast("다른 영상으로 넘어가서 녹화를 마쳤어요."); return stopRec(); }
      const hold = v.paused || ad || v.ended;
      if (hold && mr.state === "recording") mr.pause();
      if (!hold && mr.state === "paused") mr.resume();
      if (mr.state === "recording") r.sec += 0.5;
      badge().textContent = `● 녹화 중 ${mmss(r.sec)}${hold ? (ad ? " · 광고 건너뜀" : " · 멈춤") : ""}`;
      if (r.sec >= MAX_SEC) { toast("10분이 되어 녹화를 마쳤어요."); stopRec(); }
    }, 500);
    setBtns();
    toast("녹화를 시작했어요. 한 번 더 누르면 끝나요.");
  }
  function stopRec() {
    const r = rec;
    if (!r) return;
    rec = null;
    clearInterval(r.tick);
    const b = document.querySelector(".gs-ytrec-badge");
    if (b) b.remove();
    try { if (r.mr.state !== "inactive") r.mr.stop(); else finish(r); } catch (_) { finish(r); }
    setBtns();
  }
  const send = (m) => new Promise((ok, no) => { try { chrome.runtime.sendMessage(m, (x) => (chrome.runtime.lastError ? no(chrome.runtime.lastError) : ok(x))); } catch (e) { no(e); } });
  const b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  async function finish(r) {
    if (r.done) return;
    r.done = true;
    if (r.sec < 1 || !r.parts.length) return toast("녹화된 부분이 없어요.", true);
    const blob = new Blob(r.parts, { type: r.type });
    const id = `r${Date.now()}`;
    const CH = 4 * 1024 * 1024, n = Math.ceil(blob.size / CH);
    const meta = { ...r.meta, seconds: Math.round(r.sec), mime: r.type.split(";")[0] };
    try {
      for (let i = 0; i < n; i++) {
        const u8 = new Uint8Array(await blob.slice(i * CH, (i + 1) * CH).arrayBuffer());
        toast(`녹화본 담는 중 ${Math.round(((i + 1) / n) * 100)}%`);
        const res = await send({ type: "GS_YT_REC_PART", id, i, n, b64: b64(u8), meta: i === n - 1 ? meta : null });
        if (!res || !res.ok) throw new Error("x");
        if (i === n - 1) toast(res.app ? `담았어요 · ${mmss(r.sec)} — 공실뉴스\\07 녹화파일\\화면녹화` : `담았어요 · ${mmss(r.sec)} — 열린 공실뉴스 화면이 07 녹화파일\\화면녹화에 저장해요`);
      }
    } catch (_) {
      toast("녹화본을 담지 못했어요. 도우미를 새로 고쳤다면 이 화면을 새로고침(F5)한 뒤 다시 해 주세요.", true);
    }
  }

  // 재생바 단추 줄에 넣기 — 유튜브는 화면을 바꿔 그리므로 계속 살핀다
  function mount() {
    const bar = document.querySelector("#movie_player .ytp-right-controls");
    if (!bar || bar.querySelector(".gs-ytcap-btn")) return;
    const b = document.createElement("button");
    b.className = "ytp-button gs-ytcap-btn";
    b.title = "장면 캡쳐 (공실뉴스)";
    b.setAttribute("aria-label", "장면 캡쳐 (공실뉴스)");
    Object.assign(b.style, { padding: "0 10px", display: "inline-flex", alignItems: "center", justifyContent: "center", verticalAlign: "top" });
    b.innerHTML = `<span style="display:block;width:26px;height:26px">${ICON}</span>`;
    b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); shoot(); });
    bar.insertBefore(b, bar.firstChild);
    if (!REC_ON) return;
    const rb = document.createElement("button");
    rb.className = "ytp-button gs-ytrec-btn";
    rb.setAttribute("aria-label", "녹화 (공실뉴스)");
    Object.assign(rb.style, { padding: "0 10px", display: "inline-flex", alignItems: "center", justifyContent: "center", verticalAlign: "top" });
    rb.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); if (rec) stopRec(); else startRec(); });
    b.after(rb);
    setBtns();
  }
  mount();
  let wait = 0; // 유튜브 화면은 자주 바뀐다 — 0.5초에 한 번만 살핀다
  new MutationObserver(() => { if (!wait) wait = setTimeout(() => { wait = 0; mount(); }, 500); }).observe(document.documentElement, { childList: true, subtree: true });
})();
