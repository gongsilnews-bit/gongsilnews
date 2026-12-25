"use client";

/**
 * 웹 가능 / 앱 전용 목록표 + 자물쇠 (2026-12-17 사장님: "웹·앱 하나로 · 웹에서 안 되는 건 막자")
 *  - 웹과 PC 앱은 같은 화면·같은 메뉴·같은 단추를 쓴다. 웹에서 정말 안 되는 것만 여기 적고 자물쇠를 붙인다.
 *  - 단추는 숨기지 않는다. 웹에서 누르면 askApp(키) → 가운데 안내 창 "PC 앱에서 되는 기능이에요 [앱 받기]"
 *  - 나중에 웹에서도 되게 만들면 이 표에서 그 줄만 지우면 자물쇠가 풀린다.
 *  - 앱인지: window.gongsilStudio (PC 앱 preload 가 넣는다)
 */
import { STUDIO } from "@/studio/edition"; // 새 studio 판 스위치 (2026-12-23 웹·studio 소스 맞춤)
import React, { useEffect, useState } from "react";
import StudioAppDownload from "./sections/StudioAppDownload";

export const APP_ONLY = {
  record: { title: "강의/영상녹화", why: "화면·카메라를 녹화하고 프롬프터·전환을 쓰는 녹화 조정실은 PC 앱에 있어요." },
  snap: { title: "화면캡처·녹화", why: "화면 위에 떠 있는 캡처 막대는 PC 앱에서 열려요." },
  videoAudio: { title: "녹음한 음성으로 편집", why: "말소리를 글로 바꾸는 받아쓰기(Whisper)가 내 PC에서 돌아가요." },
  videoLink: { title: "링크로 만들기", why: "뉴스·블로그 주소를 열어 읽는 일은 PC 앱이 해요." },
  videoImport: { title: "가져오기", why: "캡컷 프로젝트·프리미어·다빈치 XML을 내 PC에서 열어요." },
  myVoice: { title: "AI 내 목소리 만들기", why: "내 목소리를 배우는 일이 내 PC에서 무료로 돌아가요." },
  voiceFile: { title: "목소리만 파일로 저장", why: "AI 목소리를 MP3·WAV 파일로 내 PC에 저장해요." },
  transcribe: { title: "자동 자막(받아쓰기)", why: "말소리를 글로 바꾸는 받아쓰기(Whisper)가 내 PC에서 돌아가요." },
  exportAudio: { title: "소리만 내보내기", why: "MP3·WAV 파일은 PC 앱에서 만들어요." },
  exportText: { title: "자막·글 내보내기", why: "SRT·TXT 파일은 PC 앱에서 만들어요." },
  motion: { title: "모션그래픽", why: "움직이는 그래픽을 굽는 일은 PC 앱에서 해요." },
  aiMedia: { title: "AI 이미지·영상·음악 만들기", why: "AI 그림·영상·음악은 내 AI 계정을 앱이 직접 불러 만들어요." },
  fxproc: { title: "영상 다듬기", why: "손떨림 보정·노이즈 감소처럼 영상 파일을 새로 만드는 일은 PC 앱에서 해요." },
  scope: { title: "색상 오실로스코프", why: "플레이어 화면의 색을 재는 일은 PC 앱에서 해요." },
  photoTemplate: { title: "내 템플릿", why: "내 템플릿은 내 PC 폴더에 저장하고 열어요." },
  pcFonts: { title: "내 PC 글꼴", why: "내 PC에 깔린 글꼴은 PC 앱에서 쓸 수 있어요." },
  print: { title: "프린터 인쇄", why: "PC에 연결된 프린터로 바로 인쇄해요." },
  sim: { title: "예측 시뮬레이션 보고서", why: "인테리어·리모델링 예측 그림을 내 AI 계정으로 만들어요." },
  // 2026-12-23 사장님: 웹에서는 영상 만들기·편집을 막고 앱으로 — 웹은 SNS뉴스발행 › 내 물건 쇼츠 대본 쓰기만
  video: { title: "동영상studio", why: "영상 만들기·편집(AI 성우·자막·테마·녹화)은 PC 앱에서 해요. 웹에서는 SNS뉴스발행 › 내 물건에서 쇼츠 대본을 쓸 수 있어요." },
  shorts: { title: "쇼츠 대본", why: "내 기사·단지시세정보로 쓰는 쇼츠 대본과 영상은 PC 앱에서 만들어요." },
  // 2026-12-23 사장님: 웹(온라인 PC)은 쇼츠·릴스(9:16)만, 가로 유튜브(16:9)·정사각형 등은 앱
  wide: { title: "가로·정사각형 영상", why: "웹에서는 쇼츠·릴스(세로 9:16) 영상을 만들어요. 유튜브 가로(16:9)·정사각형·인스타 피드 같은 다른 비율은 PC 앱에서 만들고 열 수 있어요." },
} as const;
export type AppOnlyKey = keyof typeof APP_ONLY;

