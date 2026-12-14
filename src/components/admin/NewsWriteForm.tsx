"use client";

import { GONGSIL_SECTION2, formatSection2 } from "@/utils/formatCategory";
import ArticleAiTool, { NAVY, parseArticleDraft, type ArticleDraft } from "@/components/admin/writing/ArticleAiTool";
import { studioSurface } from "@/components/admin/studioLight";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { saveArticle, getPhotoLibrary, togglePhotoFavorite, getArticleDetail, updateArticleMediaCaption, purgeReplacedArticlePhotos, saveVideoCover } from "@/app/actions/article";
import { adminGetMembers } from "@/app/admin/actions";
import { uploadArticleMediaDirect } from "@/utils/uploadDirect";
import { geocodeAddress } from "@/app/actions/geocode";
import { createClient } from "@/utils/supabase/client";
import { generateLocalVacancyArticle, type ArticleStyle, type ArticleLength } from "@/utils/generateLocalVacancyArticle";
import { isAdminRole } from "@/utils/permissionCheck";
import { getAuthorBanners, saveAuthorBanner, updateArticlesAdSettings, getArticleAdInfo, AuthorBanner } from "@/app/actions/articleAd";
import ArticleAuthorAdSlot from "@/components/ArticleAuthorAdSlot";
import ArticleAdSettingSlot from "./article_form/ArticleAdSettingSlot";
import ArticleVacancySlot from "./article_form/ArticleVacancySlot";
import { getAuthorEligibleVacancies, updateArticleAttachedVacancy } from "@/app/actions/articleVacancy";
import ArticlePhotoLibraryDrawer from "./article_form/ArticlePhotoLibraryDrawer";
import ArticlePhotoModals from "./article_form/ArticlePhotoModals";
import { parseVideoUrl, normalizeVideoUrl, VIDEO_PLATFORM_LABEL, type VideoPlatform } from "./article_form/articleFormUtils";
import PhotoMosaicEditor from "./article_form/PhotoMosaicEditor";
import ArticleStockModal, { type StockPick } from "./ArticleStockModal";
import { pixelateCanvasRegion } from "@/utils/imageMosaic";

import Link from "next/link";
import { lookupArticleLot } from "@/app/actions/articleLot";

/* ─── 타입 ─── */
type StatusType = "DRAFT" | "PENDING" | "APPROVED" | "REJECTED" | string;

/* ─── 가격 포맷터 ─── */
const formatKoreanPrice = (price: number | undefined | null) => {
  if (!price) return "0원";
  let val = Math.floor(price / 10000); // DB가 원 단위이므로 만원 단위로 변환
  if (val >= 10000) {
    const eok = Math.floor(val / 10000);
    const remainder = val % 10000;
    if (remainder > 0) {
      return `${eok}억 ${remainder}만원`;
    }
    return `${eok}억`;
  }
  return `${val}만원`;
};

// 실제 기사 화면 기본 글자 크기 (NewsReadContent FONT_SIZES "보통" = 18px) — 기사쓰기 본문도 같은 크기로 보여 준다
const ARTICLE_BASE_PX = 18;
const ARTICLE_BODY_WIDTH = 800; // PC 기사 화면 본문 폭
// 공실뉴스 바깥 주소인가 (바깥 = 새 탭 + nofollow)
const isExternalUrl = (url: string) => {
  try { const h = new URL(url, "https://www.gongsilnews.com").hostname; return !/(^|\.)gongsilnews\.com$/i.test(h) && h !== "localhost"; } catch { return false; }
};
// 글자 모양 3단계 (2026-12-13 사장님 확정) — 숫자 대신 쓰임새로: 작게 15 · 본문 18 · 소제목 21. em으로 넣어 독자가 글자 크기를 바꾸면 같이 커진다
const SMALL_TEXT_STYLE = "font-size: 0.833em; color: #6b7280;";
const HEADING_STYLE = "font-size: 1.167em; font-weight: 700; line-height: 1.5; margin: 28px 0 12px; color: #111827;";
// 글자색·배경색은 정해진 색만 (들쭉날쭉 금지)
const FORE_COLORS = [{ label: "기본", value: "#333333" }, { label: "남색", value: "#1e3a6e" }, { label: "빨강", value: "#d93025" }];
const BACK_COLORS = [{ label: "없음", value: "transparent" }, { label: "노랑", value: "#fff3a3" }, { label: "하늘", value: "#e0ecff" }];

