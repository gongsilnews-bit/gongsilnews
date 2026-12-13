// 기사쓰기 본문 편집 — 글자 모양 3단계·색·링크 (PC 기사쓰기 NewsWriteForm 과 같은 규칙)
// 2026-12-13 사장님: "모바일에서 기사 쓰기 할 때 우리 PC와 같이" — 모바일 웹(앱도 이 화면을 띄움)이 이 파일을 쓴다

// 글자 모양 3단계 — 작게 15 · 본문 18 · 소제목 21 (em 이라 독자가 글자 크기를 바꾸면 같이 커진다)
export const SMALL_TEXT_STYLE = "font-size: 0.833em; color: #6b7280;";
export const HEADING_STYLE = "font-size: 1.167em; font-weight: 700; line-height: 1.5; margin: 28px 0 12px; color: #111827;";
// 글자색·배경색은 정해진 색만
export const FORE_COLORS = [{ label: "기본", value: "#333333" }, { label: "남색", value: "#1e3a6e" }, { label: "빨강", value: "#d93025" }];
export const BACK_COLORS = [{ label: "없음", value: "transparent" }, { label: "노랑", value: "#fff3a3" }, { label: "하늘", value: "#e0ecff" }];

export type TextKind = "small" | "body" | "heading";
export type Fmt = { size: TextKind | null; bold: boolean; italic: boolean; underline: boolean; strike: boolean };
export const EMPTY_FMT: Fmt = { size: null, bold: false, italic: false, underline: false, strike: false };

/** 공실뉴스 바깥 주소인가 (바깥 = 새 탭 + nofollow) */
export const isExternalUrl = (url: string) => {
  try { const h = new URL(url, "https://www.gongsilnews.com").hostname; return !/(^|\.)gongsilnews\.com$/i.test(h) && h !== "localhost"; } catch { return false; }
};

/** 지금 커서·선택한 글자의 모양 — 도구 막대 단추에 불 켜기용 */
export function readFmt(ed: HTMLElement | null): Fmt | null {
  const sel = window.getSelection();
  if (!ed || !sel || sel.rangeCount === 0 || !ed.contains(sel.anchorNode)) return null;
  const sizeAt = (n: Node | null): TextKind => {
    let el = (n && n.nodeType === 1 ? n : n?.parentNode) as HTMLElement | null;
    let small = false;
    while (el && el !== ed) {
      if (el.tagName === "H3") return "heading";
      if (el.style && el.style.fontSize === "0.833em") small = true;
      el = el.parentElement;
    }
    return small ? "small" : "body";
  };
  const a = sizeAt(sel.anchorNode), b = sizeAt(sel.focusNode);
  const q = (c: string) => { try { return document.queryCommandState(c); } catch { return false; } };
  return { size: a === b ? a : null, bold: a !== "heading" && q("bold"), italic: q("italic"), underline: q("underline"), strike: q("strikeThrough") };
}

/** 작게 · 본문 · 소제목 */
export function applyTextStyle(ed: HTMLElement | null, kind: TextKind) {
  if (!ed) return;
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || !ed.contains(sel.getRangeAt(0).commonAncestorContainer)) { ed.focus(); return; }
  const blockOf = (n: Node | null): HTMLElement | null => {
    let el = (n && n.nodeType === 1 ? n : n?.parentNode) as HTMLElement | null;
    while (el && el !== ed) {
      if (/^(H[1-6]|P|DIV|LI|BLOCKQUOTE)$/.test(el.tagName) && !el.classList.contains("inserted-photo") && !el.classList.contains("inserted-video")) return el;
      el = el.parentElement;
    }
    return null;
  };
  const curBlock = blockOf(sel.anchorNode);
  document.execCommand("styleWithCSS", false, "false");

  if (kind === "heading") {
    // 소제목 = 줄 전체. 이미 소제목이면 본문으로 되돌린다
    if (curBlock && curBlock.tagName === "H3") {
      document.execCommand("formatBlock", false, "div");
    } else {
      document.execCommand("formatBlock", false, "h3");
      ed.querySelectorAll("h3").forEach(h => {
        (h as HTMLElement).setAttribute("style", HEADING_STYLE);
        h.querySelectorAll("span, font").forEach(x => { (x as HTMLElement).style.fontSize = ""; (x as HTMLElement).removeAttribute("size"); });
      });
    }
  } else {
    // 커서만 있으면 그 줄 전체에
    if (sel.isCollapsed) {
      const r = document.createRange();
      if (curBlock) r.selectNodeContents(curBlock); else r.selectNodeContents(ed);
      sel.removeAllRanges(); sel.addRange(r);
    }
    const headingsToBody = kind === "body" ? Array.from(ed.querySelectorAll("h3")).filter(h => sel.containsNode(h, true)) : [];
    // [본문] = 모두 깨끗한 본문으로 (굵게·색까지)
    if (kind === "body") document.execCommand("removeFormat", false);
    document.execCommand("fontSize", false, "7");
    ed.querySelectorAll('font[size="7"]').forEach((node) => {
      const font = node as HTMLElement;
      font.querySelectorAll("span, font").forEach((inner) => {
        const el = inner as HTMLElement;
        el.style.fontSize = "";
        el.removeAttribute("size");
        if (kind === "small" || el.getAttribute("data-gs-small")) { el.style.color = ""; el.removeAttribute("data-gs-small"); }
      });
      if (kind === "small") {
        const span = document.createElement("span");
        span.setAttribute("style", SMALL_TEXT_STYLE);
        while (font.firstChild) span.appendChild(font.firstChild);
        font.replaceWith(span);
      } else {
        const frag = document.createDocumentFragment();
        while (font.firstChild) frag.appendChild(font.firstChild);
        font.replaceWith(frag);
      }
    });
    if (kind === "body") {
      ed.querySelectorAll("span").forEach(sp => {
        const el = sp as HTMLElement;
        if (el.style.fontSize === "0.833em" && sel.containsNode(el, true)) {
          const frag = document.createDocumentFragment();
          while (el.firstChild) frag.appendChild(el.firstChild);
          el.replaceWith(frag);
        }
      });
    }
    headingsToBody.forEach(h => {
      const d = document.createElement("div");
      while (h.firstChild) d.appendChild(h.firstChild);
      h.replaceWith(d);
    });
  }
  ed.focus();
}

