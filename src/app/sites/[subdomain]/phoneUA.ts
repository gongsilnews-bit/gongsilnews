import { headers } from "next/headers";

/**
 * 서버에서 휴대폰인지 미리 알아보기 — 접속할 때 보내는 브라우저 정보(User-Agent)로.
 * 서버가 처음부터 휴대폰 모양으로 그려 보내면, PC 모양이 잠깐 보였다가 바뀌는 깜빡임이 없다
 * (2026-12-06 사장님: 휴대폰에서 추천물건을 누르면 PC 화면이 살짝 보이다가 바뀜).
 * 태블릿(iPad 등)은 화면 폭이 제각각이라 여기서는 PC 로 두고, 켜진 뒤 화면 폭으로 다시 맞춘다.
 */
export async function isPhoneRequest(): Promise<boolean> {
  const ua = (await headers()).get("user-agent") || "";
  return /iPhone|iPod|Android.*Mobile|Mobile.*Android|webOS|BlackBerry|IEMobile|Opera Mini|SamsungBrowser.*Mobile/i.test(ua);
}
