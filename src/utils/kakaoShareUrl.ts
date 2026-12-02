/**
 * 카카오톡 공유 링크 (2026-12-02 사장님: "공유하면 카톡부터 링크 모두 홈페이지로")
 *  카카오는 등록한 도메인(www.gongsilnews.com)으로만 링크를 보내 준다 — 회원 홈페이지(○○.gongsilnews.com) 주소는
 *  https://www.gongsilnews.com/go/○○/경로 로 바꿔 보낸다. 누르면 그 홈페이지로 바로 넘어간다 (src/app/go). 회원이 카카오 키를 넣을 필요 없음
 */
export function kakaoShareUrl(url: string): string {
  const m = /^https?:\/\/([a-z0-9-]+)\.gongsilnews\.com(\/[^?#]*)?(\?[^#]*)?/i.exec(String(url || ""));
  if (!m || ["www", "admin", "api"].includes(m[1].toLowerCase())) return url;
  const path = m[2] && m[2] !== "/" ? m[2] : "";
  return `https://www.gongsilnews.com/go/${m[1].toLowerCase()}${path}${m[3] || ""}`;
}