export function applyColor(cmd: "foreColor" | "hiliteColor", value: string) {
  document.execCommand("styleWithCSS", false, "false");
  document.execCommand(cmd, false, value);
}

/** 지금 선택 범위 (링크 칸을 여는 동안 기억) */
export function grabRange(ed: HTMLElement | null): Range | null {
  const sel = window.getSelection();
  return ed && sel && sel.rangeCount && ed.contains(sel.getRangeAt(0).commonAncestorContainer) ? sel.getRangeAt(0).cloneRange() : null;
}

export function insertLink(ed: HTMLElement | null, range: Range | null, rawUrl: string) {
  let url = rawUrl.trim();
  if (!ed || !url || url === "https://") return;
  if (!/^(https?:\/\/|\/|mailto:|tel:)/i.test(url)) url = "https://" + url;
  const sel = window.getSelection();
  ed.focus();
  if (range && ed.contains(range.commonAncestorContainer)) { sel?.removeAllRanges(); sel?.addRange(range); }
  if (!sel || sel.rangeCount === 0 || !ed.contains(sel.getRangeAt(0).commonAncestorContainer)) return;
  if (sel.isCollapsed) document.execCommand("insertHTML", false, `<a href="${url.replace(/"/g, "&quot;")}">${url.replace(/</g, "&lt;")}</a>`);
  else document.execCommand("createLink", false, url);
  ed.querySelectorAll("a[href]").forEach(n => {
    const a = n as HTMLAnchorElement;
    if (a.getAttribute("href") !== url) return;
    if (isExternalUrl(url)) { a.setAttribute("target", "_blank"); a.setAttribute("rel", "nofollow noopener noreferrer"); }
    else { a.removeAttribute("target"); a.removeAttribute("rel"); }
  });
}

export function removeLinkAt(ed: HTMLElement | null, range: Range | null) {
  if (!ed) return;
  const sel = window.getSelection();
  ed.focus();
  if (range) { sel?.removeAllRanges(); sel?.addRange(range); }
  const a = sel?.anchorNode?.parentElement?.closest?.("a");
  if (a && ed.contains(a)) { const r = document.createRange(); r.selectNodeContents(a); sel?.removeAllRanges(); sel?.addRange(r); }
  document.execCommand("unlink", false);
}

/** 본문에 넣는 영상 HTML — PC insertVideoAtCursor 와 같은 모양 (유튜브·쇼츠·인스타 릴스·틱톡) */
export function videoBlockHtml(pv: { platform: string; embed: string; vertical: boolean }, isShortsIn: boolean, caption: string) {
  const isShorts = isShortsIn || pv.vertical;
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const wrapCss = pv.platform === "instagram"
    ? "position: relative; width: 340px; max-width: 100%; height: 680px; margin: 0 auto;"
    : isShorts
    ? "position: relative; width: 315px; max-width: 100%; height: 560px; margin: 0 auto;"
    : "position: relative; padding-bottom: 56.25%; height: 0; overflow: hidden; max-width: 100%;";
  const frameCss = isShorts || pv.platform === "instagram"
    ? "width: 100%; height: 100%; border: none; border-radius: 8px;"
    : "position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: none; border-radius: 8px;";
  return `<div class="inserted-video" contenteditable="false" style="margin: 16px 0; text-align: center;">` +
    `<button type="button" class="editor-media-delete" contenteditable="false" title="영상 삭제">✕</button>` +
    `<div style="${wrapCss}"><iframe src="${pv.embed}"${pv.platform === "instagram" ? ' scrolling="no"' : ""} allowfullscreen="true" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" style="${frameCss}"></iframe></div>` +
    (caption ? `<p class="video-caption" style="font-size: 13px; color: #6b7280; margin: 8px 0 0 0; text-align: center; line-height: 1.5;">${esc(caption)}</p>` : "") +
    `</div>`;
}
