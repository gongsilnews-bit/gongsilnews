/* ─── 기사 에디터 공통 유틸리티 함수 ─── */

/**
 * WebP 포맷으로 클라이언트 측 이미지 무손실/고효율 압축 변환
 */
export const compressToWebP = (file: File, maxWidth = 1920, quality = 0.82): Promise<File> => {
  return new Promise((resolve) => {
    if (!file.type.startsWith('image/')) {
      resolve(file);
      return;
    }
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let w = img.width;
      let h = img.height;
      if (w > maxWidth) {
        h = Math.round((h * maxWidth) / w);
        w = maxWidth;
      }
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob((blob) => {
        if (!blob) {
          resolve(file);
          return;
        }
        const webpFile = new File([blob], file.name.replace(/\.[^.]+$/, '.webp'), { type: 'image/webp' });
        resolve(webpFile);
      }, 'image/webp', quality);
    };
    img.onerror = () => resolve(file);
    img.src = URL.createObjectURL(file);
  });
};

/**
 * 유튜브 URL에서 11자리 비디오 ID 추출
 */
export const extractYoutubeId = (url: string): string | null => {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{11})/,
    /youtube\.com\/(?:shorts|live)\/([\w-]{11})/, // 라이브 주소 youtube.com/live/… (2026-12-14)
    /youtube\.com\/watch\?(?:[^#]*&)?v=([\w-]{11})/, // watch?feature=…&v=… 처럼 v= 가 뒤에 있는 주소
  ];
  for (const p of patterns) {
    const m = url.match(p);
    if (m) return m[1];
  }
  return null;
};

/**
 * 유튜브 비디오 썸네일 URL 생성
 */
export const getYoutubeThumbnail = (videoId: string): string => {
  return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
};

/**
 * 영상 주소 읽기 — 유튜브 · 인스타그램 릴스 · 틱톡 (2026-12-13 사장님: 회원이 만든 릴스도 기사에)
 * 붙여 넣은 주소와 기사 본문 속 iframe 주소(embed) 모두 읽는다.
 * 인스타·틱톡은 원래 세로 영상(vertical). 썸네일은 자동으로 못 받는다 → 목록 사진은 사진 칸의 대표 사진.
 */
export type VideoPlatform = "youtube" | "instagram" | "tiktok";
export type ParsedVideo = { platform: VideoPlatform; id: string; embed: string; vertical: boolean };
export const VIDEO_PLATFORM_LABEL: Record<VideoPlatform, string> = { youtube: "유튜브", instagram: "인스타 릴스", tiktok: "틱톡" };
/** 유튜브 주소를 보통 모양으로 — 라이브·긴 주소도 저장할 땐 watch?v= / shorts/ 로 (다른 화면의 썸네일·재생이 알아보게) */
export const normalizeVideoUrl = (url: string): string => {
  const pv = parseVideoUrl(url);
  if (!pv || pv.platform !== "youtube") return url.trim();
  return pv.vertical ? `https://www.youtube.com/shorts/${pv.id}` : `https://www.youtube.com/watch?v=${pv.id}`;
};
export const parseVideoUrl = (url: string | null | undefined): ParsedVideo | null => {
  const u = String(url || "").trim();
  if (!u) return null;
  // 라이브(youtube.com/live/…)·v= 가 뒤에 있는 주소도 (2026-12-14 사장님: "유튜브 주소 안 들어간다")
  const yt = u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|youtube\.com\/live\/)([\w-]{11})/) || u.match(/youtube\.com\/watch\?(?:[^#]*&)?v=([\w-]{11})/);
  if (yt) return { platform: "youtube", id: yt[1], embed: `https://www.youtube.com/embed/${yt[1]}`, vertical: /\/shorts\//.test(u) };
  const ig = u.match(/instagram\.com\/(?:[\w.]+\/)?(reels?|p|tv)\/([\w-]+)/i);
  if (ig) { const kind = ig[1].toLowerCase() === "p" ? "p" : "reel"; return { platform: "instagram", id: ig[2], embed: `https://www.instagram.com/${kind}/${ig[2]}/embed/`, vertical: true }; }
  const tt = u.match(/tiktok\.com\/(?:@[\w.-]+\/video\/|embed\/v2\/|player\/v1\/|v\/)(\d{8,})/i);
  if (tt) return { platform: "tiktok", id: tt[1], embed: `https://www.tiktok.com/player/v1/${tt[1]}`, vertical: true };
  return null;
};
/** 기사 본문 iframe 크기 — 인스타는 위(계정)·아래(인스타에서 보기) 칸이 붙어 더 길다 */
export const videoFrameBox = (v: ParsedVideo, isShorts: boolean): { width: string; height?: string; aspect?: string } => {
  if (v.platform === "instagram") return { width: "340px", height: "680px" };
  if (v.platform === "tiktok" || isShorts) return { width: "315px", aspect: "9 / 16" };
  return { width: "100%", aspect: "16 / 9" };
};

/**
 * 한국식 가격 단위 포맷터 (억/만원)
 */
export const formatKoreanPrice = (price: number | undefined | null): string => {
  if (!price) return "0원";
  const val = Math.floor(price / 10000); // DB가 원 단위이므로 만원 단위로 변환
  if (val >= 10000) {
    const eok = Math.floor(val / 10000);
    const remainder = val % 10000;
    if (remainder > 0) {
      return `${eok}억 ${remainder}만원`;
    }
    return `${eok}억`;
  }
  return `${val}만원`;
};

/**
 * 마크다운 텍스트를 에디터용 HTML로 간이 변환
 */
export const parseMarkdownToHtml = (md: string): string => {
  if (!md) return "";
  let html = md;
  html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
  html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
  html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
  html = html.replace(/^\s*\n\* (.*)/g, '<ul>\n<li>$1</li>\n</ul>');
  html = html.replace(/^\* (.*)/gim, '<li>$1</li>');
  html = html.replace(/\n/g, '<br />');
  return html;
};
