"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import NoticeBoard from "@/components/admin/homepage/NoticeBoard";

/**
 * 휴대폰 관리 — 공실홈페이지 공지사항 게시판 (2026-12-15 사장님)
 *  PC /realty_admin?menu=notice 와 같은 화면(NoticeBoard). ?write=1 이면 곧장 글쓰기
 *  공실뉴스부동산(유료)만 쓸 수 있다 — 아니면 서버가 안내 글을 돌려준다
 */
export default function MobileNoticeAdminPage() {
  return (
    <Suspense fallback={<div style={{ padding: 60, textAlign: "center", color: "#6b7280", fontSize: 14 }}>불러오는 중…</div>}>
      <Inner />
    </Suspense>
  );
}

function Inner() {
  const router = useRouter();
  const sp = useSearchParams();
  const [memberId, setMemberId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await createClient().auth.getUser();
      if (!data?.user) {
        const q = sp.toString();
        const back = `/m/admin/notice${q ? `?${q}` : ""}`;
        router.push(`/m/login?returnTo=${encodeURIComponent(back)}`);
        return;
      }
      setMemberId(data.user.id);
    })();
  }, [router, sp]);

  return (
    <div style={{ minHeight: "100vh", background: "#fff" }}>
      <div style={{ position: "sticky", top: 0, zIndex: 50, background: "#fff", borderBottom: "1px solid #e5e7eb", padding: "0 12px", height: 56, display: "flex", alignItems: "center", gap: 6 }}>
        <button onClick={() => (window.history.length > 1 ? router.back() : router.push("/m/admin/homepage"))} aria-label="뒤로" style={{ background: "none", border: "none", cursor: "pointer", padding: 4, display: "flex" }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M15 18L9 12L15 6" stroke="#333" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <h1 style={{ fontSize: 17, fontWeight: 800, color: "#111827", margin: 0 }}>홈페이지 공지사항</h1>
      </div>
      {memberId
        ? <NoticeBoard ownerId={memberId} startWrite={sp.get("write") === "1"} editId={sp.get("edit")} deleteId={sp.get("del")} />
        : <div style={{ padding: 60, textAlign: "center", color: "#6b7280", fontSize: 14 }}>불러오는 중…</div>}
    </div>
  );
}
