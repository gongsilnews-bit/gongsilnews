import { isSiteOwner, portalDetailUrl } from "./siteOwner";

/**
 * 매물 상세를 PC 에서 새 창 대신 화면 가운데 팝업으로 (2026-12-01 사장님: "가운데 뜨고 뒤는 살짝 배경으로, 새 창 말고 팝업 같이")
 *  홈페이지 상세(/gongsil/detail/{id})를 가운데 상자 안에 띄우고 뒤는 어둡게. 바깥 누르기·Esc·상세 안 ✕ 로 닫힘
 *  상세 화면 안의 ✕ 는 "gs-detail-close" 신호를 보내 이 팝업을 닫는다 (GongsilStandaloneDetail handleClose)
 *  양옆 ‹ › 와 키보드 ← → 로 보던 목록의 앞뒤 매물 (2026-12-01 사장님: "앞 뒤로 볼 수 있게")
 *  휴대폰은 부르는 쪽에서 지금처럼 같은 화면으로 연다
 */
export function openDetailModal(url: string, nav?: { urls: string[]; index: number }) {
  if (typeof document === "undefined") return;
  document.getElementById("gs-detail-modal")?.remove();
  const prevOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";

  const urls = nav && nav.urls.length > 1 ? nav.urls : null;
  let idx = urls ? Math.max(0, Math.min(urls.length - 1, nav!.index)) : 0;

  const wrap = document.createElement("div");
  wrap.id = "gs-detail-modal";
  wrap.style.cssText = "position:fixed;inset:0;z-index:10000;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;gap:18px;padding:24px;animation:gsDmFade .15s ease";
  const box = document.createElement("div");
  box.style.cssText = "position:relative;width:min(640px,100%);height:min(900px,calc(100vh - 48px));background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.35);flex-shrink:1";
  const frame = document.createElement("iframe");
  frame.src = url;
  frame.title = "매물 상세";
  frame.style.cssText = "width:100%;height:100%;border:0;display:block;background:#fff";
  const style = document.createElement("style");
  style.textContent = "@keyframes gsDmFade{from{opacity:0}to{opacity:1}}.gs-dm-arrow{flex-shrink:0;width:52px;height:52px;border-radius:999px;border:0;background:#fff;color:#111;font-size:30px;line-height:1;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;padding:0 0 4px}.gs-dm-arrow:disabled{opacity:.35;cursor:default}.gs-dm-arrow:not(:disabled):hover{transform:scale(1.06)}.gs-dm-count{position:absolute;left:50%;bottom:-34px;transform:translateX(-50%);color:#fff;font-size:13.5px;font-weight:800;font-family:inherit}";

  const mkArrow = (label: string, ch: string) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "gs-dm-arrow";
    b.setAttribute("aria-label", label);
    b.textContent = ch;
    return b;
  };
  const prev = urls ? mkArrow("이전 매물", "‹") : null;
  const next = urls ? mkArrow("다음 매물", "›") : null;
  const count = urls ? document.createElement("div") : null;
  if (count) count.className = "gs-dm-count";

  const show = () => {
    if (!urls) return;
    frame.src = urls[idx];
    if (prev) prev.disabled = idx <= 0;
    if (next) next.disabled = idx >= urls.length - 1;
    if (count) count.textContent = `${idx + 1} / ${urls.length}`;
  };
  const go = (d: number) => { if (!urls) return; const n = idx + d; if (n < 0 || n >= urls.length) return; idx = n; show(); };

  const close = () => {
    wrap.remove();
    document.body.style.overflow = prevOverflow;
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("message", onMsg);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") close();
    else if (e.key === "ArrowLeft") go(-1);
    else if (e.key === "ArrowRight") go(1);
  };
  // 상세는 같은 주소이거나(방문자) 공실뉴스 주소(홈페이지 주인) — 우리 주소에서 온 신호만
  const onMsg = (e: MessageEvent) => { if (e.data && e.data.type === "gs-detail-close" && (e.origin === window.location.origin || /^https?:\/\/([a-z0-9-]+\.)?gongsilnews\.com$|^http:\/\/localhost(:\d+)?$/i.test(e.origin))) close(); };
  wrap.addEventListener("click", (e) => { if (e.target === wrap) close(); });
  prev?.addEventListener("click", (e) => { e.stopPropagation(); go(-1); });
  next?.addEventListener("click", (e) => { e.stopPropagation(); go(1); });
  // iframe 안을 누르면 키보드가 iframe 으로 가서 ← → 가 안 먹는다 — 상자 밖 화살표 단추로도 넘긴다
  window.addEventListener("keydown", onKey);
  window.addEventListener("message", onMsg);

  box.appendChild(frame);
  if (count) box.style.overflow = "visible", frame.style.borderRadius = "14px", box.appendChild(count);
  wrap.appendChild(style);
  if (prev) wrap.appendChild(prev);
  wrap.appendChild(box);
  if (next) wrap.appendChild(next);
  document.body.appendChild(wrap);
  if (urls) { if (prev) prev.disabled = idx <= 0; if (next) next.disabled = idx >= urls.length - 1; if (count) count.textContent = `${idx + 1} / ${urls.length}`; }
}

/**
 * 매물 상세를 새 창으로 (2026-12-01 사장님: "그냥 새창뜨기 해줘, 여러 개 띄워 놓고 비교할 수 있게")
 *  매물마다 다른 창 — 같은 매물을 다시 누르면 그 창이 앞으로. 새 창은 조금씩 옆으로 비켜 열어 겹쳐도 보이게
 */
let opened = 0;
export function openDetailWindow(url: string, id: string | number) {
  if (typeof window === "undefined") return;
  // 홈페이지 주인이면 공실뉴스 상세로 (2026-12-09 사장님)
  if (isSiteOwner() && url.includes("/gongsil/detail/")) url = portalDetailUrl(id);
  // 나란히 놓고 비교하게 — 화면 폭에 들어가는 만큼 옆으로 줄 세우고(오른쪽부터), 다 차면 처음 자리로 조금 내려서
  const sw = window.screen.availWidth, sh = window.screen.availHeight;
  const w = Math.min(620, sw - 20), h = Math.min(880, sh - 60);
  const cols = Math.max(1, Math.floor((sw - 20) / (w + 8)));
  const n = opened++;
  const col = n % cols, round = Math.floor(n / cols) % 4;
  const left = Math.max(0, sw - (col + 1) * (w + 8));
  const top = 30 + round * 30;
  const win = window.open(url, `gongsil_popup_${id}`, `width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes`);
  win?.focus();
}
