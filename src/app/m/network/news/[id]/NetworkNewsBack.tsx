"use client";

import { useRouter } from "next/navigation";
import { IoChevronBack } from "react-icons/io5";

/** ‹ — 지도에서 온 뉴스 목록으로. 바로 들어왔으면(앞 화면 없음) 목록 화면으로 */
export default function NetworkNewsBack() {
  const router = useRouter();
  return (
    <button aria-label="뒤로가기" onClick={() => { if (window.history.length > 1) router.back(); else router.push("/m/network/news"); }}
      style={{ background: "none", border: 0, padding: "10px 6px", cursor: "pointer", display: "flex" }}>
      <IoChevronBack size={26} color="#111827" />
    </button>
  );
}
