/**
 * AI 매물보고서 → 파워포인트(.pptx) — 글자까지 고칠 수 있게 (2026-12-12 사장님: "자기 자료로 쓰게")
 *
 *  한 쪽 = 슬라이드 한 장 (A4 가로 1122×794px = 11.69×8.27in)
 *   ① 바닥: 글자·사진을 뺀 나머지(색 칸·선·아이콘·그라데이션·지도 등)를 그림 한 장으로 — 디자인이 깨지지 않게
 *   ② 사진: <img> 마다 따로 그림 개체 — 파워포인트에서 바꾸기·옮기기
 *   ③ 글자: 원래 자리·크기·색·굵기 그대로 글상자 — 파워포인트에서 고치기
 *  글꼴은 받는 PC 에 늘 있는 "맑은 고딕"으로 지정한다(화면 글꼴 Pretendard 는 없는 PC 가 많다).
 *  줄 바꿈은 화면에서 바뀐 곳 그대로 넣고(자동 줄바꿈 끔), 맑은 고딕이 더 넓은 만큼만 글자 크기를 줄여 화면 폭에 맞춘다.
 */
import PptxGenJS from 'pptxgenjs';

const PX = 96; // px → inch
const W = 1122;
const H = 794;
const FONT = '맑은 고딕';

type Run = { text: string; options: PptxGenJS.TextPropsOptions };

const toHex = (c: string): { hex: string; alpha: number } | null => {
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const [r, g, b, a = '1'] = m[1].split(/[\s,/]+/).filter(Boolean);
  const hex = [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(parseFloat(v)))).toString(16).padStart(2, '0')).join('');
  return { hex: hex.toUpperCase(), alpha: parseFloat(a) };
};

const isBlock = (el: Element) => {
  const d = getComputedStyle(el).display;
  return !(d === 'inline' || d === 'inline-block' || d === 'contents');
};

const blockOf = (el: Element, root: Element): Element => {
  let e: Element | null = el;
  while (e && e !== root && !isBlock(e)) e = e.parentElement;
  return e || root;
};

let measureCtx: CanvasRenderingContext2D | null = null;
/** 줄마다 맑은 고딕으로 그렸을 때 폭 → 화면 폭에 맞추는 배율 (0.75~1) */
const fitScale = (runs: Run[], lineW: number[]) => {
  measureCtx = measureCtx || document.createElement('canvas').getContext('2d');
  const ctx = measureCtx!;
  const widths: number[] = [0];
  runs.forEach((r, i) => {
    if (i > 0 && r.options.softBreakBefore) widths.push(0);
    const px = Number(r.options.fontSize) / 0.75;
    ctx.font = `${r.options.italic ? 'italic ' : ''}${r.options.bold ? 700 : 400} ${px}px "Malgun Gothic", "맑은 고딕", sans-serif`;
    const sp = r.options.charSpacing ? Number(r.options.charSpacing) / 0.75 : 0;
    widths[widths.length - 1] += ctx.measureText(r.text).width + sp * r.text.length;
  });
  let k = 1;
  widths.forEach((mw, i) => { const ow = lineW[i]; if (mw > 0 && ow > 0) k = Math.min(k, ow / mw); });
  return Math.max(0.75, Math.min(1, k));
};

/** 화면에서만 쓰는 것(단추·비운 줄·편집 표시)을 뺀다 — PDF·이미지와 같은 규칙 */
export const cleanForExport = (clone: HTMLElement) => {
  clone.querySelectorAll('.print\\:hidden').forEach((el) => el.remove());
  clone.querySelectorAll('[contentEditable]').forEach((el) => {
    el.removeAttribute('contentEditable');
    el.removeAttribute('suppressContentEditableWarning');
  });
};

type TextBox = { x: number; y: number; w: number; h: number; runs: Run[]; align: 'left' | 'center' | 'right'; lines: number; lineH: number };

