"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { trackPath } from "./navTrack";

/** 모바일 화면을 옮길 때마다 지나온 길을 적어 둔다 — ‹ 뒤로 단추가 씀 (navTrack.ts) */
export default function MobileNavTracker() {
  const pathname = usePathname();
  useEffect(() => { if (pathname) trackPath(pathname); }, [pathname]);
  return null;
}
