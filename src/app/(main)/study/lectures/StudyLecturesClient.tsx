"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { getMyEnrollments } from "@/app/actions/lecture";
import AuthModal from "@/components/AuthModal";

interface Props {
  initialLectures: any[];
  initialTab?: string;
  initialCategory?: string;
  initialCategories?: string[];
}

const DEFAULT_CATEGORIES = [
  "전체",
  "중개실무",
  "법률",
  "세무",
  "분양",
  "마케팅",
  "기타",
];

const FAQS = [
  {
    q: "컴퓨터나 AI를 잘 모르는 초보 공인중개사도 따라할 수 있나요?",
    a: "네, 100% 가능합니다. 복잡한 코딩이나 어려운 이론 없이, 클릭 몇 번으로 매물 쇼츠 영상을 만들고 ChatGPT로 매물 설명글을 뽑아내는 실습 위주로 진행됩니다. 컴퓨터를 잘 다루지 못하셔도 순서대로만 따라 하시면 됩니다.",
  },
  {
    q: "1년 연간 특강은 언제부터 참여할 수 있나요?",
    a: "상시 가입하여 즉시 수강을 시작할 수 있습니다. 가입한 날로부터 1년(365일) 동안 모든 VOD 강의 무제한 시청 및 매달 새롭게 업데이트되는 신규 특강과 실무 서식을 모두 이용하실 수 있습니다.",
  },
  {
    q: "강의 자료와 계약서 양식, AI 프롬프트는 어떻게 다운받나요?",
    a: "각 강의실 본문 내 [강의자료 다운로드] 탭 및 공실뉴스 [자료실] 메뉴에서 한글(HWP), 엑셀, PDF 및 프롬프트 텍스트 파일 원본을 횟수 제한 없이 자유롭게 다운로드받으실 수 있습니다.",
  },
  {
    q: "스마트폰(모바일)에서도 강의를 들을 수 있나요?",
    a: "네, PC는 물론 스마트폰, 태블릿 등 모든 기기에서 최적화된 모바일 전용 뷰어로 언제 어디서나 끊김 없이 이어보기가 가능합니다.",
  },
  {
    q: "공실뉴스 회원에게 주어지는 추가 혜택이 있나요?",
    a: "공실뉴스 가입 회원은 기초 실무 특강 및 AI 맛보기 과정을 무료로 수강할 수 있으며, 공실 등록 및 전국 법원 경공매 정보 열람 혜택이 함께 제공됩니다.",
  },
];