/** 한 쪽에서 글상자 목록을 뽑는다 (자리는 쪽 왼쪽 위 기준 px) */
const collectText = (sec: HTMLElement): { boxes: TextBox[]; nodes: Text[] } => {
  const base = sec.getBoundingClientRect();
  const groups = new Map<Element, Text[]>();
  const walker = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = walker.currentNode as Text;
    if (!t.nodeValue?.trim()) continue;
    const p = t.parentElement;
    if (!p || p.closest('svg, style, script, [data-web-lock]')) continue;
    const cs = getComputedStyle(p);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const col = toHex(cs.webkitTextFillColor && cs.webkitTextFillColor !== cs.color ? cs.webkitTextFillColor : cs.color);
    if (!col || col.alpha < 0.05) continue; // 그라데이션 글자 등은 바닥 그림에 남긴다
    const b = blockOf(p, sec);
    if (!groups.has(b)) groups.set(b, []);
    groups.get(b)!.push(t);
  }

  const boxes: TextBox[] = [];
  const nodes: Text[] = [];
  groups.forEach((texts, block) => {
    const range = document.createRange();
    let L = Infinity, T = Infinity, R = -Infinity, B = -Infinity;
    const runs: Run[] = [];
    let lineTop: number | null = null; // 지금 줄의 윗선 — 화면에서 줄이 바뀐 곳을 그대로 옮긴다
    let lines = 1;
    let lineH = 0;
    const lineW: number[] = [0]; // 화면에서 줄마다 차지한 폭
    let lineL = Infinity, lineR = -Infinity;
    for (const t of texts) {
      const cs = getComputedStyle(t.parentElement!);
      const fs = parseFloat(cs.fontSize) || 14;
      const lh = parseFloat(cs.lineHeight);
      lineH = Math.max(lineH, Number.isFinite(lh) ? lh : fs * 1.4);
      const col = toHex(cs.webkitTextFillColor && cs.webkitTextFillColor !== cs.color ? cs.webkitTextFillColor : cs.color)!;
      const ls = parseFloat(cs.letterSpacing);
      const opts: PptxGenJS.TextPropsOptions = {
        fontFace: FONT,
        fontSize: Math.round(fs * 0.75 * 10) / 10,
        color: col.hex,
        bold: (parseInt(cs.fontWeight, 10) || 400) >= 600,
        italic: cs.fontStyle === 'italic',
        underline: cs.textDecorationLine.includes('underline') ? { style: 'sng' } : undefined,
        strike: cs.textDecorationLine.includes('line-through') ? 'sngStrike' : undefined,
        charSpacing: Number.isFinite(ls) && ls !== 0 ? Math.round(ls * 0.75 * 10) / 10 : undefined,
      };
      const raw = t.nodeValue || '';
      let seg = '';
      let segBreak = false;
      const flush = () => {
        if (seg) runs.push({ text: seg, options: { ...opts, ...(segBreak ? { softBreakBefore: true } : {}) } });
        seg = ''; segBreak = false;
      };
      for (let i = 0; i < raw.length; i++) {
        const ch = raw[i];
        if (/\s/.test(ch)) { if (!seg.endsWith(' ') && (seg || runs.length)) seg += ' '; continue; }
        range.setStart(t, i); range.setEnd(t, i + 1);
        const r = range.getClientRects()[0];
        if (r && r.width > 0) {
          if (lineTop !== null && r.top > lineTop + fs * 0.5) {
            // 화면에서 여기서 줄이 바뀌었다
            lineW[lineW.length - 1] = lineR - lineL; lineW.push(0); lineL = Infinity; lineR = -Infinity;
            seg = seg.replace(/ $/, '');
            if (!seg && runs.length) runs[runs.length - 1].text = runs[runs.length - 1].text.replace(/ $/, '');
            flush();
            segBreak = true;
            lines++;
          }
          if (lineTop === null || r.top > lineTop + fs * 0.5) lineTop = r.top;
          L = Math.min(L, r.left); T = Math.min(T, r.top); R = Math.max(R, r.right); B = Math.max(B, r.bottom);
          lineL = Math.min(lineL, r.left); lineR = Math.max(lineR, r.right);
        }
        seg += ch;
      }
      flush();
    }
    if (!runs.length || !Number.isFinite(L)) return;
    lineW[lineW.length - 1] = lineR - lineL;
    runs[0].text = runs[0].text.replace(/^ /, '');
    const last = runs[runs.length - 1];
    last.text = last.text.replace(/ $/, '');

    const bs = getComputedStyle(block);
    const al = bs.textAlign;
    const align: TextBox['align'] = al === 'center' ? 'center' : al === 'right' || al === 'end' ? 'right' : 'left';
    // 맑은 고딕은 화면 글꼴보다 넓다 — 줄마다 맑은 고딕 폭을 재서 화면 폭을 넘는 만큼 글자를 줄인다 (줄은 화면 그대로)
    const k = fitScale(runs, lineW);
    if (k < 1) runs.forEach((r) => {
      r.options.fontSize = Math.round(Number(r.options.fontSize) * k * 10) / 10;
      if (r.options.charSpacing) r.options.charSpacing = Math.round(Number(r.options.charSpacing) * k * 10) / 10;
    });
    let x = L - base.left, w = R - L;
    const extra = 6; // 반올림 여유
    if (align === 'center') x -= extra / 2;
    else if (align === 'right') x -= extra;
    w += extra;
    boxes.push({ x, y: T - base.top, w, h: B - T, runs, align, lines, lineH });
    nodes.push(...texts);
  });
  return { boxes, nodes };
};

