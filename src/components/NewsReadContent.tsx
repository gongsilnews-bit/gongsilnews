"use client";

import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { parseVideoUrl } from "@/components/admin/article_form/articleFormUtils";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

import { incrementArticleView } from "@/app/actions/article";
import { getComments, addComment, deleteComment, toggleCommentLike, editComment } from "@/app/actions/comment";
import { getArticleReactions, toggleArticleReaction } from "@/app/actions/reaction";
import { toggleArticleBookmark, getArticleBookmarks } from "@/app/actions/bookmark";
import AuthModal from "./AuthModal";
import BannerSlot from "./BannerSlot";
import ArticleAuthorAdSlot from "./ArticleAuthorAdSlot";
import AppInstallBand from "./AppInstallBand";
import ArticleAttachedVacancyCard from "./ArticleAttachedVacancyCard";
import { ArticleDetailPopularNewsWidget } from "./ArticleDetailPopularNewsWidget";
import { MobileArticleDetailPopularNewsWidget } from "@/app/m/_components/MobileArticleDetailPopularNewsWidget";
import BookmarkCategoryModal from "./BookmarkCategoryModal";
import { formatSection1 } from "@/utils/formatCategory";
import { getPermissionLevel, isAdminRole } from "@/utils/permissionCheck";
import { kakaoShareUrl } from "@/utils/kakaoShareUrl";
import { prepareSiteKakao } from "@/utils/siteKakao";

interface NewsReadContentProps {
  article: any;
  popularArticles: any[];
  initialAuthorRole?: string | null;
  initialAuthorEmail?: string | null;
  initialAuthorVacancies?: any[];
  initialAttachedVacancy?: any;
  /** 작성자 홈페이지 (Pro · Studio 로 쓸 수 있을 때만, actions/homepage getHomepageBase) — 기사 아래 [홈페이지 가기] (2026-10-29) */
  authorHomepage?: string;
  /**
   * 사이드바의 [많이 본 뉴스].
   * 포털에서는 켜 두고, 중개사 자기 도메인에서 읽는 기사에서는 끈다 —
   * 그 자리에 다른 기사를 늘어놓으면 읽던 사람이 그리로 샌다.
   */
  showPopularNews?: boolean;
  /**
   * 공유(카카오톡·URL 복사)로 내보낼 주소.
   * 비워두면 공실뉴스 포털 주소로 나간다. 중개사 도메인에서 읽을 때는 그 중개사의
   * 주소를 넘긴다 — 방문자가 퍼 나른 링크가 포털이 아니라 중개사에게 사람을 보낸다.
   */
  shareUrl?: string;
  /** 공유 카드에 붙는 매체 이름. 비우면 "공실뉴스" */
  shareSiteName?: string;
  /** 중개사 홈페이지 기사처럼 모바일 중심의 단일 컬럼으로 표시한다. */
  compactArticleLayout?: boolean;
  /** 추천 매물·인기 기사·배너가 들어가는 우측 사이드바를 숨긴다. */
  hideSidebar?: boolean;
  /**
   * 카테고리 줄 앞에 붙는 ‹ 뒤로가기.
   * 중개사 홈페이지에서 기사를 같은 탭으로 열었을 때만 쓴다 — 누르면 기사 화면이
   * 옆으로 밀려나가고 보고 있던 목록으로 돌아간다. 포털에는 목록으로 가는 길이
   * 따로 있어 켜지 않는다.
   */
  showBack?: boolean;
  /** 중개사 홈페이지: 공유 단추 옆에 [홈] (그 홈페이지 첫 화면으로, 2026-12-03 사장님) */
  homeSubdomain?: string;
  /**
   * 찜하기.
   * 공실뉴스 계정으로 로그인해야 동작하는데 중개사 도메인에는 로그인 쿠키가
   * 따라가지 않는다. 눌러도 로그인 창만 뜨므로 그쪽에서는 끈다.
   */
  showBookmark?: boolean;
  /**
   * 기자 이름과 [다른기사 보기] 링크.
   * 포털에는 기자 프로필 화면이 있지만 중개사 도메인에는 없다. 눌러도 포털로
   * 나가버리므로 그쪽에서는 글자만 남긴다.
   */
  showAuthorLinks?: boolean;
  /** 저작권 줄에 적히는 이름. 비우면 "공실뉴스" */
  copyrightName?: string;
  /**
   * 공유를 [URL 복사] 하나로만 둔다.
   * 고를 것이 둘이면 한 번 더 눌러야 하고, 카카오톡 공유는 SDK가 떠 있어야 한다.
   */
  copyOnlyShare?: boolean;
  /** 맨 아래 [목록으로 돌아가기] 버튼 */
  showBackToList?: boolean;
  /**
   * 추천(리액션)과 댓글.
   * 둘 다 공실뉴스 로그인이 있어야 쓰는 기능이라 중개사 도메인에서는 끈다.
   */
  showEngagement?: boolean;
  /** 기사 작성자 맞춤 광고(부동산 프로필) 슬롯 */
  showAuthorAd?: boolean;
  /** 앱 기사 화면용 — 제목·본문은 빼고 태그부터 아래(기자·광고·추천·댓글·목록·공실·많이 본 뉴스)만 (2026-11-16) */
  footerOnly?: boolean;
}

const FONT_SIZES = [
  { label: "작게", size: 16 },
  { label: "보통", size: 18 },
  { label: "크게", size: 20 },
  { label: "아주크게", size: 22 },
  { label: "최대크게", size: 24 },
];

