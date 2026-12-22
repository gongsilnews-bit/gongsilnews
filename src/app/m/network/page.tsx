// 공실네트워크 — 종류 칸 첫 화면을 없애고 [전체] 지도로 바로 (2026-12-22 사장님: "아예 지도 페이지가 보이게, 전체 항목도 넣어 줘")
//  예전 첫 화면(종류 10칸 · 부동산특강 · 공실등록 카드)은 지도 종류 메뉴 · 지도 [공실등록] 단추로 옮겼다 — 옛 코드는 git 에
//  /m/network 로 오는 링크(홈 더보기·메뉴·위 탭 등)는 모두 여기서 지도로 넘어간다
import { redirect } from "next/navigation";

export default function MobileNetworkHome() {
  redirect("/m/network/map");
}