/** 지금 PC 앱 안인가 */
export const inApp = () => typeof window !== "undefined" && Boolean((window as unknown as { gongsilStudio?: unknown }).gongsilStudio);
/** 웹에서 막힌 기능인가 (앱이면 늘 false) */
export const locked = (_key: AppOnlyKey) => typeof window !== "undefined" && !inApp();

const EVT = "gs-app-only";
/** 웹은 세로 9:16 만 — 다른 비율이면 막힌 비율 (앱이면 늘 false) */
export const ratioLocked = (r: string) => r !== "9:16" && locked("wide");
/** 웹이면 9:16 으로 바꿔 돌려준다 (기본값·추천 비율이 가로여도 웹은 세로로) */
export const webRatio = <T extends string>(r: T): T => (ratioLocked(r) ? ("9:16" as T) : r);

/** 웹에서 막힌 기능을 눌렀을 때 — 안내 창을 띄운다. 앱이면 false 를 돌려주고 아무것도 안 한다 */
export function askApp(key: AppOnlyKey): boolean {
  if (!locked(key)) return false;
  window.dispatchEvent(new CustomEvent(EVT, { detail: key }));
  return true;
}

/** 단추 글자 옆 작은 자물쇠 (웹에서만) */
export function LockMark({ k, size = 12 }: { k: AppOnlyKey; size?: number }) {
  const [on, setOn] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setOn(locked(k)), [k]);
  if (!on) return null;
  return <span title="PC 앱에서 되는 기능" aria-label="PC 앱 전용" style={{ marginLeft: 4, fontSize: size, opacity: 0.8 }}>🔒</span>;
}

/** 웹에서 메뉴 전체가 앱 전용일 때 (2026-12-23 동영상studio) — 기능 화면(children)은 다 보이고, 그 위에 안내 창이 뜬다 (사장님: "기능을 다 보여주고 위에 뜨게") */
export function AppOnlyPage({ k, children, off = false }: { k: AppOnlyKey; children?: React.ReactNode; /** true 면 안내 창 없이 화면만 (내 물건 쇼츠로 들어왔을 때) */ off?: boolean }) {
  const c = APP_ONLY[k];
  return (
    <div style={{ position: "relative", flex: 1, minWidth: 0, minHeight: 0, display: "flex" }}>
      {children}
      {!off && <div style={{ position: "absolute", inset: 0, zIndex: 50, background: "rgba(15,23,42,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ width: "100%", maxWidth: 560, maxHeight: "100%", overflowY: "auto", background: "#fff", borderRadius: 14, padding: "26px 26px 22px", boxShadow: "0 20px 50px rgba(0,0,0,0.3)", wordBreak: "keep-all" }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: "#b45309" }}>PC 앱에서 되는 기능이에요</div>
        <h3 style={{ margin: "6px 0 8px", fontSize: 22, fontWeight: 800, color: "#111827" }}>{c.title}</h3>
        <p style={{ margin: "0 0 16px", fontSize: 14.5, lineHeight: 1.7, color: "#4b5563" }}>{c.why}</p>
        {STUDIO ? <div style={{ fontSize: 13.5, color: "#6b7280" }}>데스크톱 앱은 준비 중이에요.</div> : <StudioAppDownload />}
      </div>
      </div>}
    </div>
  );
}

/** 관리자 화면에 한 번 붙여 두는 안내 창 */
export function AppOnlyHost() {
  const [key, setKey] = useState<AppOnlyKey | null>(null);
  useEffect(() => {
    const on = (e: Event) => setKey((e as CustomEvent<AppOnlyKey>).detail);
    window.addEventListener(EVT, on);
    return () => window.removeEventListener(EVT, on);
  }, []);
  if (!key) return null;
  const c = APP_ONLY[key];
  return (
    <div onClick={() => setKey(null)} style={{ position: "fixed", inset: 0, zIndex: 3000, background: "rgba(15,23,42,0.5)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 560, background: "#fff", borderRadius: 14, padding: "26px 26px 22px", boxShadow: "0 20px 50px rgba(0,0,0,0.3)", wordBreak: "keep-all" }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: "#b45309" }}>🔒 PC 앱에서 되는 기능이에요</div>
        <h3 style={{ margin: "6px 0 8px", fontSize: 20, fontWeight: 800, color: "#111827" }}>{c.title}</h3>
        <p style={{ margin: "0 0 16px", fontSize: 14, lineHeight: 1.7, color: "#4b5563" }}>{c.why} 웹과 같은 화면이라 앱에서 이어서 쓰시면 돼요.</p>
        {STUDIO ? <div style={{ fontSize: 13.5, color: "#6b7280", background: "#f8fafc", border: "1px solid #e5e7eb", borderRadius: 10, padding: "10px 12px" }}>데스크톱 앱은 준비 중이에요.</div> : <StudioAppDownload />}
        <div style={{ textAlign: "right", marginTop: 14 }}>
          <button type="button" onClick={() => setKey(null)} style={{ padding: "9px 18px", borderRadius: 8, border: "1px solid #d1d5db", background: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>닫기</button>
        </div>
      </div>
    </div>
  );
}