export default function NewsReadContent({
  article,
  popularArticles,
  initialAuthorRole = null,
  initialAuthorEmail = null,
  initialAuthorVacancies = [],
  initialAttachedVacancy = null,
  authorHomepage = "",
  showPopularNews = true,
  shareUrl,
  shareSiteName,
  compactArticleLayout = false,
  hideSidebar = false,
  showBack = false,
  homeSubdomain,
  showBookmark = true,
  showAuthorLinks = true,
  copyrightName,
  copyOnlyShare = false,
  showBackToList = true,
  showEngagement = true,
  showAuthorAd = true,
  footerOnly = false,
}: NewsReadContentProps) {
  const pathname = usePathname() || "";
  const router = useRouter();
  const isMobile = compactArticleLayout || pathname.startsWith("/m");
  const basePath = isMobile ? "/m" : "";

  const scrollBarRef = useRef<HTMLDivElement>(null);
  const shareDropdownRef = useRef<HTMLDivElement>(null);
  const fontSizePopupRef = useRef<HTMLDivElement>(null);
  const [commentText, setCommentText] = useState("");
  // 공실뉴스 드론 영상 — 가운데 흐린 로고 · 전체 화면에서도 로고 · 다운로드 막기 (2026-11-09 사장님)
  // 드론 영상 전체 화면 — 로고가 든 상자째로 (영상만 키우면 로고가 사라진다). 크롬은 누른 그 순간에만 전체 화면을 허락해서
  //  기본 단추는 숨기고(nofullscreen) 우리 단추·두 번 누르기로 바로 상자를 키운다 (2026-11-09 사장님: "전체 화면 가능하게")
  useEffect(() => {
    const toggle = (box: HTMLElement) => {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      else void box.requestFullscreen?.().catch(() => {});
    };
    const onClick = (e: MouseEvent) => {
      const btn = (e.target as HTMLElement | null)?.closest?.(".gs-drone-fs");
      const box = btn?.closest<HTMLElement>(".gs-drone-box");
      if (box) { e.preventDefault(); toggle(box); }
    };
    const onDbl = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      const box = t instanceof HTMLVideoElement ? t.closest<HTMLElement>(".gs-drone-box") : null;
      if (box) { e.preventDefault(); toggle(box); }
    };
    document.addEventListener("click", onClick);
    document.addEventListener("dblclick", onDbl);
    return () => { document.removeEventListener("click", onClick); document.removeEventListener("dblclick", onDbl); };
  }, []);
  const [viewCount, setViewCount] = useState(article.view_count || 0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Set article title globally for the sticky header
    if (article?.title) {
      window.dispatchEvent(new CustomEvent('setGlobalArticleTitle', { detail: article.title }));
    }

    const handleMessage = (e: MessageEvent) => {
      if (e.data?.type === 'CLOSE_VACANCY_OVERLAY') {
        window.history.back(); // Trigger popstate
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      window.dispatchEvent(new CustomEvent('setGlobalArticleTitle', { detail: null }));
    };
  }, [article?.title]);

  // 별도 기능 State
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showShareDropdown, setShowShareDropdown] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showFontSizePopup, setShowFontSizePopup] = useState(false);
  const [fontSizeIndex, setFontSizeIndex] = useState(1); // 기본: 보통(16px)

  // 댓글 State
  const [comments, setComments] = useState<any[]>([]);
  const [showAllComments, setShowAllComments] = useState(false);
  const [isSecretComment, setIsSecretComment] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUserName, setCurrentUserName] = useState<string | null>(null);
  const [isCommentsLoading, setIsCommentsLoading] = useState(true);

  // 대댓글(답글) State
  const [replyToCommentId, setReplyToCommentId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [isSecretReply, setIsSecretReply] = useState(false);

  // 댓글 수정 State
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState("");

  // 스티커(리액션) State
  const [reactionCounts, setReactionCounts] = useState<any>({ INFO: 0, INTERESTING: 0, AGREE: 0, ANALYSIS: 0, RECOMMEND: 0 });
  const [myReaction, setMyReaction] = useState<string | null>(null);

  // 로그인 모달 State
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // 커스텀 Confirm 모달 State
  const [confirmDialog, setConfirmDialog] = useState<{isOpen: boolean; message: string; onConfirm: () => void} | null>(null);

  // 이미지 줌(라이트박스) State
  const [zoomImage, setZoomImage] = useState<string | null>(null);

  const openZoomImage = (imageUrl: string) => {
    window.history.pushState({ modal: "news-image" }, "");
    setZoomImage(imageUrl);
  };

  const closeZoomImage = () => {
    if (window.history.state?.modal === "news-image") {
      window.history.back();
    } else {
      setZoomImage(null);
    }
  };

  useEffect(() => {
    const handleImageViewerBack = () => {
      if (zoomImage) setZoomImage(null);
    };

    window.addEventListener("popstate", handleImageViewerBack);
    return () => window.removeEventListener("popstate", handleImageViewerBack);
  }, [zoomImage]);

  // 작성자 정보 및 소속 공실 State
  const [authorRole, setAuthorRole] = useState<string | null>(initialAuthorRole);
  const [authorEmail, setAuthorEmail] = useState<string | null>(initialAuthorEmail);
  const [authorVacancies, setAuthorVacancies] = useState<any[]>(initialAuthorVacancies);
  const [attachedVacancy, setAttachedVacancy] = useState<any>(initialAttachedVacancy);

  // 기사 객체에서 첨부 공실 스냅샷 자동 복원
  useEffect(() => {
    if (!attachedVacancy && article?.article_media && Array.isArray(article.article_media)) {
      const media = article.article_media.find(
        (m: any) =>
          (m.media_type === "FILE" && m.filename === "ATTACHED_VACANCY") ||
          m.media_type === "ATTACHED_VACANCY"
      );
      if (media?.caption) {
        try {
          setAttachedVacancy(JSON.parse(media.caption));
        } catch (e) {}
      }
    }
  }, [article, attachedVacancy]);

  // 현재 열람자 권한 State
  const [viewerRole, setViewerRole] = useState<string | null>(null);
  const [viewerAgencyStatus, setViewerAgencyStatus] = useState<string | null>(null);
  const [viewerEmail, setViewerEmail] = useState<string | null>(null);

  // 사용자 정보 가져오기
  useEffect(() => {
    import("@/utils/supabase/client").then(({ createClient }) => {
      const supabase = createClient();
      supabase.auth.getUser().then(({ data }) => {
        if (data?.user) {
          setCurrentUserId(data.user.id);
          setViewerEmail(data.user.email || null);
          // 필요하면 user_metadata 에서 이름 가져오기
          setCurrentUserName(data.user.user_metadata?.name || data.user.email?.split("@")[0] || "익명");

          // 회원 권한(role) 가져오기
          supabase.from("members").select("role, agencies(status)").eq("id", data.user.id).single().then(res => {
            if (res.data) setViewerRole(res.data.role);
            const agency = Array.isArray(res.data?.agencies) ? res.data.agencies[0] : res.data?.agencies;
            setViewerAgencyStatus(agency?.status || null);
          });
        }
      });
    });
  }, []);

  // 댓글 및 리액션 가져오기
  useEffect(() => {
    if (article?.id) {
      getComments(article.id, currentUserId).then(res => {
        if (res.success && res.data) {
          setComments(res.data);
        }
        setIsCommentsLoading(false);
      });
      getArticleReactions(article.id, currentUserId).then(res => {
        if (res.success && res.counts) {
          setReactionCounts(res.counts);
          setMyReaction(res.myReaction || null);
        }
      });
      if (currentUserId) {
        getArticleBookmarks(currentUserId).then(res => {
          if (res.success && res.bookmarkIds) {
            setIsBookmarked(res.bookmarkIds.includes(article.id));
          }
        });
      }
    }
  }, [article?.id, currentUserId]);

  // 해시 링크 네비게이션 처리 (댓글 알림에서 이동 시)
  useEffect(() => {
    if (!isCommentsLoading) {
      const hash = window.location.hash;
      if (hash && hash.startsWith('#comment-')) {
        setTimeout(() => {
          const el = document.getElementById(hash.substring(1));
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            // 약간의 하이라이트 효과 (옵션)
            el.style.backgroundColor = '#eff6ff';
            el.style.transition = 'background-color 1.5s ease-out';
            setTimeout(() => {
              el.style.backgroundColor = 'transparent';
            }, 2000);
          }
        }, 300); // 렌더링 대기
      }
    }
  }, [isCommentsLoading, comments.length]);

  const loadComments = async () => {
    if (!article?.id) return;
    const res = await getComments(article.id, currentUserId);
    if (res.success && res.data) setComments(res.data);
  };

  const loadReactions = async () => {
    if (!article?.id) return;
    const res = await getArticleReactions(article.id, currentUserId);
    if (res.success && res.counts) {
      setReactionCounts(res.counts);
      setMyReaction(res.myReaction || null);
    }
  };

  const handleCommentSubmit = async () => {
    if (!currentUserId) {
      setConfirmDialog({
        isOpen: true,
        message: "의견을 남기려면 로그인이 필요합니다.\n로그인 화면으로 이동할까요?",
        onConfirm: () => setIsAuthModalOpen(true)
      });
      return;
    }
    if (!commentText.trim()) {
      setToastMessage("댓글 내용을 입력해주세요.");
      return;
    }
    
    const res = await addComment(article.id, commentText, isSecretComment, currentUserId, currentUserName || "익명", null);
    if (res.success) {
      setCommentText("");
      setIsSecretComment(false);
      loadComments();
    } else {
      setToastMessage("댓글 등록에 실패했습니다.");
    }
  };

  const handleReplySubmit = async (parentId: string) => {
    if (!currentUserId) {
      setConfirmDialog({
        isOpen: true,
        message: "의견을 남기려면 로그인이 필요합니다.\n로그인 화면으로 이동할까요?",
        onConfirm: () => setIsAuthModalOpen(true)
      });
      return;
    }
    if (!replyText.trim()) {
      setToastMessage("답글 내용을 입력해주세요.");
      return;
    }
    
    const res = await addComment(article.id, replyText, isSecretReply, currentUserId, currentUserName || "익명", parentId);
    if (res.success) {
      setReplyText("");
      setIsSecretReply(false);
      setReplyToCommentId(null);
      loadComments();
    } else {
      setToastMessage("답글 등록에 실패했습니다.");
    }
  };

  const handleToggleReaction = async (type: string) => {
    if (!currentUserId) {
      setConfirmDialog({
        isOpen: true,
        message: "의견을 남기려면 로그인이 필요합니다.\n로그인 화면으로 이동할까요?",
        onConfirm: () => setIsAuthModalOpen(true)
      });
      return;
    }
    const res = await toggleArticleReaction(article.id, currentUserId, type);
    if (res.success) loadReactions();
  };

  const handleEditSubmit = async (commentId: string) => {
    if (!currentUserId) return;
    if (!editingContent.trim()) {
      setToastMessage("수정할 내용을 입력해주세요.");
      return;
    }
    const res = await editComment(commentId, currentUserId, editingContent);
    if (res.success) {
      setEditingCommentId(null);
      setEditingContent("");
      loadComments();
    } else {
      setToastMessage("댓글 수정에 실패했습니다.");
    }
  };

  const handleToggleLike = async (commentId: string, type: 'LIKE'|'DISLIKE') => {
    if (!currentUserId) {
      setConfirmDialog({
        isOpen: true,
        message: "의견을 남기려면 로그인이 필요합니다.\n로그인 화면으로 이동할까요?",
        onConfirm: () => setIsAuthModalOpen(true)
      });
      return;
    }
    const res = await toggleCommentLike(commentId, currentUserId, type);
    if (res.success) loadComments();
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!currentUserId) return;
    if (confirm("댓글을 삭제하시겠습니까? (삭제 시 복구할 수 없습니다.)")) {
      const res = await deleteComment(commentId, currentUserId);
      if (res.success) {
        setToastMessage("댓글이 삭제되었습니다.");
        loadComments();
      }
      else setToastMessage("삭제에 실패했습니다.");
    }
  };

  useEffect(() => {
    setMounted(true);
    // 찜 상태 복원 (DB에서 가져오므로 localStorage 사용 안 함)
    // 글자 크기 복원
    const savedFs = localStorage.getItem("news_font_size_index");
    if (savedFs) {
      const idx = parseInt(savedFs, 10);
      if (!isNaN(idx) && idx >= 0 && idx < FONT_SIZES.length) setFontSizeIndex(idx);
    }
  }, [article.id]);

  // 날짜 포맷 (KST 기준 YYYY.MM.DD HH:mm)
  const formatDate = (dateStr: string) => {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    const parts = d.toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' }).split(' ');
    // "2026-06-01 09:46:00" → "2026.06.01 09:46"
    const datePart = parts[0].replace(/-/g, '.');
    const timePart = parts[1]?.substring(0, 5) || '00:00';
    return `${datePart} ${timePart}`;
  };

  useEffect(() => {
    if (article && article.id) {
      const storageKey = `gongsil_art_viewed_${article.id}`;
      const hasViewed = typeof window !== "undefined" && sessionStorage.getItem(storageKey);

      if (!hasViewed) {
        if (typeof window !== "undefined") {
          sessionStorage.setItem(storageKey, "1");
        }
        incrementArticleView(article.id).then((res) => {
          if (res.success && res.view_count !== undefined) {
            setViewCount(res.view_count);
          }
        });
      }
    }
  }, [article?.id]);

  // 기사 작성자의 권한 확인 및 공실 데이터 페칭은 서버에서 처리하여 props로 전달받음

  // 스크롤 진행 바 (리렌더링 방지)
  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
      if (scrollBarRef.current) {
        scrollBarRef.current.style.width = `${progress}%`;
      }
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // 외부 영역 클릭 시 팝업 닫기
  useEffect(() => {
    if (!showShareDropdown && !showFontSizePopup) return;
    const handleClick = (e: MouseEvent) => {
      if (showShareDropdown && shareDropdownRef.current && !shareDropdownRef.current.contains(e.target as Node)) {
        setShowShareDropdown(false);
      }
      if (showFontSizePopup && fontSizePopupRef.current && !fontSizePopupRef.current.contains(e.target as Node)) {
        setShowFontSizePopup(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [showShareDropdown, showFontSizePopup]);

  // 토스트 자동 사라짐
  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 2000);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // 카카오 SDK 로드
  useEffect(() => {
    const scriptId = "kakao-share-script";
    if (document.getElementById(scriptId)) return;
    const script = document.createElement("script");
    script.id = scriptId;
    script.src = "https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js";
    script.onload = () => {
      const Kakao = (window as any).Kakao;
      if (Kakao && !Kakao.isInitialized()) {
        const kakaoJsKey = process.env.NEXT_PUBLIC_KAKAO_JS_KEY || process.env.NEXT_PUBLIC_KAKAO_APP_KEY || "435d3602201a49ea712e5f5a36fe6efc";
        Kakao.init(kakaoJsKey);
      }
    };
    document.head.appendChild(script);
  }, []);

  // 찜하기 기능
  const toggleBookmark = async () => {
    if (!currentUserId) {
      setConfirmDialog({
        isOpen: true,
        message: "기사를 찜하려면 로그인이 필요합니다.\n로그인 화면으로 이동할까요?",
        onConfirm: () => setIsAuthModalOpen(true)
      });
      return;
    }

    const res = await toggleArticleBookmark(currentUserId, article.id);
    if (res.success) {
      setIsBookmarked(res.isBookmarked!);
      setToastMessage(res.isBookmarked ? "기본 폴더에 저장되었습니다." : "찜을 해제했습니다.");
      
      // 방금 찜을 추가한 경우 폴더 선택 모달을 띄움
      if (res.isBookmarked) {
        setShowCategoryModal(true);
      }
    } else {
      setToastMessage("오류: " + res.error);
    }
  };

  /**
   * 화면을 오른쪽으로 밀어낸 뒤 뒤로 간다.
   *
   * 곧바로 history.back() 을 부르면 기사가 툭 사라져서 어디로 갔는지 모른다.
   * 밀려나는 0.2초가 "이 화면이 닫히고 아래 있던 목록으로 돌아간다"를 말해준다.
   * 감쌀 상자가 없으면(포털) 그냥 뒤로만 간다.
   */
  const handleSlideBack = () => {
    // 카카오톡으로 받은 링크를 바로 연 사람은 뒤로 갈 곳이 없다. 그때는 이 중개사의
    // 홈페이지로 보낸다. 로컬·미리보기는 /sites/{주소} 아래라 그 경로를 살려서 간다.
    const leave = () => {
      if (window.history.length > 1) {
        window.history.back();
        return;
      }
      const m = window.location.pathname.match(/^\/sites\/[^/]+/);
      window.location.assign(m ? m[0] : "/");
    };

    const shell = document.getElementById("gs-article-slide");
    if (!shell) {
      leave();
      return;
    }
    shell.style.transition = "transform .22s ease-in, opacity .22s ease-in";
    shell.style.transform = "translateX(100%)";
    shell.style.opacity = "0";
    setTimeout(leave, 200);
  };

  // 내보낼 주소. 중개사 도메인에서 읽고 있으면 그 주소로 나간다.
  const outboundUrl = shareUrl || `https://gongsilnews.com/news/${article.article_no || article.id}`;
  const outboundSite = shareSiteName || "공실뉴스";

  // 카카오톡 공유
  const handleKakaoShare = async () => {
    const Kakao = (window as any).Kakao;
    if (!Kakao || !Kakao.isInitialized()) {
      setToastMessage("카카오 SDK 로드 중입니다. 잠시 후 시도해 주세요.");
      return;
    }
    const link = await prepareSiteKakao(); // 그 부동산 카카오 키가 있으면 그 앱으로 (카드 아래 이름이 그 부동산)
    Kakao.Share.sendDefault({
      objectType: "feed",
      content: {
        title: article.title,
        description: article.subtitle || `${formatSection1(article.section1)} | ${outboundSite}`,
        imageUrl: article.thumbnail_url || "",
        link: { mobileWebUrl: link(outboundUrl), webUrl: link(outboundUrl) },
      },
      buttons: [
        { title: "기사 보기", link: { mobileWebUrl: link(outboundUrl), webUrl: link(outboundUrl) } },
      ],
    });
    setShowShareDropdown(false);
  };

  // URL 복사
  const handleCopyUrl = () => {
    const url = outboundUrl;
    navigator.clipboard.writeText(url).then(() => {
      setToastMessage("URL이 복사되었습니다.");
    }).catch(() => {
      const input = document.createElement("input");
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
      setToastMessage("URL이 복사되었습니다.");
    });
    setShowShareDropdown(false);
  };

  // 글자 크기
  const handleFontSizeChange = (idx: number) => {
    setFontSizeIndex(idx);
    localStorage.setItem("news_font_size_index", String(idx));
  };

  // 인쇄
  const handlePrint = () => {
    const printWindow = window.open("", "_blank", "width=800,height=1000");
    if (!printWindow) return;
    const imgHtml = article.thumbnail_url ? `<img src="${article.thumbnail_url}" style="max-width:100%;max-height:400px;object-fit:contain;margin-bottom:16px;border-radius:8px;" />` : "";
    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="ko">
      <head>
        <meta charset="UTF-8">
        <title>${article.title} - 공실뉴스</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif; padding: 40px; color: #222; max-width: 800px; margin: 0 auto; background: #fff; }
          .header { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #1a73e8; padding-bottom: 20px; margin-bottom: 30px; }
          .header .logo { font-size: 24px; font-weight: 900; color: #1a73e8; display: flex; align-items: baseline; gap: 8px; }
          .header .sub { font-size: 13px; color: #666; font-weight: 500; }
          .title { font-size: 28px; font-weight: 800; color: #111; margin-bottom: 20px; line-height: 1.4; word-break: keep-all; }
          .meta { font-size: 14px; color: #555; margin-bottom: 30px; display: flex; align-items: center; gap: 12px; }
          .meta-divider { width: 1px; height: 12px; background: #ddd; }
          .content { font-size: 16px; color: #333; line-height: 1.8; margin-top: 30px; word-break: break-word; }
          .content img, .content iframe { max-width: 100%; border-radius: 8px; margin: 20px 0; }
          .footer { margin-top: 50px; border-top: 1px solid #ddd; padding-top: 20px; font-size: 12px; color: #888; text-align: center; }
          @media print { 
            body { padding: 20px; -webkit-print-color-adjust: exact; } 
            .content img, .content iframe { page-break-inside: avoid; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="logo">공실뉴스 <span class="sub">부동산 정보 채널</span></div>
          <div class="sub">인쇄일: ${new Date().toLocaleDateString("ko-KR")}</div>
        </div>
        <div class="title">${article.title}</div>
        <div class="meta">
          <span style="font-weight: 700; color: #222;">${article.author_name || "공실뉴스"} 기자</span>
          <span class="meta-divider"></span>
          <span>${formatDate(article.published_at || article.created_at)}</span>
        </div>
        ${imgHtml}
        <div class="content">${article.content || ""}</div>
        <div class="footer">본문에 포함된 모든 내용의 저작권은 공실뉴스에 있으며 무단전재 및 재배포를 금지합니다.<br/><br/>https://gongsilnews.com/news/${article.article_no || article.id}</div>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.onload = () => { printWindow.focus(); printWindow.print(); };
    setTimeout(() => { printWindow.focus(); printWindow.print(); }, 1500);
  };

  // 유튜브 ID 추출
  const extractYoutubeId = (url?: string, html?: string): string | null => {
    const rx = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([\w-]{11})/;
    if (url) { const m = url.match(rx); if (m) return m[1]; }
    if (html) { const m = html.match(rx); if (m) return m[1]; }
    return null;
  };
  // 맨 위 영상 — 유튜브 · 인스타 릴스 · 틱톡 (2026-12-13). 순서: 영상 주소 칸 → 본문 첫 영상 → 본문 속 유튜브 주소
  const topVideo = (() => {
    const fromUrl = parseVideoUrl(article.youtube_url);
    if (fromUrl) return fromUrl;
    for (const m of (article.content || "").matchAll(/<iframe[^>]*?\ssrc="([^"]+)"/gi)) { const v = parseVideoUrl(m[1]); if (v) return v; }
    const yt = extractYoutubeId(undefined, article.content);
    return yt ? parseVideoUrl(`https://youtu.be/${yt}`) : null;
  })();
  const youtubeId = topVideo?.id || null;
  const hasYoutube = !!topVideo; // 맨 위 영상이 있다 (유튜브만이 아님)
  const topVertical = !!topVideo && (topVideo.platform !== "youtube" || !!article.is_shorts);
  const topMaxW = topVideo?.platform === "instagram" ? 340 : topVertical ? 315 : "100%";

  // 따라오는 영상 (2026-12-22 사장님) — 기사를 내려 영상 자리가 지나가면, 재생하지 않았어도 영상이 화면에 붙어 따라온다 (자동재생은 없음)
  //  가로 유튜브: PC 오른쪽 아래 400×225 · 모바일 맨 위 가로 꽉 차게(머리줄을 덮음)
  //  세로(쇼츠·틱톡·인스타 릴스): PC 오른쪽 아래 세로 창 · 모바일 오른쪽 위 세로 작은 창 — 원래 크기로 그리고 줄여(scale) 보인다
  //  [✕] = 멈추고 제자리로, 영상 자리로 다시 올라갔다 내려오면 또 따라온다
  //  iframe 은 옮기지 않고 CSS 위치만 바꾼다 (DOM 을 옮기면 영상이 처음부터 다시 불러와짐)
  const canFloat = !!topVideo;
  const isIg = topVideo?.platform === "instagram";
  const topEmbed = topVideo ? (topVideo.platform === "youtube" ? `${topVideo.embed}?enablejsapi=1&playsinline=1` : topVideo.embed) : "";
  const vidSlotRef = useRef<HTMLDivElement>(null);
  const vidFrameRef = useRef<HTMLIFrameElement>(null);
  const [vidPast, setVidPast] = useState(false);     // 원래 자리가 화면 위로 지나갔나
  const [vidClosed, setVidClosed] = useState(false); // [✕]로 닫았나 (영상 자리가 다시 보이면 풀림)
  const [igKey, setIgKey] = useState(0);             // 인스타는 멈추는 명령이 없어 다시 불러와 멈춘다
  const vidFloat = canFloat && vidPast && !vidClosed;
  useEffect(() => {
    const el = vidSlotRef.current;
    if (!canFloat || !el) return;
    const top = isMobile ? 56 : 90; // 머리줄 아래로 영상이 다 지나가면
    const io = new IntersectionObserver(([en]) => {
      setVidPast(!en.isIntersecting && en.boundingClientRect.top < top);
      if (en.isIntersecting) setVidClosed(false);
    }, { rootMargin: `-${top}px 0px 0px 0px` });
    io.observe(el);
    return () => io.disconnect();
  }, [canFloat, mounted, isMobile]);
  const closeFloat = () => {
    const w = vidFrameRef.current?.contentWindow;
    try {
      if (topVideo?.platform === "youtube") w?.postMessage(JSON.stringify({ event: "command", func: "pauseVideo", args: [] }), "*");
      else if (topVideo?.platform === "tiktok") w?.postMessage({ type: "pause", "x-tiktok-player": true }, "*");
      else if (isIg) setIgKey((k) => k + 1);
    } catch { /* 영상이 없으면 그만 */ }
    setVidClosed(true);
  };
  // 세로 영상 — 원래 크기(nat)를 줄여서(sc) 보인다. 인스타는 위(계정)·아래 칸이 붙어 더 길다
  const nat = isIg ? { w: 340, h: 680 } : { w: 315, h: 560 };
  // 모바일 작은 창 키움 0.43 → 0.55 (인스타 0.38 → 0.48) — 12-22 사장님: "크기를 더 키워줘"
  const sc = topVertical ? (isMobile ? (isIg ? 0.48 : 0.55) : (isIg ? 0.6 : 0.714)) : 1;
  const vw = Math.round(nat.w * sc), vh = Math.round(nat.h * sc);
  const shadow = "0 6px 24px rgba(0,0,0,.35)";
  const floatBox: React.CSSProperties = topVertical
    ? (isMobile
      ? { position: "fixed", top: 64, right: "max(8px, calc(50% - 216px))", width: vw, height: vh, zIndex: 45, background: "#000", borderRadius: 8, overflow: "hidden", boxShadow: shadow }
      : { position: "fixed", bottom: 24, left: `min(calc(50% + 228px), calc(100% - ${vw + 24}px))`, width: vw, height: vh, zIndex: 10000, background: "#000", borderRadius: 8, overflow: "hidden", boxShadow: shadow })
    : (isMobile
      ? { position: "fixed", top: 0, left: "50%", transform: "translateX(-50%)", width: "100%", maxWidth: 448, height: "auto", aspectRatio: "16 / 9", zIndex: 45, background: "#000", boxShadow: "0 2px 8px rgba(0,0,0,.35)" }
      : { position: "fixed", bottom: 24, left: "min(calc(50% + 228px), calc(100% - 424px))", width: 400, height: 225, zIndex: 10000, background: "#000", borderRadius: 8, overflow: "hidden", boxShadow: shadow });
  // 유튜브 쇼츠는 줄이지(scale) 않고 작은 창 크기 그대로 그린다 — 휴대폰 크롬에서 줄인 유튜브 영상이 옆으로 찌그러져 나옴 (2026-12-22 사장님)
  //  틱톡·인스타는 작은 크기로 그리면 화면이 깨져서 원래 크기로 그리고 줄인다
  const zoomOk = mounted && /Android/i.test(navigator.userAgent);
  const frameStyle: React.CSSProperties = vidFloat && topVertical && topVideo?.platform !== "youtube"
    ? (zoomOk
      // 안드로이드 휴대폰 브라우저(네이버 앱 등)는 transform 으로 줄이면 인스타·틱톡 화면이 한 번 더 줄어 창 절반만 나온다 (2026-12-22)
      //  → zoom 으로 줄인다: 칸 크기 자체가 작아지고 안쪽은 원래 크기(nat)로 그려진다
      ? { position: "absolute", top: 0, left: 0, width: nat.w, height: nat.h, border: "none", zoom: sc } as React.CSSProperties
      : { position: "absolute", top: 0, left: 0, width: nat.w, height: nat.h, border: "none", transform: `scale(${sc})`, transformOrigin: "0 0" })
    : { position: "absolute", top: 0, left: 0, width: "100%", height: "100%", border: "none" };
  // 영상 캡션 (2026-12-13) — 본문 영상은 맨 위로 옮겨 보여 주므로, 그 영상 바로 밑에 붙어 있던 설명(캡션)도 함께 옮긴다.
  // 캡션 문단만 집는다: class="video-caption" 이거나, 예전 캡션 모양(회색 #6b7280 = rgb(107, 114, 128))
  const VIDEO_CAP = String.raw`<p(?=[^>]*(?:class="video-caption"|color:\s*(?:#6b7280|rgb\(107,\s*114,\s*128\))))([^>]*)>([\s\S]*?)<\/p>`;
  const videoCaption = (() => {
    if (!youtubeId || !article.content) return null;
    const m = article.content.match(new RegExp(String.raw`<iframe[^>]*${youtubeId}[^>]*>\s*<\/iframe>\s*<\/div>\s*` + VIDEO_CAP, "i"));
    if (!m) return null;
    const text = m[2].replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&").trim();
    if (!text) return null;
    const al = (m[1].match(/text-align:\s*(left|center|right)/i)?.[1] || "center").toLowerCase() as "left" | "center" | "right";
    return { text, align: al };
  })();

  const currentFontSize = FONT_SIZES[fontSizeIndex].size;

  return (
    <>
      <div ref={scrollBarRef} className="scroll-progress" style={{ width: 0 }}></div>

      {currentUserId && showCategoryModal && (
        <BookmarkCategoryModal
          isOpen={showCategoryModal}
          onClose={() => setShowCategoryModal(false)}
          userId={currentUserId}
          itemId={article.id}
          type="ARTICLE"
          onSuccess={() => setToastMessage("폴더 이동이 완료되었습니다.")}
        />
      )}

      {/* 닫기 — 공실 상세와 같은 모양. 화면에 붙여둬야 기사를 한참 내려가도 손이 닿는다 */}
      {showBack && (
        <button
          type="button"
          onClick={handleSlideBack}
          aria-label="닫기"
          style={{
            position: "fixed",
            top: 12,
            right: 12,
            width: 36,
            height: 36,
            background: "rgba(255,255,255,0.92)",
            border: "1px solid #ddd",
            borderRadius: "50%",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 22,
            fontWeight: "bold",
            color: "#333",
            lineHeight: 1,
            boxShadow: "0 2px 10px rgba(0,0,0,0.12)",
            zIndex: 100,
          }}
        >
          ×
        </button>
      )}

      {/* 열릴 때 확대 효과가 끝나면 transform 이 남지 않게 — 남으면 따라오는 영상(position:fixed)이 화면에 안 붙는다 (2026-12-22) */}
      <main className="container px-20 news-detail-page-container" style={{ position: "relative", animationFillMode: "backwards", willChange: "auto" }}>
        <div className="news-layout">
          {/* 본문 영역 */}
          <div className="news-read-area">
            {/* 앱 기사 화면 아래쪽만 (footerOnly, 2026-11-16) — 머리·본문은 앱이 직접 그린다 */}
            {!footerOnly && (<>
            <div className="detail-breadcrumb">
              [{formatSection1(article.section1)} &gt; {article.section2 || "전체"}]
            </div>
            <h1 className="detail-title" style={{ fontSize: `${currentFontSize + 10}px`, lineHeight: 1.35, transition: "font-size 0.2s ease" }}>{article.title}</h1>
            
            <div style={{ padding: "0", marginBottom: "30px", position: "relative" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "16px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <div style={{ fontSize: "15px", color: "#111", display: "flex", alignItems: "center", gap: "4px" }}>
                    {article.author_id && showAuthorLinks ? (
                      <Link 
                        href={`/${isMobile ? "m/" : ""}reporter/${article.author_id}`} 
                        style={{ 
                          fontWeight: "800", 
                          color: "#111", 
                          textDecoration: "none", 
                          cursor: "pointer",
                          transition: "color 0.2s"
                        }}
                        onMouseEnter={(e) => { e.currentTarget.style.textDecoration = 'underline'; e.currentTarget.style.color = '#3b82f6'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.textDecoration = 'none'; e.currentTarget.style.color = '#111'; }}
                      >
                        {article.author_name || "공실뉴스"}
                      </Link>
                    ) : (
                      <span style={{ fontWeight: "700" }}>{article.author_name || "공실뉴스"}</span>
                    )}
                    <span style={{ fontSize: "13px", color: "#666" }}>기자</span>
                  </div>
                  <div style={{ fontSize: "13px", color: "#888", display: "flex", alignItems: "center", gap: "8px" }}>
                    <span suppressHydrationWarning>배포 {formatDate(article.published_at || article.created_at)}</span>
                    {article.updated_at && (
                      <span suppressHydrationWarning>수정 {formatDate(article.updated_at)}</span>
                    )}
                  </div>
                </div>
              </div>
              
              {/* 기능 버튼 (조회수) */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", position: "relative", height: isMobile ? "20px" : "26px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", color: "#6b7280", fontWeight: "600", lineHeight: 1 }}>
                  <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                    <span>조회수</span> 
                    <span style={{ color: "#374151" }}>{viewCount}</span>
                  </span>
                </div>
                
                <div className="meta-stats" style={{ display: "flex", gap: isMobile ? "14px" : "18px", alignItems: "center", height: "100%" }}>
                  {showBookmark && (
                  <span className="meta-icon" title={isBookmarked ? "찜 해제" : "찜하기"} onClick={toggleBookmark} style={{ cursor: "pointer", color: isBookmarked ? "#1a73e8" : "#222", display: "flex", alignItems: "center" }}>
                    <svg width={isMobile ? "15" : "21"} height={isMobile ? "15" : "21"} viewBox="0 0 24 24" fill={isBookmarked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>
                  </span>
                  )}
                  
                  <span className="meta-icon" title="글자 크기" style={{ fontWeight: "400", display: "flex", alignItems: "baseline", gap: isMobile ? "1px" : "2px", letterSpacing: "-1px", cursor: "pointer", color: showFontSizePopup ? "#1a73e8" : "#222" }} onClick={() => { setShowFontSizePopup(!showFontSizePopup); setShowShareDropdown(false); }}>
                    <span style={{ fontSize: isMobile ? "10px" : "14px", lineHeight: 1 }}>가</span><span style={{ fontSize: isMobile ? "14px" : "20px", lineHeight: 1 }}>가</span>
                  </span>
                  
                  {/* 홈 — 중개사 홈페이지 첫 화면으로 (공유와 같은 모양) */}
                  {homeSubdomain && (
                    <span
                      className="meta-icon"
                      role="button"
                      aria-label="홈으로"
                      title="홈으로"
                      onClick={() => { const b = `/sites/${homeSubdomain}`; window.location.href = window.location.pathname.startsWith(b) ? b : "/"; }}
                      style={{ cursor: "pointer", color: "#374151", display: "inline-flex", alignItems: "center", justifyContent: "center", width: isMobile ? 30 : 36, height: isMobile ? 30 : 36, border: "1px solid #e5e7eb", borderRadius: 8, background: "#fff", boxSizing: "border-box" }}
                    >
                      <svg width={isMobile ? "16" : "19"} height={isMobile ? "16" : "19"} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M10 21v-6h4v6" /></svg>
                    </span>
                  )}

                  <span
                    className="meta-icon"
                    title={copyOnlyShare ? "공유하기 (주소 복사)" : "공유하기"}
                    onClick={() => {
                      setShowFontSizePopup(false);
                      if (copyOnlyShare) {
                        // 휴대폰은 공유창(카톡·문자·밴드…)을 바로 띄우고, 공유창이 없는 PC 는 주소 복사 (2026-12-02 사장님)
                        const touch = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
                        if (touch && typeof navigator !== "undefined" && (navigator as any).share) {
                          (navigator as any).share({ title: article?.title || "", url: outboundUrl }).catch(() => {});
                        } else handleCopyUrl();
                      }
                      else setShowShareDropdown(!showShareDropdown);
                    }}
                    // 매물 공유와 같은 모양 — 테두리 있는 둥근 네모 단추 (2026-12-02 사장님)
                    style={{ cursor: "pointer", color: showShareDropdown ? "#1a73e8" : "#374151", display: "inline-flex", alignItems: "center", justifyContent: "center", width: isMobile ? 30 : 36, height: isMobile ? 30 : 36, border: "1px solid #e5e7eb", borderRadius: 8, background: "#fff", boxSizing: "border-box" }}
                  >
                    {copyOnlyShare ? (
                      <svg width={isMobile ? "15" : "21"} height={isMobile ? "15" : "21"} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                    ) : (
                      <svg width={isMobile ? "15" : "18"} height={isMobile ? "15" : "18"} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
                    )}
                  </span>
                  
                  {/* Share Dropdown */}
                  {!copyOnlyShare && showShareDropdown && (
                    <div ref={shareDropdownRef} style={{ position: "absolute", top: "100%", right: 0, marginTop: "8px", background: "#fff", border: "1px solid #e0e0e0", borderRadius: "10px", boxShadow: "0 6px 24px rgba(0,0,0,0.15)", width: "200px", zIndex: 9999, overflow: "hidden", animation: "dropdownFadeIn 0.15s ease" }}>
                      <button onClick={handleKakaoShare} style={{ width: "100%", display: "flex", alignItems: "center", gap: "12px", padding: "14px 16px", background: "none", border: "none", borderBottom: "1px solid #f0f0f0", cursor: "pointer", fontSize: "14px", color: "#333", fontFamily: "inherit", transition: "background 0.15s" }} onMouseEnter={e => e.currentTarget.style.background = '#f8f9fa'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                        <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: "#FEE500", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="#3C1E1E"><path d="M12 3c-5.5 0-10 3.5-10 7.8 0 2.8 1.8 5.2 4.4 6.5l-1 3.7c-.1.3.3.6.5.4l4.3-2.9c.6.1 1.2.1 1.8.1 5.5 0 10-3.5 10-7.8S17.5 3 12 3z"></path></svg>
                        </div>
                        <span style={{ fontWeight: 600 }}>카카오톡 공유</span>
                      </button>
                      <button onClick={handleCopyUrl} style={{ width: "100%", display: "flex", alignItems: "center", gap: "12px", padding: "14px 16px", background: "none", border: "none", cursor: "pointer", fontSize: "14px", color: "#333", fontFamily: "inherit", transition: "background 0.15s" }} onMouseEnter={e => e.currentTarget.style.background = '#f8f9fa'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                        <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: "#f0f0f0", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#555" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
                        </div>
                        <span style={{ fontWeight: 600 }}>URL 복사</span>
                      </button>
                    </div>
                  )}

                  {/* FontSize Popup */}
                  {showFontSizePopup && (
                    <div ref={fontSizePopupRef} style={{ position: "absolute", top: "100%", right: 0, marginTop: "8px", background: "#fff", border: "1px solid #e0e0e0", borderRadius: "12px", boxShadow: "0 6px 24px rgba(0,0,0,0.15)", width: "280px", zIndex: 9999, padding: "20px", animation: "dropdownFadeIn 0.15s ease" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                        <span style={{ fontSize: "16px", fontWeight: 800, color: "#111" }}>글자크기</span>
                        <button onClick={() => setShowFontSizePopup(false)} style={{ background: "none", border: "none", fontSize: "20px", cursor: "pointer", color: "#999", padding: 0, lineHeight: 1 }}>✕</button>
                      </div>
                      <div style={{ display: "flex", gap: "6px", marginBottom: "12px" }}>
                        {FONT_SIZES.map((fs, idx) => (
                          <button
                            key={idx}
                            onClick={() => handleFontSizeChange(idx)}
                            style={{
                              flex: 1,
                              height: "44px",
                              border: fontSizeIndex === idx ? "2px solid #1a73e8" : "1px solid #ddd",
                              borderRadius: "8px",
                              background: fontSizeIndex === idx ? "#1a73e8" : "#fff",
                              color: fontSizeIndex === idx ? "#fff" : "#333",
                              fontSize: `${fs.size - 4}px`,
                              fontWeight: 700,
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              transition: "all 0.15s",
                              fontFamily: "inherit",
                            }}
                          >
                            가
                          </button>
                        ))}
                      </div>
                      <div style={{ display: "flex", gap: "4px" }}>
                        {FONT_SIZES.map((fs, idx) => (
                          <span key={idx} style={{ flex: 1, textAlign: "center", fontSize: "11px", color: fontSizeIndex === idx ? "#1a73e8" : "#999", fontWeight: fontSizeIndex === idx ? 800 : 400, letterSpacing: "-0.5px" }}>
                            {fs.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {article.subtitle && (
              <div className="article-subtitle-box" style={{ fontSize: `${currentFontSize + 2}px`, lineHeight: 1.5, transition: "font-size 0.2s ease" }}>{article.subtitle}</div>
            )}

            <div className="article-body" style={{ fontSize: currentFontSize, lineHeight: currentFontSize >= 20 ? 1.9 : 1.7 }}>
              {hasYoutube ? (
                <div className="article-img-wrap">
                  <div ref={vidSlotRef} style={{ position: "relative", width: "100%", maxWidth: topMaxW, ...(topVideo?.platform === "instagram" ? { height: 680 } : { aspectRatio: topVertical ? "9 / 16" : "16 / 9" }), margin: "0 auto", overflow: "hidden" }}>
                    {/* 안쪽 칸 — 평소엔 자리를 꽉 채우고, 따라올 땐 화면에 붙는다 (바깥 칸이 자리를 지켜 글이 튀지 않음) */}
                    <div style={vidFloat ? floatBox : { position: "absolute", inset: 0 }}>
                      {mounted && topVideo && (
                        <iframe key={igKey} ref={vidFrameRef} src={topEmbed} scrolling={topVideo.platform === "instagram" ? "no" : undefined} style={frameStyle} allowFullScreen allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" />
                      )}
                      {vidFloat && (
                        // button 이 아니라 div — 본문 안 button·role=button 은 globals.css 가 모두 숨긴다
                        <div onClick={closeFloat} aria-label="영상 닫기" title="닫기" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") closeFloat(); }}
                          style={{ position: "absolute", top: 6, right: 6, width: 28, height: 28, borderRadius: "50%", background: "rgba(0,0,0,.65)", color: "#fff", fontSize: 15, lineHeight: "28px", textAlign: "center", cursor: "pointer", zIndex: 2, userSelect: "none" }}>✕</div>
                      )}
                    </div>
                  </div>
                  {videoCaption && (
                    <p className="video-caption" style={{ fontSize: 13, color: "#6b7280", margin: "8px auto 0", maxWidth: topMaxW, textAlign: videoCaption.align, lineHeight: 1.5, whiteSpace: "pre-line" }}>{videoCaption.text}</p>
                  )}
                </div>
              ) : !hasYoutube && article.thumbnail_url && !(article.content && article.content.includes(article.thumbnail_url)) ? (
                <div className="article-img-wrap" style={{ position: "relative", width: "100%", aspectRatio: "16/9", overflow: "hidden", borderRadius: "8px", marginBottom: "16px" }}>
                  <Image src={article.thumbnail_url} alt={article.title} fill style={{ objectFit: "cover" }} sizes="100vw" />
                  <button 
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); openZoomImage(article.thumbnail_url!); }}
                    style={{ position: "absolute", bottom: "10px", right: "10px", width: "36px", height: "36px", background: "rgba(0,0,0,0.5)", color: "white", border: "none", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", backdropFilter: "blur(4px)", zIndex: 10, transition: "all 0.2s", boxShadow: "0 2px 6px rgba(0,0,0,0.3)" }}
                    onMouseEnter={(e) => e.currentTarget.style.background = "rgba(0,0,0,0.85)"}
                    onMouseLeave={(e) => e.currentTarget.style.background = "rgba(0,0,0,0.5)"}
                  >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                  </button>
                </div>
              ) : null}

              {article.content && (
                <div 
                  suppressHydrationWarning 
                  dangerouslySetInnerHTML={{ 
                    __html: article.content
                      .replace(/<button[^>]*class="editor-media-delete"[^>]*>.*?<\/button>/gi, '')
                      // 공실뉴스 드론 영상 — 가운데 로고(25%, 보이게) · 다운로드·오른쪽 클릭 막기 (2026-11-09 사장님). 본문을 그릴 때 함께 넣는다 — 그린 뒤 덧붙이면 다시 그릴 때 지워졌다
                      .replace(/<video((?:(?!>)[^])*?src="\/api\/drone\/[^"]*"[^>]*)>([\s\S]*?)<\/video>/gi, '<div class="gs-drone-box" style="position:relative;display:block;width:100%;"><video$1 controlslist="nodownload nofullscreen" disablepictureinpicture oncontextmenu="return false;">$2</video><button type="button" class="gs-drone-fs" title="전체 화면" aria-label="전체 화면" style="position:absolute;right:10px;top:10px;z-index:3;width:38px;height:38px;border:0;border-radius:8px;background:rgba(0,0,0,0.55);color:#fff;font-size:20px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;">⛶</button><div aria-hidden="true" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:10px;pointer-events:none;opacity:0.25;user-select:none;"><img src="/new_logo.png" alt="" style="width:13%;min-width:36px;max-width:90px;aspect-ratio:1;border-radius:50%;object-fit:cover;"><span style="color:#fff;font-weight:900;font-size:clamp(18px,4.2vw,40px);letter-spacing:-0.03em;text-shadow:0 1px 4px rgba(0,0,0,0.6);">공실뉴스</span></div></div>')
                      // 바깥 사이트 링크 = 새 탭 + nofollow (2026-12-13 사장님). 공실뉴스 안 링크는 그대로 — 예전 기사에도 똑같이
                      .replace(/<a\b([^>]*?)\bhref="([^"]+)"([^>]*)>/gi, (m: string, pre: string, href: string, post: string) => {
                        let external = false;
                        try { const h = new URL(href, "https://www.gongsilnews.com").hostname; external = /^https?:/i.test(href) && !/(^|\.)gongsilnews\.com$/i.test(h) && h !== "localhost"; } catch { external = false; }
                        if (!external) return m;
                        const strip = (x: string) => x.replace(/\s(?:target|rel)="[^"]*"/gi, "");
                        return `<a${strip(pre)} href="${href}"${strip(post)} target="_blank" rel="nofollow noopener noreferrer">`;
                      })
                      // 영상 캡션은 위 영상 밑으로 옮겼으니 본문에서는 뺀다 (영상 바로 뒤에 붙은 캡션 문단만)
                      .replace(new RegExp(String.raw`(<iframe[^>]*(?:youtube\.com\/embed|instagram\.com\/(?:reel|p)\/[\w-]+\/embed|tiktok\.com\/player\/v1)[^>]*>\s*<\/iframe>\s*<\/div>)\s*` + VIDEO_CAP, "gi"), "$1")
                      .replace(/<p[^>]*>\s*(?:<br>\s*)*<iframe[^>]*(?:youtube\.com\/embed|instagram\.com\/(?:reel|p)\/[\w-]+\/embed|tiktok\.com\/player\/v1)[^>]*>.*?<\/iframe>(?:\s*<br>\s*)*\s*<\/p>/gi, '')
                      .replace(/<div(?:(?!class="article-body")[^>]*)?>\s*(?:<br>\s*)*<iframe[^>]*(?:youtube\.com\/embed|instagram\.com\/(?:reel|p)\/[\w-]+\/embed|tiktok\.com\/player\/v1)[^>]*>.*?<\/iframe>(?:\s*<br>\s*)*\s*<\/div>/gi, '')
                      .replace(/<iframe[^>]*(?:youtube\.com\/embed|instagram\.com\/(?:reel|p)\/[\w-]+\/embed|tiktok\.com\/player\/v1)[^>]*>.*?<\/iframe>/gi, '')
                      .replace(/<img([^>]*)>/gi, '<div class="zoom-img-wrapper" style="position:relative; display:inline-block; max-width:100%;"><img$1 onload="if(this.nextElementSibling){this.nextElementSibling.style.opacity=\'1\';this.nextElementSibling.style.pointerEvents=\'auto\';}"><button class="zoom-btn" style="position:absolute; bottom:12px; right:12px; width:36px; height:36px; background:rgba(0,0,0,0.6); color:white; border:none; border-radius:50%; display:flex; align-items:center; justify-content:center; cursor:pointer; z-index:10; opacity:0; pointer-events:none; transition:opacity 0.3s ease; box-shadow:0 2px 6px rgba(0,0,0,0.3);"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg></button></div>')
                  }} 
                  onClick={(e) => {
                    const target = e.target as HTMLElement;
                    
                    const btn = target.closest('.zoom-btn');
                    if (btn) {
                      e.preventDefault();
                      e.stopPropagation();
                      const img = btn.previousElementSibling as HTMLImageElement;
                      if (img && img.tagName.toLowerCase() === 'img' && img.src) {
                        openZoomImage(img.src);
                      }
                      return;
                    }

                    const a = target.closest('a');
                    if (a && a.href) {
                      e.preventDefault();
                      const url = a.href;
                      try {
                        const urlObj = new URL(url);
                        if (urlObj.pathname === '/gongsil' || urlObj.pathname === '/m/gongsil') {
                          const id = urlObj.searchParams.get('id');
                          if (id) {
                            const targetPath = `${isMobile ? '/m' : ''}/gongsil?id=${encodeURIComponent(id)}`;
                            if (isMobile) {
                              router.push(targetPath);
                            } else {
                              window.open(targetPath, '_blank', 'noopener,noreferrer');
                            }
                            return;
                          }
                        }
                        
                        if (urlObj.origin === window.location.origin) {
                          router.push(urlObj.pathname + urlObj.search + urlObj.hash);
                        } else {
                          window.location.href = url;
                        }
                      } catch (err) {
                        window.location.href = url;
                      }
                    }
                  }}
                />
              )}
            </div>
            </>)}

            {article.article_keywords && article.article_keywords.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, margin: "24px 0", padding: "16px 0", borderTop: "1px solid #eee" }}>
                {article.article_keywords.map((kw: any, i: number) => (
                  <Link href={isMobile ? `/m/news?keyword=${encodeURIComponent(kw.keyword)}` : `/news_all?keyword=${encodeURIComponent(kw.keyword)}`} key={i} style={{ padding: "6px 14px", borderRadius: 20, background: "#fff", color: "#555", fontSize: 13, fontWeight: 500, border: "1px solid #ccc", textDecoration: "none", transition: "all 0.2s" }} onMouseEnter={e => e.currentTarget.style.background = '#f8f9fa'} onMouseLeave={e => e.currentTarget.style.background = '#fff'}>
                    #{kw.keyword}
                  </Link>
                ))}
              </div>
            )}

            {article.related_articles && article.related_articles.length > 0 && (
              <div style={{ margin: "8px 0 24px", padding: 16, background: "#f8f9fa", borderRadius: 10, border: "1px solid #eee" }}>
                <div style={{ fontSize: 14, fontWeight: 800, color: "#111", marginBottom: 10 }}>📎 관련기사</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {article.related_articles.map((ra: any) => (
                    <Link
                      key={ra.id}
                      href={isMobile ? `/m/news/${ra.id}` : `/news/${ra.id}`}
                      style={{ fontSize: 14, color: "#333", textDecoration: "none", display: "flex", alignItems: "center", gap: 6 }}
                      onMouseEnter={e => e.currentTarget.style.color = '#3b82f6'}
                      onMouseLeave={e => e.currentTarget.style.color = '#333'}
                    >
                      <span style={{ color: "#3b82f6" }}>ㄴ</span>
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ra.title}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div className="article-footer-bar" style={{ display: "flex", flexDirection: "column", gap: 16, alignItems: "stretch" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "12px", width: "100%" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                    {article.author_id && showAuthorLinks ? (
                      <Link 
                        href={isMobile ? `/m/reporter/${article.author_id}` : `/reporter/${article.author_id}`}
                        style={{ 
                          fontWeight: 800, 
                          color: "#111", 
                          fontSize: 16,
                          textDecoration: "none", 
                          cursor: "pointer",
                          transition: "color 0.2s"
                        }}
                        onMouseEnter={(e) => { e.currentTarget.style.textDecoration = 'underline'; e.currentTarget.style.color = '#3b82f6'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.textDecoration = 'none'; e.currentTarget.style.color = '#111'; }}
                      >
                        {article.author_name || "공실뉴스"}
                      </Link>
                    ) : (
                      <span style={{ fontWeight: 800, color: "#111", fontSize: 16 }}>{article.author_name || "공실뉴스"}</span>
                    )}
                    <span style={{ color: "#666", fontSize: 14 }}>기자</span>{/* 객원기자 표시 없앰 — 모두 "기자" (2026-11-19 사장님) */}
                    {article.author_id && showAuthorLinks && (
                      <>
                        <span style={{ color: "#ddd", fontSize: "12px" }}>|</span>
                        <Link 
                          href={isMobile ? `/m/reporter/${article.author_id}` : `/reporter/${article.author_id}`} 
                          style={{ 
                            color: "#666", 
                            fontSize: "13px", 
                            fontWeight: "600", 
                            textDecoration: "none",
                            transition: "color 0.2s"
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.color = '#3b82f6'; e.currentTarget.style.textDecoration = 'underline'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.color = '#666'; e.currentTarget.style.textDecoration = 'none'; }}
                        >
                          다른기사 보기
                        </Link>
                      </>
                    )}
                  </div>
                  {authorEmail && <div style={{ color: "#888", fontSize: 13 }}>{authorEmail}</div>}
                  {authorHomepage && showAuthorLinks && (
                    <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                      <a href={authorHomepage} target="_blank" rel="noopener" style={{ padding: "7px 14px", borderRadius: 8, background: "#111", color: "#fff", fontSize: 13, fontWeight: 700, textDecoration: "none" }}>홈페이지 가기 ›</a>
                      <a href={`${authorHomepage}/intake`} target="_blank" rel="noopener" style={{ padding: "7px 14px", borderRadius: 8, border: "1px solid #ddd", color: "#333", fontSize: 13, fontWeight: 700, textDecoration: "none" }}>물건 맡기기</a>
                    </div>
                  )}
                </div>
                <div style={{ color: "#888", fontSize: 13, borderTop: "1px solid #f0f0f0", paddingTop: 12 }}>저작권자 © {copyrightName || "공실뉴스"} 무단전재 및 재배포 금지</div>
              </div>
            </div>

            {/* ── 기사 작성자 맞춤 광고/배너 슬롯 (등록자정보와 추천합니다 사이) ── */}
            {showAuthorAd && <ArticleAuthorAdSlot article={article} />}

            {/* 모바일 기사 끝 = 공실뉴스 앱 설치 (2026-11-30 사장님: 채널 추가 말고 어플 설치, PC 는 없음) — 앱 아래쪽(footerOnly)·중개사 도메인 제외 */}
            {showEngagement && !footerOnly && isMobile && <AppInstallBand />}

            {/* 추천·댓글은 공실뉴스 로그인이 있어야 쓴다. 중개사 도메인에서는 통째로 뺀다 */}
            {showEngagement && (
              <>
            {/* ── 추천 (리액션) 섹션 ── */}
            <div className="recommend-section" style={{ marginTop: 40, paddingBottom: 24, borderBottom: "8px solid #f3f4f6" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 16 }}>
                <h3 style={{ fontSize: 16, fontWeight: 800, color: "#111", margin: 0 }}>이 기사를 추천합니다</h3>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", paddingBottom: "8px" }}>
                {[
                  { type: 'INFO', icon: '💡', label: '쏠쏠정보' },
                  { type: 'INTERESTING', icon: '🤓', label: '흥미진진' },
                  { type: 'AGREE', icon: '😊', label: '공감백배' },
                  { type: 'ANALYSIS', icon: '✨', label: '분석탁월' },
                  { type: 'RECOMMEND', icon: '👍', label: '후속강추' },
                ].map(rp => (
                  <div key={rp.type} onClick={() => handleToggleReaction(rp.type)} style={{ display: "flex", flexDirection: "column", alignItems: "center", cursor: "pointer", gap: 6, opacity: myReaction === rp.type ? 1 : 0.6, transition: "opacity 0.2s", flex: 1 }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                      <span style={{ fontSize: 24, lineHeight: 1 }}>{rp.icon}</span>
                      <span style={{ fontSize: 11, color: "#555", fontWeight: myReaction === rp.type ? "bold" : "normal", whiteSpace: "nowrap" }}>{rp.label}</span>
                    </div>
                    <span style={{ fontSize: 14, fontWeight: "bold", color: "#111" }}>{reactionCounts[rp.type] || 0}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="comments-section" style={{ marginTop: 24 }}>
              <div className="comment-header" style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: 20 }}>
                <div className="comment-count" style={{ fontSize: 18, fontWeight: 800 }}>{comments.length}개의 댓글</div>
              </div>
              
              <div className="comment-box" style={{ background: "#f9fafb", padding: 20, borderRadius: 12, border: "1px solid #e5e7eb", marginBottom: 30 }}>
                <div className="comment-user-name" style={{ fontSize: 14, fontWeight: 700, marginBottom: 8, color: currentUserId ? "#111" : "#9ca3af" }}>
                  {currentUserId ? currentUserName : "로그인이 필요합니다"}
                </div>
                <textarea 
                  className="comment-textarea" 
                  placeholder={currentUserId ? "댓글을 남겨보세요" : "의견을 남기려면 로그인이 필요합니다."} 
                  value={commentText} 
                  onChange={(e) => setCommentText(e.target.value.slice(0, 400))}
                  readOnly={!currentUserId}
                  onClick={() => {
                    if (!currentUserId) {
                      setConfirmDialog({
                        isOpen: true,
                        message: "의견을 남기려면 로그인이 필요합니다.\n로그인 화면으로 이동할까요?",
                        onConfirm: () => setIsAuthModalOpen(true)
                      });
                    }
                  }}
                  style={{ width: "100%", height: 80, padding: 12, border: "1px solid #d1d5db", borderRadius: 8, resize: "none", fontSize: 14, outline: "none", fontFamily: "inherit", background: "#fff", cursor: currentUserId ? "text" : "pointer" }}
                />
                <div className="comment-footer" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
                  <div style={{ fontSize: 13, color: "#6b7280", display: "flex", alignItems: "center", gap: 16 }}>
                    <span><span style={{ fontWeight: "bold", color: "#111" }}>{commentText.length}</span> / 400</span>
                    <label style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 4, color: "#4b5563" }}>
                      <input type="checkbox" checked={isSecretComment} onChange={e => setIsSecretComment(e.target.checked)} disabled={!currentUserId} style={{ accentColor: "#508bf5" }} /> 
                      비밀댓글
                    </label>
                  </div>
                  <button 
                    className="comment-submit-btn" 
                    onClick={handleCommentSubmit}
                    disabled={!currentUserId || !commentText.trim()}
                    style={{ padding: "8px 20px", background: currentUserId && commentText.trim() ? "#1a73e8" : "#9ca3af", color: "#fff", border: "none", borderRadius: 6, fontWeight: 700, cursor: currentUserId && commentText.trim() ? "pointer" : "not-allowed" }}
                  >
                    등록
                  </button>
                </div>
              </div>

              {isCommentsLoading ? (
                <div style={{ padding: 20, textAlign: "center", color: "#999", fontSize: 14 }}>댓글을 불러오는 중...</div>
              ) : comments.length === 0 ? (
                <div style={{ padding: 20, textAlign: "center", color: "#9ca3af", fontSize: 14 }}>첫 댓글을 남겨보세요.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  {(() => {
                    // 최상위 댓글 추출 및 대댓글 연결을 위한 구조화
                    const rootComments = comments.filter(c => !c.parent_id);
                    const getChildren = (parentId: string) => comments.filter(c => c.parent_id === parentId);
                    
                    const renderComment = (comment: any, depth: number = 0) => {
                      const isSecret = comment.is_secret;
                      const canViewSecret = !isSecret || (currentUserId === comment.author_id) || (currentUserId === article.author_id);
                      const children = getChildren(comment.id);

                      return (
                        <div key={comment.id} id={`comment-${comment.id}`} style={{ paddingLeft: depth * 24, borderBottom: "1px solid #f3f4f6", paddingBottom: 16 }}>
                          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: depth > 0 ? 16 : 0 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                              <span style={{ fontSize: 14, fontWeight: 700, display: "flex", alignItems: "center", gap: 4 }}>
                                {depth > 0 && <span style={{ color: "#9ca3af" }}>↳</span>}
                                {canViewSecret ? comment.author_name : "익명"}
                                {isSecret && <span style={{ fontSize: 11, color: "#ef4444", fontWeight: 600, border: "1px solid #fca5a5", padding: "1px 4px", borderRadius: 4 }}>비밀글</span>}
                              </span>
                              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                                <span style={{ fontSize: 12, color: "#9ca3af" }}>{formatDate(comment.created_at)}</span>
                                {currentUserId === comment.author_id && (
                                  <div style={{ display: "flex", gap: 8 }}>
                                    <button onClick={() => { setEditingCommentId(comment.id); setEditingContent(comment.content); }} style={{ border: "none", background: "none", color: "#6b7280", fontSize: 12, cursor: "pointer", padding: 0 }}>수정</button>
                                    <button onClick={() => handleDeleteComment(comment.id)} style={{ border: "none", background: "none", color: "#ef4444", fontSize: 12, cursor: "pointer", padding: 0 }}>삭제</button>
                                  </div>
                                )}
                              </div>
                            </div>
                            
                            {editingCommentId === comment.id ? (
                              <div style={{ marginTop: 8, padding: 12, background: "#f9fafb", borderRadius: 8, border: "1px solid #e5e7eb" }}>
                                <textarea 
                                  value={editingContent} 
                                  onChange={(e) => setEditingContent(e.target.value.slice(0, 400))}
                                  style={{ width: "100%", height: 60, padding: 12, border: "1px solid #d1d5db", borderRadius: 8, resize: "none", fontSize: 13, outline: "none", fontFamily: "inherit", background: "#fff", marginBottom: 8 }}
                                />
                                <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                                  <button onClick={() => setEditingCommentId(null)} style={{ padding: "6px 14px", background: "#fff", color: "#4b5563", border: "1px solid #d1d5db", borderRadius: 6, fontSize: 13, fontWeight: "bold", cursor: "pointer" }}>취소</button>
                                  <button onClick={() => handleEditSubmit(comment.id)} disabled={!editingContent.trim()} style={{ padding: "6px 14px", background: editingContent.trim() ? "#1a73e8" : "#9ca3af", color: "#fff", border: "none", borderRadius: 6, fontSize: 13, fontWeight: "bold", cursor: editingContent.trim() ? "pointer" : "not-allowed" }}>저장</button>
                                </div>
                              </div>
                            ) : (
                              <div style={{ fontSize: 14, color: canViewSecret ? "#374151" : "#9ca3af", lineHeight: 1.6, fontStyle: canViewSecret ? "normal" : "italic", whiteSpace: "pre-wrap" }}>
                                {canViewSecret ? comment.content : "비밀 댓글입니다. (작성자와 기사 작성자만 볼 수 있습니다.)"}
                              </div>
                            )}

                            {canViewSecret && !editingCommentId && (
                              <div style={{ display: "flex", gap: 12, marginTop: 4, alignItems: "center" }}>
                                <button onClick={() => handleToggleLike(comment.id, 'LIKE')} style={{ display: "flex", alignItems: "center", gap: 4, padding: "4px 8px", fontSize: 12, borderRadius: 16, border: comment.myLike === 'LIKE' ? "1px solid #3b82f6" : "1px solid #e5e7eb", background: comment.myLike === 'LIKE' ? "#eff6ff" : "#fff", color: comment.myLike === 'LIKE' ? "#3b82f6" : "#4b5563", cursor: "pointer" }}>
                                  👍 {comment.likeCount}
                                </button>
                                <button onClick={() => handleToggleLike(comment.id, 'DISLIKE')} style={{ display: "flex", alignItems: "center", gap: 4, padding: "4px 8px", fontSize: 12, borderRadius: 16, border: comment.myLike === 'DISLIKE' ? "1px solid #ef4444" : "1px solid #e5e7eb", background: comment.myLike === 'DISLIKE' ? "#fef2f2" : "#fff", color: comment.myLike === 'DISLIKE' ? "#ef4444" : "#4b5563", cursor: "pointer" }}>
                                  👎 {comment.dislikeCount}
                                </button>
                                <button onClick={() => {setReplyToCommentId(comment.id); setReplyText(''); setIsSecretReply(false);}} style={{ border: "none", background: "none", color: "#6b7280", fontSize: 12, cursor: "pointer", fontWeight: 600 }}>답글</button>
                              </div>
                            )}
                          </div>
                          
                          {/* 대댓글 입력 폼 */}
                          {replyToCommentId === comment.id && (
                            <div style={{ marginTop: 12, padding: 16, background: "#f3f4f6", borderRadius: 8, border: "1px solid #e5e7eb" }}>
                              <textarea 
                                placeholder="답글을 남겨보세요" 
                                value={replyText} 
                                onChange={(e) => setReplyText(e.target.value.slice(0, 400))}
                                style={{ width: "100%", height: 60, padding: 12, border: "1px solid #d1d5db", borderRadius: 8, resize: "none", fontSize: 13, outline: "none", fontFamily: "inherit", background: "#fff", marginBottom: 8 }}
                              />
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                <label style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 4, color: "#4b5563", fontSize: 13 }}>
                                  <input type="checkbox" checked={isSecretReply} onChange={e => setIsSecretReply(e.target.checked)} style={{ accentColor: "#508bf5" }} /> 
                                  비밀답글
                                </label>
                                <div style={{ display: "flex", gap: 8 }}>
                                  <button onClick={() => setReplyToCommentId(null)} style={{ padding: "6px 14px", background: "#fff", color: "#4b5563", border: "1px solid #d1d5db", borderRadius: 6, fontSize: 13, fontWeight: "bold", cursor: "pointer" }}>취소</button>
                                  <button onClick={() => handleReplySubmit(comment.id)} disabled={!replyText.trim()} style={{ padding: "6px 14px", background: replyText.trim() ? "#1a73e8" : "#9ca3af", color: "#fff", border: "none", borderRadius: 6, fontSize: 13, fontWeight: "bold", cursor: replyText.trim() ? "pointer" : "not-allowed" }}>답글 등록</button>
                                </div>
                              </div>
                            </div>
                          )}

                          {children.map(child => renderComment(child, depth + 1))}
                        </div>
                      );
                    };

                    const visibleRootComments = showAllComments ? rootComments : rootComments.slice(0, 5);
                    const hasMoreComments = !showAllComments && rootComments.length > 5;

                    return (
                      <>
                        {visibleRootComments.map(c => renderComment(c, 0))}
                        {hasMoreComments && (
                          <div style={{ textAlign: "center", marginTop: "16px" }}>
                            <button
                              onClick={() => setShowAllComments(true)}
                              style={{ padding: "10px 24px", background: "#f3f4f6", border: "1px solid #e5e7eb", borderRadius: "20px", color: "#4b5563", fontSize: "14px", fontWeight: "bold", cursor: "pointer", transition: "all 0.2s" }}
                              onMouseEnter={(e) => e.currentTarget.style.background = "#e5e7eb"}
                              onMouseLeave={(e) => e.currentTarget.style.background = "#f3f4f6"}
                            >
                              댓글 더보기 ({rootComments.length - 5}개)
                            </button>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}
            </div>
              </>
            )}

            <AuthModal
              isOpen={isAuthModalOpen}
              onClose={() => setIsAuthModalOpen(false)}
              initialTab="login"
            />

            {showBackToList && (
              <div style={{ marginTop: 60, paddingTop: 20, borderTop: "1px solid #ccc", textAlign: "center" }}>
                <button className="back-to-list" onClick={showBack ? handleSlideBack : () => window.history.back()}>목록으로 돌아가기</button>
              </div>
            )}
          </div>

          {/* 사이드바 */}
          {!hideSidebar && <div className="news-sidebar">
            {/* 1. 기사 연결 추천 공실 (유료 부동산 전용 1개 실매물 카드) */}
            {attachedVacancy && (
              <ArticleAttachedVacancyCard vacancy={attachedVacancy} isMobile={isMobile} />
            )}

            {/* 2. 많이 본 뉴스 (해당 기사 2차 카테고리 연동 + 기간 선택 독립 컴포넌트) */}
            {showPopularNews && (isMobile ? (
              <MobileArticleDetailPopularNewsWidget
                currentArticleId={article.id}
                section1={article.section1}
                section2={article.section2}
                allArticles={popularArticles}
                basePath={basePath}
              />
            ) : (
              <ArticleDetailPopularNewsWidget
                currentArticleId={article.id}
                section1={article.section1}
                section2={article.section2}
                allArticles={popularArticles}
                basePath={basePath}
              />
            ))}

            {/* 3. 광고 배너 */}
            <div style={{ marginBottom: 20 }}>
              <BannerSlot placement="SIDEBAR" />
            </div>
          </div>}
        </div>
      </main>

      {toastMessage && (
        <div style={{ position: "fixed", top: "30%", left: "50%", transform: "translateX(-50%)", background: "rgba(0,0,0,0.8)", color: "#fff", padding: "12px 28px", borderRadius: 8, fontSize: 14, fontWeight: "bold", zIndex: 999999, boxShadow: "0 4px 20px rgba(0,0,0,0.3)", whiteSpace: "nowrap", animation: "toastFadeIn 0.2s ease" }}>
          {toastMessage}
        </div>
      )}

      {/* 커스텀 Confirm 모달 (귀엽고 깜찍한 블랙박스 팝업) */}
      {/* 안내 창은 body 에 바로 그린다 — 모바일 기사는 미끄러지는 틀(transform) 안이라, 틀 안에 그리면 회색 덮개만 보이고 창은 긴 기사 한가운데(화면 밖)에 떴음 (2026-12-14) */}
      {confirmDialog?.isOpen && typeof document !== "undefined" && createPortal(
        <div style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", background: "rgba(0,0,0,0.4)", zIndex: 999999, display: "flex", alignItems: "center", justifyContent: "center", animation: "fadeIn 0.2s ease" }}>
          <div style={{ background: "#222", color: "#fff", padding: "24px 32px", borderRadius: 16, boxShadow: "0 10px 30px rgba(0,0,0,0.5)", textAlign: "center", minWidth: "min(320px, 88vw)", boxSizing: "border-box", animation: "popIn 0.2s ease" }}>
            <div style={{ fontSize: 16, fontWeight: "bold", marginBottom: 24, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>
              {confirmDialog.message}
            </div>
            <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
              <button onClick={() => setConfirmDialog(null)} style={{ padding: "10px 24px", borderRadius: 24, border: "2px solid #555", background: "transparent", color: "#ccc", fontSize: 14, fontWeight: "bold", cursor: "pointer", transition: "0.2s" }} onMouseEnter={e => {e.currentTarget.style.background = "#444"; e.currentTarget.style.color = "#fff"}} onMouseLeave={e => {e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#ccc"}}>
                아니요
              </button>
              <button onClick={() => { confirmDialog.onConfirm(); setConfirmDialog(null); }} style={{ padding: "10px 24px", borderRadius: 24, border: "none", background: "#f87171", color: "#fff", fontSize: 14, fontWeight: "bold", cursor: "pointer", transition: "0.2s" }} onMouseEnter={e => e.currentTarget.style.background = "#ef4444"} onMouseLeave={e => e.currentTarget.style.background = "#f87171"}>
                네!!
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* 이미지 라이트박스 (확대 보기) */}
      {zoomImage && (
        isMobile ? (
          typeof document !== "undefined" ? createPortal(
            <div style={{ position: "fixed", inset: 0, backgroundColor: "#000", zIndex: 99999999, display: "flex", flexDirection: "column" }}>
              <div style={{ padding: "16px", display: "flex", justifyContent: "flex-end", alignItems: "center", color: "#fff" }}>
                <button onClick={closeZoomImage} style={{ background: "none", border: "none", color: "#fff", fontSize: "24px", cursor: "pointer", padding: "4px" }}>✕</button>
              </div>
              <div
                style={{ flex: 1, position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}
                onClick={closeZoomImage}
              >
                <img src={zoomImage} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", userSelect: "none" }} alt="확대 이미지" />
              </div>
            </div>,
            document.body
          ) : null
        ) : (
          <div
            style={{ position: "fixed", top: 0, left: 0, width: "100vw", height: "100dvh", backgroundColor: "rgba(0,0,0,0.9)", zIndex: 99999999, display: "flex", alignItems: "center", justifyContent: "center", cursor: "zoom-out", animation: "fadeIn 0.2s ease" }}
            onClick={closeZoomImage}
          >
            <img src={zoomImage} style={{ maxWidth: "95vw", maxHeight: "95dvh", objectFit: "contain", userSelect: "none" }} alt="Zoomed" />
            <div style={{ position: "absolute", top: "20px", right: "20px", color: "white", fontSize: "36px", fontWeight: "300", cursor: "pointer", width: "40px", height: "40px", display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.5)", borderRadius: "50%", lineHeight: 1 }}>✕</div>
          </div>
        )
      )}

      <style>{`
        .gs-drone-box:fullscreen { background: #000; display: flex !important; align-items: center; justify-content: center; }
        .gs-drone-box:fullscreen video { width: 100% !important; height: 100% !important; max-width: none !important; object-fit: contain; border-radius: 0 !important; }
        @keyframes toastFadeIn { from { opacity: 0; transform: translateX(-50%) translateY(-10px); } to { opacity: 1; transform: translateX(-50%) translateY(0); } }
        @keyframes dropdownFadeIn { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes popIn { 0% { transform: scale(0.9); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
        @keyframes fadeIn { 0% { opacity: 0; } 100% { opacity: 1; } }
        @media (max-width: 768px) {
          .article-img-wrap, .article-body img, .article-body iframe {
            margin-left: -20px !important;
            margin-right: -20px !important;
            width: calc(100% + 40px) !important;
            max-width: none !important;
            border-radius: 0 !important;
          }
        }
        .article-body .zoom-btn:hover {
          background: rgba(0,0,0,0.85) !important;
        }
      `}</style>
    </>
  );
}