export default function StudyLecturesClient({
  initialLectures,
  initialTab = "lecture",
  initialCategory = "전체",
  initialCategories = DEFAULT_CATEGORIES,
}: Props) {
  const router = useRouter();
  const [categories] = useState<string[]>(initialCategories);
  const [activeTab, setActiveTab] = useState<"lecture" | "applications">(
    (initialTab as any) || "lecture"
  );
  const [activeCategory, setActiveCategory] = useState<string>(initialCategory);
  const [lectures] = useState<any[]>(initialLectures);
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [loadingEnrollments, setLoadingEnrollments] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);


  // 유저 세션 로드
  useEffect(() => {
    async function loadUser() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setCurrentUser(user);
    }
    loadUser();
  }, []);

  // 내 수강신청 / 나의 강의실 로드
  useEffect(() => {
    if (activeTab === "applications") {
      if (!currentUser) {
        setEnrollments([]);
        return;
      }
      setLoadingEnrollments(true);
      getMyEnrollments(currentUser.id).then((res) => {
        if (res.success && res.data) {
          setEnrollments(res.data);
        }
        setLoadingEnrollments(false);
      });
    }
  }, [activeTab, currentUser]);

  const handleTabChange = (tab: "lecture" | "applications") => {
    if (tab === "applications" && !currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    setActiveTab(tab);
    router.replace(`/study?tab=${tab}`, { scroll: false });
  };

  const filteredLectures = lectures.filter((item) => {
    const matchCategory =
      activeCategory === "전체" ||
      item.category === activeCategory ||
      item.category?.includes(activeCategory);
    const matchSearch =
      !searchQuery.trim() ||
      item.title?.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
      item.instructor_name?.toLowerCase().includes(searchQuery.toLowerCase().trim());
    return matchCategory && matchSearch;
  });

  const formatLecturePrice = (item: any) => {
    const value = Number(item?.price ?? 0);
    if (!value) return "무료 수강";
    if (value === 3000) return "3000 / 3000/m";
    return `${value.toLocaleString()} P`;
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div style={{ backgroundColor: "#ffffff", fontFamily: "'Pretendard Variable', -apple-system, sans-serif", color: "#261f1b", minHeight: "100vh" }}>
      {/* 2026-10-26 사장님: 배너 위 제목 줄 없이 — "부동산특강" 제목·[내 강의실]은 배너 아래 목록 위로 */}
      
      {/* ━━━ 1. HERO (윤자동 스타일: 배경을 화면 끝까지 깔지 않고 본문 폭에 맞춘 둥근 카드) ━━━ */}
      <section style={{ backgroundColor: "#ffffff", padding: "18px 0 4px" }}>
        <div style={{ maxWidth: 1160, margin: "0 auto", padding: "0 24px" }}>
          {/* 2026-11-24 사장님: 첫 배너는 "2027 공실뉴스부동산 사전모집" 하나만 (두 장 번갈아 → 예전 "이제 유튜브 강의로" 배너는 뺌)
              배경: 공실뉴스부동산 소개(/newsrealty) 첫 영상 — 사무실에서 SNS로 한 번에 올리는 중개사 ("이런 이미지가 되어야") */}
          <div
            style={{
              position: "relative",
              display: "flex",
              alignItems: "center",
              backgroundColor: "#111827",
              color: "#ffffff",
              borderRadius: 16,
              overflow: "hidden",
              minHeight: 400,
            }}
          >
            <video
              src="/studio-shots/hero.mp4?v=4"
              poster="/studio-shots/hero-poster.jpg"
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              aria-label="공실뉴스로 블로그 · 인스타그램 · 페이스북 · 스레드에 한 번에 올리는 중개사"
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "center" }}
            />
            {/* 글씨 잘 보이게 왼쪽만 어둡게 */}
            <div aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none", background: "linear-gradient(to right, rgba(17,24,39,0.9) 0%, rgba(17,24,39,0.62) 36%, rgba(17,24,39,0) 66%)" }} />
            <div style={{ position: "relative", zIndex: 2, maxWidth: 620, padding: "56px 48px" }}>
              <span style={{ display: "inline-block", background: "#e8890c", color: "#fff", fontSize: 13, fontWeight: 800, padding: "4px 12px", borderRadius: 999, letterSpacing: "0.04em", marginBottom: 16 }}>EVENT</span>
              <h1 style={{ fontSize: "32px", fontWeight: 900, lineHeight: 1.35, letterSpacing: "-0.8px", margin: "0 0 14px 0" }}>
                2027 공실뉴스부동산<br />
                <span style={{ color: "#fbbf24" }}>사전모집</span>
              </h1>
              <div style={{ fontSize: 19, fontWeight: 700, color: "#e5e7eb", margin: "0 0 28px 0" }}>
                월 <s style={{ color: "#9ca3af" }}>3만원</s> → <span style={{ color: "#fbbf24", fontSize: 26, fontWeight: 900 }}>1만원</span>
                <span style={{ fontSize: 13, color: "#9ca3af", fontWeight: 500, marginLeft: 6 }}>(VAT 별도)</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 22, flexWrap: "wrap" }}>
                <Link
                  href="/newsrealty/pro-apply"
                  style={{ display: "inline-flex", alignItems: "center", padding: "10px 22px", background: "#e8890c", color: "#ffffff", borderRadius: 8, fontSize: 14, fontWeight: 800, textDecoration: "none", boxShadow: "0 3px 10px rgba(232, 137, 12, 0.35)" }}
                >
                  신청하기
                </Link>
                <Link
                  href="/newsrealty" /* 2026-12-08 사장님: 자세히 보기는 공실뉴스부동산 소개 첫 화면으로 (전: 금액안내) */
                  style={{ display: "inline-flex", alignItems: "center", padding: "10px 4px", color: "#ffffff", fontSize: 14, fontWeight: 800, textDecoration: "none" }}
                >
                  자세히 보기 &gt;&gt;
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ━━━ TAB 1: LECTURES LIST & FAQ ━━━ */}
      {activeTab === "lecture" && (
        <>
          {/* ━━━ CURATED STUDY LECTURES LIST (특강 목록 및 실시간 신청) ━━━ */}
          <section id="study-lectures-section" style={{ padding: "24px 0 80px", backgroundColor: "#ffffff" }}>
            <div style={{ maxWidth: 1160, margin: "0 auto", padding: "0 24px" }}>
              
              <div style={{ marginBottom: 20 }}>
                <div>
                  <span style={{ fontSize: 13, fontWeight: 800, color: "#059669", letterSpacing: "1px", textTransform: "uppercase" }}>
                    CURRICULUM & LECTURES
                  </span>
                  <h2 style={{ fontSize: "28px", fontWeight: 800, color: "#1c1917", margin: "6px 0 0 0", letterSpacing: "-0.5px" }}>
                    부동산특강
                  </h2>
                </div>
              </div>

                {/* 카테고리 필터 버튼 바 */}
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 32 }}>
                  {categories.map((cat) => {
                    const isSel = activeCategory === cat;
                    return (
                      <button
                        key={cat}
                        onClick={() => setActiveCategory(cat)}
                        style={{
                          padding: "8px 18px",
                          borderRadius: 8,
                          fontSize: 13.5,
                          fontWeight: isSel ? 700 : 600,
                          color: isSel ? "#ffffff" : "#475569",
                          backgroundColor: isSel ? "#065f46" : "#ffffff",
                          border: isSel ? "1px solid #065f46" : "1px solid #cbd5e1",
                          boxShadow: isSel ? "0 2px 8px rgba(6, 95, 70, 0.25)" : "0 1px 2px rgba(0,0,0,0.03)",
                          cursor: "pointer",
                          transition: "all 0.15s ease",
                        }}
                        onMouseEnter={(e) => {
                          if (!isSel) {
                            e.currentTarget.style.backgroundColor = "#f0fdf4";
                            e.currentTarget.style.color = "#065f46";
                            e.currentTarget.style.borderColor = "#a7f3d0";
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (!isSel) {
                            e.currentTarget.style.backgroundColor = "#ffffff";
                            e.currentTarget.style.color = "#475569";
                            e.currentTarget.style.borderColor = "#cbd5e1";
                          }
                        }}
                      >
                        {cat}
                      </button>
                    );
                  })}

                {/* 검색창 */}
                <div style={{ width: 280, position: "relative" }}>
                  <input
                    type="text"
                    placeholder="특강 제목 또는 강사명 검색..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{
                      width: "100%",
                      height: 42,
                      background: "#f5f6f8",
                      border: "1.5px solid #a7f3d0",
                      borderRadius: 8,
                      padding: "0 38px 0 14px",
                      fontSize: 13.5,
                      color: "#1e293b",
                      outline: "none",
                      boxSizing: "border-box",
                      boxShadow: "0 1px 2px rgba(5, 150, 105, 0.05)",
                      transition: "all 0.15s ease",
                    }}
                    onFocus={(e) => {
                      e.currentTarget.style.borderColor = "#059669";
                      e.currentTarget.style.backgroundColor = "#f3f4f6";
                      e.currentTarget.style.boxShadow = "0 0 0 3px rgba(16, 185, 129, 0.15)";
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = "#a7f3d0";
                      e.currentTarget.style.backgroundColor = "#f5f6f8";
                      e.currentTarget.style.boxShadow = "0 1px 2px rgba(5, 150, 105, 0.05)";
                    }}
                  />
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ position: "absolute", right: 13, top: 13, pointerEvents: "none" }}>
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                  </svg>
                </div>

                <Link
                  href="/study/classroom"
                  title="나의 강의실로 이동"
                  style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", padding: "11px 22px", borderRadius: 9, fontSize: 15, fontWeight: 800, color: "#ffffff", background: "#059669", boxShadow: "0 4px 12px rgba(5, 150, 105, 0.3)", textDecoration: "none", whiteSpace: "nowrap" }}
                >
                  내 강의실
                </Link>

                </div>

              {/* 강의 카드 그리드 (3열 레이아웃) */}
              {filteredLectures.length === 0 ? (
                <div style={{ textAlign: "center", padding: "80px 20px", background: "#f8fafc", borderRadius: 12, border: "1px solid #e2e8f0", color: "#64748b" }}>
                  <div style={{ fontSize: 44, marginBottom: 12 }}>🔍</div>
                  <div style={{ fontSize: 17, fontWeight: 700, color: "#1e293b", marginBottom: 6 }}>해당 조건의 특강이 없습니다</div>
                  <p style={{ fontSize: 13.5, color: "#94a3b8", margin: 0 }}>다른 검색어나 카테고리를 선택해 보세요.</p>
                </div>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
                    gap: "24px",
                  }}
                >
                  {filteredLectures.map((item, i) => {
                    const href = item.id && !item.id.startsWith("sample-") ? `/study_read?id=${item.id}` : "/study_read";
                    return (
                      <Link
                        key={item.id || i}
                        href={href}
                        style={{ textDecoration: "none", color: "inherit" }}
                      >
                        <div
                          style={{
                            backgroundColor: "#ffffff",
                            borderRadius: 14,
                            overflow: "hidden",
                            border: "1px solid #e2e8f0",
                            transition: "all 0.2s ease",
                            height: "100%",
                            display: "flex",
                            flexDirection: "column",
                            cursor: "pointer",
                            boxShadow: "0 2px 8px rgba(0,0,0,0.02)",
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.transform = "translateY(-4px)";
                            e.currentTarget.style.boxShadow = "0 12px 24px rgba(5, 150, 105, 0.1)";
                            e.currentTarget.style.borderColor = "#059669";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.transform = "translateY(0)";
                            e.currentTarget.style.boxShadow = "0 2px 8px rgba(0,0,0,0.02)";
                            e.currentTarget.style.borderColor = "#e2e8f0";
                          }}
                        >
                          {/* 썸네일 */}
                          <div style={{ width: "100%", aspectRatio: "16/9", position: "relative", overflow: "hidden", backgroundColor: "#1a1613" }}>
                            {item.thumbnail_url ? (
                              <img
                                src={item.thumbnail_url}
                                alt={item.title}
                                style={{ width: "100%", height: "100%", objectFit: "cover" }}
                              />
                            ) : (
                              <div
                                style={{
                                  width: "100%",
                                  height: "100%",
                                  background: "linear-gradient(135deg, #1a1613 0%, #3a2c22 100%)",
                                  display: "flex",
                                  flexDirection: "column",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  color: "#ffffff",
                                  padding: 16,
                                  textAlign: "center",
                                }}
                              >
                                <span style={{ fontSize: 24, marginBottom: 4 }}>🎓</span>
                                <span style={{ fontSize: 13.5, fontWeight: 700, color: "#34d399" }}>{item.category || "부동산특강"}</span>
                              </div>
                            )}
                          </div>

                          {/* 내용 */}
                          <div style={{ padding: "18px 18px 16px", flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                            <div>
                              <span style={{ fontSize: 12, fontWeight: 700, color: "#047857", background: "#ecfdf5", padding: "3px 8px", borderRadius: 4, display: "inline-block", marginBottom: 10 }}>
                                {item.category || "중개실무"}
                              </span>
                              <h3
                                style={{
                                  fontSize: 16.5,
                                  fontWeight: 800,
                                  color: "#1c1917",
                                  lineHeight: 1.45,
                                  margin: "0 0 10px 0",
                                  display: "-webkit-box",
                                  WebkitLineClamp: 2,
                                  WebkitBoxOrient: "vertical",
                                  overflow: "hidden",
                                  wordBreak: "keep-all",
                                }}
                              >
                                {item.title}
                              </h3>
                            </div>

                            <div>
                              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 13, color: "#64748b", marginBottom: 12 }}>
                                <span>{item.instructor_name || "공실뉴스 강사진"}</span>
                                <span style={{ display: "flex", alignItems: "center", gap: 3, color: "#d97706", fontWeight: 700 }}>
                                  ★ {(item.rating || 4.9).toFixed(1)} ({item.review_count || 120})
                                </span>
                              </div>

                              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: 12, borderTop: "1px solid #f1f5f9" }}>
                                {/* 할인가가 있으면 정가는 줄 긋고 할인가 — "~~360,000P~~ 120,000P" (2026-11-23 사장님) */}
                                {(() => {
                                  const list = Number(item.price ?? 0);
                                  const sale = item.discount_price !== null && item.discount_price !== undefined && list > 0 && Number(item.discount_price) < list ? Number(item.discount_price) : null;
                                  const pay = sale ?? list;
                                  return (
                                    <span style={{ display: "flex", alignItems: "baseline", gap: 6, whiteSpace: "nowrap" }}>
                                      {sale !== null && <span style={{ fontSize: 13, color: "#94a3b8", textDecoration: "line-through" }}>{list.toLocaleString()}P</span>}
                                      <span style={{ fontSize: 16, fontWeight: 800, color: pay ? "#1c1917" : "#059669" }}>
                                        {sale !== null ? (pay ? `${pay.toLocaleString()}P` : "무료 수강") : formatLecturePrice(item)}
                                      </span>
                                    </span>
                                  );
                                })()}
                                <span style={{ fontSize: 13, fontWeight: 700, color: "#059669" }}>
                                  수강신청 ›
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}

            </div>
          </section>

          {/* ━━━ 6. FAQ (자주 묻는 질문 아코디언) ━━━ */}
          <section style={{ padding: "65px 0 75px", backgroundColor: "#f8fafc", borderTop: "1px solid #e2e8f0" }}>
            <div style={{ maxWidth: 860, margin: "0 auto", padding: "0 24px" }}>
              
              <div style={{ textAlign: "center", marginBottom: 36 }}>
                <span style={{ fontSize: 13, fontWeight: 800, color: "#059669", letterSpacing: "1px", textTransform: "uppercase" }}>
                  FAQ
                </span>
                <h2 style={{ fontSize: "26px", fontWeight: 800, color: "#1c1917", margin: "6px 0 0 0" }}>
                  자주 묻는 질문
                </h2>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {FAQS.map((faq, index) => {
                  const isOpen = openFaqIndex === index;
                  return (
                    <div
                      key={index}
                      style={{
                        backgroundColor: "#ffffff",
                        border: isOpen ? "1.5px solid #059669" : "1px solid #e2e8f0",
                        borderRadius: 12,
                        overflow: "hidden",
                        transition: "all 0.2s ease",
                        boxShadow: isOpen ? "0 4px 16px rgba(5, 150, 105, 0.08)" : "none",
                      }}
                    >
                      <button
                        onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                        style={{
                          width: "100%",
                          padding: "20px 24px",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          backgroundColor: "#ffffff",
                          border: "none",
                          cursor: "pointer",
                          textAlign: "left",
                          gap: 16,
                        }}
                      >
                        <span style={{ fontSize: 16, fontWeight: 700, color: isOpen ? "#065f46" : "#1e293b", lineHeight: 1.4 }}>
                          Q. {faq.q}
                        </span>
                        <span
                          style={{
                            transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                            transition: "transform 0.2s ease",
                            color: isOpen ? "#059669" : "#94a3b8",
                            fontSize: 14,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          ▼
                        </span>
                      </button>

                      {isOpen && (
                        <div
                          style={{
                            padding: "0 24px 22px 24px",
                            fontSize: 14.5,
                            color: "#334155",
                            lineHeight: 1.7,
                            borderTop: "1px solid #f1f5f9",
                            paddingTop: 16,
                          }}
                        >
                          {faq.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

            </div>
          </section>

          {/* ━━━ 7. FINAL CTA BANNER (하단 심플 배너) ━━━ */}
          <section style={{ backgroundColor: "#1a1613", color: "#ffffff", padding: "50px 0", textAlign: "center" }}>
            <div style={{ maxWidth: 800, margin: "0 auto", padding: "0 24px" }}>
              <h3 style={{ fontSize: 24, fontWeight: 800, margin: "0 0 10px 0" }}>
                지역 1등 부동산으로 성장하는 가장 확실한 1년
              </h3>
              <p style={{ fontSize: 15, color: "#a7f3d0", margin: "0 0 24px 0" }}>
                지금 가입하고 1년 동안 제공되는 모든 AI 실무 특강과 자료를 무제한으로 누리세요.
              </p>
              <button
                onClick={() => scrollToSection("study-lectures-section")}
                style={{
                  padding: "13px 32px",
                  background: "#059669",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: 8,
                  fontSize: 15,
                  fontWeight: 800,
                  cursor: "pointer",
                  boxShadow: "0 4px 16px rgba(5, 150, 105, 0.4)",
                }}
              >
                1년 특강 지금 시작하기 →
              </button>
            </div>
          </section>
        </>
      )}

      {/* ━━━ TAB 2: APPLICATIONS (내 수강신청 내역) ━━━ */}
      {activeTab === "applications" && (
        <main style={{ maxWidth: 1160, margin: "0 auto", padding: "40px 24px 80px" }}>
          <div style={{ background: "#ffffff", borderRadius: 14, padding: "32px 28px", border: "1px solid #d1fae5" }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: "#1c1917", margin: "0 0 20px 0" }}>📋 내 수강신청 내역</h2>
            {loadingEnrollments ? (
              <div style={{ textAlign: "center", padding: "60px 0", color: "#64748b" }}>수강 내역을 불러오는 중...</div>
            ) : enrollments.length === 0 ? (
              <div style={{ textAlign: "center", padding: "60px 20px", color: "#94a3b8" }}>
                <div style={{ fontSize: 44, marginBottom: 14 }}>📭</div>
                <div style={{ fontSize: 17, fontWeight: 700, color: "#1c1917", marginBottom: 8 }}>수강 신청 내역이 없습니다</div>
                <button
                  onClick={() => handleTabChange("lecture")}
                  style={{ marginTop: 12, padding: "8px 20px", background: "#1a1613", color: "#fff", border: "none", borderRadius: 8, fontSize: 13.5, fontWeight: 700, cursor: "pointer" }}
                >
                  특강 목록 둘러보기
                </button>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {enrollments.map((en: any) => (
                  <div key={en.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: 16, border: "1px solid #d1fae5", borderRadius: 8, background: "#fbf8f4" }}>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: "#1c1917", marginBottom: 4 }}>{en.lecture?.title || "특강"}</div>
                      <div style={{ fontSize: 13, color: "#64748b" }}>신청일: {en.created_at?.substring(0, 10)} | 결제: {en.points_paid?.toLocaleString() || 0} P</div>
                    </div>
                    <Link href={`/study_read?id=${en.lecture_id}`} style={{ padding: "8px 18px", background: "#059669", color: "#fff", borderRadius: 6, fontSize: 13, fontWeight: 700, textDecoration: "none" }}>
                      강의실 입장
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>
      )}

      {isAuthModalOpen && <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />}
    </div>
  );
}

