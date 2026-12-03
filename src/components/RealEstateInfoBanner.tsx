"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

import { useStudioBoardPage } from "@/hooks/useStudioBoardPage";

/* ── 공공기관 바로가기 (2026-12-03 사장님: 로고 크게 · 왼쪽으로 한 칸씩 넘어가게) ──
   로고는 그림 파일 없이 직접 그린 것 (기관 로고 느낌만) */

/** 정부 상징 느낌의 태극 동그라미 */
function Taegeuk({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-1 -1 2 2" style={{ flexShrink: 0 }} aria-hidden="true">
      <circle r="1" fill="#0b3b8c" />
      <path d="M-1,0 A1,1 0 0 1 1,0 A0.5,0.5 0 0 1 0,0 A0.5,0.5 0 0 0 -1,0 Z" fill="#d7263d" />
      <circle r="1" fill="none" stroke="#ffffff" strokeWidth="0.06" />
    </svg>
  );
}

const ROW: React.CSSProperties = { display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", height: "100%" };
const BIG: React.CSSProperties = { fontSize: 18, fontWeight: 800, color: "#111827", letterSpacing: "-0.6px", whiteSpace: "nowrap" };

type LinkCard = { id: string; url: string; title: string; render: React.ReactNode };

const PUBLIC_LINKS: LinkCard[] = [
  {
    id: "iros",
    url: "http://www.iros.go.kr/",
    title: "대한민국 법원 인터넷등기소",
    render: (
      <div style={ROW}>
        <svg width="28" height="30" viewBox="0 0 28 30" aria-hidden="true" style={{ flexShrink: 0 }}>
          <circle cx="14" cy="5" r="3.2" fill="#1e3a8a" />
          <path d="M14 9v17M6 26h16" stroke="#1e3a8a" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M4 12h20" stroke="#1e3a8a" strokeWidth="2" strokeLinecap="round" />
          <path d="M6 12l-3.5 7h7z M22 12l-3.5 7h7z" fill="#3b82f6" />
        </svg>
        <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.1 }}>
          <span style={{ fontSize: 10, fontWeight: 700, color: "#334155" }}>대한민국 법원</span>
          <span style={{ ...BIG, fontSize: 17 }}>인터넷등기소</span>
        </span>
      </div>
    ),
  },
  {
    id: "juso",
    url: "https://www.juso.go.kr/",
    title: "도로명주소",
    render: (
      <div style={ROW}>
        <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" style={{ flexShrink: 0 }}>
          <path d="M3 12L13 3l10 9" fill="none" stroke="#f5a524" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
          <path d="M5.5 11v12h15V11" fill="none" stroke="#3b82f6" strokeWidth="2.4" strokeLinejoin="round" />
        </svg>
        <span style={{ ...BIG, fontWeight: 600, color: "#374151" }}>도로명주소</span>
      </div>
    ),
  },
  {
    id: "gov24",
    url: "https://www.gov.kr/",
    title: "정부24",
    render: (
      <div style={ROW}>
        <Taegeuk size={32} />
        <span style={{ ...BIG, fontSize: 21 }}>
          정부<span style={{ color: "#d7263d" }}>2</span><span style={{ color: "#0b3b8c" }}>4</span>
        </span>
      </div>
    ),
  },
  {
    id: "hometax",
    url: "https://www.hometax.go.kr/",
    title: "국세청 홈택스",
    render: (
      <div style={{ ...ROW, flexDirection: "column", gap: 0 }}>
        <span style={{ fontSize: 9.5, fontWeight: 700, color: "#1e40af", lineHeight: 1 }}>국세청홈택스</span>
        <span style={{ display: "flex", alignItems: "flex-end", lineHeight: 1 }}>
          <svg width="26" height="14" viewBox="0 0 26 14" aria-hidden="true" style={{ marginRight: -2, marginBottom: 3 }}>
            <path d="M1 13L13 2l12 11" fill="none" stroke="#1e3a8a" strokeWidth="3" strokeLinejoin="round" />
          </svg>
          <span style={{ fontSize: 21, fontWeight: 900, color: "#1e3a8a", letterSpacing: "-0.6px", fontStyle: "italic" }}>HomeTax</span>
        </span>
      </div>
    ),
  },
  {
    id: "rtms",
    url: "https://rtms.molit.go.kr/",
    title: "국토교통부 부동산거래관리시스템",
    render: (
      <div style={ROW}>
        <Taegeuk size={28} />
        <span style={{ display: "flex", flexDirection: "column", alignItems: "center", lineHeight: 1.15 }}>
          <span style={{ ...BIG, fontSize: 15 }}>부동산</span>
          <span style={{ ...BIG, fontSize: 15 }}>거래관리시스템</span>
        </span>
      </div>
    ),
  },
  {
    id: "realtyprice",
    url: "https://www.realtyprice.kr/",
    title: "부동산 공시가격 알리미",
    render: (
      <div style={ROW}>
        <Taegeuk size={28} />
        <span style={{ ...BIG, fontSize: 17 }}>부동산 공시가격</span>
      </div>
    ),
  },
  {
    id: "seoul_land",
    url: "https://land.seoul.go.kr/",
    title: "서울부동산정보광장",
    render: (
      <div style={{ ...ROW, flexDirection: "column", gap: 1 }}>
        <span style={{ fontSize: 10.5, fontWeight: 900, color: "#e11d48", letterSpacing: "0.6px", lineHeight: 1 }}>I·SEOUL·U</span>
        <span style={{ ...BIG, fontSize: 16 }}>서울부동산정보광장</span>
      </div>
    ),
  },
  {
    id: "seumter",
    url: "https://www.eais.go.kr/",
    title: "세움터 (건축행정시스템)",
    render: (
      <div style={ROW}>
        <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" style={{ flexShrink: 0 }}>
          <rect x="3" y="9" width="7" height="14" rx="1" fill="#16a34a" />
          <rect x="12" y="3" width="11" height="20" rx="1" fill="#22c55e" />
          <path d="M15 7h5M15 11h5M15 15h5" stroke="#fff" strokeWidth="1.6" />
        </svg>
        <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.1 }}>
          <span style={{ ...BIG, color: "#15803d" }}>세움터</span>
          <span style={{ fontSize: 10, fontWeight: 600, color: "#64748b" }}>건축행정시스템</span>
        </span>
      </div>
    ),
  },
  {
    id: "eum",
    url: "https://www.eum.go.kr/web/am/amMain.jsp",
    title: "토지이음 (토지이용계획)",
    render: (
      <div style={ROW}>
        <svg width="26" height="26" viewBox="0 0 20 20" aria-hidden="true" style={{ flexShrink: 0 }}>
          <rect x="1" y="9" width="8" height="10" rx="1" fill="#f59e0b" />
          <rect x="11" y="5" width="8" height="14" rx="1" fill="#22c55e" />
          <rect x="3" y="12" width="4" height="4" fill="#2563eb" />
          <rect x="13" y="8" width="4" height="4" fill="#0ea5e9" />
        </svg>
        <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.1 }}>
          <span style={{ ...BIG, color: "#1e3a8a" }}>토지이음</span>
          <span style={{ fontSize: 10, fontWeight: 600, color: "#64748b" }}>토지이용계획 열람</span>
        </span>
      </div>
    ),
  },
];

