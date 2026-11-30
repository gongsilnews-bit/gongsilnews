/**
 * 고객 상담 = 카카오톡 채널 "공실뉴스" 1:1 채팅 하나로 (2026-11-30 사장님: 채널톡 싫어서 → 채널톡 뺌)
 *
 * - 휴대폰: 카카오톡 앱이 바로 열림 (로그인 없음)
 * - PC: 카카오 정책상 카카오 계정 로그인을 한 번 거친다 (우리 쪽에서 없앨 수 없음)
 *   로그인이 싫은 손님을 위해 상담 단추 옆에 "1:1 문의 남기기"(우리 고객센터 글)를 같이 둔다
 */

export const KAKAO_CHANNEL_ID = "_ckHkG";
export const KAKAO_CHANNEL_URL = `https://pf.kakao.com/${KAKAO_CHANNEL_ID}`;
export const KAKAO_CHAT_URL = `${KAKAO_CHANNEL_URL}/chat`;

/** 카카오톡 상담창을 새 탭으로 연다 (누른 순간에 열어야 팝업 차단에 안 걸린다) */
export function openKakaoChat(): void {
  if (typeof window === "undefined") return;
  window.open(KAKAO_CHAT_URL, "_blank", "noopener,noreferrer");
}
