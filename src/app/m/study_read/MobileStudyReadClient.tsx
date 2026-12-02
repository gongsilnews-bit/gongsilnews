"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import LecturePublicMaterialsModal from "@/components/LecturePublicMaterialsModal";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { getLectureDetail, createLectureReview, updateLectureReview, deleteLectureReview, enrollLecture, checkEnrollment } from "@/app/actions/lecture";
import { getPointBalance } from "@/app/actions/point";
import { createClient } from "@/utils/supabase/client";
import "./mobileStudyRead.css";

/* ── YouTube URL → embed URL ── */
const toEmbedUrl = (url: string): string => {
  if (!url) return "";
  const youtubeMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]+)/i);
  if (youtubeMatch && youtubeMatch[1]) {
    return `https://www.youtube.com/embed/${youtubeMatch[1]}?autoplay=1&rel=0`;
  }
  return url;
};

export default function MobileStudyReadClient({
  initialLecture,
  onClose,
}: {
  initialLecture: any;
  onClose?: () => void;
}) {
  const router = useRouter();
  const tabsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.body.classList.add("mobile-study-detail-sticky");
    return () => document.body.classList.remove("mobile-study-detail-sticky");
  }, []);

  const [activeTab, setActiveTab] = useState<"introduce" | "curriculum" | "review" | "creator">("introduce");
  const [lecture, setLecture] = useState<any>(initialLecture);

  useEffect(() => {
    if (initialLecture) {
      setLecture(initialLecture);
    }
  }, [initialLecture]);
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [newRating, setNewRating] = useState(5);
  const [newReview, setNewReview] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [userName, setUserName] = useState("익명");
  const [userRole, setUserRole] = useState<string>("");
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [editRating, setEditRating] = useState(5);
  const [editContent, setEditContent] = useState("");
  const [isReviewActionLoading, setIsReviewActionLoading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState("");

  /* ── 공개 자료 모달 ── */
  const [selectedMaterialLesson, setSelectedMaterialLesson] = useState<{
    title: string;
    materials: { material: any; globalIndex: number }[];
  } | null>(null);

  /* ── 수강 등록 상태 ── */
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [pointBalance, setPointBalance] = useState(0);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      if (data?.user) {
        setUser(data.user);
        const { data: member } = await supabase.from("members").select("name, role").eq("id", data.user.id).single();
        if (member?.name) {
          setUserName(member.name);
        } else {
          setUserName(data.user.user_metadata?.full_name || data.user.email?.split("@")[0] || "익명");
        }
        if (member?.role) {
          setUserRole(member.role);
        }
        const balRes = await getPointBalance(data.user.id);
        if (balRes.success) setPointBalance(balRes.balance);
      }
    });
  }, []);

  useEffect(() => {
    if (!lecture?.id || !user?.id) return;
    checkEnrollment(lecture.id, user.id).then((res) => {
      if (res.success) setIsEnrolled(res.enrolled);
    });
  }, [lecture?.id, user?.id]);

  const handleEnroll = async () => {
    if (!user) {
      alert("로그인이 필요합니다.");
      router.replace(`/m/login?returnTo=${encodeURIComponent(`/m/study_read?id=${lecture?.id}`)}`);
      return;
    }
    if (isEnrolled) {
      router.push(`/m/study_watch?id=${lecture.id}`);
      return;
    }
    const enrollCheck = await checkEnrollment(lecture.id, user.id);
    if (enrollCheck.success && enrollCheck.enrolled) {
      setIsEnrolled(true);
      router.push(`/m/study_watch?id=${lecture.id}`);
      return;
    }
    const dp = lecture.discount_price || lecture.price || 0;
    if (dp <= 0) {
      setEnrolling(true);
      const res = await enrollLecture(lecture.id, user.id);
      if (res.success) {
        setIsEnrolled(true);
        router.push(`/m/study_watch?id=${lecture.id}`);
      } else {
        alert(res.error || "오류가 발생했습니다.");
      }
      setEnrolling(false);
      return;
    }
    const balRes = await getPointBalance(user.id);
    if (balRes.success) setPointBalance(balRes.balance);
    setShowEnrollModal(true);
  };

  const confirmEnroll = async () => {
    if (!user || !lecture) return;
    setEnrolling(true);
    const res = await enrollLecture(lecture.id, user.id);
    if (res.success) {
      setIsEnrolled(true);
      setShowEnrollModal(false);
      if (res.balance !== undefined) setPointBalance(res.balance);
      alert("수강 등록이 완료되었습니다! 강의실로 이동합니다.");
      router.push(`/m/study_watch?id=${lecture.id}`);
    } else if (res.error === "insufficient_points") {
      alert(`포인트가 부족합니다.\n보유: ${(res as any).balance?.toLocaleString()}P\n필요: ${(res as any).required?.toLocaleString()}P`);
    } else {
      alert(res.error || "수강 등록 실패");
    }
    setEnrolling(false);
  };

  const openPreview = (videoUrl: string, title: string) => {
    const url = videoUrl || lecture?.chapters?.[0]?.lessons?.[0]?.video_url || lecture?.video_url;
    if (!url) {
      alert("미리보기 영상이 준비 중입니다.");
      return;
    }
    setPreviewUrl(url);
    setPreviewTitle(title || "미리보기 영상");
  };

  const handleKakaoShare = () => {
    const Kakao = (window as any).Kakao;
    if (!Kakao || !Kakao.isInitialized()) {
      navigator.clipboard.writeText(window.location.href);
      alert("링크가 복사되었습니다.");
      return;
    }
    const shareUrl = window.location.href;
    Kakao.Share.sendDefault({
      objectType: "feed",
      content: {
        title: lecture?.title,
        description: lecture?.category || "부동산특강 | 공실뉴스",
        imageUrl: lecture?.thumbnail_url || "",
        link: { mobileWebUrl: shareUrl, webUrl: shareUrl },
      },
      buttons: [{ title: "특강 보기", link: { mobileWebUrl: shareUrl, webUrl: shareUrl } }],
    });
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      alert("로그인이 필요합니다.");
      return;
    }
    if (!newReview.trim()) return;
    setIsSubmitting(true);
    const res = await createLectureReview({
      lecture_id: lecture.id,
      user_id: user.id,
      user_name: userName,
      rating: newRating,
      content: newReview.trim(),
    });
    if (res.success) {
      alert("후기가 등록되었습니다.");
      setNewReview("");
      const detail = await getLectureDetail(lecture.id);
      if (detail.success && detail.data) setLecture(detail.data);
    } else {
      alert(res.error || "등록 실패");
    }
    setIsSubmitting(false);
  };

  /* ── 모바일 리뷰 수정 시작 ── */
  const handleReviewEditStart = (rev: any) => {
    setEditingReviewId(rev.id);
    setEditRating(rev.rating || 5);
    setEditContent(rev.content || "");
  };

  /* ── 모바일 리뷰 수정 취소 ── */
  const handleReviewEditCancel = () => {
    setEditingReviewId(null);
    setEditRating(5);
    setEditContent("");
  };

  /* ── 모바일 리뷰 수정 제출 ── */
  const handleReviewUpdate = async (reviewId: string) => {
    if (!user) return;
    if (!editContent.trim()) {
      alert("후기 내용을 입력해주세요.");
      return;
    }
    setIsReviewActionLoading(true);
    const res = await updateLectureReview({
      review_id: reviewId,
      user_id: user.id,
      rating: editRating,
      content: editContent.trim(),
    });
    if (res.success) {
      alert("후기가 수정되었습니다.");
      setEditingReviewId(null);
      const detail = await getLectureDetail(lecture.id);
      if (detail.success && detail.data) setLecture(detail.data);
    } else {
      alert(res.error || "후기 수정에 실패했습니다.");
    }
    setIsReviewActionLoading(false);
  };

  /* ── 모바일 리뷰 삭제 ── */
  const handleReviewDelete = async (reviewId: string) => {
    if (!user) return;
    if (!confirm("작성하신 수강 후기를 삭제하시겠습니까?")) return;
    setIsReviewActionLoading(true);
    const res = await deleteLectureReview({
      review_id: reviewId,
      user_id: user.id,
    });
    if (res.success) {
      alert("후기가 삭제되었습니다.");
      if (editingReviewId === reviewId) setEditingReviewId(null);
      const detail = await getLectureDetail(lecture.id);
      if (detail.success && detail.data) setLecture(detail.data);
    } else {
      alert(res.error || "후기 삭제에 실패했습니다.");
    }
    setIsReviewActionLoading(false);
  };

  if (!lecture) {
    return (
      <div style={{ backgroundColor: "#fff", minHeight: "100vh", display: "flex", flexDirection: "column" }}>
        <div style={{ position: "sticky", top: 0, zIndex: 50, backgroundColor: "#fff", height: "50px", borderBottom: "1px solid #f1f5f9", display: "flex", alignItems: "center", padding: "0 16px" }}>
          <button onClick={() => onClose ? onClose() : router.back()} style={{ background: "none", border: "none", cursor: "pointer", padding: "4px" }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2.5"><polyline points="15 18 9 12 15 6" /></svg>
          </button>
          <div style={{ flex: 1, textAlign: "center", fontSize: "16px", fontWeight: 700, color: "#111827" }}>부동산특강</div>
        </div>
        <div style={{ textAlign: "center", padding: 80, color: "#999" }}>📭 등록된 강의가 없습니다.</div>
      </div>
    );
  }

  const rawChapters = lecture.chapters || [];
  const allLessons = rawChapters.flatMap((chapter: any, cIdx: number) =>
    (chapter.lessons || []).map((les: any, lIdx: number) => ({
      ...les,
      chapter_no: les.chapter_no ?? chapter.chapter_no ?? (cIdx + 1),
      lesson_no: les.lesson_no ?? (lIdx + 1),
    }))
  );
  const chapters = [{ lessons: allLessons }];
  const reviews = lecture.reviews || [];
  const totalLessons = chapters.reduce((sum: number, ch: any) => sum + (ch.lessons?.length || 0), 0);
  const displayPrice = lecture.discount_price !== null && lecture.discount_price !== undefined ? lecture.discount_price : lecture.price;

  return (
    <div className="study-read-entry" style={{ backgroundColor: "#ffffff", minHeight: "100vh", paddingBottom: "90px", fontFamily: "'Pretendard Variable', -apple-system, sans-serif", color: "#1e293b" }}>
      
      {/* ── 미리보기 모달 ── */}
      {previewUrl && (
        // 2026-11-16 사장님: 영상이 살짝 중간 아래에 떠 보임 — 앱 위 머리줄만큼 화면 가운데보다 내려가 보여서 아래 여백으로 조금 올린다
        <div onClick={() => setPreviewUrl(null)} style={{ position: "fixed", inset: 0, zIndex: 9999, background: "rgba(0,0,0,0.85)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px 16px 12vh" }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 500, background: "#1a1613", borderRadius: 12, overflow: "hidden", border: "1px solid #3a2c22", boxShadow: "0 20px 50px rgba(0,0,0,0.5)" }}>
            <div style={{ padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", background: "#1a1613", color: "#fff", borderBottom: "1px solid #3a2c22" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ background: "#059669", color: "#fff", fontSize: 11, fontWeight: 800, padding: "2px 6px", borderRadius: 4 }}>미리보기 VOD</span>
                <span style={{ fontSize: 13.5, fontWeight: 700 }}>{previewTitle || "미리보기 영상"}</span>
              </div>
              <button onClick={() => setPreviewUrl(null)} style={{ background: "none", border: "none", color: "#a7f3d0", fontSize: 20, cursor: "pointer" }}>✕</button>
            </div>
            {toEmbedUrl(previewUrl).includes("youtube.com/embed") ? (
              <div style={{ width: "100%", aspectRatio: "16/9" }}>
                <iframe src={toEmbedUrl(previewUrl)} title="preview" style={{ width: "100%", height: "100%", border: "none" }} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
              </div>
            ) : (
              <video src={previewUrl} controls autoPlay style={{ width: "100%", height: "100%", background: "#000" }} />
            )}
          </div>
        </div>
      )}

      {/* ── 공개 자료 모달 ── */}
      <LecturePublicMaterialsModal
        isOpen={!!selectedMaterialLesson}
        onClose={() => setSelectedMaterialLesson(null)}
        lessonTitle={selectedMaterialLesson?.title || ""}
        materials={selectedMaterialLesson?.materials || []}
        lectureId={lecture.id}
      />

      {/* ── 상단 고정 헤더 바 (뒤로가기 & 타이틀) ── */}
      <div style={{ position: "sticky", top: 0, zIndex: 50, backgroundColor: "#ffffff", height: "50px", borderBottom: "1px solid #e2e8f0", display: "flex", alignItems: "center", padding: "0 16px", justifyContent: "space-between" }}>
        <button onClick={() => onClose ? onClose() : router.back()} style={{ background: "none", border: "none", cursor: "pointer", padding: "4px", display: "flex", alignItems: "center", marginLeft: "-4px" }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1c1917" strokeWidth="2.5"><polyline points="15 18 9 12 15 6" /></svg>
        </button>
        <div style={{ flex: 1, textAlign: "center", fontSize: "16px", fontWeight: 800, color: "#1c1917" }}>
          부동산특강
        </div>
        {/* 공유 — 테두리 네모 + 점 세 개 (2026-12-02 사장님: 공유는 모두 이 모양) */}
        <button onClick={handleKakaoShare} aria-label="공유하기" style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, width: 34, height: 34, cursor: "pointer", padding: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", color: "#374151", boxSizing: "border-box" }}>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" /></svg>
        </button>
      </div>

      {/* ── 1. 썸네일 프리뷰 ── */}
      <div style={{ width: "100%", aspectRatio: "16/9", position: "relative", backgroundColor: "#1a1613" }}>
        {lecture.thumbnail_url ? (
          <Image src={lecture.thumbnail_url} alt={lecture.title} fill priority sizes="(max-width: 448px) 100vw, 448px" style={{ objectFit: "cover" }} />
        ) : (
          <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg, #1a1613 0%, #3a2c22 100%)", color: "#fff" }}>
            <span style={{ fontSize: 32, marginBottom: 4 }}>🎓</span>
            <span style={{ fontSize: 14, fontWeight: 700, color: "#34d399" }}>{lecture.category || "부동산특강"}</span>
          </div>
        )}
        <span style={{ position: "absolute", top: 12, left: 12, background: "#059669", color: "#fff", fontSize: 11, fontWeight: 800, padding: "2px 7px", borderRadius: 4 }}>
          VOD
        </span>

        {/* 썸네일 중앙 미리보기 버튼 */}
        {chapters?.[0]?.lessons?.[0]?.video_url && (
          <button
            onClick={() => openPreview(chapters[0].lessons[0].video_url, chapters[0].lessons[0].title || "1강. 미리보기")}
            style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              padding: "8px 16px",
              borderRadius: 24,
              background: "rgba(26, 21, 18, 0.85)",
              color: "#ffffff",
              border: "1px solid rgba(225, 85, 38, 0.4)",
              fontSize: 13,
              fontWeight: 800,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <span style={{ color: "#34d399", fontSize: 12 }}>▶</span>
            <span>미리보기 재생</span>
          </button>
        )}
      </div>

      {/* ── 2. 강의 제목 및 메타 정보 ── */}
      <div style={{ padding: "20px 16px 16px" }}>
        <span style={{ fontSize: 11.5, fontWeight: 700, color: "#047857", background: "#ecfdf5", padding: "2px 8px", borderRadius: 4, display: "inline-block", marginBottom: 8 }}>
          {lecture.category || "중개실무"}
        </span>
        <h1 style={{ fontSize: "19px", fontWeight: 800, color: "#1c1917", lineHeight: 1.35, margin: "0 0 8px 0", letterSpacing: "-0.3px" }}>
          {lecture.title}
        </h1>
        <p style={{ fontSize: "13.5px", color: "#64748b", lineHeight: 1.5, margin: "0 0 14px 0" }}>
          {lecture.short_description || "11만 부동산 전문가와 함께 1년 동안 실전 노하우를 배우고 성장하는 부동산특강 과정"}
        </p>

        {/* 뱃지들 */}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", fontSize: 12, fontWeight: 700 }}>
          <span style={{ background: "#059669", color: "#ffffff", border: "1px solid #059669", padding: "3px 8px", borderRadius: 4 }}>
            총 {totalLessons}강
          </span>
          {(Array.isArray(lecture.keywords)
            ? lecture.keywords
            : (Array.isArray(lecture.sidebar_copy?.keywords)
              ? lecture.sidebar_copy.keywords
              : ["1년(365일) 무제한 수강", "실무 서식 100% 제공"])
          ).map((kw: string, idx: number) => (
            <span
              key={idx}
              style={{ background: "#059669", color: "#ffffff", border: "1px solid #059669", padding: "3px 8px", borderRadius: 4 }}
            >
              {kw}
            </span>
          ))}
          <span style={{ display: "flex", alignItems: "center", gap: 3, color: "#d97706", marginLeft: "auto" }}>
            ★ {(lecture.rating || 4.9).toFixed(1)} ({lecture.review_count || reviews.length})
          </span>
        </div>
      </div>

      {/* ── 3. 윤자동 스타일 탭 바 ── */}
      <div ref={tabsRef} style={{ display: "flex", borderBottom: "1px solid #e2e8f0", padding: "0 16px", background: "#ffffff", position: "sticky", top: 50, scrollMarginTop: 50, zIndex: 40 }}>
        {[
          { id: "introduce", label: "소개" },
          { id: "curriculum", label: `커리큘럼 (${totalLessons})` },
          { id: "creator", label: "강사" },
          { id: "review", label: `후기 (${reviews.length})` },
        ].map((tab) => {
          const isSel = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                const wasSticky = tabsRef.current && tabsRef.current.getBoundingClientRect().top <= 51;
                setActiveTab(tab.id as typeof activeTab);
                if (wasSticky) requestAnimationFrame(() => tabsRef.current?.scrollIntoView({ block: "start" }));
              }}
              style={{
                flex: 1,
                padding: "12px 0",
                background: "none",
                border: "none",
                borderBottom: isSel ? "2.5px solid #059669" : "2.5px solid transparent",
                fontSize: 14,
                fontWeight: isSel ? 800 : 600,
                color: isSel ? "#1c1917" : "#64748b",
                cursor: "pointer",
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ── 4. 탭 본문 ── */}
      <div style={{ padding: "20px 16px" }}>
        {activeTab === "introduce" && (
          <div style={{ fontSize: 14, color: "#334155", lineHeight: 1.7 }}>
            <h3 style={{ fontSize: 16, fontWeight: 800, color: "#1c1917", margin: "0 0 12px 0" }}>
              특강 안내
            </h3>
            {lecture.description ? (
              lecture.description_html
                // AI HTML 통째: 모바일은 좌우 여백 없이 꽉 차게
                ? <div style={{ margin: "0 -16px" }} dangerouslySetInnerHTML={{ __html: lecture.description_html }} />
                : <div dangerouslySetInnerHTML={{ __html: lecture.description }} />
            ) : (
              <p>본 과정은 내일 당장 현장에서 계약을 쓰고 매물을 홍보할 수 있는 실전 노하우를 중심으로 구성되어 있습니다.</p>
            )}

            {/* 신뢰 박스 */}
            <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: "16px", marginTop: 24 }}>
              <div style={{ fontSize: 13.5, fontWeight: 800, color: "#1c1917", marginBottom: 8 }}>공실뉴스가 보장하는 혜택</div>
              <ul style={{ listStyle: "none", padding: 0, margin: 0, fontSize: 12.5, color: "#475569", lineHeight: 1.8 }}>
                <li>· 365일 무제한 모바일/PC 복습</li>
                <li>· 실무 서식 & AI 프롬프트 원본 파일 제공</li>
                <li>· 매월 최신 정책 및 실무 특강 자동 업데이트</li>
              </ul>
            </div>
          </div>
        )}

        {activeTab === "curriculum" && (() => {
          const allMaterials = lecture.materials || [];
          const commonPublicMaterials = allMaterials
            .map((m: any, idx: number) => ({ material: m, globalIndex: idx }))
            .filter(({ material }: any) => material.is_preview && (!material.scope || material.scope === "common"));

          return (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#1c1917" }}>
                  커리큘럼 <span style={{ fontSize: 12, color: "#64748b" }}>전체 {totalLessons}강</span>
                </div>

                {commonPublicMaterials.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedMaterialLesson({ title: `${lecture.title} · 공통 공개 자료`, materials: commonPublicMaterials })}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      padding: "3px 8px",
                      borderRadius: 5,
                      background: "#eff6ff",
                      color: "#1d4ed8",
                      border: "1px solid #bfdbfe",
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                    공통 자료{commonPublicMaterials.length > 1 ? ` (${commonPublicMaterials.length})` : ""}
                  </button>
                )}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {chapters.map((ch: any, chIdx: number) => (
                <div key={chIdx} style={{ border: "1px solid #e2e8f0", borderRadius: 8, overflow: "hidden", background: "#fff" }}>

                  <div>
                    {(ch.lessons || []).map((les: any, lesIdx: number) => {
                      const isPreview = les.is_preview || lesIdx === 0;
                      const allMaterials = lecture.materials || [];
                      const lessonPublicMaterials = allMaterials
                        .map((m: any, idx: number) => ({ material: m, globalIndex: idx }))
                        .filter(({ material }: any) => {
                          if (!material.is_preview) return false;
                          if (material.scope === "lesson") {
                            const matchChapter = material.chapter_no === undefined || material.chapter_no === les.chapter_no;
                            const matchLesson = material.lesson_no === les.lesson_no;
                            return matchChapter && matchLesson;
                          }
                          return false;
                        });

                      return (
                        <div key={les.id || lesIdx} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "11px 14px", borderBottom: "1px solid #f8fafc", fontSize: 13 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, minWidth: 0 }}>
                            <span style={{ fontSize: 11, fontWeight: 800, color: "#059669" }}>{String(lesIdx + 1).padStart(2, "0")}</span>
                            <span style={{ fontWeight: 600, color: "#1e293b", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{les.title}</span>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                            {lessonPublicMaterials.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setSelectedMaterialLesson({ title: les.title, materials: lessonPublicMaterials })}
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 3,
                                  padding: "2px 6px",
                                  borderRadius: 4,
                                  background: "#eff6ff",
                                  color: "#1d4ed8",
                                  border: "1px solid #bfdbfe",
                                  fontSize: 11,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                  <polyline points="14 2 14 8 20 8" />
                                </svg>
                                공개 자료{lessonPublicMaterials.length > 1 ? ` (${lessonPublicMaterials.length})` : ""}
                              </button>
                            )}

                            {isPreview ? (
                              <button
                                type="button"
                                onClick={() => { setPreviewUrl(les.video_url); setPreviewTitle(les.title); }}
                                style={{ padding: "2px 6px", borderRadius: 4, background: "#ecfdf5", color: "#047857", border: "1px solid #d1fae5", fontSize: 11, fontWeight: 700, cursor: "pointer" }}
                              >
                                미리보기
                              </button>
                            ) : (
                              <span style={{ fontSize: 11, color: "#94a3b8" }}>🔒</span>
                            )}
                            <span style={{ fontSize: 11, color: "#94a3b8" }}>{les.duration_minutes ? `${les.duration_minutes}분` : (les.duration || "8:04")}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ); })()}

        {activeTab === "review" && (
          <div>
            <form onSubmit={handleReviewSubmit} style={{ background: "#f8fafc", padding: "14px", borderRadius: 8, border: "1px solid #e2e8f0", marginBottom: 20 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
                <span style={{ fontSize: 12.5, fontWeight: 700 }}>별점:</span>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button type="button" key={star} onClick={() => setNewRating(star)} style={{ background: "none", border: "none", fontSize: 16, cursor: "pointer", color: star <= newRating ? "#d97706" : "#cbd5e1" }}>
                    ★
                  </button>
                ))}
              </div>
              <textarea rows={2} placeholder="수강 후기를 작성해 주세요" value={newReview} onChange={(e) => setNewReview(e.target.value)} style={{ width: "100%", padding: "8px", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: 13, boxSizing: "border-box" }} />
              <button type="submit" disabled={isSubmitting} style={{ marginTop: 8, width: "100%", padding: "8px 0", background: "#059669", color: "#fff", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 700 }}>
                {isSubmitting ? "등록 중..." : "후기 등록"}
              </button>
            </form>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {reviews.map((rev: any, i: number) => {
                const isOwner = user && (rev.user_id === user.id || userRole === "ADMIN" || userRole === "admin");
                const isEditing = editingReviewId === rev.id;

                if (isEditing) {
                  return (
                    <div key={rev.id || i} style={{ padding: "12px", background: "#f8fafc", border: "1.5px solid #059669", borderRadius: 8 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: "#334155" }}>별점 수정:</span>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            type="button"
                            key={star}
                            onClick={() => setEditRating(star)}
                            style={{ background: "none", border: "none", fontSize: 16, cursor: "pointer", color: star <= editRating ? "#d97706" : "#cbd5e1", padding: 0 }}
                          >
                            ★
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows={2}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        style={{ width: "100%", padding: "8px", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: 13, boxSizing: "border-box", background: "#fff" }}
                      />
                      <div style={{ display: "flex", justifyContent: "flex-end", gap: 6, marginTop: 8 }}>
                        <button
                          type="button"
                          onClick={handleReviewEditCancel}
                          disabled={isReviewActionLoading}
                          style={{ padding: "5px 12px", background: "#e2e8f0", color: "#475569", border: "none", borderRadius: 4, fontSize: 12, fontWeight: 600 }}
                        >
                          취소
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReviewUpdate(rev.id)}
                          disabled={isReviewActionLoading}
                          style={{ padding: "5px 14px", background: "#059669", color: "#fff", border: "none", borderRadius: 4, fontSize: 12, fontWeight: 700 }}
                        >
                          {isReviewActionLoading ? "저장 중..." : "수정 완료"}
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={rev.id || i} style={{ padding: "12px", background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                      <span style={{ fontSize: 11, color: "#d97706", fontWeight: 700 }}>{"★".repeat(rev.rating || 5)}</span>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11 }}>
                        <span style={{ color: "#94a3b8" }}>{rev.created_at?.substring(0, 10)}</span>
                        {isOwner && (
                          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                            <button
                              type="button"
                              onClick={() => handleReviewEditStart(rev)}
                              style={{ background: "none", border: "none", color: "#64748b", fontSize: 11, cursor: "pointer", textDecoration: "underline", padding: "0 2px" }}
                            >
                              수정
                            </button>
                            <span style={{ color: "#e2e8f0" }}>|</span>
                            <button
                              type="button"
                              onClick={() => handleReviewDelete(rev.id)}
                              disabled={isReviewActionLoading}
                              style={{ background: "none", border: "none", color: "#ef4444", fontSize: 11, cursor: "pointer", textDecoration: "underline", padding: "0 2px" }}
                            >
                              삭제
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                    <p style={{ fontSize: 13, color: "#334155", margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{rev.content}</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === "creator" && (
          <div style={{ background: "#f8fafc", padding: "18px", borderRadius: 10, border: "1px solid #e2e8f0" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
              <div style={{ width: 50, height: 50, borderRadius: "50%", background: "#1a1613", color: "#34d399", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 800, overflow: "hidden", flexShrink: 0 }}>
                {lecture.instructor_photo ? (
                  <img src={lecture.instructor_photo} alt={lecture.instructor_name || "강사"} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  "🎓"
                )}
              </div>
              <div>
                <div style={{ fontSize: 15, fontWeight: 800, color: "#1c1917", marginBottom: 2 }}>{lecture.instructor_name || "공실뉴스 강사진"}</div>
                <div style={{ fontSize: 12, color: "#059669", fontWeight: 700 }}>공실뉴스 공식 파트너 강사</div>
              </div>
            </div>
            {lecture.instructor_bio ? (
              <div
                style={{ fontSize: 13, color: "#475569", lineHeight: 1.65, margin: 0 }}
                dangerouslySetInnerHTML={{ __html: lecture.instructor_bio }}
              />
            ) : (
              <p style={{ fontSize: 13, color: "#475569", lineHeight: 1.6, margin: 0 }}>
                현직 1등 공인중개사, 프롬프트 엔지니어, 경공매 권리분석 전문가로 구성된 수석 강사진입니다.
              </p>
            )}
          </div>
        )}
      </div>

      {/* ── 5. 하단 고정 결제/수강 바 (Sticky Bottom Action Bar) ── */}
      <div style={{ position: "fixed", bottom: 0, left: 0, width: "100%", background: "#ffffff", borderTop: "1px solid #e2e8f0", padding: "12px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, zIndex: 50, boxSizing: "border-box" }}>
        <div>
          <div style={{ fontSize: 11, color: "#059669", fontWeight: 700 }}>1년(365일) 이용</div>
          <div style={{ fontSize: 18, fontWeight: 900, color: "#1c1917" }}>
            {displayPrice ? `${displayPrice.toLocaleString()}P` : "무료 수강"}
          </div>
        </div>

        <button
          onClick={handleEnroll}
          disabled={enrolling}
          style={{
            flex: 1,
            maxWidth: "240px",
            padding: "13px 0",
            background: isEnrolled ? "#065f46" : "#059669", // 강의실 입장하기 = 짙은 녹색 (2026-11-13)
            color: "#ffffff",
            border: "none",
            borderRadius: 8,
            fontSize: 15,
            fontWeight: 800,
            cursor: "pointer",
            boxShadow: "0 2px 8px rgba(5, 150, 105,0.3)",
          }}
        >
          {enrolling ? "처리 중..." : isEnrolled ? "강의실 입장하기 →" : displayPrice ? `${displayPrice.toLocaleString()}P 수강신청` : "무료 수강 시작하기 →"}
        </button>
      </div>

      {/* ── 결제 모달 ── */}
      {showEnrollModal && (
        <div style={{ position: "fixed", inset: 0, zIndex: 9999, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div style={{ width: "100%", maxWidth: 360, background: "#ffffff", borderRadius: 14, padding: "20px", boxSizing: "border-box" }}>
            <h3 style={{ fontSize: 16, fontWeight: 800, color: "#1c1917", margin: "0 0 10px 0" }}>수강 신청 확인</h3>
            <p style={{ fontSize: 13, color: "#475569", margin: "0 0 14px 0" }}>
              <strong>{lecture.title}</strong><br />1년(365일) 수강을 시작하시겠습니까?
            </p>
            <div style={{ background: "#f8fafc", padding: "10px 12px", borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 13, marginBottom: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <span style={{ color: "#64748b" }}>차감 포인트:</span>
                <span style={{ fontWeight: 800, color: "#dc2626" }}>-{displayPrice?.toLocaleString()} P</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#64748b" }}>보유 포인트:</span>
                <span style={{ fontWeight: 700, color: "#1c1917" }}>{pointBalance.toLocaleString()} P</span>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <button onClick={() => setShowEnrollModal(false)} style={{ padding: "10px 0", background: "#f1f5f9", color: "#475569", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 700 }}>취소</button>
              <button onClick={confirmEnroll} disabled={enrolling} style={{ padding: "10px 0", background: "#059669", color: "#fff", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 800 }}>{enrolling ? "결제 중..." : "결제 및 수강"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