export default function RealEstateInfoBanner() {
  const pathname = usePathname();
  const studioBoard = useStudioBoardPage(); // 공실마케팅 게시판 글 읽기·쓰기 (2026-10-26)

  if (pathname === '/newsrealty/apply' || pathname?.startsWith('/study/classroom') || pathname?.startsWith('/study_read') || studioBoard) {
    return null;
  }

  return <PublicLinksBand />;
}

const GAP = 12; // 칸 사이 (px)
const STEP_MS = 2500; // 한 칸 넘어가는 간격

/** 공공기관 바로가기 띠 — 공실뉴스 바닥줄 위 · 부동산 홈페이지 바닥줄 위에도 같이 쓴다 (2026-12-01 사장님: "회사와 같이")
 *  2026-12-03: 한 번에 6칸(태블릿 4 · 휴대폰 2) 보이고 왼쪽으로 한 칸씩 넘어간다. 마우스를 올리면 멈춤 */
export function PublicLinksBand() {
  const n = PUBLIC_LINKS.length;
  const [visible, setVisible] = useState(6);
  const [idx, setIdx] = useState(0);
  const [animate, setAnimate] = useState(true);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const fit = () => setVisible(window.innerWidth < 640 ? 2 : window.innerWidth < 1024 ? 4 : 6);
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => { setAnimate(true); setIdx((i) => i + 1); }, STEP_MS);
    return () => clearInterval(t);
  }, [paused]);

  // 끝까지(원래 줄 한 바퀴) 가면 티 안 나게 처음으로 되돌림
  const onEnd = () => {
    if (idx >= n) {
      setAnimate(false);
      setIdx(0);
    }
  };
  useEffect(() => {
    if (!animate) {
      const r = requestAnimationFrame(() => requestAnimationFrame(() => setAnimate(true)));
      return () => cancelAnimationFrame(r);
    }
  }, [animate]);

  const loop = [...PUBLIC_LINKS, ...PUBLIC_LINKS.slice(0, visible)];
  const cardW = `calc((100% - ${GAP * (visible - 1)}px) / ${visible})`;
  const shift = `calc(${-idx} * ((100% - ${GAP * (visible - 1)}px) / ${visible} + ${GAP}px))`;

  return (
    <section
      style={{
        background: "#ffffff",
        borderTop: "1px solid #e2e8f0",
        borderBottom: "1px solid #e2e8f0",
        padding: "24px 0",
        width: "100%",
      }}
    >
      <style>{`
        .public-link-card {
          height: 62px;
          border-radius: 10px;
          border: 1px solid #e2e8f0;
          background: #ffffff;
          text-decoration: none;
          display: block;
          flex-shrink: 0;
          box-sizing: border-box;
          padding: 0 8px;
          transition: box-shadow 0.2s ease, border-color 0.2s ease;
        }
        .public-link-card:hover {
          box-shadow: 0 6px 16px rgba(0,0,0,0.08);
          border-color: #cbd5e1;
        }
      `}</style>

      <div
        style={{ maxWidth: 1200, margin: "0 auto", padding: "0 20px", boxSizing: "border-box" }}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div style={{ overflow: "hidden", padding: "2px 0" }}>
          <div
            onTransitionEnd={onEnd}
            style={{
              display: "flex",
              gap: GAP,
              transform: `translateX(${shift})`,
              transition: animate ? "transform 0.6s ease" : "none",
            }}
          >
            {loop.map((item, i) => (
              <a
                key={`${item.id}-${i}`}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                title={item.title}
                className="public-link-card"
                style={{ width: cardW }}
              >
                {item.render}
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
