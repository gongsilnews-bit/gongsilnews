"use client";
/**
 * 가져온 편집기 (공실뉴스에서 복사, 2026-12-18) — 동영상studio · 포토studio. 수동 편집·이미지 만들기는 이것으로 (계획서 2-8).
 * 데스크톱 앱이 아니면 웹 통로(이 브라우저 저장)를 켠다.
 */
import dynamic from "next/dynamic";
import { useEffect } from "react";
import { appVideoBridge, setWebVideo } from "@/components/admin/studio-video/types";
import { T } from "./theme";

const VideoStudio = dynamic(() => import("@/components/admin/studio-video/VideoStudio"), { ssr: false, loading: () => <Loading what="편집 화면" /> });
const PhotoStudio = dynamic(() => import("@/components/admin/studio-photo/PhotoStudio"), { ssr: false, loading: () => <Loading what="포토편집" /> });

function Loading({ what }: { what: string }) {
  return <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: T.sub, fontSize: 14 }}>{what} 여는 중…</div>;
}
const useWebVideo = () => {
  const web = typeof window !== "undefined" && !appVideoBridge();
  if (web) setWebVideo(true);
  useEffect(() => {
    if (web) setWebVideo(true);
    return () => {
      if (web) setWebVideo(false);
    };
  }, [web]);
};

/** edit — 들어온 메뉴 (컷편집 = timeline · 텍스트편집 = text). 새 작업이 그 방식으로 열리고 목록도 그 방식만 */
export function VideoEditor({ onProject, edit }: { onProject?: (open: boolean, dir?: string, vacancyId?: string, edit?: "text" | "timeline") => void; edit?: "text" | "timeline" } = {}) {
  useWebVideo();
  return <div style={{ flex: 1, minHeight: 0, minWidth: 0, display: "flex" }}><VideoStudio onProject={onProject} edit={edit} /></div>;
}
/** 새 스튜디오 녹화 단계 — 녹화 창만 지금 화면 위에, 편집으로 넘어가면 편집 화면 (2026-12-18) */
export function RecordStudio({ onExit, onProject }: { onExit: () => void; onProject: (open: boolean, dir?: string) => void }) {
  useWebVideo();
  return <VideoStudio bare onExit={onExit} onProject={onProject} />;
}
export function PhotoEditor() {
  return <div style={{ flex: 1, minHeight: 0, minWidth: 0, display: "flex", flexDirection: "column" }}><PhotoStudio menu={null} /></div>;
}
export const isDesktop = () => Boolean(appVideoBridge());