/** 사진(img) 자리 — 둘러싼 칸이 잘라 내는 만큼만 */
const collectImages = (sec: HTMLElement) => {
  const base = sec.getBoundingClientRect();
  const out: { el: HTMLImageElement; x: number; y: number; w: number; h: number }[] = [];
  sec.querySelectorAll('img').forEach((img) => {
    const cs = getComputedStyle(img);
    if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) < 0.05) return;
    let r = img.getBoundingClientRect();
    let L = r.left, T = r.top, R = r.right, B = r.bottom;
    for (let p = img.parentElement; p && p !== sec.parentElement; p = p.parentElement) {
      const ps = getComputedStyle(p);
      if (ps.overflow !== 'visible' || ps.overflowX !== 'visible' || ps.overflowY !== 'visible') {
        const pr = p.getBoundingClientRect();
        L = Math.max(L, pr.left); T = Math.max(T, pr.top); R = Math.min(R, pr.right); B = Math.min(B, pr.bottom);
      }
    }
    L = Math.max(L, base.left); T = Math.max(T, base.top); R = Math.min(R, base.right); B = Math.min(B, base.bottom);
    if (R - L < 24 || B - T < 24) return; // 작은 아이콘은 바닥 그림에 둔다
    out.push({ el: img, x: L - base.left, y: T - base.top, w: R - L, h: B - T });
  });
  return out;
};

const crop = (cv: HTMLCanvasElement, scale: number, x: number, y: number, w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * scale));
  c.height = Math.max(1, Math.round(h * scale));
  c.getContext('2d')!.drawImage(cv, Math.round(x * scale), Math.round(y * scale), c.width, c.height, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.92);
};

/**
 * sections: 화면 밖에 붙여 둔 복제본의 쪽들 (data-export-id), 웹에서 막힌 쪽은 이미 뺀 것
 * render: html2canvas 를 같은 설정으로 부르는 함수
 */
export async function buildPptx(
  sections: HTMLElement[],
  render: (sec: HTMLElement, scale: number) => Promise<HTMLCanvasElement>,
  meta: { title: string },
): Promise<Blob> {
  const pptx = new PptxGenJS();
  pptx.defineLayout({ name: 'A4L', width: W / PX, height: H / PX });
  pptx.layout = 'A4L';
  pptx.title = meta.title;
  pptx.company = '공실뉴스';

  const SCALE = 2;
  for (const sec of sections) {
    sec.style.display = 'flex';
    const { boxes, nodes } = collectText(sec);
    const imgs = collectImages(sec);

    // 글자만 감춘다 (자리·줄바꿈은 그대로 — 테두리·아이콘 색이 사라지지 않게 글 자체만 감싼다)
    const wraps: HTMLElement[] = [];
    nodes.forEach((t) => {
      const s = document.createElement('span');
      s.style.visibility = 'hidden';
      t.replaceWith(s);
      s.appendChild(t);
      wraps.push(s);
    });

    // ① 사진을 잘라 낼 판 (글자 없음, 사진 있음)
    const withPhotos = imgs.length ? await render(sec, SCALE) : null;
    // ② 바닥 판 (글자·사진 없음)
    imgs.forEach((i) => { i.el.style.visibility = 'hidden'; });
    const bg = await render(sec, SCALE);

    const slide = pptx.addSlide();
    slide.background = { color: 'FFFFFF' };
    slide.addImage({ data: bg.toDataURL('image/jpeg', 0.92), x: 0, y: 0, w: W / PX, h: H / PX });
    if (withPhotos) {
      for (const i of imgs) {
        slide.addImage({ data: crop(withPhotos, SCALE, i.x, i.y, i.w, i.h), x: i.x / PX, y: i.y / PX, w: i.w / PX, h: i.h / PX, altText: i.el.alt || '사진' });
      }
    }
    for (const b of boxes) {
      const fsMax = Math.max(...b.runs.map((r) => Number(r.options.fontSize) || 10));
      // 화면 글자 상자(T~B)는 글자 높이 기준 — 여러 줄이면 줄 높이 기준으로 위를 맞춘다
      const lead = b.lines > 1 ? Math.max(0, (b.lineH - fsMax / 0.75) / 2) : 0;
      slide.addText(b.runs, {
        x: b.x / PX, y: (b.y - lead) / PX, w: b.w / PX, h: Math.max(b.h + lead * 2, fsMax / 0.75) / PX,
        margin: 0, align: b.align, valign: 'top', wrap: false, paraSpaceBefore: 0, paraSpaceAfter: 0,
        // 줄 간격도 화면과 같게 (여러 줄일 때)
        lineSpacing: b.lines > 1 ? Math.round(b.lineH * 0.75 * 10) / 10 : undefined,
      });
    }

    // 다음 쪽을 위해 되돌린다
    imgs.forEach((i) => { i.el.style.visibility = ''; });
    wraps.forEach((s) => { const t = s.firstChild; if (t) s.replaceWith(t); });
  }
  return (await pptx.write({ outputType: 'blob' })) as Blob;
}