export default function NewsWritePage({ initialIsMemberMode = false }: { initialIsMemberMode?: boolean } = {}) {
  const router = useRouter();

  /* ─── 상태 ─── */
  const [status, setStatus] = useState<StatusType>("DRAFT");
  const [publishDate, setPublishDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const [publishTime, setPublishTime] = useState(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  });
  const [isReserved, setIsReserved] = useState(false);
  const [section1, setSection1] = useState("");
  const [section2, setSection2] = useState("");
  const sectionRowRef = React.useRef<HTMLDivElement>(null);
  const [sectionWarn, setSectionWarn] = useState("");
  const [sectionShake, setSectionShake] = useState(0);
  /** 섹션 칸으로 올라가 알려 준다 */
  const warnSection = (msg: string) => {
    setSectionWarn(msg);
    setSectionShake((n) => n + 1);
    sectionRowRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  const [reporterName, setReporterName] = useState("김미숙");
  const [reporterEmail, setReporterEmail] = useState("master@gongsilnews.com");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [content, setContent] = useState("");
  const editorRef = React.useRef<HTMLDivElement>(null);
  const savedRangeRef = React.useRef<Range | null>(null);
  const [keyword, setKeyword] = useState("");
  const [keywords, setKeywords] = useState<string[]>([]);
  const [location, setLocation] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [isShortsRatio, setIsShortsRatio] = useState(false);
  const [videoItems, setVideoItems] = useState<{ url: string; videoId: string; platform?: VideoPlatform; caption: string; captionAlign?: 'left' | 'center' | 'right'; isShorts: boolean; isCover: boolean }[]>([]);
  /* ── 동영상 수정 모달 상태 ── */
  const [showVideoEditModal, setShowVideoEditModal] = useState(false);
  const [editVideoIdx, setEditVideoIdx] = useState(-1);
  const [editVideoUrl, setEditVideoUrl] = useState('');
  const [editVideoCaption, setEditVideoCaption] = useState('');
  const [editVideoCaptionAlign, setEditVideoCaptionAlign] = useState<'left' | 'center' | 'right'>('center');
  const [photoCollapsed, setPhotoCollapsed] = useState(false);
  const [videoCollapsed, setVideoCollapsed] = useState(false);
  const [fileCollapsed, setFileCollapsed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingLabel, setSavingLabel] = useState("저장 중입니다...");
  const savingRef = React.useRef(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [articleCoords, setArticleCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geocoding, setGeocoding] = useState(false);
  const [photoFiles, setPhotoFiles] = useState<{ file: File | null; preview: string; caption: string; isCover: boolean; size: number; align: string; captionAlign: string; mediaId?: string; replacedUrl?: string }[]>([]);
  const [attachFiles, setAttachFiles] = useState<{ file: File; name: string }[]>([]);
  const [loadArticleId, setLoadArticleId] = useState<string | null>(null);
  const [editCount, setEditCount] = useState<number>(0);
  /* 기사 콘텐츠 원본 스냅샷: 배너/광고만 변경 시 edit_count 증가 방지용 */
  const originalArticleRef = React.useRef<{ title: string; subtitle: string; content: string; section1: string; section2: string; youtubeUrl: string; keywords: string[] } | null>(null);

  /* ═══ ✨ AI 공실뉴스초안작성 상태 ═══ */
  const [myVacancies, setMyVacancies] = useState<any[]>([]);
  const [isLoadingVacancies, setIsLoadingVacancies] = useState(false);
  const [selectedVacancyId, setSelectedVacancyId] = useState("");
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  /** 방금 초안을 채웠음 — 알림창 대신 패널 안내로 알린다 */
  const [aiDraftDone, setAiDraftDone] = useState(false);

  // ── 기사 하단 광고등록 상태 (대표님 지시) ──
  const [writeAdType, setWriteAdType] = useState<"DEFAULT" | "BANNER" | "NONE">("NONE");
  const [writeAdMode, setWriteAdMode] = useState<"NEW" | "EXISTING">("NEW"); // 새 배너 등록하기 vs 기존 배너 가져오기
  const [writeAdBannerId, setWriteAdBannerId] = useState<string>("");
  const [writeAdBannerName, setWriteAdBannerName] = useState<string>("");
  const [writeAdFile, setWriteAdFile] = useState<File | null>(null);
  const [writeAdLinkUrl, setWriteAdLinkUrl] = useState<string>("");
  const [writeAdPreview, setWriteAdPreview] = useState<string>("");
  const [writeAdStartDate, setWriteAdStartDate] = useState<string>("");
  const [writeAdEndDate, setWriteAdEndDate] = useState<string>("");
  const [authorBanners, setAuthorBanners] = useState<AuthorBanner[]>([]);

  /* ═══ ✨ 좌측 패널 모드: 기본 글쓰기도구 vs AI 공실뉴스초안작성 ═══ */
  const [leftSidebarMode, setLeftSidebarMode] = useState<"tools" | "ai_chat">("tools");
  // 공실마케팅 앱 — 왼쪽은 대본 작성 모양의 "글쓰기 도구"(회원 AI 기사 초안), 화면 전체를 대본 작성 톤으로 (2026-11-03 사장님)
  const [studioMode, setStudioMode] = useState(false);
  // 앱 + 웹 회원 화면 — 왼쪽 글쓰기 도구·앱 모양 (2026-11-03 사장님: 웹도 앱과 같이, 최고관리자 화면은 예전 그대로)
  useEffect(() => { setStudioMode(studioSurface()); }, []);
  const [aiFilled, setAiFilled] = useState(false);
  // 나갈 때 묻기 (2026-11-16 사장님: 기사 쓰다가 뒤로가기·다른 메뉴로 나갈 때 임시저장 안 했으면 저장할 수 있게)
  //  손으로 고치거나(입력·붙여넣기·끌어 놓기) AI 초안이 채워지면 "고친 것 있음" → 왼쪽 메뉴·위 ←/→/새로고침·[← 목록으로]·탭 닫기 때 묻는다
  const [dirty, setDirty] = useState(false);
  const [leaveNext, setLeaveNext] = useState<(() => void) | null>(null);
  const markDirty = () => { if (!dirty) setDirty(true); };
  const guardLeave = (next: () => void) => (dirty ? setLeaveNext(() => next) : next());
  const applyStudioDraft = async (d: ArticleDraft) => {
    setDirty(true);
    setTitle(d.title);
    setSubtitle(d.subtitles.join("\n"));
    if (d.keywords.length) setKeywords(d.keywords);
    if (editorRef.current) {
      const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
      // 공실뉴스 단지 화면 캡처 → 기사 사진 (시세 그래프·로드뷰·실거래, 2026-11-03 사장님) — 첫 장이 대표 사진 (글쓰기 도구에서 고른 것)
      const photos = (await Promise.all((d.photos || []).map(async (p, i) => {
        try {
          const blob = await (await fetch(p.url)).blob();
          const file = await compressToWebP(new File([blob], `gongsil-price-${i + 1}.jpg`, { type: blob.type || "image/jpeg" }));
          return { ...p, file, preview: URL.createObjectURL(file) };
        } catch { return null; }
      }))).filter((x): x is NonNullable<typeof x> => Boolean(x));
      if (photos.length) setPhotoFiles((prev) => [...prev.map((x) => ({ ...x, isCover: prev.length ? x.isCover : false })), ...photos.map((p, i) => ({ file: p.file, preview: p.preview, caption: p.caption, isCover: !prev.length && i === 0, size: 960, align: "center", captionAlign: "center" }))] as typeof prev);
      const figure = (p: { preview: string; caption: string }) =>
        `<div class="inserted-photo" contenteditable="false" style="display: table; margin: 16px auto; text-align: center;">` +
        `<img src="${p.preview}" alt="${esc(p.caption)}" style="max-width: 960px; width: 100%; height: auto; border-radius: 6px; display: block;">` +
        `<p style="display: table-caption; caption-side: bottom; font-size: 13px; color: #6b7280; margin: 8px 0 0 0; text-align: center; line-height: 1.5;">${esc(p.caption)}</p></div><br>`;
      // 대표 사진(after 0)은 본문 맨 앞 (2026-11-03 사장님 "대표사진은 기사 맨 앞에")
      // 유튜브 기사 — 영상을 기사 맨 위에 (캡션은 영상 제목), 오른쪽 영상 칸에도 (2026-12-13 사장님)
      const pvTop = d.video ? parseVideoUrl(d.video.url) : null;
      const videoTop = pvTop
        ? `<div class="inserted-video" contenteditable="false" style="margin: 16px 0; text-align: center;">` +
          (pvTop.vertical
            ? `<div style="position: relative; width: 315px; height: 560px; margin: 0 auto;"><iframe src="${pvTop.embed}" style="width: 100%; height: 100%; border: none; border-radius: 8px;" allowfullscreen="true" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"></iframe></div>`
            : `<div style="position: relative; padding-bottom: 56.25%; height: 0; overflow: hidden; max-width: 100%;"><iframe src="${pvTop.embed}" style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: none; border-radius: 8px;" allowfullscreen="true" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"></iframe></div>`) +
          (d.video!.caption ? `<p class="video-caption" style="font-size: 13px; color: #6b7280; margin: 8px 0 0 0; text-align: center; line-height: 1.5;">${esc(d.video!.caption)}</p>` : "") +
          `</div><br>`
        : "";
      if (pvTop && d.video) {
        const v = d.video;
        setVideoItems((prev) => [{ url: v.url, videoId: pvTop.id, platform: pvTop.platform, caption: v.caption, captionAlign: "center", isShorts: pvTop.vertical, isCover: !prev.some((x) => x.isCover) }, ...prev.filter((x) => x.videoId !== pvTop.id)]);
      }
      editorRef.current.innerHTML = videoTop + photos.filter((x) => x.after === 0).map(figure).join("") + d.paragraphs.map((p, i) => `${p.heading ? `<p><b>■ ${esc(p.heading)}</b></p>` : ""}<p>${esc(p.text).replace(/\n/g, "<br>")}</p>${photos.filter((x) => x.after === i + 1).map(figure).join("")}`).join("<p><br></p>");
      editorRef.current.querySelectorAll<HTMLElement>(".inserted-photo").forEach((w) => createDeleteBtn(w, "photo"));
      editorRef.current.querySelectorAll<HTMLElement>(".inserted-video").forEach((w) => createDeleteBtn(w, "video"));
      setContent(editorRef.current.innerHTML);
    }
    setAiFilled(true);
    setTimeout(() => setAiFilled(false), 6000);
  };
  
  // ── 공실뉴스 매물 기사 초안 옵션 (스타일 · 분량) ──
  const [articleStyle, setArticleStyle] = useState<ArticleStyle>("news");
  const [articleLength, setArticleLength] = useState<ArticleLength>("normal");

  // 내 매물 목록 조회
  const fetchMyVacancies = async () => {
    setIsLoadingVacancies(true);
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        let query = supabase
          .from("vacancies")
          .select("id, vacancy_no, building_name, sido, sigungu, dong, trade_type, deposit, monthly_rent")
          .eq("owner_id", user.id)
          .neq("status", "DELETED")
          .order("created_at", { ascending: false });
        
        const { data, error } = await query.limit(100);
        if (!error && data) {
          setMyVacancies(data);
          if (data.length > 0) {
            setSelectedVacancyId(data[0].id);
          }
        }
      }
    } catch (err) {
      console.error("fetchMyVacancies error:", err);
    } finally {
      setIsLoadingVacancies(false);
    }
  };

  /* ── AI 초안 결과를 에디터에 즉시 주입하는 헬퍼 ── */
  const applyDraftToEditor = (draftData: any) => {
    if (!draftData) return;
    setDirty(true);
    if (draftData.title) setTitle(draftData.title);
    if (draftData.subtitle) setSubtitle(draftData.subtitle.replaceAll('\\n', '\n'));
    setSection1("공실뉴스");
    if (draftData.section2) setSection2(draftData.section2);
    if (draftData.keywords && Array.isArray(draftData.keywords)) {
      setKeywords(draftData.keywords);
    }
    if (editorRef.current && draftData.content_article) {
      editorRef.current.innerHTML = parseMarkdownToHtml(draftData.content_article);
      setContent(editorRef.current.innerHTML);
    }
  };

  /* ── 공실마케팅에서 보낸 기사 초안 받기 (?studioDraft=<공실ID>) ──
     뉴스·SNS발행의 [기사쓰기 화면으로 보내기]. 앱(window.gongsilStudio)이 초안과 사진(data URL)을 넘겨주면
     평소 사진 올리기와 같은 길(WebP 압축 → blob 미리보기 → 저장할 때 업로드)로 넣고, 본문에 자리대로 끼운다.
     본문·사진 모양은 크롬 확장 content-admin.js buildBodyHtml 과 같다. [기사 등록]은 회원이 누른다. */
  const studioDraftDoneRef = React.useRef(false);
  useEffect(() => {
    if (studioDraftDoneRef.current || typeof window === "undefined") return;
    const vacancyId = new URLSearchParams(window.location.search).get("studioDraft");
    type StudioDraft = { title: string; subtitles: string[]; paragraphs: string[]; keywords: string[]; saleKind: string; section1?: string; section2?: string; photos: { dataUrl: string; caption: string; isCover: boolean; slot: number }[] };
    const studio = (window as unknown as { gongsilStudio?: { article?: { exportDraft: (id: string) => Promise<StudioDraft | null> } } }).gongsilStudio;
    // 웹 공실관리 [SNS뉴스발행]이 남긴 초안 (2026-10-26) — 앱 초안과 같은 모양, 사진은 data URL 대신 공실 사진 주소
    const webDraft = (): StudioDraft | null => {
      try {
        const raw = vacancyId ? sessionStorage.getItem(`gsn-web-draft:${vacancyId}`) : null;
        return raw ? JSON.parse(raw) : null;
      } catch { return null; }
    };
    const fromWeb = !studio?.article ? webDraft() : null;
    if (!vacancyId || (!studio?.article && !fromWeb)) return;
    studioDraftDoneRef.current = true;

    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));
    const toFile = async (dataUrl: string, i: number) => {
      const blob = await (await fetch(dataUrl)).blob();
      return new File([blob], `gongsil-studio-${i + 1}.${blob.type.includes("png") ? "png" : "jpg"}`, { type: blob.type || "image/jpeg" });
    };
    (async () => {
      const d = fromWeb || (await studio!.article!.exportDraft(vacancyId));
      if (!d) return;
      // 에디터가 그려질 때까지 기다린다
      for (let i = 0; i < 50 && !editorRef.current; i++) await new Promise((r) => setTimeout(r, 100));
      if (!editorRef.current) return;

      setTitle(d.title || "");
      setSubtitle((d.subtitles || []).join("\n"));
      if (d.section1) {
        // 뉴스칼럼: AI 가 고른 1·2차 섹션
        setSection1(d.section1);
        setSection2(d.section2 || "");
      } else {
        setSection1("공실뉴스");
        if (d.saleKind) setSection2("경매/공매"); // 경매·공매 기사 (2026-11-04 섹션 나눔)
      }
      setKeywords(d.keywords || []);

      const photos = await Promise.all(
        d.photos.map(async (p, i) => {
          const compressed = await compressToWebP(await toFile(p.dataUrl, i));
          return { ...p, file: compressed, preview: URL.createObjectURL(compressed) };
        })
      );
      setPhotoFiles(photos.map((p, i) => ({ file: p.file, preview: p.preview, caption: p.caption, isCover: p.isCover || (i === 0 && !photos.some((x) => x.isCover)), size: 960, align: "center", captionAlign: "center" })));

      const figure = (p: { preview: string; caption: string }) =>
        `<div class="inserted-photo" contenteditable="false" style="display: table; margin: 16px auto; text-align: center;">` +
        `<img src="${p.preview}" alt="${esc(p.caption || "기사 이미지")}" style="max-width: 960px; width: 100%; height: auto; border-radius: 6px; display: block;">` +
        (p.caption ? `<p style="display: table-caption; caption-side: bottom; font-size: 13px; color: #6b7280; margin: 8px 0 0 0; text-align: center; line-height: 1.5;">${esc(p.caption)}</p>` : "") +
        `</div><br>`;
      const n = d.paragraphs.length;
      const at = (slot: number) => photos.filter((p) => p.slot === slot).map(figure).join("");
      let html = photos.filter((p) => p.isCover || p.slot === -1).map(figure).join("") + at(0);
      d.paragraphs.forEach((text, i) => {
        const style = text.startsWith("■") ? "margin: 24px 0 8px 0; line-height: 1.6; font-weight: 800; color: #111827;" : "margin: 0 0 16px 0; line-height: 1.8;";
        html += `<p style="${style}">${esc(text)}</p>` + at(i + 1);
      });
      html += photos.filter((p) => p.slot > n).map(figure).join("");

      editorRef.current.innerHTML = html;
      editorRef.current.querySelectorAll<HTMLElement>(".inserted-photo").forEach((w) => createDeleteBtn(w, "photo"));
      setContent(editorRef.current.innerHTML);
    })().catch((e) => console.error("[스튜디오 기사 초안] 받기 실패", e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── 공실 매물 정보로 기사 초안 생성 (API 호출 없이 로컬 템플릿) ── */
  const executeOptionWizardGenerate = async () => {
    if (!selectedVacancyId) return;
    setIsGeneratingAi(true);
    setAiDraftDone(false);
    // 초안은 순식간에 만들어진다. 최소 1초는 "작성 중"을 보여 준 뒤 채운다
    const startedAt = Date.now();

    try {
      const supabase = createClient();
      const { data: vacancy, error } = await supabase.from("vacancies").select("*").eq("id", selectedVacancyId).single();
      if (error || !vacancy) {
        alert("매물 정보를 불러오지 못했습니다." + (error ? `\n\n${error.message}` : ""));
        return;
      }

      const draft = generateLocalVacancyArticle(vacancy, articleStyle, articleLength);
      const wait = 1000 - (Date.now() - startedAt);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      applyDraftToEditor(draft);
      setAiDraftDone(true);
    } catch (err: any) {
      alert(`초안 작성 중 오류: ${err.message}`);
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const parseMarkdownToHtml = (md: string): string => {
    if (!md) return "";
    let html = md;
    html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
    html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
    html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
    html = html.replace(/^\s*\n\* (.*)/g, '<ul>\n<li>$1</li>\n</ul>');
    html = html.replace(/^\* (.*)/gim, '<li>$1</li>');
    html = html.replace(/\n/g, '<br />');
    return html;
  };

  /* ── 회원 모드 (URL 파라미터: role=member) ── */
  const [isMemberMode, setIsMemberMode] = useState(initialIsMemberMode);
  /* [블로그·SNS로만 쓰기] — 기사를 임시저장(DB, 회원당 10건)한 뒤, 그 제목·본문·사진으로 블로그·SNS 작업 화면 (2026-11-10 사장님 1안)
   *  공실뉴스에는 올라가지 않고 기사 4건에서도 빠지지 않는다. 나중에 기사관리 작성중에서 [승인신청]해도 된다 */
  const [snsOnlyBusy, setSnsOnlyBusy] = useState(false);
  // [블로그·SNS로만 쓰기]는 뉴스·SNS자동화 › SNS 글만의 [새로 만들기]로 왔을 때만 (2026-11-10 사장님: 기사쓰기에서는 "없애줘")
  const [fromSnsOnly, setFromSnsOnly] = useState(false);
  useEffect(() => { try { setFromSnsOnly(new URLSearchParams(window.location.search).get("from") === "sns"); } catch { /* */ } }, []);
  const toSnsOnly = async () => {
    const el = editorRef.current;
    const text = (el?.innerText || content.replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n\n").replace(/<[^>]+>/g, "")).replace(/\n{3,}/g, "\n\n").trim();
    if (!title.trim() || !text) { alert("제목과 본문을 쓴 뒤 눌러 주세요."); return; }
    const imgs = Array.from(el?.querySelectorAll("img") || []).map((im) => ({ url: im.getAttribute("src") || "", caption: im.getAttribute("alt") || "" })).filter((p) => /^(https?:|data:)/.test(p.url));
    setSnsOnlyBusy(true);
    // SNS 글만 10건은 서버(saveArticle)가 센다 — 임시저장 10건과 따로 (2026-11-10)
    try {
      setStatus("DRAFT");
      await handleSave("DRAFT", undefined, async () => {
        try {
          const { ensureStudioWebMember, studioBridge } = await import("./studio-web");
          await ensureStudioWebMember();
          const b = studioBridge<{ column: { create: (s: unknown) => Promise<{ id: string }> } }>();
          if (!b) throw new Error("이 화면을 새로고침한 뒤 다시 눌러 주세요.");
          const c = await b.column.create({ mode: "topic", angle: "", topic: { subject: title.trim(), intro: "", points: [], outro: "", memo: text }, media: imgs });
          // [SNS 글만] 메뉴에서 그 글의 블로그·SNS 작업 화면을 바로 연다 (기사 칸은 끈 채로 — StudioSnsSection 이 연다)
          localStorage.setItem("studio_news_category", "free");
          localStorage.setItem("studio_open_free", c.id);
          window.location.href = "/realty_admin?menu=sns";
        } catch (e) {
          alert(`임시저장은 됐어요. 블로그·SNS 화면을 열지 못했어요: ${e instanceof Error ? e.message : String(e)}`);
          window.location.href = memberReturnPath;
        }
      });
    } finally { setSnsOnlyBusy(false); }
  };

  const [memberReturnPath, setMemberReturnPath] = useState("/admin?menu=article");
  const [memberAuthorId, setMemberAuthorId] = useState<string | null>(null);

  /* ── 기사 하단 공실광고 연결 (유료 부동산 전용) ── */
  const [canAttachVacancy, setCanAttachVacancy] = useState(false);
  const [eligibleVacancies, setEligibleVacancies] = useState<any[]>([]);
  const [attachedVacancyId, setAttachedVacancyId] = useState("");
  const [attachedVacancyTitle, setAttachedVacancyTitle] = useState("");

  useEffect(() => {
    const authorId = memberAuthorId || currentUserId;
    if (!authorId) return;
    let alive = true;
    getAuthorEligibleVacancies(authorId).then(res => {
      if (!alive) return;
      setCanAttachVacancy(res.isPaid);
      setEligibleVacancies(res.vacancies || []);
    });
    return () => { alive = false; };
  }, [memberAuthorId, currentUserId]);

  /* ── 기자명 검색 (관리자 전용) ── */
  const [reporterSearchQuery, setReporterSearchQuery] = useState("");
  const [reporterSearchResults, setReporterSearchResults] = useState<any[]>([]);
  const [allMembers, setAllMembers] = useState<any[]>([]);
  const [showReporterDropdown, setShowReporterDropdown] = useState(false);
  const reporterDropdownRef = React.useRef<HTMLDivElement>(null);

  // 기자명 검색 필터
  useEffect(() => {
    if (!reporterSearchQuery.trim()) {
      setReporterSearchResults([]);
      return;
    }
    const q = reporterSearchQuery.toLowerCase();
    const filtered = allMembers.filter(m =>
      (m.name && m.name.toLowerCase().includes(q)) ||
      (m.email && m.email.toLowerCase().includes(q))
    ).slice(0, 8);
    setReporterSearchResults(filtered);
  }, [reporterSearchQuery, allMembers]);

  // 드롭다운 바깥 클릭 시 닫기
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (reporterDropdownRef.current && !reporterDropdownRef.current.contains(e.target as Node)) {
        setShowReporterDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  // 기자변경 버튼 클릭 시 회원목록 로드
  const handleOpenReporterSearch = () => {
    if (allMembers.length === 0) {
      adminGetMembers().then(res => {
        if (res.success && res.data) setAllMembers(res.data);
      });
    }
    setShowReporterDropdown(!showReporterDropdown);
  };

  /* ── 관련기사 관련 상태 ── */
  const [relatedArticles, setRelatedArticles] = useState<{id: string, title: string, section1: string, published_at: string}[]>([]);
  const [showRelatedArticleModal, setShowRelatedArticleModal] = useState(false);
  const [relatedArticlesDb, setRelatedArticlesDb] = useState<any[]>([]);

  /* ── 반려 사유 상태 ── */
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  /** 불러온 기사에 저장돼 있던 반려 사유 (상태 표시용) */
  const [savedRejectReason, setSavedRejectReason] = useState("");
  const REJECT_REASONS = [
    "사진 화질 불량 또는 이미지 누락",
    "제목 및 본문 오타 수정 요망",
    "사실 확인 필요 (내용 불충분)",
    "기타 사유 (직접 입력)"
  ];
  const [isRelatedArticlesLoading, setIsRelatedArticlesLoading] = useState(false);
  const [relatedArticleSearch, setRelatedArticleSearch] = useState('');

  const fetchRelatedArticles = async (searchKw: string = '') => {
    setIsRelatedArticlesLoading(true);
    const { getMyArticles } = await import('@/app/actions/article');
    
    const authorId = memberAuthorId || currentUserId;
    if (authorId) {
      const res = await getMyArticles(authorId);
      if (res.success && res.data) {
        let data = res.data.filter((a: any) => a.status === 'APPROVED');
        if (searchKw) {
           data = data.filter((a: any) => a.title?.includes(searchKw));
        }
        setRelatedArticlesDb(data);
      } else {
        setRelatedArticlesDb([]);
      }
    } else {
      setRelatedArticlesDb([]);
    }
    
    setIsRelatedArticlesLoading(false);
  };

  const handleRelatedSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchRelatedArticles(relatedArticleSearch);
  };

  const handleSelectRelatedArticle = (article: any) => {
    if (relatedArticles.some(a => a.id === article.id)) return;
    setRelatedArticles(prev => [...prev, {
      id: article.id,
      title: article.title,
      section1: article.section1,
      published_at: article.published_at
    }]);
  };

  useEffect(() => {
    if (showRelatedArticleModal) {
       fetchRelatedArticles(relatedArticleSearch);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showRelatedArticleModal]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const articleId = params.get("id");
      /* ── 작성자 정보 및 멤버 모드 감지 (Session) ── */
      const returnPath = params.get("return");
      if (returnPath) setMemberReturnPath(`/${returnPath}`);

      const fetchCurrentUser = async () => {
        const supabase = createClient();
        const { data: authData } = await supabase.auth.getUser();
        if (authData?.user?.id) {
          setCurrentUserId(authData.user.id);
          const { data: m } = await supabase.from('members').select('name, email, role').eq('id', authData.user.id).single();
          if (m) {
            setCurrentUserRole(m.role || null);
            // 새 글 쓰기일 때만 초기값 세팅 (기존 글 수정 시에는 DB 정보로 덮어씌워짐)
            if (!articleId) {
              setReporterName(m.name || "작성자");
              setReporterEmail(m.email || authData.user.email || "");
            }
            if (!isAdminRole(m.role)) {
              setIsMemberMode(true);
              setMemberAuthorId(authData.user.id);
              // 만약 returnPath가 URL에 없었다면, 권한에 맞게 강제지정
              if (!returnPath) {
                setMemberReturnPath(
                  m.role === 'REALTOR' || m.role === '부동산회원'
                    ? '/realty_admin?menu=article'
                    : '/user_admin?menu=article'
                );
              }
            } else {
              setIsMemberMode(false);
            }

            // 작성자의 등록된 기존 배너 보관함 목록 로드 (대표님 지시)
            getAuthorBanners(authData.user.id).then((bRes) => {
              if (bRes.success && bRes.data) {
                setAuthorBanners(bRes.data);
              }
            });
          }
        }
      };
      
      fetchCurrentUser();
      if (articleId) {
        setLoadArticleId(articleId);
        getArticleDetail(articleId).then(res => {
          if (res.success && res.data) {
            const d = res.data;
            if (d.status === "PENDING") setStatus("승인신청");
            else if (d.status === "REJECTED") setStatus("반려");
            else if (d.status === "APPROVED") setStatus("APPROVED");
            else setStatus("작성중");
            setSavedRejectReason(d.status === "REJECTED" ? (d.reject_reason || "") : "");
            
            if (d.published_at) {
              const dt = new Date(d.published_at);
              // KST 기준으로 날짜/시간 파싱 (Vercel UTC 서버에서도 정확하게)
              const kstParts = dt.toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' }).split(' ');
              // sv-SE locale: "2026-06-01 09:20:00" 형식
              setPublishDate(kstParts[0]); // "2026-06-01"
              const timeParts = kstParts[1]?.split(':') || ['00','00'];
              setPublishTime(`${timeParts[0]}:${timeParts[1]}`); // "09:20"
              // 미래 시간이면 예약 체크박스 자동 설정
              if (dt.getTime() > Date.now()) {
                setIsReserved(true);
              }
            }
            if (d.section1) setSection1(d.section1);
            if (d.section2) setSection2(d.section2);
            if (d.author_name) setReporterName(d.author_name);
            if (d.author_email) setReporterEmail(d.author_email);
            if (d.edit_count !== undefined) setEditCount(d.edit_count || 0);
            if (d.author_id) setMemberAuthorId(d.author_id);
            if (d.title) setTitle(d.title);
            if (d.subtitle) setSubtitle(d.subtitle);
            if (d.youtube_url) setYoutubeUrl(d.youtube_url);
            if (d.is_shorts) setIsShortsRatio(true);
            if (d.lat && d.lng) setArticleCoords({ lat: d.lat, lng: d.lng });
            if (d.location_name) setLocation(d.location_name);
            if (d.content) {
              setContent(d.content);
              if (editorRef.current) {
                editorRef.current.innerHTML = d.content;
              }
            }

            if (d.article_keywords) {
              setKeywords(d.article_keywords.map((k: any) => k.keyword));
            }

            if (d.related_articles) {
              setRelatedArticles(d.related_articles.map((ra: any) => ({
                id: ra.id,
                title: ra.title,
                section1: ra.section1,
                published_at: ra.published_at
              })));
            }

            // 원본 기사 콘텐츠 스냅샷 저장 (배너만 변경 시 edit_count 증가 방지용)
            originalArticleRef.current = {
              title: d.title || "",
              subtitle: d.subtitle || "",
              content: d.content || "",
              section1: d.section1 || "",
              section2: d.section2 || "",
              youtubeUrl: d.youtube_url || "",
              keywords: d.article_keywords ? d.article_keywords.map((k: any) => k.keyword) : [],
            };

            // 기사별 기존 광고 설정 조회 및 세팅
            const supabase = createClient();
            if (d.author_id) {
              getAuthorBanners(d.author_id).then((bRes) => {
                if (bRes.success && bRes.data) {
                  setAuthorBanners(bRes.data);
                }
              });
            }
            supabase
              .from("article_ad_settings")
              .select("*, custom_banner:article_author_banners(*)")
              .eq("article_id", articleId)
              .maybeSingle()
              .then(({ data: adSetting }) => {
                if (adSetting) {
                  setWriteAdType(adSetting.ad_type || "DEFAULT");
                  const sDate = adSetting.start_date || adSetting.custom_banner?.start_date || "";
                  const eDate = adSetting.end_date || adSetting.custom_banner?.end_date || "";
                  if (sDate) setWriteAdStartDate(sDate);
                  if (eDate) setWriteAdEndDate(eDate);
                  if (adSetting.custom_banner) {
                    setWriteAdBannerId(adSetting.custom_banner.id);
                    setWriteAdBannerName(adSetting.custom_banner.name);
                    setWriteAdLinkUrl(adSetting.custom_banner.link_url || "");
                    setWriteAdPreview(adSetting.custom_banner.image_url || "");
                    setWriteAdMode("EXISTING");
                  }
                }
              });

            // [기사 하단에 연결된 공실광고 불러오기]
            const attachedMedia = (d.article_media || []).find((m: any) =>
              m.media_type === "ATTACHED_VACANCY" || (m.media_type === "FILE" && m.filename === "ATTACHED_VACANCY")
            );
            if (attachedMedia?.url) {
              setAttachedVacancyId(attachedMedia.url);
              try {
                setAttachedVacancyTitle(JSON.parse(attachedMedia.caption || "{}").title || "");
              } catch {
                setAttachedVacancyTitle("");
              }
            }

            // [기존 DB 파일(사진) 불러오기]
            let existingPhotos: any[] = [];
            if (d.article_media) {
              existingPhotos = d.article_media
                .filter((m: any) => m.media_type === "PHOTO")
                .sort((a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0))
                .map((m: any) => ({
                  file: null,
                  preview: m.url,
                  caption: m.caption || "",
                  isCover: d.thumbnail_url === m.url,
                  size: m.file_size || 0,
                  align: "center",
                  captionAlign: "center",
                  mediaId: m.id
                }));
            }

            // [에디터 DOM 파싱을 통한 상태 복원 - DB에 부분 누락된 영상/사진 살리기]
            if (editorRef.current) {
              const domPhotos = Array.from(editorRef.current.querySelectorAll('.inserted-photo')).map(wrapper => {
                const img = wrapper.querySelector('img');
                return {
                  file: null,
                  preview: img ? img.src : '',
                  caption: wrapper.querySelector('p')?.textContent || '',
                  isCover: d.thumbnail_url === (img ? img.src : ''),
                  size: 600, align: 'center', captionAlign: 'center'
                };
              });

              // DB 메타데이터와 에디터 DOM을 URL로 병합한다. DB 캡션이 비어 있으면 본문 캡션을 사용한다.
              if (domPhotos.length > 0) {
                const domByPreview = new Map(domPhotos.map(photo => [photo.preview, photo]));
                existingPhotos = existingPhotos.map(photo => ({
                  ...photo,
                  caption: photo.caption || domByPreview.get(photo.preview)?.caption || "",
                }));
                const existingPreviews = new Set(existingPhotos.map(photo => photo.preview));
                existingPhotos.push(...domPhotos.filter(photo => !existingPreviews.has(photo.preview)));
              }

              const domVideos = Array.from(editorRef.current.querySelectorAll('.inserted-video')).map(wrapper => {
                const iframe = wrapper.querySelector('iframe');
                const pv = parseVideoUrl(iframe?.getAttribute('src') || '');
                const vId = pv?.id || '';
                return {
                  url: iframe ? iframe.src : '',
                  videoId: vId,
                  platform: pv?.platform || 'youtube',
                  caption: wrapper.querySelector('p')?.textContent || '',
                  captionAlign: (((wrapper.querySelector('p') as HTMLElement | null)?.style.textAlign || 'center') as 'left' | 'center' | 'right'),
                  isShorts: false, 
                  isCover: vId ? (d.thumbnail_url && d.thumbnail_url.includes(vId)) : false
                };
              });

              setPhotoFiles(existingPhotos);
              setVideoItems(domVideos);
            }
          }
        });
      }
    }
  }, []);

  /* ── 사진추가 모달 상태 ── */
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [modalFile, setModalFile] = useState<File | null>(null);
  const [modalPreview, setModalPreview] = useState<string>("");
  const [modalSize, setModalSize] = useState<number>(960);
  const [modalInsertMode, setModalInsertMode] = useState<'자동' | '수동'>('자동');
  const [modalAlign, setModalAlign] = useState<'left' | 'center' | 'right'>('center');
  const [modalWatermark, setModalWatermark] = useState<number>(0);
  const [modalCaption, setModalCaption] = useState('');
  const [modalCaptionAlign, setModalCaptionAlign] = useState<'left' | 'center' | 'right'>('center');
  const [mosaicMode, setMosaicMode] = useState(false);
  const [mosaicStart, setMosaicStart] = useState<{ x: number; y: number } | null>(null);
  const [mosaicRect, setMosaicRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const originalModalFileRef = React.useRef<File | null>(null);
  const originalModalPreviewRef = React.useRef<string>("");
  const modalFileRef = React.useRef<HTMLInputElement>(null);

  /* ── 영상추가 모달 상태 ── */
  const [showVideoModal, setShowVideoModal] = useState(false);
  const [modalVideoUrl, setModalVideoUrl] = useState("");
  const [modalVideoShorts, setModalVideoShorts] = useState(false);
  const [modalVideoCaption, setModalVideoCaption] = useState("");
  const [modalVideoCaptionAlign, setModalVideoCaptionAlign] = useState<'left' | 'center' | 'right'>('center');

  // 2026-12-13 사장님: 유튜브 영상에도 사진처럼 캡션 — 영상 추가는 항상 이 창을 거친다 (링크·크기 맞춤·설명·캡션정렬)
  const openVideoModal = (presetUrl = "", presetShorts = false) => {
    saveSelection();
    setModalVideoUrl(presetUrl);
    setModalVideoShorts(presetShorts);
    setModalVideoCaption("");
    setModalVideoCaptionAlign('center');
    setShowVideoModal(true);
  };

  /* ── 사진수정 모달 상태 ── */
  const [showEditModal, setShowEditModal] = useState(false);
  const [editPhotoIdx, setEditPhotoIdx] = useState<number>(-1);
  const [editSize, setEditSize] = useState<number>(960);
  const [editInsertMode, setEditInsertMode] = useState<'자동' | '수동'>('자동');
  const [editAlign, setEditAlign] = useState<'left' | 'center' | 'right'>('left');
  const [editCaption, setEditCaption] = useState('');
  const [editCaptionAlign, setEditCaptionAlign] = useState<'left' | 'center' | 'right'>('left');

  /* ── 포토DB 모달 상태 ── */
  const [showPhotoDbModal, setShowPhotoDbModal] = useState(false);
  const [showStockModal, setShowStockModal] = useState(false); // 오픈자료 — Pixabay 이미지 · 공실뉴스 드론 (2026-11-09)
  const [photoDbTab, setPhotoDbTab] = useState<'전체사진' | '즐겨찾기'>('전체사진');
  const [photoDbSearch, setPhotoDbSearch] = useState('');
  const [photoDbItems, setPhotoDbItems] = useState<any[]>([]);
  const [isPhotoDbLoading, setIsPhotoDbLoading] = useState(false);

  /* ── 지도 검색 모달 (카카오맵) ── */
  const [showMapModal, setShowMapModal] = useState(false);
  const [mapSearchKw, setMapSearchKw] = useState('');
  const mapRef = React.useRef<HTMLDivElement>(null);
  const kakaoMapRef = React.useRef<any>(null);
  const kakaoMarkerRef = React.useRef<any>(null);
  const kakaoInfoWindowRef = React.useRef<any>(null);
  const kakaoPlacesRef = React.useRef<any>(null);
  const kakaoGeocoderRef = React.useRef<any>(null);

  /* ── 유튜브 헬퍼 ── */
  const extractYoutubeId = (url: string): string | null => {
    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{11})/,
      /youtube\.com\/(?:shorts|live)\/([\w-]{11})/, // 라이브 주소도 (2026-12-14)
      /youtube\.com\/watch\?(?:[^#]*&)?v=([\w-]{11})/,
    ];
    for (const p of patterns) {
      const m = url.match(p);
      if (m) return m[1];
    }
    return null;
  };
  const getYoutubeThumbnail = (videoId: string) => `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`;

  /* ── WebP 압축 변환 ── */
  const compressToWebP = (file: File, maxWidth = 1920, quality = 0.82): Promise<File> => {
    return new Promise((resolve) => {
      if (!file.type.startsWith('image/')) { resolve(file); return; }
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.width, h = img.height;
        if (w > maxWidth) { h = Math.round(h * maxWidth / w); w = maxWidth; }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob((blob) => {
          const webpFile = new File([blob!], file.name.replace(/\.[^.]+$/, '.webp'), { type: 'image/webp' });
          resolve(webpFile);
        }, 'image/webp', quality);
      };
      img.src = URL.createObjectURL(file);
    });
  };

  /* ── 에디터 커서 위치 저장 ── */
  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      // 에디터 내부인지 확인
      if (editorRef.current && editorRef.current.contains(range.commonAncestorContainer)) {
        savedRangeRef.current = range.cloneRange();
      }
    }
  };

  /* ── 에디터 내 미디어 삭제 버튼 생성 ── */
  const createDeleteBtn = (wrapper: HTMLElement, type: 'photo' | 'video') => {
    const btn = document.createElement('button');
    btn.className = 'editor-media-delete';
    btn.innerHTML = '✕';
    btn.setAttribute('contenteditable', 'false');
    btn.title = type === 'photo' ? '사진 삭제' : '영상 삭제';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      // 뒤의 br 제거
      const nextSib = wrapper.nextSibling;
      if (nextSib && nextSib.nodeName === 'BR') nextSib.remove();
      wrapper.remove();
      if (editorRef.current) setContent(editorRef.current.innerHTML || '');
      syncSidebarFromEditor();
    });
    wrapper.style.position = 'relative';
    wrapper.appendChild(btn);
  };

  /* ── 에디터 DOM 변경 시 사이드바 상태 동기화 ── */
  const syncSidebarFromEditor = () => {
    if (!editorRef.current) return;
    const currentPhotos = editorRef.current.querySelectorAll('.inserted-photo');
    const currentVideos = editorRef.current.querySelectorAll('.inserted-video');

    // 사진: 첨부 배열 인덱스가 아니라 에디터에 실제로 남은 이미지 URL로 동기화
    setPhotoFiles(prev => {
      const editorPhotoUrls = new Set(
        Array.from(currentPhotos)
          .map(wrapper => wrapper.querySelector('img')?.getAttribute('src'))
          .filter((src): src is string => Boolean(src))
      );
      const updated = prev.filter(photo => editorPhotoUrls.has(photo.preview));
      if (updated.length > 0 && !updated.some(p => p.isCover)) {
        updated[0].isCover = true;
      }
      return updated;
    });

    setVideoItems(prev => {
      if (prev.length <= currentVideos.length) return prev;
      return prev.slice(0, currentVideos.length);
    });
  };

  const findEditorPhoto = (preview: string) => {
    if (!editorRef.current) return null;
    return Array.from(editorRef.current.querySelectorAll('.inserted-photo')).find(wrapper => (
      wrapper.querySelector('img')?.getAttribute('src') === preview
    )) as HTMLElement | null;
  };

  /* ── 에디터 hover 삭제 버튼 CSS 주입 ── */
  useEffect(() => {
    const styleId = 'editor-media-styles';
    if (document.getElementById(styleId)) return;
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      .inserted-photo, .inserted-video, .inserted-drone {
        position: relative;
      }
      .inserted-photo .editor-media-delete,
      .inserted-video .editor-media-delete,
      .inserted-drone .editor-media-delete {
        display: none;
        position: absolute;
        top: 6px;
        right: 6px;
        width: 26px;
        height: 26px;
        border-radius: 50%;
        background: rgba(239,68,68,0.9);
        color: #fff;
        border: 2px solid #fff;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
        z-index: 10;
        align-items: center;
        justify-content: center;
        box-shadow: 0 2px 6px rgba(0,0,0,0.3);
        transition: transform 0.15s;
      }
      .inserted-photo:hover .editor-media-delete,
      .inserted-video:hover .editor-media-delete,
      .inserted-drone:hover .editor-media-delete {
        display: flex;
      }
      .inserted-photo .editor-media-delete:hover,
      .inserted-video .editor-media-delete:hover {
        transform: scale(1.15);
        background: rgba(220,38,38,1);
      }
    `;
    document.head.appendChild(style);
  }, []);

  /* ── 에디터 커서 위치에 이미지 삽입 ── */
  const insertImageAtCursor = (previewUrl: string, caption: string, opts?: { size?: number; align?: string; captionAlign?: string }) => {
    if (!editorRef.current) return;
    const imgSize = opts?.size || 960;
    const align = opts?.align || 'center';
    const capAlign = opts?.captionAlign || 'left';

    // 이미지 + 캡션 wrapper 생성
    const wrapper = document.createElement('div');
    const marginCss = align === 'left' ? 'margin: 16px auto 16px 0;' : align === 'right' ? 'margin: 16px 0 16px auto;' : 'margin: 16px auto;';
    wrapper.style.cssText = `display: table; ${marginCss} text-align: center;`;
    wrapper.setAttribute('contenteditable', 'false');
    wrapper.className = 'inserted-photo';

    const img = document.createElement('img');
    img.src = previewUrl;
    img.style.cssText = `max-width: ${imgSize}px; width: 100%; height: auto; border-radius: 6px; display: block;`;
    img.alt = caption || '기사 이미지';
    wrapper.appendChild(img);

    if (caption) {
      const cap = document.createElement('p');
      cap.style.cssText = `display: table-caption; caption-side: bottom; font-size: 13px; color: #6b7280; margin: 8px 0 0 0; text-align: ${capAlign}; line-height: 1.5;`;
      cap.textContent = caption;
      wrapper.appendChild(cap);
    }

    // 삭제 버튼 추가
    createDeleteBtn(wrapper, 'photo');

    // 커서 뒤에 줄바꿈 추가
    const br = document.createElement('br');

    if (savedRangeRef.current && editorRef.current.contains(savedRangeRef.current.commonAncestorContainer)) {
      const range = savedRangeRef.current;
      range.deleteContents();
      range.insertNode(br);
      range.insertNode(wrapper);
      // 커서를 이미지 뒤로 이동
      range.setStartAfter(br);
      range.collapse(true);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      editorRef.current.focus();
    } else {
      // 저장된 커서가 없으면 에디터 맨 끝에 삽입
      editorRef.current.appendChild(wrapper);
      editorRef.current.appendChild(br);
      // 추가 후 커서를 이미지 뒤로 자동 이동
      const range = document.createRange();
      range.setStartAfter(br);
      range.collapse(true);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      editorRef.current.focus();
    }

    // content 상태 업데이트
    setContent(editorRef.current.innerHTML || "");
  };

  /* ── 사진 선택 (우측 사이드바 드래그/클릭용 — WebP 압축 후 삽입) ── */
  const handlePhotoSelect = async (files: FileList | File[] | null) => {
    if (!files) return;
    const newFiles = Array.from(files).filter(f => f.type.startsWith('image/'));

    for (const f of newFiles) {
      const compressed = await compressToWebP(f);
      const preview = URL.createObjectURL(compressed);
      const photo = {
        file: compressed,
        preview,
        caption: '',
        isCover: false,
        size: 960,
        align: 'center',
        captionAlign: 'center',
      };

      setPhotoFiles(prev => {
        const updated = [...prev, photo];
        if (prev.length === 0) updated[0].isCover = true;
        return updated;
      });

      insertImageAtCursor(preview, '', { size: 960, align: 'center', captionAlign: 'center' });
    }
  };

  /* ── 오픈자료 (2026-11-09) — Pixabay 이미지는 받아서 WebP 로 · 드론은 R2 에서 바로 재생되는 영상 칸 ── */
  const insertDroneAtCursor = (droneId: string, caption: string) => {
    if (!editorRef.current) return;
    const wrapper = document.createElement('div');
    wrapper.style.cssText = 'margin: 16px auto; max-width: 720px; text-align: center;';
    wrapper.setAttribute('contenteditable', 'false');
    wrapper.className = 'inserted-drone';
    const video = document.createElement('video');
    // 영상 데이터는 /api/drone 이 R2 주소로 넘겨 줘서 R2 에서 바로 온다. 누를 때만 받는다(preload none)
    video.setAttribute('src', `/api/drone/${encodeURIComponent(droneId)}`);
    video.setAttribute('poster', `/api/drone/${encodeURIComponent(droneId)}?thumb=1`);
    video.setAttribute('controls', '');
    video.setAttribute('preload', 'none');
    video.setAttribute('playsinline', '');
    video.setAttribute('controlslist', 'nodownload'); // 플레이어 [다운로드] 숨김 (2026-11-09 사장님)
    video.setAttribute('disablepictureinpicture', '');
    video.setAttribute('oncontextmenu', 'return false;');
    video.style.cssText = 'width: 100%; height: auto; border-radius: 8px; display: block; background: #000;';
    wrapper.appendChild(video);
    if (caption) {
      const cap = document.createElement('p');
      cap.style.cssText = 'font-size: 13px; color: #6b7280; margin: 8px 0 0 0; text-align: center; line-height: 1.5;';
      cap.textContent = caption;
      wrapper.appendChild(cap);
    }
    createDeleteBtn(wrapper, 'video');
    const br = document.createElement('br');
    const range = savedRangeRef.current && editorRef.current.contains(savedRangeRef.current.commonAncestorContainer) ? savedRangeRef.current : null;
    if (range) {
      range.deleteContents();
      range.insertNode(br);
      range.insertNode(wrapper);
    } else {
      editorRef.current.appendChild(wrapper);
      editorRef.current.appendChild(br);
    }
    setContent(editorRef.current.innerHTML || '');
  };
  const handleStockPick = async (p: StockPick) => {
    if (p.kind === 'drone') return insertDroneAtCursor(p.id, p.caption);
    const compressed = await compressToWebP(p.file);
    const preview = URL.createObjectURL(compressed);
    setPhotoFiles(prev => {
      const updated = [...prev, { file: compressed, preview, caption: p.caption, isCover: false, size: 960, align: 'center', captionAlign: 'center' }];
      if (prev.length === 0) updated[0].isCover = true;
      return updated;
    });
    insertImageAtCursor(preview, p.caption, { size: 960, align: 'center', captionAlign: 'center' });
  };

  /* ── 사진추가 모달: 좌측 사진 버튼 클릭 시 열기 ── */
  const openPhotoModal = () => {
    saveSelection();
    setModalFile(null);
    setModalPreview('');
    setModalSize(960);
    setModalInsertMode('자동');
    setModalAlign('center');
    setModalWatermark(8);
    setModalCaption('');
    setModalCaptionAlign('center');
    setShowPhotoModal(true);
  };

  /* ── 모달에서 파일 선택 (즐시 WebP 압축) ── */
  const handleModalFileSelect = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const f = files[0];
    if (!f.type.startsWith('image/')) return;
    const compressed = await compressToWebP(f);
    setModalFile(compressed);
    setModalPreview(URL.createObjectURL(compressed));
    originalModalFileRef.current = compressed;
    originalModalPreviewRef.current = URL.createObjectURL(compressed);
    setMosaicMode(false);
    setMosaicStart(null);
    setMosaicRect(null);
  };

  const resetMosaic = () => {
    if (!originalModalFileRef.current || !originalModalPreviewRef.current) return;
    setModalFile(originalModalFileRef.current);
    setModalPreview(originalModalPreviewRef.current);
    setMosaicRect(null);
  };

  const applyMosaic = async (rect: { left: number; top: number; width: number; height: number }, previewWidth: number, previewHeight: number) => {
    if (!modalFile || !modalPreview || rect.width < 8 || rect.height < 8) return;

    const image = new Image();
    image.src = modalPreview;
    await new Promise<void>(resolve => {
      image.onload = () => resolve();
      image.onerror = () => resolve();
    });
    if (!image.naturalWidth || !image.naturalHeight) return;

    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.drawImage(image, 0, 0);

    const scaleX = image.naturalWidth / previewWidth;
    const scaleY = image.naturalHeight / previewHeight;
    const applied = pixelateCanvasRegion(canvas, {
      left: rect.left * scaleX,
      top: rect.top * scaleY,
      width: rect.width * scaleX,
      height: rect.height * scaleY,
    });
    if (!applied) return;

    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.95));
    if (!blob) return;
    const nextFile = new File([blob], modalFile.name.replace(/\.[^/.]+$/, '') + '.webp', { type: 'image/webp' });
    setModalFile(nextFile);
    setModalPreview(URL.createObjectURL(blob));
    setMosaicRect(null);
  };

  const handleMosaicPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!mosaicMode) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    setMosaicStart({ x: event.clientX - bounds.left, y: event.clientY - bounds.top });
    setMosaicRect(null);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleMosaicPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!mosaicMode || !mosaicStart) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const currentX = Math.max(0, Math.min(bounds.width, event.clientX - bounds.left));
    const currentY = Math.max(0, Math.min(bounds.height, event.clientY - bounds.top));
    setMosaicRect({
      left: Math.min(mosaicStart.x, currentX),
      top: Math.min(mosaicStart.y, currentY),
      width: Math.abs(currentX - mosaicStart.x),
      height: Math.abs(currentY - mosaicStart.y),
    });
  };

  const handleMosaicPointerUp = async (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!mosaicMode || !mosaicStart) return;
    setMosaicStart(null);
    const bounds = event.currentTarget.getBoundingClientRect();
    const currentX = Math.max(0, Math.min(bounds.width, event.clientX - bounds.left));
    const currentY = Math.max(0, Math.min(bounds.height, event.clientY - bounds.top));
    const rect = {
      left: Math.min(mosaicStart.x, currentX),
      top: Math.min(mosaicStart.y, currentY),
      width: Math.abs(currentX - mosaicStart.x),
      height: Math.abs(currentY - mosaicStart.y),
    };
    setMosaicRect(rect);
    await applyMosaic(rect, bounds.width, bounds.height);
  };

  /* ── 모달 확인 → 에디터 커서 위치 삽입 + 우측 사이드바 반영 ── */
  const handlePhotoModalConfirm = async () => {
    if (!modalFile || !modalPreview) {
      alert('사진 파일을 선택해주세요.');
      return;
    }

    let finalFile = modalFile;
    let finalPreview = modalPreview;

    if (modalWatermark >= 0 && modalWatermark < 9) {
      try {
        const { file: wFile, preview: wPreview } = await new Promise<{file: File, preview: string}>((resolve) => {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            if (!ctx) return resolve({ file: modalFile, preview: modalPreview });
            
            ctx.drawImage(img, 0, 0);
            
            const logo = new Image();
            logo.crossOrigin = 'Anonymous';
            logo.onload = () => {
              const logoWidth = Math.max(120, img.width * 0.15);
              const logoHeight = (logo.height / logo.width) * logoWidth;
              
              const col = modalWatermark % 3;
              const row = Math.floor(modalWatermark / 3);
              const padding = 20;
              
              let x = 0, y = 0;
              if (col === 0) x = padding;
              else if (col === 1) x = (img.width - logoWidth) / 2;
              else if (col === 2) x = img.width - logoWidth - padding;
              
              if (row === 0) y = padding;
              else if (row === 1) y = (img.height - logoHeight) / 2;
              else if (row === 2) y = img.height - logoHeight - padding;
              
              ctx.globalAlpha = 0.40;
              ctx.drawImage(logo, x, y, logoWidth, logoHeight);
              ctx.globalAlpha = 1.0;
              
              canvas.toBlob((blob) => {
                if (blob) {
                  const newFile = new File([blob], modalFile.name, { type: modalFile.type || 'image/png' });
                  resolve({ file: newFile, preview: URL.createObjectURL(blob) });
                } else {
                  resolve({ file: modalFile, preview: modalPreview });
                }
              }, modalFile.type || 'image/png', 0.95);
            };
            logo.onerror = () => resolve({ file: modalFile, preview: modalPreview });
            logo.src = '/logo.png';
          };
          img.onerror = () => resolve({ file: modalFile, preview: modalPreview });
          img.src = URL.createObjectURL(modalFile);
        });
        
        finalFile = wFile;
        finalPreview = wPreview;
      } catch (err) {
        console.error("Watermark apply error:", err);
      }
    }

    const newPhoto = {
      file: finalFile,
      preview: finalPreview,
      caption: modalCaption,
      isCover: false,
      size: modalSize,
      align: modalAlign,
      captionAlign: modalCaptionAlign,
    };

    setPhotoFiles(prev => {
      const updated = [...prev, newPhoto];
      if (prev.length === 0) updated[0].isCover = true;
      return updated;
    });

    // 에디터 커서 위치에 삽입
    insertImageAtCursor(finalPreview, modalCaption, {
      size: modalSize,
      align: modalAlign,
      captionAlign: modalCaptionAlign,
    });

    setShowPhotoModal(false);
  };


  /* ── 대표 지정 (사진) — 영상 대표도 해제 ── */
  const setAsCover = (idx: number) => {
    setPhotoFiles(prev => prev.map((p, i) => ({ ...p, isCover: i === idx })));
    setVideoItems(prev => prev.map(v => ({ ...v, isCover: false })));
  };

  /* ── 대표 지정 (영상) — 사진 대표도 해제 ── */
  const setVideoCover = (idx: number) => {
    setVideoItems(prev => prev.map((v, i) => ({ ...v, isCover: i === idx })));
    setPhotoFiles(prev => prev.map(p => ({ ...p, isCover: false })));
  };

  /* ── 사이드바 캡션 입력 시 에디터 반영 ── */
  const updatePhotoCaption = (idx: number, caption: string) => {
    setPhotoFiles(prev => prev.map((p, i) => i === idx ? { ...p, caption } : p));
    if (editorRef.current) {
      const photo = photoFiles[idx];
      const wrapper = photo ? findEditorPhoto(photo.preview) : null;
      if (wrapper) {
        let pTag = wrapper.querySelector('p');
        if (caption) {
          if (!pTag) {
            pTag = document.createElement('p');
            const capAlign = photoFiles[idx]?.captionAlign || 'center';
            pTag.style.cssText = `display: table-caption; caption-side: bottom; font-size: 13px; color: #6b7280; margin: 8px 0 0 0; text-align: ${capAlign}; line-height: 1.5;`;
            wrapper.appendChild(pTag);
          } else {
            const capAlign = photoFiles[idx]?.captionAlign || 'center';
            pTag.style.textAlign = capAlign;
          }
          pTag.textContent = caption;
          const img = wrapper.querySelector('img') as HTMLImageElement;
          if (img) img.alt = caption;
        } else {
          if (pTag) pTag.remove();
          const img = wrapper.querySelector('img') as HTMLImageElement;
          if (img) img.alt = '기사 이미지';
        }
        setContent(editorRef.current.innerHTML || "");
      }
    }
  };

  /* ── 사진 정렬 변경 (우측 사이드바 버튼 클릭 시 에디터에도 반영) ── */
  const updatePhotoAlign = (idx: number, newAlign: 'left' | 'center' | 'right') => {
    setPhotoFiles(prev => prev.map((p, i) => i === idx ? { ...p, align: newAlign } : p));
    // 에디터 내 해당 이미지 정렬도 변경
    if (editorRef.current) {
      const photo = photoFiles[idx];
      const wrapper = photo ? findEditorPhoto(photo.preview) : null;
      if (wrapper) {
        const marginCss = newAlign === 'left' ? 'margin: 16px auto 16px 0;' : newAlign === 'right' ? 'margin: 16px 0 16px auto;' : 'margin: 16px auto;';
        wrapper.style.cssText = `display: table; ${marginCss} text-align: center;`;

        const img = wrapper.querySelector('img') as HTMLElement;
        if (img) {
          // preserve max-width and just ensure it is block
          img.style.cssText = img.style.cssText.replace(/float:[^;]*;?/g, '').replace(/display:[^;]*;?/g, '').replace(/margin:[^;]*;?/g, '') + 'display: block; width: 100%; height: auto;';
        }
        setContent(editorRef.current.innerHTML || '');
      }
    }
  };

  /* ── 사진수정 모달 열기 ── */
  const openEditPhotoModal = (idx: number) => {
    const p = photoFiles[idx];
    if (!p) return;
    setEditPhotoIdx(idx);
    setEditSize(p.size || 960);
    setEditInsertMode('자동');
    setEditAlign((p.align || 'center') as 'left' | 'center' | 'right');
    setEditCaption(p.caption || '');
    setEditCaptionAlign((p.captionAlign || 'left') as 'left' | 'center' | 'right');
    setShowEditModal(true);
  };

  /* ── 사진수정 모달 확인 → 에디터 + 상태 반영 ── */
  const handleEditPhotoConfirm = () => {
    const idx = editPhotoIdx;
    if (idx < 0) return;

    // 상태 업데이트
    setPhotoFiles(prev => prev.map((p, i) => i === idx ? {
      ...p,
      caption: editCaption,
      size: editSize,
      align: editAlign,
      captionAlign: editCaptionAlign,
    } : p));

    // 에디터 DOM 업데이트
    if (editorRef.current) {
      const photo = photoFiles[idx];
      const wrapper = photo ? findEditorPhoto(photo.preview) : null;
      if (wrapper) {
        const marginCss = editAlign === 'left' ? 'margin: 16px auto 16px 0;' : editAlign === 'right' ? 'margin: 16px 0 16px auto;' : 'margin: 16px auto;';
        wrapper.style.cssText = `display: table; ${marginCss} text-align: center;`;

        // 이미지 크기
        const img = wrapper.querySelector('img') as HTMLImageElement;
        if (img) {
          img.style.cssText = `max-width: ${editSize}px; width: 100%; height: auto; border-radius: 6px; display: block;`;
          img.alt = editCaption || '기사 이미지';
        }

        // 캡션 업데이트
        let capEl = wrapper.querySelector('p');
        if (editCaption) {
          if (!capEl) {
            capEl = document.createElement('p');
            wrapper.appendChild(capEl);
          }
          capEl.style.cssText = `display: table-caption; caption-side: bottom; font-size: 13px; color: #6b7280; margin: 8px 0 0 0; text-align: ${editCaptionAlign}; line-height: 1.5;`;
          capEl.textContent = editCaption;
        } else if (capEl) {
          capEl.remove();
        }

        setContent(editorRef.current.innerHTML || '');
      }
    }

    setShowEditModal(false);
  };

  /* ── 등록된 사진 모자이크: 편집 결과로 에디터·사진 목록을 교체 (업로드된 원본은 저장 후 정리) ── */
  const [mosaicEditIdx, setMosaicEditIdx] = useState<number | null>(null);

  const handlePhotoMosaicComplete = (idx: number, file: File) => {
    const target = photoFiles[idx];
    if (!target) return;
    const nextPreview = URL.createObjectURL(file);
    if (editorRef.current) {
      editorRef.current.querySelectorAll('.inserted-photo img').forEach(img => {
        const el = img as HTMLImageElement;
        if (el.getAttribute('src') === target.preview || el.src === target.preview) el.setAttribute('src', nextPreview);
      });
      setContent(editorRef.current.innerHTML || "");
    }
    if (target.preview.startsWith('blob:')) URL.revokeObjectURL(target.preview);
    setPhotoFiles(prev => prev.map((p, i) => i === idx ? {
      ...p,
      file,
      preview: nextPreview,
      mediaId: undefined,
      replacedUrl: p.replacedUrl || (p.preview.startsWith('blob:') ? undefined : p.preview),
    } : p));
    setMosaicEditIdx(null);
  };

  const removePhoto = (idx: number) => {
    // 에디터 내 해당 이미지도 제거
    if (editorRef.current) {
      const photo = photoFiles[idx];
      const wrapper = photo ? findEditorPhoto(photo.preview) : null;
      if (wrapper) {
        // 뒤에 br이 있으면 같이 제거
        const nextSib = wrapper.nextSibling;
        if (nextSib && nextSib.nodeName === 'BR') nextSib.remove();
        wrapper.remove();
        setContent(editorRef.current.innerHTML || "");
      }
    }
    setPhotoFiles(prev => {
      URL.revokeObjectURL(prev[idx].preview);
      const updated = prev.filter((_, i) => i !== idx);
      // 대표사진이 삭제되면 첫번째를 대표로
      if (updated.length > 0 && !updated.some(p => p.isCover)) {
        updated[0].isCover = true;
      }
      return updated;
    });
  };

  /* ── 파일 선택 ── */
  const handleFileSelect = (files: FileList | null) => {
    if (!files) return;
    const newFiles = Array.from(files).map(f => ({ file: f, name: f.name }));
    setAttachFiles(prev => [...prev, ...newFiles]);
  };
  const removeFile = (idx: number) => {
    setAttachFiles(prev => prev.filter((_, i) => i !== idx));
  };

  /* ── 유튜브 영상 커서 위치에 삽입 ── */
  // videoRef = 붙여 넣은 주소 · 본문 iframe 주소 · 유튜브 ID 어느 것이든 (유튜브·인스타 릴스·틱톡)
  const insertVideoAtCursor = (videoRef: string, caption: string, isShortsIn: boolean, captionAlign: string = 'center') => {
    if (!editorRef.current) return;
    const pv = parseVideoUrl(videoRef) || parseVideoUrl(`https://youtu.be/${videoRef}`);
    if (!pv) return;
    const isShorts = isShortsIn || pv.vertical;

    const wrapper = document.createElement('div');
    wrapper.style.cssText = 'margin: 16px 0; text-align: center;';
    wrapper.setAttribute('contenteditable', 'false');
    wrapper.className = 'inserted-video';

    const iframeWrap = document.createElement('div');
    iframeWrap.style.cssText = pv.platform === 'instagram'
      ? 'position: relative; width: 340px; max-width: 100%; height: 680px; margin: 0 auto;'
      : isShorts
      ? 'position: relative; width: 315px; height: 560px; margin: 0 auto;'
      : 'position: relative; padding-bottom: 56.25%; height: 0; overflow: hidden; max-width: 100%;';

    const iframe = document.createElement('iframe');
    iframe.src = pv.embed;
    if (pv.platform === 'instagram') iframe.setAttribute('scrolling', 'no');
    iframe.style.cssText = isShorts
      ? 'width: 100%; height: 100%; border: none; border-radius: 8px;'
      : 'position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: none; border-radius: 8px;';
    iframe.setAttribute('allowfullscreen', 'true');
    iframe.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture');
    iframeWrap.appendChild(iframe);
    wrapper.appendChild(iframeWrap);

    if (caption) {
      const cap = document.createElement('p');
      cap.className = 'video-caption';
      cap.style.cssText = `font-size: 13px; color: #6b7280; margin: 8px 0 0 0; text-align: ${captionAlign}; line-height: 1.5;`;
      cap.textContent = caption;
      wrapper.appendChild(cap);
    }

    // 삭제 버튼 추가
    createDeleteBtn(wrapper, 'video');

    const br = document.createElement('br');

    if (savedRangeRef.current && editorRef.current.contains(savedRangeRef.current.commonAncestorContainer)) {
      const range = savedRangeRef.current;
      range.deleteContents();
      range.insertNode(br);
      range.insertNode(wrapper);
      range.setStartAfter(br);
      range.collapse(true);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      editorRef.current.focus();
    } else {
      editorRef.current.appendChild(wrapper);
      editorRef.current.appendChild(br);
      const range = document.createRange();
      range.setStartAfter(br);
      range.collapse(true);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      editorRef.current.focus();
    }
    setContent(editorRef.current.innerHTML || '');
  };

  /* ── 영상 추가 (입력하기 버튼) ── */
  const handleAddVideo = () => {
    if (!youtubeUrl.trim()) { alert('영상 주소를 입력해주세요.'); return; }
    const pv = parseVideoUrl(youtubeUrl);
    if (!pv) { alert('유튜브 · 인스타 릴스 · 틱톡 영상 주소를 넣어 주세요.\n(틱톡 짧은 주소 vm.tiktok.com 은 열어서 나오는 긴 주소를 넣어 주세요)'); return; }
    // 사진처럼 추가 창을 열어 설명(캡션)을 넣고 넣는다 — 릴스·틱톡은 세로 영상이라 쇼츠 크기로
    openVideoModal(normalizeVideoUrl(youtubeUrl), isShortsRatio || pv.vertical);
    setYoutubeUrl('');
  };

  /* ── 영상추가 모달 확인 버튼 ── */
  const handleVideoModalConfirm = () => {
    if (!modalVideoUrl.trim()) { alert('영상 주소를 입력해주세요.'); return; }
    const pv = parseVideoUrl(modalVideoUrl);
    if (!pv) { alert('유튜브 · 인스타 릴스 · 틱톡 영상 주소를 넣어 주세요.'); return; }
    const videoId = pv.id;

    const cap = modalVideoCaption.trim();
    setVideoItems(prev => [...prev, { url: modalVideoUrl, videoId, platform: pv.platform, caption: cap, captionAlign: modalVideoCaptionAlign, isShorts: modalVideoShorts || pv.vertical, isCover: false }]);
    insertVideoAtCursor(modalVideoUrl, cap, modalVideoShorts || pv.vertical, modalVideoCaptionAlign);
    setShowVideoModal(false);
  };

  /* ── 영상 삭제 ── */
  const removeVideo = (idx: number) => {
    if (editorRef.current) {
      const videos = editorRef.current.querySelectorAll('.inserted-video');
      if (videos[idx]) {
        const nextSib = videos[idx].nextSibling;
        if (nextSib && nextSib.nodeName === 'BR') nextSib.remove();
        videos[idx].remove();
        setContent(editorRef.current.innerHTML || '');
      }
    }
    setVideoItems(prev => {
      const updated = prev.filter((_, i) => i !== idx);
      // 대표영상이 삭제되면 첫 사진을 대표로
      if (prev[idx]?.isCover && updated.length === 0 && photoFiles.length > 0) {
        setPhotoFiles(pf => {
          const pfu = [...pf];
          if (pfu.length > 0 && !pfu.some(p => p.isCover)) pfu[0].isCover = true;
          return pfu;
        });
      }
      return updated;
    });
  };

  /* ── 영상 수정 모달 열기 ── */
  const openEditVideoModal = (idx: number) => {
    const v = videoItems[idx];
    if (!v) return;
    setEditVideoIdx(idx);
    setEditVideoUrl(v.url);
    setEditVideoCaption(v.caption);
    setEditVideoCaptionAlign(v.captionAlign || 'center');
    setShowVideoEditModal(true);
  };

  /* ── 영상 수정 모달 확인 ── */
  const handleEditVideoConfirm = () => {
    const idx = editVideoIdx;
    if (idx < 0) return;
    const pvEdit = parseVideoUrl(editVideoUrl);
    if (!pvEdit) { alert('유튜브 · 인스타 릴스 · 틱톡 영상 주소를 넣어 주세요.'); return; }
    const newId = pvEdit.id;

    const cap = editVideoCaption.trim();
    setVideoItems(prev => prev.map((v, i) => i === idx ? { ...v, url: editVideoUrl, videoId: newId, platform: pvEdit.platform, caption: cap, captionAlign: editVideoCaptionAlign } : v));

    // 에디터 DOM 업데이트
    if (editorRef.current) {
      const videos = editorRef.current.querySelectorAll('.inserted-video');
      if (videos[idx]) {
        const wrapper = videos[idx] as HTMLElement;
        const iframe = wrapper.querySelector('iframe');
        if (iframe) iframe.src = pvEdit.embed;

        let capEl = wrapper.querySelector('p');
        if (cap) {
          if (!capEl) {
            capEl = document.createElement('p');
            capEl.style.cssText = 'font-size: 13px; color: #6b7280; margin: 8px 0 0 0; line-height: 1.5;';
            // 삭제 단추보다 앞, 영상 바로 아래에
            const del = wrapper.querySelector('.editor-media-delete');
            if (del) wrapper.insertBefore(capEl, del); else wrapper.appendChild(capEl);
          }
          capEl.className = 'video-caption';
          capEl.style.textAlign = editVideoCaptionAlign;
          capEl.textContent = cap;
        } else if (capEl) {
          capEl.remove();
        }
        setContent(editorRef.current.innerHTML || '');
      }
    }
    setShowVideoEditModal(false);
  };

  /* ── 글자 모양 3단계: 작게 · 본문 · 소제목 (2026-12-13) ── */
  const [colorMenu, setColorMenu] = useState<null | 'fore' | 'back'>(null);
  // 지금 커서·선택한 글자의 모양 — 도구 막대 단추에 불을 켠다 (2026-12-13 사장님)
  const [fmt, setFmt] = useState<{ size: 'small' | 'body' | 'heading' | null; bold: boolean; italic: boolean; underline: boolean; strike: boolean }>({ size: null, bold: false, italic: false, underline: false, strike: false });
  const refreshFmt = React.useCallback(() => {
    const ed = editorRef.current;
    const sel = window.getSelection();
    if (!ed || !sel || sel.rangeCount === 0 || !ed.contains(sel.anchorNode)) return;
    const sizeAt = (n: Node | null): 'small' | 'body' | 'heading' => {
      let el = (n && n.nodeType === 1 ? n : n?.parentNode) as HTMLElement | null;
      let small = false;
      while (el && el !== ed) {
        if (el.tagName === 'H3') return 'heading';
        if (el.style && el.style.fontSize === '0.833em') small = true;
        el = el.parentElement;
      }
      return small ? 'small' : 'body';
    };
    const a = sizeAt(sel.anchorNode), b = sizeAt(sel.focusNode);
    const q = (c: string) => { try { return document.queryCommandState(c); } catch { return false; } };
    setFmt({ size: a === b ? a : null, bold: a !== 'heading' && q('bold'), italic: q('italic'), underline: q('underline'), strike: q('strikeThrough') });
  }, []);
  useEffect(() => {
    document.addEventListener('selectionchange', refreshFmt);
    return () => document.removeEventListener('selectionchange', refreshFmt);
  }, [refreshFmt]);
  const applyTextStyle = (kind: 'small' | 'body' | 'heading') => {
    const ed = editorRef.current;
    if (!ed) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !ed.contains(sel.getRangeAt(0).commonAncestorContainer)) { ed.focus(); return; }
    const blockOf = (n: Node | null): HTMLElement | null => {
      let el = (n && n.nodeType === 1 ? n : n?.parentNode) as HTMLElement | null;
      while (el && el !== ed) {
        if (/^(H[1-6]|P|DIV|LI|BLOCKQUOTE)$/.test(el.tagName) && !el.classList.contains('inserted-photo') && !el.classList.contains('inserted-video')) return el;
        el = el.parentElement;
      }
      return null;
    };
    const curBlock = blockOf(sel.anchorNode);
    document.execCommand('styleWithCSS', false, 'false');

    if (kind === 'heading') {
      // 소제목 = 줄 전체. 이미 소제목이면 본문으로 되돌린다
      if (curBlock && curBlock.tagName === 'H3') {
        document.execCommand('formatBlock', false, 'div');
      } else {
        document.execCommand('formatBlock', false, 'h3');
        ed.querySelectorAll('h3').forEach(h => {
          (h as HTMLElement).setAttribute('style', HEADING_STYLE);
          h.querySelectorAll('span, font').forEach(x => { (x as HTMLElement).style.fontSize = ''; (x as HTMLElement).removeAttribute('size'); });
        });
      }
    } else {
      // 커서만 있으면 그 줄 전체에 적용
      if (sel.isCollapsed) {
        const b = curBlock;
        const r = document.createRange();
        if (b) r.selectNodeContents(b); else r.selectNodeContents(ed);
        sel.removeAllRanges(); sel.addRange(r);
      }
      // 잡은 범위에 걸친 소제목(h3) — 지금 정해 두고 맨 끝에 보통 줄(div)로 바꾼다 (중간에 바꾸면 선택이 흐트러짐)
      const headingsToBody = kind === 'body' ? Array.from(ed.querySelectorAll('h3')).filter(h => sel.containsNode(h, true)) : [];
      // [본문] = 모두 깨끗한 본문으로 (굵게·기울임·밑줄·취소선·글자색·배경색까지) — 서식 지우기 단추는 없앰 (2026-12-13 사장님)
      if (kind === 'body') document.execCommand('removeFormat', false);
      document.execCommand('fontSize', false, '7');
      ed.querySelectorAll('font[size="7"]').forEach((node) => {
        const font = node as HTMLElement;
        font.querySelectorAll('span, font').forEach((inner) => {
          const el = inner as HTMLElement;
          el.style.fontSize = '';
          el.removeAttribute('size');
          if (kind === 'small' || el.getAttribute('data-gs-small')) { el.style.color = ''; el.removeAttribute('data-gs-small'); }
        });
        if (kind === 'small') {
          const span = document.createElement('span');
          span.setAttribute('style', SMALL_TEXT_STYLE);
          while (font.firstChild) span.appendChild(font.firstChild);
          font.replaceWith(span);
        } else {
          const frag = document.createDocumentFragment();
          while (font.firstChild) frag.appendChild(font.firstChild);
          font.replaceWith(frag);
        }
      });
      // 본문으로 되돌릴 때, 선택 안의 '작게' 글자 모양(회색 포함)도 지운다
      if (kind === 'body') {
        ed.querySelectorAll('span').forEach(sp => {
          const el = sp as HTMLElement;
          if (el.style.fontSize === '0.833em' && sel.containsNode(el, true)) {
            const frag = document.createDocumentFragment();
            while (el.firstChild) frag.appendChild(el.firstChild);
            el.replaceWith(frag);
          }
        });
      }
      headingsToBody.forEach(h => {
        const d = document.createElement('div');
        while (h.firstChild) d.appendChild(h.firstChild);
        h.replaceWith(d);
      });
    }
    setContent(ed.innerHTML || '');
    ed.focus();
  };
  // 링크 — 작은 입력 칸 (2026-12-13). 바깥 사이트는 새 탭 + nofollow
  const [linkMenu, setLinkMenu] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const linkRangeRef = React.useRef<Range | null>(null);
  const openLinkMenu = () => {
    const ed = editorRef.current;
    const sel = window.getSelection();
    linkRangeRef.current = ed && sel && sel.rangeCount && ed.contains(sel.getRangeAt(0).commonAncestorContainer) ? sel.getRangeAt(0).cloneRange() : null;
    const a = (sel?.anchorNode?.parentElement?.closest?.('a') as HTMLAnchorElement | null);
    setLinkUrl(a && ed?.contains(a) ? a.getAttribute('href') || 'https://' : 'https://');
    setColorMenu(null);
    setLinkMenu(true);
  };
  const confirmLink = () => {
    const ed = editorRef.current;
    let url = linkUrl.trim();
    setLinkMenu(false);
    if (!ed || !url || url === 'https://') return;
    if (!/^(https?:\/\/|\/|mailto:|tel:)/i.test(url)) url = 'https://' + url;
    const sel = window.getSelection();
    ed.focus();
    if (linkRangeRef.current && ed.contains(linkRangeRef.current.commonAncestorContainer)) { sel?.removeAllRanges(); sel?.addRange(linkRangeRef.current); }
    if (!sel || sel.rangeCount === 0 || !ed.contains(sel.getRangeAt(0).commonAncestorContainer)) return;
    if (sel.isCollapsed) document.execCommand('insertHTML', false, `<a href="${url.replace(/"/g, '&quot;')}">${url.replace(/</g, '&lt;')}</a>`);
    else document.execCommand('createLink', false, url);
    ed.querySelectorAll('a[href]').forEach(n => {
      const a = n as HTMLAnchorElement;
      if (a.getAttribute('href') !== url) return;
      if (isExternalUrl(url)) { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'nofollow noopener noreferrer'); }
      else { a.removeAttribute('target'); a.removeAttribute('rel'); }
    });
    setContent(ed.innerHTML || '');
  };
  const removeLink = () => {
    const ed = editorRef.current;
    setLinkMenu(false);
    if (!ed) return;
    const sel = window.getSelection();
    ed.focus();
    if (linkRangeRef.current) { sel?.removeAllRanges(); sel?.addRange(linkRangeRef.current); }
    const a = sel?.anchorNode?.parentElement?.closest?.('a');
    if (a && ed.contains(a)) { const r = document.createRange(); r.selectNodeContents(a); sel?.removeAllRanges(); sel?.addRange(r); }
    document.execCommand('unlink', false);
    setContent(ed.innerHTML || '');
  };

  const applyColor = (cmd: 'foreColor' | 'hiliteColor', value: string) => {
    document.execCommand('styleWithCSS', false, 'false');
    document.execCommand(cmd, false, value);
    setColorMenu(null);
    if (editorRef.current) setContent(editorRef.current.innerHTML || '');
  };

  /* ── 영상 카드에서 캡션 바로 고치기 (사진 카드와 같이, 2026-12-13) — 본문에 넣은 같은 영상 모두에 반영 ── */
  const updateVideoCaption = (idx: number, caption: string) => {
    const v = videoItems[idx];
    if (!v) return;
    setVideoItems(prev => prev.map((x, i) => i === idx ? { ...x, caption } : x));
    if (!editorRef.current) return;
    const align = v.captionAlign || 'center';
    editorRef.current.querySelectorAll('.inserted-video').forEach(node => {
      const wrapper = node as HTMLElement;
      const src = wrapper.querySelector('iframe')?.getAttribute('src') || '';
      if (!v.videoId || !src.includes(v.videoId)) return;
      let capEl = wrapper.querySelector('p') as HTMLElement | null;
      if (caption.trim()) {
        if (!capEl) {
          capEl = document.createElement('p');
          capEl.style.cssText = `font-size: 13px; color: #6b7280; margin: 8px 0 0 0; text-align: ${align}; line-height: 1.5;`;
          const del = wrapper.querySelector('.editor-media-delete');
          if (del) wrapper.insertBefore(capEl, del); else wrapper.appendChild(capEl);
        }
        capEl.className = 'video-caption';
        capEl.textContent = caption;
      } else if (capEl) {
        capEl.remove();
      }
    });
    setContent(editorRef.current.innerHTML || '');
  };

  /* ── 에디터에 이미 삽입된 영상 다시 삽입 (□ 삽입 버튼) ── */
  const reinsertVideo = (idx: number) => {
    const v = videoItems[idx];
    if (!v) return;
    insertVideoAtCursor(v.url || v.videoId, v.caption, v.isShorts, v.captionAlign || 'center');
  };

  /* ── 포토DB 모달 로직 ── */
  const openPhotoDbModal = () => {
    setShowPhotoDbModal(true);
    setPhotoDbTab('전체사진');
    setPhotoDbSearch('');
    fetchPhotoDb('', false);
  };

  const fetchPhotoDb = async (searchStr: string, favOnly: boolean) => {
    setIsPhotoDbLoading(true);
    const res = await getPhotoLibrary({ search: searchStr, isFavorite: favOnly, authorId: memberAuthorId || currentUserId });
    if (res.success && res.data) {
      setPhotoDbItems(res.data);
    } else {
      setPhotoDbItems([]);
    }
    setIsPhotoDbLoading(false);
  };

  useEffect(() => {
    if (showPhotoDbModal) {
      fetchPhotoDb(photoDbSearch, photoDbTab === '즐겨찾기');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photoDbTab]);

  const handlePhotoDbSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchPhotoDb(photoDbSearch, photoDbTab === '즐겨찾기');
  };

  const handleToggleFav = async (e: React.MouseEvent, photoId: string, currentFav: boolean) => {
    e.stopPropagation();
    const res = await togglePhotoFavorite(photoId, !currentFav);
    if (res.success) {
      setPhotoDbItems(prev => prev.map(p => p.id === photoId ? { ...p, is_favorite: !currentFav } : p));
      if (photoDbTab === '즐겨찾기') {
        fetchPhotoDb(photoDbSearch, true); // 목록 갱신
      }
    } else {
      alert("상태 변경에 실패했습니다.");
    }
  };

  const handleSelectFromPhotoDb = async (photo: any) => {
    setShowPhotoDbModal(false);
    try {
      // URL에서 Blob으로 변환하여 일반 첨부와 동일한 로직 태우기
      const response = await fetch(photo.url);
      const blob = await response.blob();
      const ext = photo.filename ? photo.filename.split('.').pop() : 'webp';
      const file = new File([blob], photo.filename || `db_photo_${Date.now()}.${ext}`, { type: blob.type });
      
      handlePhotoSelect([file]); // 기존 로직 재활용
    } catch (err) {
      alert("사진을 불러오는 중 오류가 발생했습니다.");
    }
  };

  /* ── 카카오맵 모달 로직 ── */
  useEffect(() => {
    if (showMapModal) {
      if (!(window as any).kakao || !(window as any).kakao.maps) {
        const script = document.createElement("script");
        const kakaoApiKey = process.env.NEXT_PUBLIC_KAKAO_APP_KEY || "435d3602201a49ea712e5f5a36fe6efc";
        script.src = `//dapi.kakao.com/v2/maps/sdk.js?appkey=${kakaoApiKey}&libraries=services,clusterer,drawing&autoload=false`;
        document.head.appendChild(script);
        script.onload = () => {
          (window as any).kakao.maps.load(() => initKakaoMap());
        };
      } else {
        initKakaoMap();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showMapModal]);

  const initKakaoMap = () => {
    if (!mapRef.current) return;
    const kakao = (window as any).kakao;
    const centerLatLng = articleCoords ? new kakao.maps.LatLng(articleCoords.lat, articleCoords.lng) : new kakao.maps.LatLng(37.498095, 127.027610); // 기본 강남역
    const options = { center: centerLatLng, level: 3 };
    
    // 모달이 닫혔다 열리면 DOM 컨테이너가 새로 마운트되므로 맵을 항상 새로 생성
    kakaoMapRef.current = new kakao.maps.Map(mapRef.current, options);
    kakaoMarkerRef.current = new kakao.maps.Marker({ position: centerLatLng });
    kakaoMarkerRef.current.setMap(kakaoMapRef.current);
    kakaoPlacesRef.current = new kakao.maps.services.Places();
    kakaoGeocoderRef.current = new kakao.maps.services.Geocoder();
    kakaoInfoWindowRef.current = new kakao.maps.InfoWindow({ zIndex: 1, removable: true });

    // 기존 좌표가 있으면 마커를 해당 위치에 표시
    if (articleCoords) {
      kakaoMarkerRef.current.setPosition(centerLatLng);
    }

    // 클릭 이벤트 (마커 이동 및 오버레이 띄우기)
    kakao.maps.event.addListener(kakaoMapRef.current, 'click', (mouseEvent: any) => {
      const latlng = mouseEvent.latLng;
      const lat = latlng.getLat();
      const lng = latlng.getLng();
      kakaoMarkerRef.current.setPosition(latlng);

      if (!kakaoGeocoderRef.current) {
        displayMapOverlay(lat, lng, "직접 선택한 위치", "");
        return;
      }

      kakaoGeocoderRef.current.coord2Address(lng, lat, (result: any[], status: any) => {
        if (status === kakao.maps.services.Status.OK && result.length > 0) {
          const address = result[0].road_address?.address_name || result[0].address?.address_name || "직접 선택한 위치";
          displayMapOverlay(lat, lng, address, address === "직접 선택한 위치" ? "" : address);
          return;
        }

        displayMapOverlay(lat, lng, "직접 선택한 위치", "");
      });
    });
  };

  const handleMapSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const query = mapSearchKw.trim();
    if (!query || !kakaoPlacesRef.current || !kakaoGeocoderRef.current) return;

    const kakao = (window as any).kakao;
    const moveToResult = (lat: number, lng: number, address: string) => {
      const latlng = new kakao.maps.LatLng(lat, lng);
      kakaoMapRef.current.setCenter(latlng);
      kakaoMarkerRef.current.setPosition(latlng);
      displayMapOverlay(lat, lng, address, address);
    };

    const searchByPlaceName = () => {
      kakaoPlacesRef.current.keywordSearch(query, (data: any[], status: any) => {
        if (status === kakao.maps.services.Status.OK && data.length > 0) {
          const place = data[0];
          const address = place.road_address_name || place.address_name || place.place_name || query;
          moveToResult(parseFloat(place.y), parseFloat(place.x), address);
        } else if (status === kakao.maps.services.Status.ZERO_RESULT) {
          alert("검색 결과가 없습니다. 도로명 주소 전체 또는 건물명을 확인해 주세요.");
        } else {
          alert("지도 검색 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
        }
      });
    };

    // 도로명·지번 주소를 먼저 검색하고, 주소가 아니면 장소명 검색으로 보완한다.
    kakaoGeocoderRef.current.addressSearch(query, (data: any[], status: any) => {
      if (status === kakao.maps.services.Status.OK && data.length > 0) {
        const result = data[0];
        const address = result.road_address?.address_name || result.address?.address_name || result.address_name || query;
        moveToResult(parseFloat(result.y), parseFloat(result.x), address);
      } else if (status === kakao.maps.services.Status.ZERO_RESULT) {
        searchByPlaceName();
      } else {
        // 주소 검색이 막혀도(카카오 하루 한도 등) 장소 검색으로 한 번 더 — 장소 검색은 한도가 따로다 (2026-11-04)
        searchByPlaceName();
      }
    });
  };

  const displayMapOverlay = (lat: number, lng: number, title: string, locationName = title) => {
    const kakao = (window as any).kakao;
    const safeTitle = title.replace(/[&<>"']/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[character] || character));
    const content = `
      <div style="padding: 12px; background: #fff; border-radius: 8px; min-width: 200px; text-align: center; font-family: sans-serif;">
        <div style="font-size: 14px; font-weight: 800; color: #111827; margin-bottom: 6px;">${safeTitle}</div>
        <div id="kakao-modal-lot" data-for="${Number(lat).toFixed(6)},${Number(lng).toFixed(6)}" style="font-size: 12.5px; color: #9ca3af; margin-bottom: 6px; line-height: 1.5;">번지 확인 중…</div>
        <div style="font-size: 12px; color: #6b7280; margin-bottom: 12px;">📍 좌표: ${parseFloat(lat as any).toFixed(6)}, ${parseFloat(lng as any).toFixed(6)}</div>
        <button id="kakao-modal-confirm-btn" style="width: 100%; padding: 10px 0; background: #e8590c; color: #fff; border: none; border-radius: 6px; font-size: 13px; font-weight: 700; cursor: pointer;">
          ✔ 이 위치를 기사 좌표로 등록
        </button>
      </div>
    `;
    kakaoInfoWindowRef.current.setContent(content);
    kakaoInfoWindowRef.current.open(kakaoMapRef.current, kakaoMarkerRef.current);

    // 찍은 자리의 번지와 그 번지 단지 — 단지 이름이 보이면 그 단지 화면 [뉴스]에 나온다 (2026-11-18 사장님)
    const lotAt = `${Number(lat).toFixed(6)},${Number(lng).toFixed(6)}`;
    lookupArticleLot(Number(lat), Number(lng)).then((r) => {
      const el = document.getElementById('kakao-modal-lot');
      if (!el || el.dataset.at === 'done' || (el.dataset.for && el.dataset.for !== lotAt)) return;
      const esc = (t: string) => t.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
      el.innerHTML = `<b style="color:#111827">${esc(r.lot || '번지 없음')}</b>` + (r.complexes.length
        ? `<br><span style="color:#1d4ed8;font-weight:700">🏢 ${esc(r.complexes.join(', '))}</span>`
        : `<br><span style="color:#9ca3af">이 번지의 단지 없음 (단지 화면에는 안 나옴)</span>`);
    }).catch(() => {
      const el = document.getElementById('kakao-modal-lot');
      if (el) el.textContent = '';
    });

    setTimeout(() => {
      const btn = document.getElementById('kakao-modal-confirm-btn');
      if (btn) {
        btn.onclick = () => {
          setArticleCoords({ lat: parseFloat(lat as any), lng: parseFloat(lng as any) });
          setLocation(locationName);
          setShowMapModal(false);
          kakaoInfoWindowRef.current.close();
        };
      }
    }, 100);
  };

  /* ── 현재 로그인 사용자 권한 가져오기 ── */
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);

  useEffect(() => {
    const fetchUser = async () => {
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();
      if (data?.user) {
        setCurrentUserId(data.user.id);
        const { data: memberData } = await supabase.from('members').select('role').eq('id', data.user.id).single();
        if (memberData && memberData.role) {
          setCurrentUserRole(memberData.role);
        }
      }
    };
    fetchUser();
  }, []);

  /* ─── 키워드 추가 ─── */
  const handleKeywordAdd = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && keyword.trim()) {
      e.preventDefault();
      // 콤마, 띄어쓰기, 해시태그(#) 기준으로 분할
      const newKeywords = keyword.split(/[,#\s]+/).map(k => k.trim()).filter(k => k);
      setKeywords(prev => [...prev, ...newKeywords]);
      setKeyword("");
    }
  };

  const removeKeyword = (idx: number) => {
    setKeywords(prev => prev.filter((_, i) => i !== idx));
  };

  /* ── 위치 좌표 변환 (장소명/주소 → 좌표) ── */
  const handleGeocode = async () => {
    if (!location.trim()) {
      alert("장소명 또는 주소를 입력해주세요.");
      return;
    }
    setGeocoding(true);
    try {
      const result = await geocodeAddress(location);
      if (result.success && result.lat && result.lng) {
        setArticleCoords({ lat: result.lat, lng: result.lng });
      } else {
        alert("❌ 좌표를 찾을 수 없습니다. 다른 주소로 시도해주세요.");
        setArticleCoords(null);
      }
    } catch {
      alert("❌ 좌표 변환 중 오류가 발생했습니다.");
      setArticleCoords(null);
    } finally {
      setGeocoding(false);
    }
  };

  /* ── 기사 저장 ── */
  // 고친 것이 있으면 관리자 화면(왼쪽 메뉴·위 ←/→/새로고침)이 부르는 window.__leaveGuard 를 걸고, 탭 닫기·주소 이동은 브라우저 확인창
  const leavingRef = React.useRef(false);
  useEffect(() => {
    if (!dirty) return;
    const w = window as unknown as { __leaveGuard?: (next: () => void) => void };
    w.__leaveGuard = (next) => setLeaveNext(() => next);
    const h = (e: BeforeUnloadEvent) => {
      if (leavingRef.current || savingRef.current) return; // 저장하고 넘어가는 중·[저장 안 하고 나가기]
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", h);
    return () => { delete w.__leaveGuard; window.removeEventListener("beforeunload", h); };
  }, [dirty]);

  const handleSave = async (overrideStatus?: string, overrideRejectReason?: string, afterSave?: (articleId: string) => Promise<void>) => {
    if (!title.trim()) {
      alert("제목을 입력해주세요.");
      return;
    }
    if (!section1) {
      setStatus(status); // 단추가 먼저 바꾼 상태 표시를 되돌린다 (저장 안 됨)
      warnSection("1차 섹션을 골라 주세요.");
      return;
    }
    // 승인신청·발행은 2차 섹션까지 (임시저장은 1차만으로도 저장된다)
    {
      const ls = overrideStatus || status;
      const draftSave = ls === "DRAFT" || ls === "작성중" || ls === "임시저장" || ls === "REJECTED";
      if (!draftSave && !section2 && !isAdminRole(currentUserRole)) { // 최고관리자 승인·반려·수정저장은 막지 않는다
        setStatus(status); // 단추가 먼저 바꾼 "승인 대기중" 표시를 되돌린다 (신청 안 됨)
        warnSection("2차 섹션까지 골라야 승인신청할 수 있어요.");
        return;
      }
    }
    setSectionWarn("");

    // 느린 응답 중 연타로 인한 중복 저장 방지
    if (savingRef.current) return;
    savingRef.current = true;

    const labelStatus = overrideStatus || status;
    setSavingLabel(
      labelStatus === "PENDING" || labelStatus === "승인신청" ? "승인신청 중입니다..."
      : labelStatus === "REJECTED" ? "반려 처리 중입니다..."
      : labelStatus === "DRAFT" ? "임시저장 중입니다..."
      : overrideStatus === "APPROVED" && isAdminRole(currentUserRole) ? "승인 처리 중입니다..."
      : "저장 중입니다..."
    );
    setSaving(true);
    let navigating = false;
    try {
      const finalStatus = overrideStatus || status;

      // 노출시간 조합 (폼의 날짜/시간은 KST 기준이므로 +09:00 오프셋 명시)
      let publishedAt: string | null = null;
      const isApprovedStatus = finalStatus === "APPROVED" || finalStatus === "승인" || finalStatus === "광고중";
      if (isApprovedStatus) {
        if (isReserved || loadArticleId) {
          if (publishDate) {
            const kstDateStr = `${publishDate}T${publishTime || "00:00"}:00+09:00`;
            publishedAt = new Date(kstDateStr).toISOString();
          } else {
            publishedAt = new Date().toISOString();
          }
        } else {
          publishedAt = new Date().toISOString();
        }
      }

      // 기사 영상 주소 — 오른쪽 영상 칸이 비어 있으면(넣고 나면 비워짐) 대표 영상, 없으면 첫 영상 (2026-12-13: 메인 썸네일 영상 로고·동영상 목록이 알아보게)
      const mainVideo = videoItems.find(v => v.isCover) || videoItems[0];
      const saveVideoUrl = youtubeUrl.trim() || mainVideo?.url || '';
      const saveIsShorts = youtubeUrl.trim() ? isShortsRatio : (mainVideo ? mainVideo.isShorts : isShortsRatio);

      // 대표 이미지 URL 결정
      let thumbnailUrl = '';
      const coverVideo = videoItems.find(v => v.isCover && (v.platform || 'youtube') === 'youtube');
      if (coverVideo) {
        // YouTube 기본 고품질 썸네일 (maxresdefault는 없는 경우가 많아 hqdefault 사용)
        thumbnailUrl = `https://img.youtube.com/vi/${coverVideo.videoId}/hqdefault.jpg`;
      } else if (!photoFiles.some(p => p.isCover)) {
        // 대표를 안 골랐고 대표 사진도 없으면 — 첫 유튜브 영상(없으면 기사 영상 주소)으로 (2026-12-14: 목록에 회색 칸만 나오던 것)
        const firstYt = videoItems.find(v => (v.platform || 'youtube') === 'youtube')?.videoId || extractYoutubeId(saveVideoUrl);
        if (firstYt) thumbnailUrl = `https://img.youtube.com/vi/${firstYt}/hqdefault.jpg`;
      }
      // 사진 대표이면 업로드 후 URL 업데이트 (아래에서 처리)

      const currentHtmlContent = editorRef.current ? editorRef.current.innerHTML : content;

      // 기사 콘텐츠 변경 여부 비교 (배너/광고만 변경 시 edit_count 증가 방지)
      let skipEditCount = false;
      if (loadArticleId && originalArticleRef.current) {
        const orig = originalArticleRef.current;
        const contentUnchanged =
          title === orig.title &&
          subtitle === orig.subtitle &&
          currentHtmlContent === orig.content &&
          section1 === orig.section1 &&
          section2 === orig.section2 &&
          youtubeUrl === orig.youtubeUrl &&
          JSON.stringify([...keywords].sort()) === JSON.stringify([...orig.keywords].sort());
        if (contentUnchanged) {
          skipEditCount = true;
        }
      }

      const result = await saveArticle({
        ...(afterSave ? { form_type: "SNS" as const } : {}), // [블로그·SNS로만 쓰기]
        id: loadArticleId || undefined,
        author_id: memberAuthorId || currentUserId || undefined,
        author_name: reporterName,
        author_email: reporterEmail,
        status: finalStatus,
        section1,
        section2,
        title,
        subtitle,
        content: currentHtmlContent,
        youtube_url: saveVideoUrl,
        is_shorts: saveIsShorts,
        published_at: publishedAt,
        keywords,
        location_name: location,
        lat: articleCoords?.lat,
        lng: articleCoords?.lng,
        thumbnail_url: thumbnailUrl || undefined,
        reject_reason: overrideRejectReason || undefined,
        relatedIds: relatedArticles.map(a => a.id),
        skip_edit_count: skipEditCount,
      });

      if (result.success) {
        const articleId = result.articleId;
        let finalHtml = currentHtmlContent;
        let finalThumbnailUrl = thumbnailUrl;
        let htmlChanged = false;
        const replacedPhotoUrls: string[] = [];
        const photoSortOrders = new Map(
          photoFiles
            .map(photo => ({ photo, position: currentHtmlContent.indexOf(photo.preview) }))
            .sort((a, b) => {
              const aPosition = a.position < 0 ? Number.MAX_SAFE_INTEGER : a.position;
              const bPosition = b.position < 0 ? Number.MAX_SAFE_INTEGER : b.position;
              return aPosition - bPosition;
            })
            .map(({ photo }, index) => [photo.preview, index] as const)
        );

        // 사진 첨부: 신규 파일(p.file !== null)은 업로드 진행
        if (articleId && photoFiles.length > 0) {
          const uploadPromises = photoFiles.map(async (p, i) => {
            if (p.file) {
              // 클라이언트에서 Supabase Storage로 직접 업로드 (Vercel 서버 경유 X → 속도 대폭 향상)
              const uploadResult = await uploadArticleMediaDirect(p.file, articleId, {
                mediaType: 'PHOTO',
                sortOrder: photoSortOrders.get(p.preview) ?? i,
                caption: p.caption,
              });
              return { p, uploadResult };
            }
            return { p, uploadResult: null };
          });
          
          const uploadResults = await Promise.all(uploadPromises);
          
          for (const res of uploadResults) {
            if (res.uploadResult && res.uploadResult.success && res.uploadResult.url) {
              const localUrl = res.p.preview;
              if (finalHtml.includes(localUrl)) {
                finalHtml = finalHtml.replaceAll(localUrl, res.uploadResult.url);
                htmlChanged = true;
              }
              if (res.p.isCover) {
                finalThumbnailUrl = res.uploadResult.url;
              }
              if (res.p.replacedUrl) replacedPhotoUrls.push(res.p.replacedUrl);
            } else if (!res.uploadResult) {
              // 기존에 DB에 있던 사진
              if (res.p.isCover) finalThumbnailUrl = res.p.preview;
            }
          }

          await Promise.all(
            photoFiles
              .filter(photo => photo.mediaId)
              .map(photo => updateArticleMediaCaption(photo.mediaId!, photo.caption))
          );
        }

        // 대표 사진이 없고 영상이 틱톡이면 — 틱톡 표지를 받아 WebP 로 대표 사진에 (2026-12-13: 메인 썸네일이 비지 않게)
        if (articleId && !finalThumbnailUrl && /tiktok\.com/i.test(saveVideoUrl)) {
          const cover = await saveVideoCover(articleId, saveVideoUrl);
          if (cover) finalThumbnailUrl = cover;
        }

        // 2차 저장: HTML 본문이 치환되었거나 대표사진(커버)이 새로 할당된 경우 덮어쓰기 업데이트
        if (htmlChanged || finalThumbnailUrl !== thumbnailUrl || finalStatus !== status) {
          await saveArticle({
            id: articleId,
            author_id: memberAuthorId || currentUserId || undefined,
            author_name: reporterName,
            author_email: reporterEmail,
            status: finalStatus,
            section1, section2,
            title, subtitle, 
            content: finalHtml,
            youtube_url: saveVideoUrl,
            is_shorts: saveIsShorts,
            published_at: publishedAt,
            keywords,
            location_name: location,
            lat: articleCoords?.lat,
            lng: articleCoords?.lng,
            thumbnail_url: finalThumbnailUrl || undefined,
            reject_reason: overrideRejectReason || undefined,
            relatedIds: relatedArticles.map(a => a.id),
          });
        }

        // 모자이크로 교체된 원본 사진 정리 (다른 기사에서 쓰는 사진은 남김)
        if (articleId && replacedPhotoUrls.length > 0) {
          const purgeRes = await purgeReplacedArticlePhotos(articleId, replacedPhotoUrls);
          if (!purgeRes.success) {
            alert("모자이크 전 원본 사진을 정리하지 못했습니다: " + purgeRes.error);
          } else if (purgeRes.keptShared) {
            alert(`다른 기사에서도 쓰는 사진 ${purgeRes.keptShared}장은 원본을 지우지 않았습니다.`);
          }
        }

        // 첨부파일 업로드
        if (articleId && attachFiles.length > 0) {
          const attachPromises = attachFiles.map((af, i) => {
            // 클라이언트에서 Supabase Storage로 직접 업로드
            return uploadArticleMediaDirect(af.file, articleId, {
              mediaType: 'FILE',
              sortOrder: i,
            });
          });
          await Promise.all(attachPromises);
        }

        if (finalStatus === "PENDING" || finalStatus === "승인신청") {
           fetch('/api/agents/article-review', { 
             method: 'POST', 
             headers: { 'Content-Type': 'application/json' },
             body: JSON.stringify({ articleIds: [articleId] }) 
           }).catch(console.error);
        }

        // ── 기사 하단 맞춤 광고 설정 저장 ──
        try {
          const targetAuthorId = memberAuthorId || currentUserId;
          if (articleId && targetAuthorId) {
            let finalBannerId = writeAdBannerId || null;
            // 배너 직접 첨부한 경우 배너 보관함에 먼저 업로드/저장
            if (writeAdType === "BANNER" && writeAdFile) {
              const formData = new FormData();
              formData.append("author_id", targetAuthorId);
              formData.append("name", writeAdBannerName.trim() || `${title.slice(0, 20)} 맞춤 배너`);
              formData.append("link_url", writeAdLinkUrl.trim());
              if (writeAdStartDate) formData.append("start_date", writeAdStartDate);
              if (writeAdEndDate) formData.append("end_date", writeAdEndDate);
              formData.append("image", writeAdFile);
              const bRes = await saveAuthorBanner(formData);
              if (bRes.success && bRes.data) {
                finalBannerId = bRes.data.id;
              }
            }
            await updateArticlesAdSettings([articleId], targetAuthorId, {
              ad_type: writeAdType,
              custom_banner_id: writeAdType === "BANNER" ? finalBannerId : null,
              start_date: writeAdType === "BANNER" && writeAdStartDate ? writeAdStartDate : null,
              end_date: writeAdType === "BANNER" && writeAdEndDate ? writeAdEndDate : null,
            });
          }
        } catch (adErr) {
          console.warn("기사 광고 설정 저장 중 오류 (기사는 정상 저장됨):", adErr);
        }

        // ── 기사 하단 공실광고 연결 저장 (권한 없는 회원은 기존 연결을 건드리지 않음) ──
        if (articleId && canAttachVacancy) {
          try {
            await updateArticleAttachedVacancy(articleId, attachedVacancyId || null);
          } catch (vacErr) {
            console.warn("기사 공실광고 연결 저장 중 오류 (기사는 정상 저장됨):", vacErr);
          }
        }

        // [블로그·SNS로만 쓰기] — 임시저장한 뒤 블로그·SNS 작업 화면으로 (알림 없이)
        if (afterSave && articleId) { navigating = true; await afterSave(articleId); return; }
        alert("✅ 기사가 저장되었습니다!");
        // 페이지 이동이 끝날 때까지 로딩 화면을 유지해 재클릭을 막는다
        navigating = true;
        window.location.href = isMemberMode ? memberReturnPath : "/admin?menu=article";
      } else {
        alert("❌ 저장 실패: " + result.error);
      }
    } catch (err: any) {
      alert("❌ 오류 발생: " + err.message);
    } finally {
      if (!navigating) {
        savingRef.current = false;
        setSaving(false);
      }
    }
  };

  /* ─── 공통 스타일 변수 ─── */
  const pageBg = "#f4f5f7";
  const cardBg = "#ffffff";
  const border = "#e1e4e8";
  const textPrimary = "#1f2937";
  const textSecondary = "#6b7280";
  const textMuted = "#9ca3af";
  const inputBg = "#fafafa";
  const accentBlue = "#3b82f6";
  const headerBg = "#ffffff";

  // 폼이 ArticleSection 안에서 렌더링되므로, 기존의 사이드바/상단헤더/전체화면높이 스타일은 제거하고 내부 컨텐츠 래퍼만 반환합니다.
  return (
    <div style={{ flex: 1, overflowY: "auto", height: "100%", background: pageBg }} onInputCapture={markDirty} onPasteCapture={markDirty} onDropCapture={markDirty}>
      {leaveNext && (
        <div onClick={() => setLeaveNext(null)} style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(15,23,42,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 400, background: "#fff", borderRadius: 14, padding: "26px 24px 20px", boxShadow: "0 20px 50px rgba(0,0,0,0.25)" }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: "#111827", marginBottom: 8 }}>저장하지 않은 글이 있어요</div>
            <div style={{ fontSize: 14, color: "#4b5563", lineHeight: 1.6, marginBottom: 20 }}>이대로 나가면 쓴 내용이 사라집니다.<br />임시저장하면 기사관리의 <b>작성중</b>에서 이어 쓸 수 있어요.</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <button type="button" disabled={saving} onClick={() => { const next = leaveNext; setLeaveNext(null); setStatus("DRAFT"); void handleSave("DRAFT", undefined, async () => { setDirty(false); next(); }); }}
                style={{ height: 46, border: "none", borderRadius: 8, background: "#1a4282", color: "#fff", fontSize: 15, fontWeight: 800, cursor: "pointer" }}>임시저장하고 나가기</button>
              <button type="button" onClick={() => { const next = leaveNext; setLeaveNext(null); leavingRef.current = true; setDirty(false); next(); }}
                style={{ height: 44, border: "1px solid #fecaca", borderRadius: 8, background: "#fff", color: "#dc2626", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>저장 안 하고 나가기</button>
              <button type="button" onClick={() => setLeaveNext(null)}
                style={{ height: 44, border: "1px solid #e5e7eb", borderRadius: 8, background: "#f9fafb", color: "#374151", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>계속 쓰기</button>
            </div>
          </div>
        </div>
      )}
      <div style={{ maxWidth: studioMode ? 1880 : leftSidebarMode === "ai_chat" ? 1760 : 1400, margin: "0 auto", padding: studioMode ? "14px 16px 20px" : "10px 24px 24px 24px", display: "flex", gap: studioMode ? 14 : 20, alignItems: "flex-start", width: "100%", transition: "max-width 0.25s ease" }}>

        {/* 앱 — 왼쪽 글쓰기 도구 (대본 작성 모양) */}
        {studioMode && (
          <aside style={{ width: 400, minWidth: 400, position: "sticky", top: 8, height: "calc(100vh - 120px)", flexShrink: 0, border: `1px solid ${border}`, borderRadius: 6, overflow: "hidden", background: "#fff" }}>
            <ArticleAiTool onDraft={applyStudioDraft} hasContent={() => Boolean(title.trim() || (editorRef.current?.innerText || "").trim())}
              /* 뉴스·SNS자동화(뉴스칼럼)에서 [새로 만들기]로 왔으면 매물 소개·공실뉴스는 빼고 (2026-11-06 사장님) */
              noGongsil={/(^|[?&])menu=sns(&|$)/.test(memberReturnPath.split("?")[1] || "")} />
          </aside>
        )}

        {/* ═══ 좌측 사이드바: 글쓰기도구 <-> AI 공실뉴스초안작성 패널 (확장 전환) ═══ */}
        {!studioMode && <aside style={{
          width: leftSidebarMode === "ai_chat" ? 400 : 220,
          minWidth: leftSidebarMode === "ai_chat" ? 400 : 220,
          position: "sticky",
          top: 8,
          flexShrink: 0,
          transition: "all 0.25s cubic-bezier(0.4, 0, 0.2, 1)"
        }}>
          {leftSidebarMode === "tools" ? (
            /* ── 기본 글쓰기도구 (220px) ── */
            <div style={{ background: cardBg, borderRadius: 12, border: `1px solid ${border}`, padding: "20px 16px" }}>
              <h3 style={{ fontSize: 16, fontWeight: 800, color: textPrimary, margin: "0 0 16px 0" }}>글쓰기도구</h3>

              {/* 3개 아이콘 그리드 */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 4, marginBottom: 20 }}>
                {/* 사진 */}
                <button onClick={openPhotoModal} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "12px 4px", border: "none", background: "none", cursor: "pointer", borderRadius: 8 }}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>
                  </svg>
                  <span style={{ fontSize: 12, fontWeight: 600, color: "#3b82f6" }}>사진</span>
                </button>
                {/* 영상 */}
                <button onClick={() => openVideoModal()} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "12px 4px", border: "none", background: "none", cursor: "pointer", borderRadius: 8 }}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="4" width="20" height="16" rx="2"/><polygon points="10 8 16 12 10 16 10 8" fill="#ef4444"/>
                  </svg>
                  <span style={{ fontSize: 12, fontWeight: 600, color: "#ef4444" }}>영상</span>
                </button>
                {/* 포토DB */}
                <button onClick={openPhotoDbModal} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "12px 4px", border: "none", background: "none", cursor: "pointer", borderRadius: 8 }}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={textSecondary} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="2" width="20" height="20" rx="2"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="12" y1="2" x2="12" y2="22"/>
                  </svg>
                  <span style={{ fontSize: 12, fontWeight: 600, color: textSecondary }}>포토DB</span>
                </button>
              </div>

              {/* ── AI 공실뉴스초안작성 카드 (기사쓰기 폼 스타일 통일) ── */}
              <div style={{
                padding: "16px", borderRadius: 8,
                background: "#ffffff",
                border: `1px solid ${border}`,
              }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: textPrimary, marginBottom: 6 }}>
                  AI 공실뉴스초안작성
                </div>
                <div style={{ fontSize: 12, color: textSecondary, lineHeight: 1.5, marginBottom: 14 }}>
                  공실 매물 정보로 기사, 블로그, 쇼츠, SNS 원고를 한 번에 자동 작성합니다.
                </div>
                <button 
                  type="button"
                  onClick={() => {
                    setLeftSidebarMode("ai_chat");
                    fetchMyVacancies();
                  }}
                  style={{
                    width: "100%",
                    padding: "11px 0",
                    background: "#1e293b",
                    color: "#fff",
                    border: "none",
                    borderRadius: 6,
                    fontSize: 13.5,
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    transition: "background 0.15s"
                  }}
                  onMouseOver={e => e.currentTarget.style.background = "#0f172a"}
                  onMouseOut={e => e.currentTarget.style.background = "#1e293b"}
                >
                  기사초안작성기 ➔
                </button>
              </div>
            </div>
          ) : (
            /* ── AI 공실뉴스초안작성 올인원 패널 (기사쓰기 폼 스타일과 100% 통일된 깔끔한 화이트 UI) ── */
            <div style={{
              background: "#ffffff",
              borderRadius: 12,
              border: `1px solid ${border}`,
              display: "flex",
              flexDirection: "column",
              boxShadow: "0 4px 16px rgba(0, 0, 0, 0.04)",
              overflow: "hidden"
            }}>
              {/* 상단 헤더 */}
              <div style={{
                padding: "14px 18px",
                borderBottom: `1px solid ${border}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                background: "#ffffff"
              }}>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: textPrimary }}>
                    AI 공실뉴스초안작성
                  </div>
                  <div style={{ fontSize: 11.5, color: textSecondary, marginTop: 2 }}>
                    공실 매물 정보로 기사 초안을 바로 작성
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setLeftSidebarMode("tools");
                  }}
                  title="닫기"
                  style={{
                    background: "#f8fafc",
                    border: `1px solid ${border}`,
                    borderRadius: 6,
                    color: textSecondary,
                    width: 28,
                    height: 28,
                    cursor: "pointer",
                    fontSize: 13,
                    fontWeight: 700,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center"
                  }}
                >
                  ✕
                </button>
              </div>

              {/* 메인 옵션 설정 영역 (올인원 스크롤 뷰) */}
              <div style={{
                padding: "16px 16px 20px",
                display: "flex",
                flexDirection: "column",
                gap: 14,
                maxHeight: "calc(100vh - 160px)",
                overflowY: "auto"
              }}>
              {/* 1. 보도 대상 공실 매물 */}
              <div>
                <label style={{ fontSize: 12.5, fontWeight: 700, color: "#374151", marginBottom: 6, display: "block" }}>
                  보도 대상 공실 매물
                </label>
                {isLoadingVacancies ? (
                  <div style={{ fontSize: 12.5, color: textSecondary, padding: "8px 0" }}>매물 목록을 불러오는 중입니다...</div>
                ) : myVacancies.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: "#b45309", padding: "8px 0" }}>⚠️ 등록된 매물이 없습니다. 공실매물을 먼저 등록해 주세요.</div>
                ) : (
                  <select
                    value={selectedVacancyId}
                    onChange={e => setSelectedVacancyId(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      fontSize: 13,
                      borderRadius: 6,
                      border: "1px solid #d1d5db",
                      outline: "none",
                      background: "#ffffff",
                      fontWeight: 600,
                      color: textPrimary
                    }}
                  >
                    {myVacancies.map(v => (
                      <option key={v.id} value={v.id}>
                        [{v.trade_type}] {v.building_name || "무제"} ({v.sido || ""} {v.dong || ""})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* 2. 기사 스타일 */}
              <div>
                <label style={{ fontSize: 12.5, fontWeight: 700, color: "#374151", marginBottom: 6, display: "block" }}>기사 스타일</label>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {([
                    { key: "news", label: "뉴스기사형", desc: "자연스럽게 이어지는 문단 중심의 일반 뉴스 기사" },
                    { key: "summary", label: "단락별 요약", desc: "첫 문단에 핵심 요약, 이후 ■ 소제목으로 단락 구분" },
                  ] as { key: ArticleStyle; label: string; desc: string }[]).map(item => {
                    const active = articleStyle === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setArticleStyle(item.key)}
                        style={{
                          padding: "9px 12px",
                          borderRadius: 8,
                          background: active ? "#eff6ff" : "#ffffff",
                          border: `1px solid ${active ? "#2563eb" : "#d1d5db"}`,
                          cursor: "pointer",
                          textAlign: "left",
                          transition: "all 0.12s"
                        }}
                      >
                        <div style={{ fontSize: 13, fontWeight: 800, color: active ? "#1d4ed8" : textPrimary }}>{item.label}</div>
                        <div style={{ fontSize: 11, color: textSecondary, marginTop: 2 }}>{item.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. 분량 */}
              <div>
                <label style={{ fontSize: 12.5, fontWeight: 700, color: "#374151", marginBottom: 6, display: "block" }}>분량</label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
                  {([
                    { key: "short", label: "짧게", desc: "700~1,000자" },
                    { key: "normal", label: "보통", desc: "1,400~1,800자" },
                    { key: "long", label: "길게", desc: "2,800~3,500자" },
                  ] as { key: ArticleLength; label: string; desc: string }[]).map(item => {
                    const active = articleLength === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setArticleLength(item.key)}
                        style={{
                          padding: "8px 4px",
                          borderRadius: 8,
                          background: active ? "#eff6ff" : "#ffffff",
                          border: `1px solid ${active ? "#2563eb" : "#d1d5db"}`,
                          cursor: "pointer",
                          textAlign: "center",
                          transition: "all 0.12s"
                        }}
                      >
                        <div style={{ fontSize: 13, fontWeight: 800, color: active ? "#1d4ed8" : textPrimary }}>{item.label}</div>
                        <div style={{ fontSize: 10.5, color: textSecondary, marginTop: 2 }}>{item.desc}</div>
                      </button>
                    );
                  })}
                </div>
                <div style={{ fontSize: 11, color: textSecondary, marginTop: 6, lineHeight: 1.5 }}>
                  매물 정보만으로는 길게 쓰기 어려워, 분량을 늘리면 지역·거래 해설과 확인할 점 같은 <b>해설 부분</b>이 길어집니다.
                </div>
              </div>

              {/* 맨 밑: 공실뉴스 매물 기사 작성하기 >> 버튼 */}
              <div style={{ marginTop: 4, paddingTop: 10, borderTop: `1px solid #f1f5f9` }}>
                <button
                  type="button"
                  disabled={isGeneratingAi || myVacancies.length === 0}
                  onClick={() => executeOptionWizardGenerate()}
                  style={{
                    width: "100%",
                    padding: "12px 0",
                    background: isGeneratingAi || myVacancies.length === 0 ? "#94a3b8" : "#059669",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: 6,
                    fontSize: 14,
                    fontWeight: 700,
                    cursor: isGeneratingAi || myVacancies.length === 0 ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    boxShadow: "0 2px 4px rgba(5, 150, 105, 0.2)",
                    transition: "background 0.15s"
                  }}
                  onMouseOver={e => {
                    if (!isGeneratingAi && myVacancies.length > 0) e.currentTarget.style.background = "#047857";
                  }}
                  onMouseOut={e => {
                    if (!isGeneratingAi && myVacancies.length > 0) e.currentTarget.style.background = "#059669";
                  }}
                >
                  {isGeneratingAi ? "공실뉴스 매물 기사 작성 중..." : "공실뉴스 매물 기사 작성하기 >>"}
                </button>
                {aiDraftDone && !isGeneratingAi ? (
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#b45309", textAlign: "center", marginTop: 8, lineHeight: 1.5 }}>
                    ✨ 초안을 에디터에 채웠습니다.<br />꼭 읽어 보시고 실제 매물 정보에 맞게 다듬어 주세요.
                  </div>
                ) : (
                  <div style={{ fontSize: 11, color: textSecondary, textAlign: "center", marginTop: 6, lineHeight: 1.4 }}>
                    등록된 매물 정보로 즉시 작성됩니다. 작성 후 반드시 내용을 확인해 주세요.
                  </div>
                )}
              </div>
              </div>
            </div>
          )}
        </aside>}

        {/* ═══ 중앙 메인 폼: 기사쓰기 ═══ */}
        <main style={{ flex: 1, minWidth: 0 }}>
          <div className={studioMode ? "gs-studio-form" : undefined} style={{ background: cardBg, borderRadius: studioMode ? 6 : 12, border: `1px solid ${border}`, padding: studioMode ? "22px 28px" : "32px 36px" }}>
            {studioMode && <style>{`
              .gs-studio-form input:not([type=checkbox]):not([type=radio]), .gs-studio-form select, .gs-studio-form textarea { border-radius: 5px !important; border-color: #d9dde3 !important; background: #fff !important; }
              .gs-studio-form input:focus, .gs-studio-form select:focus, .gs-studio-form textarea:focus { border-color: ${NAVY} !important; outline: none; }
              .gs-studio-form .gs-ai-filled, .gs-studio-form input.gs-ai-filled:not([type=checkbox]), .gs-studio-form textarea.gs-ai-filled { background: #f0f6ff !important; border-color: #bcd2fb !important; transition: background .6s; }
            `}</style>}
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 28 }}>
              <button type="button" onClick={() => guardLeave(() => router.push(memberReturnPath))} style={{ height: 36, padding: "0 16px", background: "#fff", color: "#4b5563", border: `1px solid #d1d5db`, borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6, boxShadow: "0 1px 2px rgba(0,0,0,0.05)" }}>
                ← 목록으로
              </button>
              <h2 style={{ fontSize: 22, fontWeight: 800, color: textPrimary, margin: 0 }}>기사쓰기</h2>
            </div>

            {/* ── 기사검토 상태 ── */}
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
              <label style={{ fontSize: 14, fontWeight: 600, color: textPrimary, minWidth: 80, display: "flex", alignItems: "center", gap: 4 }}>
                기사검토
                <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 16, height: 16, borderRadius: "50%", border: `1px solid ${textMuted}`, fontSize: 10, color: textMuted, cursor: "help" }}>ⓘ</span>
              </label>
              {/* 상태는 아래 저장 버튼(임시저장·승인신청·승인·반려)으로만 바뀐다. 여기서는 보여 주기만 한다 */}
              {(() => {
                const view =
                  status === "PENDING" || status === "승인신청" ? { label: "승인 대기중", color: "#7c3aed", bg: "#f5f3ff" }
                  : status === "REJECTED" || status === "반려" ? { label: "반려됨", color: "#dc2626", bg: "#fef2f2" }
                  : status === "APPROVED" ? { label: "발행됨", color: "#059669", bg: "#ecfdf5" }
                  : { label: "작성중", color: "#4b5563", bg: "#f3f4f6" };
                const showReason = view.label === "반려됨" && savedRejectReason;
                return (
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 8, fontSize: 13.5, fontWeight: 700, color: view.color, background: view.bg, border: `1px solid ${view.color}33` }}>
                      <span style={{ width: 8, height: 8, borderRadius: "50%", background: view.color }} />
                      {view.label}
                    </span>
                    {showReason && (
                      <span style={{ fontSize: 13, color: "#dc2626" }}>사유: {savedRejectReason}</span>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* ── 노출시간 (관리자 전용) ── */}
            {!isMemberMode && (
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
              <label style={{ fontSize: 14, fontWeight: 600, color: textPrimary, minWidth: 80, display: "flex", alignItems: "center", gap: 4 }}>
                노출시간
                <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 16, height: 16, borderRadius: "50%", border: `1px solid ${textMuted}`, fontSize: 10, color: textMuted, cursor: "help" }}>ⓘ</span>
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer", fontSize: 14, fontWeight: 600, color: textPrimary, marginRight: 8 }}>
                <input type="checkbox" checked={isReserved} onChange={e => setIsReserved(e.target.checked)} style={{ transform: "scale(1.2)", accentColor: "#3b82f6" }} />
                예약
              </label>
              <input type="date" value={publishDate} onChange={e => setPublishDate(e.target.value)} disabled={!isReserved && !loadArticleId}
                style={{ padding: "10px 14px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 14, color: (!isReserved && !loadArticleId) ? textMuted : textPrimary, background: (!isReserved && !loadArticleId) ? "#f3f4f6" : cardBg, outline: "none", fontFamily: "inherit" }} />
              <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                <input type="time" value={publishTime} onChange={e => setPublishTime(e.target.value)} disabled={!isReserved && !loadArticleId}
                  style={{ padding: "10px 14px 10px 14px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 14, color: (!isReserved && !loadArticleId) ? textMuted : textPrimary, background: (!isReserved && !loadArticleId) ? "#f3f4f6" : cardBg, outline: "none", fontFamily: "inherit" }} />
              </div>
            </div>
            )}

            {/* ── 구분선 ── */}
            <hr style={{ border: "none", borderTop: `1px solid ${border}`, margin: "0 0 24px 0" }} />

            {/* ── 섹션 ── */}
            <div ref={sectionRowRef} key={`sec-${sectionShake}`} style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: sectionWarn ? 8 : 24, flexWrap: "wrap", scrollMarginTop: 120, ...(sectionWarn ? { padding: "10px 12px", margin: "-10px -12px 8px", border: "2px solid #ef4444", borderRadius: 8, background: "#fef2f2", animation: sectionShake ? "gsSecShake .45s ease" : undefined } : {}) }}>
              <style>{`@keyframes gsSecShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-7px)}40%{transform:translateX(7px)}60%{transform:translateX(-5px)}80%{transform:translateX(5px)}}`}</style>
              <label style={{ fontSize: 14, fontWeight: 600, color: textPrimary, minWidth: 80 }}>섹션</label>
              <select value={section1} onChange={e => { setSection1(e.target.value); setSection2(""); if (sectionWarn) setSectionWarn(e.target.value ? "2차 섹션도 골라 주세요." : sectionWarn); }}
                style={{ width: 180, padding: "8px 12px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 14, color: textPrimary, background: cardBg, outline: "none", fontFamily: "inherit", cursor: "pointer", appearance: "none", backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%239ca3af' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`, backgroundRepeat: "no-repeat", backgroundPosition: "right 12px center" }}>
                <option value="" disabled style={{ color: textMuted }}>1차섹션 선택</option>
                <option value="공실뉴스">공실뉴스</option>
                <option value="부동산·경제">부동산·경제</option>
                <option value="AI마케팅">AI마케팅</option>
                <option value="라이프·오피니언">라이프·오피니언</option>
              </select>
              <select value={section2} onChange={e => { setSection2(e.target.value); if (e.target.value) setSectionWarn(""); }}
                style={{ width: 180, padding: "8px 12px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 14, color: textPrimary, background: cardBg, outline: "none", fontFamily: "inherit", cursor: "pointer", appearance: "none", backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%239ca3af' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`, backgroundRepeat: "no-repeat", backgroundPosition: "right 12px center" }}>
                <option value="" disabled style={{ color: textMuted }}>2차섹션 전체</option>
                {(section1 === "공실뉴스" || section1 === "공실현장") && (
                  <>
                    {/* 공실열람과 같은 10칸 (2026-11-17 사장님) · 예전 칸으로 저장된 기사를 고칠 때는 그 칸도 보이게 */}
                    {section2 && !(GONGSIL_SECTION2 as readonly string[]).includes(formatSection2(section2)) && <option value={section2}>{section2} (예전 칸)</option>}
                    {GONGSIL_SECTION2.map((s2) => <option key={s2} value={s2}>{s2}</option>)}
                  </>
                )}
                {(section1 === "부동산·경제" || section1 === "정책시장") && (
                  <>
                    <option value="부동산정책/정치">부동산정책/정치</option>
                    <option value="경제/재테크/주식">경제/재테크/주식</option>
                    <option value="세무/법률/기타">세무/법률/기타</option>
                  </>
                )}
                {(section1 === "AI마케팅" || section1 === "AI중개실무") && (
                  <>
                    <option value="AI/NEWS">AI/NEWS</option>
                    <option value="부동산유튜브/블로그">부동산유튜브/블로그</option>
                    <option value="공실/임대관리">공실/임대관리</option>
                  </>
                )}
                {(section1 === "라이프·오피니언" || section1 === "기타") && (
                  <>
                    <option value="인물/인터뷰">인물/인터뷰</option>
                    <option value="중개실무/인테리어Tip">중개실무/인테리어Tip</option>
                    <option value="맛집/여행/건강">맛집/여행/건강</option>
                    <option value="스포츠/연예/기타">스포츠/연예/기타</option>
                  </>
                )}
              </select>
            </div>
            {sectionWarn && <div style={{ margin: "0 0 22px", fontSize: 13.5, fontWeight: 800, color: "#dc2626" }}>⚠ {sectionWarn}</div>}

            {/* ── 기자명 ── */}
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
              <label style={{ fontSize: 14, fontWeight: 600, color: textPrimary, minWidth: 80 }}>기자명</label>
              <input type="text" value={reporterName} onChange={e => setReporterName(e.target.value)} readOnly={!isAdminRole(currentUserRole)}
                title={!isAdminRole(currentUserRole) ? "로그인한 회원정보의 기자명입니다." : undefined}
                style={{ width: 140, padding: "10px 14px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 14, color: textPrimary, background: !isAdminRole(currentUserRole) ? inputBg : cardBg, outline: "none", fontFamily: "inherit" }} />
              <input type="email" value={reporterEmail} onChange={e => setReporterEmail(e.target.value)} readOnly={!isAdminRole(currentUserRole)}
                title={!isAdminRole(currentUserRole) ? "로그인한 회원정보의 이메일입니다." : undefined}
                style={{ flex: 1, padding: "10px 14px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 14, color: textPrimary, background: !isAdminRole(currentUserRole) ? inputBg : cardBg, outline: "none", fontFamily: "inherit" }} />
              {/* 관리자용 기자 변경 검색 */}
              {isAdminRole(currentUserRole) && (
                <div ref={reporterDropdownRef} style={{ position: "relative" }}>
                  <button type="button" onClick={handleOpenReporterSearch}
                    style={{ height: 42, padding: "0 14px", background: "#7c3aed", color: "#fff", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 6 }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    기자변경
                  </button>
                  {showReporterDropdown && (
                    <div style={{ position: "absolute", top: "100%", right: 0, marginTop: 6, width: 340, background: "#fff", borderRadius: 10, boxShadow: "0 8px 30px rgba(0,0,0,0.15)", border: `1px solid ${border}`, zIndex: 9999, overflow: "hidden" }}>
                      <div style={{ padding: "12px 14px", borderBottom: `1px solid ${border}` }}>
                        <input type="text" name="reporter_search_unique" autoComplete="off" value={reporterSearchQuery} onChange={e => setReporterSearchQuery(e.target.value)}
                          placeholder="이름 또는 이메일로 검색..."
                          autoFocus
                          style={{ width: "100%", padding: "10px 12px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 14, color: textPrimary, background: "#f9fafb", outline: "none", fontFamily: "inherit", boxSizing: "border-box" }} />
                      </div>
                      <div style={{ maxHeight: 240, overflowY: "auto" }}>
                        {reporterSearchResults.length > 0 ? reporterSearchResults.map(m => (
                          <button key={m.id} type="button" onClick={() => {
                            setReporterName(m.name || "");
                            setReporterEmail(m.email || "");
                            setMemberAuthorId(m.id);
                            setShowReporterDropdown(false);
                            setReporterSearchQuery("");
                          }}
                          style={{ width: "100%", padding: "10px 14px", border: "none", background: "none", cursor: "pointer", textAlign: "left", display: "flex", alignItems: "center", gap: 10, borderBottom: `1px solid #f3f4f6`, transition: "background 0.1s" }}
                          onMouseEnter={e => e.currentTarget.style.background = "#f8f9ff"}
                          onMouseLeave={e => e.currentTarget.style.background = "none"}>
                            <div style={{ width: 32, height: 32, borderRadius: "50%", background: "#e5e7eb", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, color: "#6b7280", flexShrink: 0, overflow: "hidden" }}>
                              {m.profile_image_url ? <img src={m.profile_image_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (m.name?.[0] || "?")}
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: 14, fontWeight: 700, color: "#1f2937" }}>{m.name || "이름없음"}
                                <span style={{ fontSize: 11, fontWeight: 600, color: "#9ca3af", marginLeft: 6 }}>
                                  {m.role === 'ADMIN' ? '관리자' : m.role === 'REALTOR' ? '부동산' : m.role === 'BIZ' ? '비즈니스' : '일반'}
                                </span>
                              </div>
                              <div style={{ fontSize: 12, color: "#9ca3af", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.email}</div>
                            </div>
                          </button>
                        )) : reporterSearchQuery.trim() ? (
                          <div style={{ padding: "20px 14px", textAlign: "center", color: "#9ca3af", fontSize: 13 }}>검색 결과가 없습니다.</div>
                        ) : (
                          <div style={{ padding: "20px 14px", textAlign: "center", color: "#9ca3af", fontSize: 13 }}>이름 또는 이메일을 입력하세요</div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* ── 구분선 ── */}
            <hr style={{ border: "none", borderTop: `1px solid ${border}`, margin: "0 0 24px 0" }} />

            {/* ── 제목 ── */}
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
              <label style={{ fontSize: 14, fontWeight: 600, color: textPrimary, minWidth: 80 }}>제목</label>
              <input type="text" className={aiFilled ? "gs-ai-filled" : undefined} value={title} onChange={e => setTitle(e.target.value)} placeholder="제목을 입력하세요"
                style={{ flex: 1, padding: "10px 14px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 14, color: textPrimary, background: cardBg, outline: "none", fontFamily: "inherit" }} />
            </div>

            {/* ── 부제목 ── */}
            <div style={{ display: "flex", alignItems: "flex-start", gap: 12, marginBottom: 24 }}>
              <label style={{ fontSize: 14, fontWeight: 600, color: textPrimary, minWidth: 80, paddingTop: 10 }}>부제목</label>
              <textarea className={aiFilled ? "gs-ai-filled" : undefined} value={subtitle} onChange={e => setSubtitle(e.target.value)} placeholder="부제목을 입력하세요(여러 줄 입력도 가능합니다.)" rows={3}
                style={{ flex: 1, padding: "10px 14px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 14, color: textPrimary, background: cardBg, outline: "none", fontFamily: "inherit", resize: "vertical", lineHeight: 1.6 }} />
            </div>

            {/* ── 구분선 ── */}
            <hr style={{ border: "none", borderTop: `1px solid ${border}`, margin: "0 0 0 0" }} />

            {/* ── 에디터 툴바 ── */}
            {/* ── 에디터 툴바 ── */}
            {/* 스크롤해도 도구 막대가 위에 붙어 따라온다 (2026-12-13) */}
            <div style={{ display: "flex", alignItems: "center", gap: 2, padding: "8px 12px", borderBottom: `1px solid ${border}`, background: "#fafafa", flexWrap: "wrap", position: "sticky", top: 0, zIndex: 20, boxShadow: "0 2px 6px rgba(0,0,0,0.04)" }}>
              {/* 글꼴 — Pretendard 하나로 고정 (2026-12-13 사장님: 기사마다 들쭉날쭉하면 안 됨) */}
              <span title="공실뉴스 기사 글꼴은 Pretendard 하나입니다" style={{ padding: "6px 10px", border: `1px solid ${border}`, borderRadius: 4, fontSize: 13, color: textPrimary, background: cardBg, fontFamily: "'Pretendard', sans-serif" }}>Pretendard</span>
              {/* 글자 모양 3단계 — 작게 · 본문 · 소제목 */}
              <div style={{ display: "flex", gap: 2, marginLeft: 6, background: "#f3f4f6", borderRadius: 5, padding: 2 }}>
                {([
                  { k: 'small' as const, label: '작게', tip: '출처·참고 같은 작은 글 (15)', st: { fontSize: 12, color: textSecondary } },
                  { k: 'body' as const, label: '본문', tip: '모두 깨끗한 본문으로 (18, 굵게·색 지움)', st: { fontSize: 13 } },
                  { k: 'heading' as const, label: '소제목', tip: '단락 제목 (21, 굵게) — 한 번 더 누르면 본문으로', st: { fontSize: 13, fontWeight: 800 } },
                ]).map(({ k, label, tip, st }) => (
                  <button key={k} type="button" title={tip} onMouseDown={e => { e.preventDefault(); applyTextStyle(k); setTimeout(refreshFmt, 0); }}
                    style={{ padding: "5px 10px", border: "none", borderRadius: 4, cursor: "pointer", whiteSpace: "nowrap", ...st, background: fmt.size === k ? "#1e3a5f" : "#fff", color: fmt.size === k ? "#fff" : (st as any).color || textPrimary }}>{label}</button>
                ))}
              </div>
              <div style={{ width: 1, height: 20, background: border, margin: "0 6px" }} />
              
              {/* B I U S */}
              <button type="button" onMouseDown={e => { e.preventDefault(); document.execCommand('bold', false); setTimeout(refreshFmt, 0); }} style={{ width: 32, height: 32, border: "none", background: fmt.bold ? "#dbe4f0" : "none", cursor: "pointer", fontSize: 14, fontWeight: 800, color: textPrimary, borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center" }}>B</button>
              <button type="button" onMouseDown={e => { e.preventDefault(); document.execCommand('italic', false); setTimeout(refreshFmt, 0); }} style={{ width: 32, height: 32, border: "none", background: fmt.italic ? "#dbe4f0" : "none", cursor: "pointer", fontSize: 14, fontStyle: "italic", color: textPrimary, borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center" }}>I</button>
              <button type="button" onMouseDown={e => { e.preventDefault(); document.execCommand('underline', false); setTimeout(refreshFmt, 0); }} style={{ width: 32, height: 32, border: "none", background: fmt.underline ? "#dbe4f0" : "none", cursor: "pointer", fontSize: 14, textDecoration: "underline", color: textPrimary, borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center" }}>U</button>
              {/* 취소선 */}
              <button type="button" onMouseDown={e => { e.preventDefault(); document.execCommand('strikeThrough', false); setTimeout(refreshFmt, 0); }} style={{ width: 32, height: 32, border: "none", background: fmt.strike ? "#dbe4f0" : "none", cursor: "pointer", fontSize: 14, color: textPrimary, borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "line-through" }}>S</button>

              
              {!isMemberMode && (
                <>
                  <div style={{ width: 1, height: 20, background: border, margin: "0 6px" }} />
                  
                  {/* 글자색·배경색 — 정해진 색만 (2026-12-13) */}
                  {([
                    { k: 'fore' as const, title: '글자색', cmd: 'foreColor' as const, colors: FORE_COLORS, aColor: textPrimary },
                    { k: 'back' as const, title: '배경색', cmd: 'hiliteColor' as const, colors: BACK_COLORS, aColor: '#f59e0b' },
                  ]).map(({ k, title, cmd, colors, aColor }) => (
                    <div key={k} style={{ position: "relative" }}>
                      <button type="button" title={title} onMouseDown={e => { e.preventDefault(); setColorMenu(colorMenu === k ? null : k); }}
                        style={{ width: 32, height: 32, border: "none", background: "none", cursor: "pointer", fontSize: 15, fontWeight: 800, color: aColor, borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        A<span style={{ fontSize: 8, marginLeft: 1, color: textSecondary }}>▼</span>
                      </button>
                      {colorMenu === k && (
                        <div style={{ position: "absolute", top: 34, left: 0, zIndex: 50, background: "#fff", border: `1px solid ${border}`, borderRadius: 6, boxShadow: "0 6px 18px rgba(0,0,0,0.12)", padding: 6, display: "flex", gap: 4 }}>
                          {colors.map(c => (
                            <button key={c.value} type="button" title={c.label} onMouseDown={e => { e.preventDefault(); applyColor(cmd, c.value); }}
                              style={{ display: "flex", alignItems: "center", gap: 5, padding: "5px 8px", border: `1px solid ${border}`, borderRadius: 4, background: "#fff", cursor: "pointer", fontSize: 12, color: textPrimary, whiteSpace: "nowrap" }}>
                              <span style={{ width: 14, height: 14, borderRadius: 3, border: "1px solid #d1d5db", background: c.value === 'transparent' ? "repeating-linear-gradient(45deg,#fff 0 3px,#e5e7eb 3px 6px)" : c.value }} />
                              {c.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                  
                  <div style={{ width: 1, height: 20, background: border, margin: "0 6px" }} />
                  
                  {/* 정렬 셀렉트 */}
                  <select onChange={e => { document.execCommand(e.target.value, false); editorRef.current?.focus(); }} defaultValue="" title="텍스트 정렬" style={{ padding: "6px 8px", border: `1px solid ${border}`, borderRadius: 4, fontSize: 13, color: textPrimary, background: cardBg, cursor: "pointer" }}>
                    <option value="" disabled hidden>정렬</option>
                    <option value="justifyLeft">왼쪽</option>
                    <option value="justifyCenter">가운데</option>
                    <option value="justifyRight">오른쪽</option>
                    <option value="justifyFull">양쪽</option>
                  </select>
                  
                  {/* 링크 — 최고관리자만 (회원 모드에선 숨김). 작은 입력 칸 */}
                  <div style={{ position: "relative", marginLeft: 4 }}>
                    <button type="button" onMouseDown={e => { e.preventDefault(); if (linkMenu) setLinkMenu(false); else openLinkMenu(); }} title="링크 넣기 (바깥 사이트는 새 탭으로 열림)" style={{ width: 32, height: 32, border: "none", background: linkMenu ? "#dbe4f0" : "none", cursor: "pointer", borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={textSecondary} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
                      </svg>
                    </button>
                    {linkMenu && (
                      <div style={{ position: "absolute", top: 34, right: 0, zIndex: 50, background: "#fff", border: `1px solid ${border}`, borderRadius: 6, boxShadow: "0 6px 18px rgba(0,0,0,0.12)", padding: 8, display: "flex", gap: 6, alignItems: "center", width: 360 }}>
                        <input autoFocus value={linkUrl} onChange={e => setLinkUrl(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); confirmLink(); } else if (e.key === 'Escape') { e.preventDefault(); setLinkMenu(false); } }}
                          placeholder="https://" style={{ flex: 1, padding: "6px 8px", border: `1px solid ${border}`, borderRadius: 4, fontSize: 13, outline: "none", minWidth: 0 }} />
                        <button type="button" onClick={confirmLink} style={{ padding: "6px 10px", background: "#1e3a5f", color: "#fff", border: "none", borderRadius: 4, fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}>넣기</button>
                        <button type="button" onClick={removeLink} title="잡은 글자의 링크 빼기" style={{ padding: "6px 8px", background: "#f3f4f6", color: textSecondary, border: "none", borderRadius: 4, fontSize: 12, cursor: "pointer", whiteSpace: "nowrap" }}>빼기</button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* ── 에디터 본문 영역 ── */}
            <style>{`
              .ai-drafting { position: relative; }
              .ai-drafting::after {
                content: "✨ AI가 기사 초안을 작성 중입니다 · · ·";
                position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
                background: rgba(255, 251, 235, .96); color: #d97706; font-size: 16px; font-weight: 700;
                animation: aiDraftPulse 1s ease-in-out infinite;
              }
              .ai-drafted { animation: aiDraftIn .5s ease-out; }
              @keyframes aiDraftPulse { 0%, 100% { opacity: .65 } 50% { opacity: 1 } }
              @keyframes aiDraftIn { from { opacity: 0; transform: translateY(4px) } to { opacity: 1; transform: none } }
              /* 소제목 — 관리자 화면 공통 h3(15px) 규칙에 덮이지 않게, 실제 기사 화면과 같은 21px */
              .gs-news-editor h3 { font-size: 1.167em !important; font-weight: 700 !important; line-height: 1.5 !important; margin: 28px 0 12px !important; color: #111827 !important; }
            `}</style>
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              className={"gs-news-editor" + (aiFilled ? " gs-ai-filled ai-drafted" : isGeneratingAi ? " ai-drafting" : aiDraftDone ? " ai-drafted" : "")}
              style={{
                // 본문 폭을 실제 기사 화면(800px)과 같게 — 줄 바뀌는 자리가 같아지도록. 칸이 좁으면 16px 여백
                minHeight: 360, padding: `20px max(16px, calc((100% - ${ARTICLE_BODY_WIDTH}px) / 2))`, border: `1px solid ${border}`, borderTop: "none",
                // 실제 기사 화면과 같게 — Pretendard 18px · 줄 간격 1.7 (NewsReadContent 기본 "보통")
                fontFamily: "'Pretendard', sans-serif", fontSize: ARTICLE_BASE_PX, lineHeight: 1.7, letterSpacing: "normal", wordSpacing: "normal", color: "#333", outline: "none", background: cardBg,
                borderBottomLeftRadius: 6, borderBottomRightRadius: 6,
              }}
              onInput={(e) => setContent(e.currentTarget.innerHTML || "")}
              onClick={(e) => {
                const target = e.target as HTMLElement;
                if (target.classList.contains('editor-media-delete')) {
                  e.preventDefault();
                  e.stopPropagation();
                  const wrapper = target.closest('.inserted-photo, .inserted-video, .inserted-drone') as HTMLElement;
                  if (wrapper) {
                    const nextSib = wrapper.nextSibling;
                    if (nextSib && nextSib.nodeName === 'BR') nextSib.remove();
                    wrapper.remove();
                    if (editorRef.current) setContent(editorRef.current.innerHTML || '');
                    syncSidebarFromEditor();
                  }
                }
              }}
              onMouseUp={saveSelection}
              onKeyUp={saveSelection}
              onFocus={saveSelection}
              onPaste={(e) => {
                e.preventDefault();
                const text = e.clipboardData.getData("text/plain");
                // AI 창에서 복사한 기사 답(JSON)이면 제목·부제·본문·키워드 칸에 나눠 넣는다 (2026-11-03 사장님)
                if (studioMode && /"title"\s*:/.test(text) && /"paragraphs"\s*:/.test(text) && parseArticleDraft(text)) {
                  window.dispatchEvent(new CustomEvent("gs-article-paste", { detail: text }));
                  return;
                }
                document.execCommand("insertText", false, text);
              }}
            />

            {/* ── 구분선 ── */}
            <hr style={{ border: "none", borderTop: `1px solid ${border}`, margin: "28px 0 24px 0" }} />

            {/* ── 키워드 ── */}
            <div style={{ display: "flex", alignItems: "flex-start", gap: 12, marginBottom: 24 }}>
              <label style={{ fontSize: 14, fontWeight: 600, color: textPrimary, minWidth: 80, paddingTop: 10 }}>키워드</label>
              <div style={{ flex: 1 }}>
                {keywords.length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
                    {keywords.map((kw, idx) => (
                      <span key={idx} style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "4px 10px", background: "#f3f4f6", borderRadius: 20, fontSize: 13, color: textPrimary }}>
                        #{kw}
                        <button onClick={() => removeKeyword(idx)} style={{ border: "none", background: "none", cursor: "pointer", fontSize: 12, color: textMuted, padding: 0, lineHeight: 1 }}>✕</button>
                      </span>
                    ))}
                  </div>
                )}
                <input type="text" value={keyword} onChange={e => setKeyword(e.target.value)} onKeyDown={handleKeywordAdd}
                  onPaste={(e) => {
                    const pastedData = e.clipboardData.getData("text");
                    // 여러 단어나 #, 콤마가 포함된 경우 복붙 즉시 자동 분할 (엔터 없이도)
                    if (/[,#\s]/.test(pastedData)) {
                       e.preventDefault();
                       const pastedKeywords = pastedData.split(/[,#\s]+/).map(k => k.trim()).filter(k => k);
                       setKeywords(prev => [...prev, ...pastedKeywords]);
                    }
                  }}
                  placeholder="키워드 입력 후 엔터 (#, 콤마, 띄어쓰기로 여러 개 붙여넣기 가능)"
                  style={{ width: "100%", padding: "10px 14px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 14, color: textPrimary, background: cardBg, outline: "none", fontFamily: "inherit", boxSizing: "border-box" }} />
              </div>
            </div>

            {/* ── 구분선 ── */}
            <hr style={{ border: "none", borderTop: `1px solid ${border}`, margin: "0 0 24px 0" }} />

            {/* ── 관련기사 ── */}
            <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 24 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <label style={{ fontSize: 14, fontWeight: 600, color: textPrimary, minWidth: 80 }}>관련기사</label>
                <button type="button" onClick={() => setShowRelatedArticleModal(true)} style={{ padding: "8px 14px", background: "#4b5563", color: "#fff", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>+ 관련기사추가</button>
              </div>
              {relatedArticles.length > 0 && (
                <div style={{ paddingLeft: 92, display: "flex", flexDirection: "column", gap: 8 }}>
                  {relatedArticles.map((ra, idx) => (
                    <div key={ra.id} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, color: textPrimary }}>
                      <span style={{ color: textSecondary }}>ㄴ</span>
                      <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 500 }}>{ra.title}</span>
                      <button type="button" onClick={() => {
                        setRelatedArticles(prev => prev.filter((_, i) => i !== idx));
                      }} style={{ padding: "4px 8px", background: "#fff", border: `1px solid ${border}`, borderRadius: 4, fontSize: 12, color: textSecondary, cursor: "pointer" }}>삭제</button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* ── 구분선 ── */}
            <hr style={{ border: "none", borderTop: `1px solid ${border}`, margin: "0 0 24px 0" }} />

            {/* ── 위치등록 (레거시 공실뉴스 UI 복원) ── */}
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 32 }}>
              <label style={{ fontSize: 14, fontWeight: 600, color: textPrimary, minWidth: 80 }}>위치등록</label>
              
              <div style={{ display: "flex", gap: 8, alignItems: "center", flex: 1 }}>
                <button type="button" onClick={() => setShowMapModal(true)} style={{ padding: "0 16px", height: 40, background: "#6b7280", color: "#fff", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}>
                  지도검색
                </button>
                
                <input type="text" value={articleCoords ? `${articleCoords.lat.toFixed(6)}, ${articleCoords.lng.toFixed(6)}` : ''} 
                  onChange={e => {
                    const parts = e.target.value.split(',').map(s => parseFloat(s.trim()));
                    if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
                      setArticleCoords({ lat: parts[0], lng: parts[1] });
                    } else if (e.target.value === '') {
                      setArticleCoords(null);
                    }
                  }}
                  placeholder="예: 37.490416, 127.518709"
                  style={{ width: 240, padding: "0 14px", height: 40, border: `1px solid ${border}`, borderRadius: 6, fontSize: 14, color: textPrimary, background: "#f9fafb", outline: "none", fontFamily: "inherit" }} />
                
                <button type="button" onClick={() => alert("카카오맵 지도검색 버튼을 눌러 위치를 누르면 자동으로 입력됩니다!\n직접 입력 시: 위도, 경도 순으로 입력하세요.")} style={{ padding: "0 16px", height: 40, background: "#9ca3af", color: "#fff", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 500, cursor: "pointer", whiteSpace: "nowrap" }}>
                  #위도 경도 넣는법
                </button>
              </div>
            </div>

            {/* ── 구분선 ── */}
            <hr style={{ border: "none", borderTop: `1px solid ${border}`, margin: "0 0 24px 0" }} />

            {/* ── ⚡ 모듈화 분리된 기사 하단 배너 광고 설정 컴포넌트 ── */}
            <ArticleAdSettingSlot
              writeAdType={writeAdType}
              setWriteAdType={setWriteAdType}
              writeAdMode={writeAdMode}
              setWriteAdMode={setWriteAdMode}
              writeAdBannerId={writeAdBannerId}
              setWriteAdBannerId={setWriteAdBannerId}
              writeAdBannerName={writeAdBannerName}
              setWriteAdBannerName={setWriteAdBannerName}
              writeAdFile={writeAdFile}
              setWriteAdFile={setWriteAdFile}
              writeAdLinkUrl={writeAdLinkUrl}
              setWriteAdLinkUrl={setWriteAdLinkUrl}
              writeAdPreview={writeAdPreview}
              setWriteAdPreview={setWriteAdPreview}
              writeAdStartDate={writeAdStartDate}
              setWriteAdStartDate={setWriteAdStartDate}
              writeAdEndDate={writeAdEndDate}
              setWriteAdEndDate={setWriteAdEndDate}
              authorBanners={authorBanners}
              setAuthorBanners={setAuthorBanners}
              loadArticleId={loadArticleId}
              memberAuthorId={memberAuthorId}
              currentUserId={currentUserId}
              reporterName={reporterName}
              border={border}
              textPrimary={textPrimary}
              textSecondary={textSecondary}
              textMuted={textMuted}
            />

            {/* ── 기사 하단 공실광고 선택 ── */}
            <ArticleVacancySlot
              canAttach={canAttachVacancy}
              vacancies={eligibleVacancies}
              attachedVacancyId={attachedVacancyId}
              setAttachedVacancyId={setAttachedVacancyId}
              attachedVacancyTitle={attachedVacancyTitle}
              border={border}
              textPrimary={textPrimary}
              textMuted={textMuted}
            />

            {/* ── 저장완료 버튼 영역 (권한 분기) ── */}
            {isAdminRole(currentUserRole) ? (
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" disabled={saving} onClick={async () => { setStatus('APPROVED'); await handleSave('APPROVED'); }}
                  style={{ flex: 1, padding: "16px 0", background: saving ? "#9ca3af" : "#10b981", color: "#fff", border: "none", borderRadius: 8, fontSize: 16, fontWeight: 700, cursor: saving ? "not-allowed" : "pointer" }}>
                  {saving ? "⏳ 처리 중..." : "✓ 승인 (바로 발행)"}
                </button>
                <button type="button" disabled={saving} onClick={() => { setRejectReason(REJECT_REASONS[0]); setShowRejectModal(true); }}
                  style={{ flex: 1, padding: "16px 0", background: saving ? "#9ca3af" : "#ef4444", color: "#fff", border: "none", borderRadius: 8, fontSize: 16, fontWeight: 700, cursor: saving ? "not-allowed" : "pointer" }}>
                  반려 (보류)
                </button>
                <button type="button" disabled={saving} onClick={() => handleSave()}
                  style={{ flex: 1, padding: "16px 0", background: saving ? "#9ca3af" : "#4b5563", color: "#fff", border: "none", borderRadius: 8, fontSize: 16, fontWeight: 700, cursor: saving ? "not-allowed" : "pointer" }}>
                  수정저장
                </button>
              </div>
            ) : status === 'APPROVED' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button type="button" disabled={saving} onClick={async () => { await handleSave('APPROVED'); }}
                  style={{ flex: 1, padding: "16px 0", background: saving ? "#9ca3af" : "#3b82f6", color: "#fff", border: "none", borderRadius: 8, fontSize: 16, fontWeight: 700, cursor: saving ? "not-allowed" : "pointer" }}>
                  {saving ? "⏳ 저장 중..." : editCount >= 3 ? "수정저장 (배너/광고 설정만 변경 가능)" : `수정저장 (수정 가능 횟수: ${3 - editCount}회 남음)`}
                </button>
                <div style={{ fontSize: 13, color: textSecondary, textAlign: 'center' }}>
                  {editCount >= 3 ? "※ 기사 본문 수정 횟수(3회)를 모두 사용했습니다. 배너/광고 설정은 계속 변경 가능합니다." : "※ 배너/광고 설정 변경은 수정 횟수에 포함되지 않습니다."}
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" disabled={saving} onClick={async () => { setStatus('DRAFT'); await handleSave('DRAFT'); }}
                  style={{ flex: 1, padding: "16px 0", background: saving ? "#9ca3af" : "#6b7280", color: "#fff", border: "none", borderRadius: 8, fontSize: 16, fontWeight: 700, cursor: saving ? "not-allowed" : "pointer" }}>
                  임시저장 (작성중)
                </button>
                {/* 기사 등록 없이 블로그·SNS만 — 한 달 4건에서 빠지지 않음, 자유 글쓰기 목록에 쌓인다 (2026-11-10 사장님 회의) */}
                {isMemberMode && fromSnsOnly && (
                  <button type="button" disabled={saving || snsOnlyBusy} onClick={() => void toSnsOnly()} title="기사를 임시저장하고, 이 글로 블로그·인스타그램·스레드·페이스북·쇼츠 대본을 만들어요. 공실뉴스에는 올라가지 않고 기사 4건에서도 빠지지 않아요 (임시저장 10건 안에서)."
                    style={{ flex: 1, padding: "16px 0", background: "#fff", color: "#1e3a8a", border: "1.5px solid #1e3a8a", borderRadius: 8, fontSize: 16, fontWeight: 800, cursor: saving || snsOnlyBusy ? "not-allowed" : "pointer" }}>
                    {snsOnlyBusy ? "⏳ 준비 중..." : "블로그·SNS로만 쓰기"}
                  </button>
                )}
                <button type="button" disabled={saving} onClick={async () => { setStatus('PENDING'); await handleSave('PENDING'); }}
                  style={{ flex: 1, padding: "16px 0", background: saving ? "#9ca3af" : accentBlue, color: "#fff", border: "none", borderRadius: 8, fontSize: 16, fontWeight: 700, cursor: saving ? "not-allowed" : "pointer", opacity: saving ? 0.7 : 1 }}
                  onMouseOver={e => { if (!saving) e.currentTarget.style.background = "#2563eb"; }}
                  onMouseOut={e => { if (!saving) e.currentTarget.style.background = accentBlue; }}>
                  {saving ? "⏳ 저장 중..." : "✓ 승인신청"}
                </button>
              </div>
            )}
          </div>
        </main>

        {/* ═══ 우측 사이드바 ═══ */}
        <aside style={{ width: 280, minWidth: 280, position: "sticky", top: studioMode ? 8 : 80, flexShrink: 0 }}>
          <div style={{ background: cardBg, borderRadius: studioMode ? 6 : 12, border: `1px solid ${border}`, padding: "20px 18px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
              <h3 style={{ fontSize: 15, fontWeight: 800, color: textPrimary, margin: 0 }}>라이브러리</h3>
            </div>
            {/* 앱 — 사진·영상·포토DB 를 라이브러리 위로 (2026-11-03 사장님) */}
            {studioMode && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, marginBottom: 16 }}>
                {([["사진", openPhotoModal, "M3 3h18v18H3zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 15l-5-5L5 21"], ["영상", () => openVideoModal(), "M2 4h20v16H2zM10 8l6 4-6 4z"], ["포토DB", openPhotoDbModal, "M2 2h20v20H2zM2 12h20M12 2v20"], ["오픈자료", () => setShowStockModal(true), "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z"]] as const).map(([l, fn, d]) => (
                  <button key={l} type="button" onClick={fn}
                    style={{ height: 58, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, border: "1px solid #d9dde3", borderRadius: 5, background: "#fff", color: NAVY, fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>{l}
                  </button>
                ))}
              </div>
            )}

            {/* 포토DB 간편검색 */}
            <form onSubmit={handlePhotoDbSearch} style={{ position: "relative", marginBottom: 20 }}>
              <input type="text" placeholder="포토DB 간편검색"
                value={photoDbSearch} onChange={e => setPhotoDbSearch(e.target.value)}
                onClick={openPhotoDbModal}
                style={{ width: "100%", padding: "10px 36px 10px 14px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 13, color: textPrimary, background: cardBg, outline: "none", fontFamily: "inherit", boxSizing: "border-box" }} />
              <button type="button" onClick={openPhotoDbModal} style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer" }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={textMuted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                </svg>
              </button>
            </form>

            {/* 오픈자료 — 앱 모양(studioMode)은 위 네 칸에 있다 (2026-11-09) */}
            {!studioMode && (
              <button type="button" onClick={() => setShowStockModal(true)}
                style={{ width: "100%", height: 40, marginTop: -8, marginBottom: 16, border: `1px solid ${border}`, borderRadius: 6, background: cardBg, color: textPrimary, fontSize: 13.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
                오픈자료 · 공실뉴스 사진 · 이미지
              </button>
            )}

            {/* ── 사진 섹션 ── */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ fontSize: 14, fontWeight: 700, color: textPrimary }}>사진</span>
                <button onClick={() => setPhotoCollapsed(!photoCollapsed)} style={{ width: 24, height: 24, border: `1px solid ${border}`, borderRadius: 4, background: cardBg, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, color: textMuted }}>
                  {photoCollapsed ? "+" : "−"}
                </button>
              </div>
              {!photoCollapsed && (
                <>
                  <input type="file" id="photo-upload" accept="image/*" multiple hidden
                    onChange={e => handlePhotoSelect(e.target.files)} />
                  <div 
                    onClick={() => document.getElementById('photo-upload')?.click()}
                    onDragOver={e => { e.preventDefault(); e.currentTarget.style.borderColor = '#3b82f6'; }}
                    onDragLeave={e => { e.currentTarget.style.borderColor = '#d1d5db'; }}
                    onDrop={e => { e.preventDefault(); e.currentTarget.style.borderColor = '#d1d5db'; handlePhotoSelect(e.dataTransfer.files); }}
                    style={{
                      border: `2px dashed #d1d5db`, borderRadius: 8, padding: "18px 16px",
                      textAlign: "center", color: textMuted, fontSize: 12, lineHeight: 1.6, cursor: "pointer",
                      background: "#fdfdfd", transition: "border-color 0.2s",
                    }}>
                    📷 마우스로 이미지를 끌어오거나, 클릭해주세요.<br />
                    <span style={{ fontSize: 11, color: "#b0b0b0" }}>(WebP 자동 압축 · 허용용량 10MB)</span>
                  </div>
                  {photoFiles.length > 0 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 10 }}>
                      {photoFiles.map((p, i) => (
                        <div key={i} style={{
                          background: "#f9fafb", borderRadius: 8,
                          border: p.isCover ? "2px solid #3b82f6" : `1px solid ${border}`,
                          overflow: "hidden", transition: "border-color 0.2s",
                        }}>
                          {/* 썸네일 + 삭제/대표 버튼 */}
                          <div style={{ position: "relative" }}>
                            <img src={p.preview} alt="" style={{ width: "100%", height: 120, objectFit: "cover", display: "block" }} />
                            {/* 대표 라벨 */}
                            {p.isCover && (
                              <div style={{
                                position: "absolute", top: 6, left: 6, padding: "2px 8px",
                                background: "rgba(59,130,246,0.9)", color: "#fff", fontSize: 10, fontWeight: 700,
                                borderRadius: 4,
                              }}>대표</div>
                            )}
                            {/* 삭제 버튼 */}
                            <button type="button" onClick={() => removePhoto(i)}
                              style={{
                                position: "absolute", top: 5, right: 5, width: 20, height: 20,
                                background: "rgba(0,0,0,0.55)", color: "#fff", border: "none", borderRadius: "50%",
                                fontSize: 11, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
                              }}>✕</button>
                          </div>

                          {/* 캡션 입력 */}
                          <div style={{ padding: "8px 8px 0 8px" }}>
                            <input 
                              type="text" 
                              value={p.caption || ""} 
                              onChange={(e) => updatePhotoCaption(i, e.target.value)} 
                              placeholder="사진 설명(캡션) 입력" 
                              style={{
                                width: "100%", padding: "6px 8px", fontSize: 12, border: `1px solid ${border}`,
                                borderRadius: 4, background: "#fff", color: textPrimary, outline: "none",
                              }} 
                            />
                          </div>

                          {/* 정렬 버튼 + 설정 버튼 */}
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 8px", gap: 4 }}>
                            {/* 좌/중앙/우 정렬 버튼 */}
                            <div style={{ display: "flex", gap: 2 }}>
                              {([{ k: 'left' as const, icon: '◧', tip: '좌측' }, { k: 'center' as const, icon: '▣', tip: '중앙' }, { k: 'right' as const, icon: '◨', tip: '우측' }]).map(({ k, icon, tip }) => (
                                <button key={k} type="button" title={tip}
                                  onClick={() => updatePhotoAlign(i, k)}
                                  style={{
                                    width: 28, height: 26, borderRadius: 4, fontSize: 14, cursor: "pointer",
                                    border: p.align === k ? "2px solid #3b82f6" : `1px solid ${border}`,
                                    background: p.align === k ? "#dbeafe" : "#fff",
                                    color: p.align === k ? "#3b82f6" : textMuted,
                                    display: "flex", alignItems: "center", justifyContent: "center",
                                    transition: "all 0.12s",
                                  }}>{icon}</button>
                              ))}
                            </div>

                            <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                              {!p.isCover && (
                                <button type="button" onClick={() => setAsCover(i)}
                                  style={{ padding: "2px 6px", background: "#e5e7eb", color: textSecondary, border: "none", borderRadius: 3, fontSize: 9, fontWeight: 600, cursor: "pointer" }}>대표지정</button>
                              )}
                              <button type="button" onClick={() => setMosaicEditIdx(i)}
                                style={{ padding: "2px 6px", background: "#e5e7eb", color: textSecondary, border: "none", borderRadius: 3, fontSize: 9, fontWeight: 600, cursor: "pointer" }}>모자이크</button>
                              {/* 설정 버튼 */}
                              <button type="button" onClick={() => openEditPhotoModal(i)}
                                title="사진 설정"
                                style={{
                                  width: 26, height: 26, borderRadius: 4, cursor: "pointer",
                                  border: `1px solid ${border}`, background: "#fff",
                                  display: "flex", alignItems: "center", justifyContent: "center",
                                  color: textSecondary, fontSize: 14,
                                }}>⚙</button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* ── 영상 섹션 ── */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ fontSize: 14, fontWeight: 700, color: textPrimary }}>영상</span>
                <button onClick={() => setVideoCollapsed(!videoCollapsed)} style={{ width: 24, height: 24, border: `1px solid ${border}`, borderRadius: 4, background: cardBg, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, color: textMuted }}>
                  {videoCollapsed ? "+" : "−"}
                </button>
              </div>
              {!videoCollapsed && (
                <div>
                  <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
                    <input id="right-sidebar-video-input" type="text" value={youtubeUrl} onChange={e => { setYoutubeUrl(e.target.value); const pv = parseVideoUrl(e.target.value); if (pv) setIsShortsRatio(pv.vertical); /* 릴스·쇼츠·틱톡 = 세로 자동 켜기, 일반 유튜브 = 끄기 */ }}
                      placeholder="유튜브·인스타 릴스·틱톡 주소"
                      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddVideo(); } }}
                      style={{ flex: 1, padding: "8px 10px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 12, color: textPrimary, background: cardBg, outline: "none", fontFamily: "inherit" }} />
                    <button onClick={handleAddVideo}
                      style={{ padding: "8px 12px", background: "#374151", color: "#fff", border: "none", borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }}>입력하기</button>
                  </div>
                  <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: textSecondary, cursor: "pointer", marginBottom: 8 }}>
                    <input type="checkbox" checked={isShortsRatio} onChange={e => setIsShortsRatio(e.target.checked)} style={{ accentColor: accentBlue }} />
                    쇼츠(세로) 영상으로 크기 맞춤
                  </label>

                  {/* 등록된 영상 목록 */}
                  {videoItems.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {videoItems.map((v, i) => (
                        <div key={i} style={{
                          background: '#f9fafb', borderRadius: 8,
                          border: v.isCover ? '2px solid #3b82f6' : `1px solid ${border}`,
                          overflow: 'hidden', transition: 'border-color 0.2s',
                        }}>
                          {/* 썸네일 */}
                          <div style={{ position: 'relative' }}>
                            {(v.platform || 'youtube') === 'youtube' ? (
                              <img src={getYoutubeThumbnail(v.videoId)} alt=""
                                style={{ width: '100%', height: 100, objectFit: 'cover', display: 'block' }} />
                            ) : (
                              // 인스타·틱톡은 썸네일을 자동으로 못 받는다 — 목록 사진은 사진 칸의 대표 사진
                              <div style={{ width: '100%', height: 100, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, color: '#fff', fontWeight: 800, fontSize: 13, background: v.platform === 'instagram' ? 'linear-gradient(135deg,#f58529,#dd2a7b,#8134af)' : '#111' }}>
                                {VIDEO_PLATFORM_LABEL[v.platform || 'youtube']}
                                <span style={{ fontSize: 10, fontWeight: 500, opacity: 0.85 }}>목록 사진은 사진 칸 대표 사진</span>
                              </div>
                            )}
                            {/* 재생 아이콘 (유튜브 썸네일 위에만) */}
                            {(v.platform || 'youtube') === 'youtube' && <div style={{
                              position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
                              width: 36, height: 36, borderRadius: '50%', background: 'rgba(0,0,0,0.6)',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                            }}>
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="#fff"><polygon points="6 3 20 12 6 21" /></svg>
                            </div>}
                            {/* 삭제 버튼 */}
                            <button type="button" onClick={() => removeVideo(i)}
                              style={{
                                position: 'absolute', top: 4, right: 4, width: 20, height: 20,
                                background: 'rgba(0,0,0,0.55)', color: '#fff', border: 'none', borderRadius: '50%',
                                fontSize: 11, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                              }}>✕</button>
                            {/* 대표 라벨 */}
                            {v.isCover && (
                              <div style={{
                                position: 'absolute', top: 6, left: 6, padding: '2px 8px',
                                background: 'rgba(59,130,246,0.9)', color: '#fff', fontSize: 10, fontWeight: 700,
                                borderRadius: 4,
                              }}>대표</div>
                            )}
                          </div>
                          {/* 캡션 입력 — 사진 카드와 같이 */}
                          <div style={{ padding: '8px 8px 0 8px' }}>
                            <input
                              type="text"
                              value={v.caption || ''}
                              onChange={(e) => updateVideoCaption(i, e.target.value)}
                              placeholder="영상 설명(캡션) 입력"
                              style={{
                                width: '100%', padding: '6px 8px', fontSize: 12, border: `1px solid ${border}`,
                                borderRadius: 4, background: '#fff', color: textPrimary, outline: 'none', boxSizing: 'border-box',
                              }}
                            />
                          </div>
                          {/* 버튼 영역 */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 8px' }}>
                            <button type="button" onClick={() => reinsertVideo(i)}
                              style={{
                                padding: '3px 10px', background: '#e5e7eb', color: textSecondary, border: 'none',
                                borderRadius: 4, fontSize: 10, fontWeight: 600, cursor: 'pointer',
                                display: 'flex', alignItems: 'center', gap: 4,
                              }}>□ 삽입</button>
                            <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                              {!v.isCover && (v.platform || 'youtube') === 'youtube' && (
                                <button type="button" onClick={() => setVideoCover(i)}
                                  style={{ padding: '2px 6px', background: '#e5e7eb', color: textSecondary, border: 'none', borderRadius: 3, fontSize: 9, fontWeight: 600, cursor: 'pointer' }}>대표지정</button>
                              )}
                              <button type="button" onClick={() => openEditVideoModal(i)}
                                title="영상 설정"
                                style={{
                                  width: 26, height: 26, borderRadius: 4, cursor: 'pointer',
                                  border: `1px solid ${border}`, background: '#fff',
                                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                                  color: textSecondary, fontSize: 14,
                                }}>⚙</button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </aside>

      </div>

      {/* ── ⚡ 모듈화 분리된 사진/동영상 추가 및 편집 모달 ── */}
      <ArticlePhotoModals
        showVideoModal={showVideoModal}
        setShowVideoModal={setShowVideoModal}
        modalVideoUrl={modalVideoUrl}
        setModalVideoUrl={setModalVideoUrl}
        modalVideoShorts={modalVideoShorts}
        setModalVideoShorts={setModalVideoShorts}
        modalVideoCaption={modalVideoCaption}
        setModalVideoCaption={setModalVideoCaption}
        modalVideoCaptionAlign={modalVideoCaptionAlign}
        setModalVideoCaptionAlign={setModalVideoCaptionAlign}
        handleVideoModalConfirm={handleVideoModalConfirm}

        showPhotoModal={showPhotoModal}
        setShowPhotoModal={setShowPhotoModal}
        modalFile={modalFile}
        modalPreview={modalPreview}
        modalSize={modalSize}
        setModalSize={setModalSize}
        modalInsertMode={modalInsertMode}
        setModalInsertMode={setModalInsertMode}
        modalAlign={modalAlign}
        setModalAlign={setModalAlign}
        modalWatermark={modalWatermark}
        setModalWatermark={setModalWatermark}
        modalCaption={modalCaption}
        setModalCaption={setModalCaption}
        modalCaptionAlign={modalCaptionAlign}
        setModalCaptionAlign={setModalCaptionAlign}
        mosaicMode={mosaicMode}
        setMosaicMode={setMosaicMode}
        mosaicRect={mosaicRect}
        setMosaicRect={setMosaicRect}
        modalFileRef={modalFileRef}
        handleModalFileSelect={handleModalFileSelect}
        handleMosaicPointerDown={handleMosaicPointerDown}
        handleMosaicPointerMove={handleMosaicPointerMove}
        handleMosaicPointerUp={handleMosaicPointerUp}
        resetMosaic={resetMosaic}
        handlePhotoModalConfirm={handlePhotoModalConfirm}

        showEditModal={showEditModal}
        setShowEditModal={setShowEditModal}
        editPhotoIdx={editPhotoIdx}
        photoFiles={photoFiles}
        editSize={editSize}
        setEditSize={setEditSize}
        editInsertMode={editInsertMode}
        setEditInsertMode={setEditInsertMode}
        editAlign={editAlign}
        setEditAlign={setEditAlign}
        editCaption={editCaption}
        setEditCaption={setEditCaption}
        editCaptionAlign={editCaptionAlign}
        setEditCaptionAlign={setEditCaptionAlign}
        handleEditPhotoConfirm={handleEditPhotoConfirm}

        showVideoEditModal={showVideoEditModal}
        setShowVideoEditModal={setShowVideoEditModal}
        editVideoIdx={editVideoIdx}
        videoItems={videoItems}
        editVideoUrl={editVideoUrl}
        setEditVideoUrl={setEditVideoUrl}
        editVideoCaption={editVideoCaption}
        setEditVideoCaption={setEditVideoCaption}
        editVideoCaptionAlign={editVideoCaptionAlign}
        setEditVideoCaptionAlign={setEditVideoCaptionAlign}
        handleEditVideoConfirm={handleEditVideoConfirm}

        border={border}
        textPrimary={textPrimary}
        textSecondary={textSecondary}
        textMuted={textMuted}
        studio={studioMode}
      />

      {/* 오픈자료 — Pixabay 이미지 · 공실뉴스 드론 (2026-11-09) */}
      {showStockModal && <ArticleStockModal hideDrone onClose={() => setShowStockModal(false)} onPick={handleStockPick} />}

      {/* ── ⚡ 모듈화 분리된 포토DB 검색/보관 라이브러리 모달 ── */}
      <ArticlePhotoLibraryDrawer
        isOpen={showPhotoDbModal}
        onClose={() => setShowPhotoDbModal(false)}
        onSelectPhoto={(file) => handlePhotoSelect([file])}
        authorId={memberAuthorId || currentUserId}
        studio={studioMode}
        border={border}
        textPrimary={textPrimary}
        textSecondary={textSecondary}
        textMuted={textMuted}
      />

      {/* ═══ 지도 모달 (카카오맵) ═══ */}
      {mosaicEditIdx !== null && photoFiles[mosaicEditIdx] && (
        <PhotoMosaicEditor
          src={photoFiles[mosaicEditIdx].preview}
          fileName={photoFiles[mosaicEditIdx].file?.name}
          onCancel={() => setMosaicEditIdx(null)}
          onComplete={file => handlePhotoMosaicComplete(mosaicEditIdx, file)}
        />
      )}

      {showMapModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
          background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          backdropFilter: 'blur(2px)', zIndex: 9999
        }}>
          <div style={{
            background: '#fff', borderRadius: 16, width: 1000, height: 750, maxWidth: '95%', maxHeight: '95%', display: "flex", flexDirection: "column",
            boxShadow: '0 10px 25px rgba(0,0,0,0.2)', overflow: 'hidden', animation: 'scaleUp 0.3s ease-out', position: 'relative'
          }}>
            {/* 상단 오렌지 헤더 띠 */}
            <div style={{ background: '#f97316', padding: '16px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 20 }}>🗺️</span>
                <span style={{ fontSize: 18, fontWeight: 800, color: '#fff' }}>위치 자동 입력 (카카오맵)</span>
              </div>
              <button type="button" onClick={() => setShowMapModal(false)}
                style={{ background: 'none', border: 'none', color: '#fff', fontSize: 20, cursor: 'pointer' }}>✕</button>
            </div>

            {/* 검색 폼 */}
            <div style={{ padding: '16px 24px', background: '#fff', borderBottom: `1px solid ${border}` }}>
              <form onSubmit={handleMapSearch} style={{ display: "flex", gap: 10 }}>
                <input type="text" placeholder="주소, 지역명, 아파트명, 건물명 검색 (예: 증가로20길 68-49)"
                  value={mapSearchKw} onChange={e => setMapSearchKw(e.target.value)}
                  style={{ flex: 1, padding: "12px 16px", border: `2px solid #e5e7eb`, borderRadius: 8, fontSize: 15, outline: "none" }} />
                <button type="submit" style={{ padding: "0 32px", background: "#c2410c", color: "#fff", border: "none", borderRadius: 8, fontSize: 16, fontWeight: 800, cursor: "pointer" }}>지도 검색</button>
              </form>
              <div style={{ fontSize: 13, color: textSecondary, textAlign: 'center', marginTop: 12 }}>
                지도를 마우스로 클릭하시면 해당 위치의 빨간 마커와 함께 좌표가 임시 저장됩니다.
              </div>
            </div>

            {/* 지도 영역 */}
            <div ref={mapRef} style={{ flex: 1, position: 'relative', width: '100%' }}>
              {/* 지도 렌더링 컨테이너 */}
            </div>
          </div>
        </div>
      )}

      {/* ═══ 관련기사 검색 모달 ═══ */}
      {showRelatedArticleModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
          background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          backdropFilter: 'blur(2px)', zIndex: 9999
        }}>
          <div style={{
            background: '#fff', borderRadius: 16, width: 900, height: 750, maxWidth: '95%', maxHeight: '95%', display: "flex", flexDirection: "column",
            boxShadow: '0 10px 25px rgba(0,0,0,0.2)', overflow: 'hidden', animation: 'scaleUp 0.3s ease-out', position: 'relative'
          }}>
            {/* 헤더 */}
            <div style={{ background: '#3b4363', padding: '16px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 18, fontWeight: 800, color: '#fff' }}>관련기사검색</span>
              <button type="button" onClick={() => setShowRelatedArticleModal(false)}
                style={{ background: 'none', border: 'none', color: '#fff', fontSize: 20, cursor: 'pointer' }}>✕</button>
            </div>

            {/* 검색 폼 및 리스트 헤더 */}
            <div style={{ padding: '16px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: `1px solid ${border}` }}>
              <div>
                <span style={{ fontSize: 18, fontWeight: 700 }}>기사</span>
                <span style={{ fontSize: 13, color: textSecondary, marginLeft: 8 }}>(전체 {relatedArticlesDb.length}건)</span>
              </div>
              <form onSubmit={handleRelatedSearch} style={{ display: 'flex', gap: 8 }}>
                <input type="text" placeholder="기사 제목 검색 (테스트)" value={relatedArticleSearch} onChange={e => setRelatedArticleSearch(e.target.value)}
                  style={{ padding: '8px 12px', border: `1px solid ${border}`, borderRadius: 6, fontSize: 14, minWidth: 200 }} />
                <button type="submit" style={{ padding: '8px 16px', background: '#3b82f6', color: '#fff', border: 'none', borderRadius: 6, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>Q 검색하기</button>
              </form>
            </div>

            {/* 리스트 본문 */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '0 24px' }}>
              {isRelatedArticlesLoading ? (
                <div style={{ padding: '40px', textAlign: 'center', color: textSecondary }}>로딩 중...</div>
              ) : relatedArticlesDb.length === 0 ? (
                <div style={{ padding: '40px', textAlign: 'center', color: textSecondary }}>검색 결과가 없습니다.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {relatedArticlesDb.map((article) => (
                    <div key={article.id} style={{ display: 'flex', alignItems: 'flex-start', padding: '16px 0', borderBottom: `1px solid ${border}`, gap: 16 }}>
                      <input type="checkbox" style={{ marginTop: 4, transform: 'scale(1.2)' }}
                        checked={relatedArticles.some(a => a.id === article.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            handleSelectRelatedArticle(article);
                          } else {
                            setRelatedArticles(prev => prev.filter(a => a.id !== article.id));
                          }
                        }}
                      />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 16, fontWeight: 700, color: textPrimary, marginBottom: 6 }}>{article.title}</div>
                        <div style={{ fontSize: 13, color: textSecondary, display: 'flex', gap: 8, alignItems: 'center' }}>
                          <span>{article.section1 || '분류없음'}</span>
                          <span style={{ color: '#d1d5db' }}>|</span>
                          <span>{article.author_name || '관리자'}</span>
                          <span style={{ color: '#d1d5db' }}>|</span>
                          <span>{article.published_at ? new Date(article.published_at).toISOString().substring(0, 10) : '발행일없음'}</span>
                        </div>
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 600, color: '#fff', background: article.status === 'PENDING' ? '#8b5cf6' : article.status === 'DRAFT' ? '#9ca3af' : '#10b981', padding: '4px 8px', borderRadius: 4 }}>
                        {article.status === 'PENDING' ? '승인신청' : article.status === 'DRAFT' ? '미출판' : '발행됨'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {/* 완료 버튼 */}
            <div style={{ padding: '16px 24px', borderTop: `1px solid ${border}`, textAlign: 'center', background: '#f9fafb' }}>
              <button type="button" onClick={() => setShowRelatedArticleModal(false)}
                style={{ padding: '12px 32px', background: '#10b981', color: '#fff', border: 'none', borderRadius: 6, fontSize: 16, fontWeight: 700, cursor: 'pointer' }}>선택 완료</button>
            </div>
          </div>
        </div>
      )}

      {/* ===== 반려 사유 모달 ===== */}
      {showRejectModal && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.5)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#fff", width: 420, borderRadius: 12, padding: "24px", boxShadow: "0 10px 25px rgba(0,0,0,0.2)" }}>
            <h3 style={{ margin: "0 0 12px 0", fontSize: 18, color: textPrimary, fontWeight: 800 }}>기사 반려 사유 입력</h3>
            <p style={{ margin: "0 0 20px 0", fontSize: 13, color: textSecondary }}>작성자에게 전달할 반려 사유를 선택하거나 기입해주세요.</p>
            
            <select 
              value={REJECT_REASONS.includes(rejectReason) ? rejectReason : "기타 사유 (직접 입력)"} 
              onChange={(e) => setRejectReason(e.target.value === "기타 사유 (직접 입력)" ? "" : e.target.value)}
              style={{ width: "100%", padding: "12px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 14, marginBottom: 12, outline: "none", color: textPrimary, background: "#fff" }}
            >
              {REJECT_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
            </select>

            {(!REJECT_REASONS.includes(rejectReason) || rejectReason === "기타 사유 (직접 입력)") && (
               <textarea 
                 value={rejectReason === "기타 사유 (직접 입력)" ? "" : rejectReason} 
                 onChange={e => setRejectReason(e.target.value)} 
                 placeholder="상세 반려 사유를 직접 입력하세요." 
                 style={{ width: "100%", height: 80, padding: 12, border: `1px solid ${border}`, borderRadius: 6, fontSize: 14, resize: "none", outline: "none", color: textPrimary, background: "#fff", boxSizing: "border-box" }} 
               />
            )}

            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 24 }}>
              <button type="button" onClick={() => setShowRejectModal(false)} style={{ padding: "10px 18px", background: "#f3f4f6", color: "#4b5563", border: "none", borderRadius: 6, fontSize: 14, fontWeight: 600, cursor: "pointer" }}>취소</button>
              <button type="button" onClick={async () => {
                setShowRejectModal(false);
                setStatus('REJECTED');
                await handleSave('REJECTED', rejectReason);
              }} style={{ padding: "10px 18px", background: "#ef4444", color: "#fff", border: "none", borderRadius: 6, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>반려 처리</button>
            </div>
          </div>
        </div>
      )}
      {/* ── 저장/승인신청 로딩 오버레이 ── */}
      {saving && (
        <div style={{ position: "fixed", inset: 0, zIndex: 20000, background: "rgba(17,24,39,0.45)", backdropFilter: "blur(2px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <style>{`
            @keyframes save-spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
          `}</style>
          <div style={{ background: "#fff", borderRadius: 16, padding: "32px 28px", width: "100%", maxWidth: 340, textAlign: "center", boxShadow: "0 10px 30px rgba(0,0,0,0.2)" }}>
            <div style={{ width: 44, height: 44, margin: "0 auto 18px", border: "4px solid #dbeafe", borderTop: "4px solid #2563eb", borderRadius: "50%", animation: "save-spin 1s linear infinite" }} />
            <div style={{ color: "#1d4ed8", fontSize: 17, fontWeight: 800 }}>{savingLabel}</div>
            <div style={{ color: "#6b7280", fontSize: 14, marginTop: 6 }}>잠시만 기다려주세요!</div>
            <div style={{ color: "#9ca3af", fontSize: 12, marginTop: 10 }}>사진이 많으면 시간이 조금 걸릴 수 있어요</div>
          </div>
        </div>
      )}


    </div>
  );
}
