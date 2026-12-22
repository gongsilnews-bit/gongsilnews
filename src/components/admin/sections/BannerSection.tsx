"use client";

import { actionFor } from "@/utils/menuAction";
import React, { useState, useEffect, useRef } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { AdminSectionProps } from "./types";
import { getBanners, createBanner, updateBanner, deleteBanner, toggleBannerActive, getBannerStats } from "@/app/actions/banner";
import { BANNER_TARGET_CATEGORIES } from "@/constants/categories";

const PLACEMENT_OPTIONS = [
  { value: "TOP_FULL", label: "메인 최상단 와이드" },
  { value: "MOBILE_TOP_STRIP", label: "모바일·앱 최상단 띠" }, // 모바일 웹 홈 + 앱 첫 화면 맨 위, 750x100 (2026-12-22)
  { value: "HEADER_TEXT", label: "헤더 우측 텍스트 (줄글)" },
  { value: "MAIN_TOP", label: "메인 상단" },
  { value: "MAIN_MIDDLE", label: "메인 중간" },
  { value: "MAIN_BRANDED", label: "메인 중간 3칸 (BRANDED)" },
  { value: "MAIN_BOTTOM_FULL", label: "메인 최하단 롤링" },
  { value: "SIDEBAR", label: "뉴스상세사이드바" },
  { value: "LIST_INLINE", label: "뉴스 리스트형" },
  { value: "LIST_SIDEBAR", label: "뉴스 리스트 사이드바" },
  { value: "NEWS_DETAIL", label: "뉴스 상세하단" },
  { value: "POPUP", label: "팝업" },
  { value: "MOBILE_NEWS_TOP", label: "모바일 뉴스 상단 배너" },
  { value: "BOARD_SIDEBAR", label: "게시판·특강 사이드바" },
  // 휴대폰 앱 자리 (2026-11-16 사장님: 앱 배너도 여기 최고관리자 광고/배너 관리에서)
  { value: "APP_POPUP", label: "앱 · 시작 팝업" },
  { value: "APP_HOME_STRIP", label: "앱 · 홈 띠 배너" },
  { value: "APP_EXIT", label: "앱 · 종료 창 배너" },
  { value: "APP_MAP_BOTTOM", label: "앱 · 공실열람 아래 큰 배너" },
];
/** 앱 자리인지 — 위쪽 [전체 · 사이트 · 앱] 고르기에 쓴다 */
const isAppPlacement = (code?: string | null) => String(code || "").startsWith("APP_");

// 앱 공실열람 아래 큰 배너 — 종류마다 따로 (2026-11-16 사장님: 아파트·오피스텔·빌라주택 다 각각). 앱 공실열람 칸 이름과 같은 키
const APP_MAP_CATS = [
  { value: "all", label: "모든 종류" },
  { value: "apart", label: "아파트" },
  { value: "offi", label: "오피스텔" },
  { value: "villa", label: "빌라·주택" },
  { value: "one", label: "원룸·투룸" },
  { value: "biz", label: "상가·사무실" },
  { value: "sale", label: "신축/분양" },
  { value: "auction", label: "경매/공매" },
];

const MOBILE_NEWS_TABS = [
  { value: "all", label: "전체" },
  { value: "gongsil", label: "공실뉴스" },
  { value: "realty", label: "부동산·경제" },
  { value: "ai", label: "AI마케팅" },
  { value: "life", label: "라이프·오피니언" },
];

const PLACEMENT_CARDS = [
  { 
    value: "TOP_FULL", label: "메인 최상단 와이드", size: "1920x80px",
    icon: (selected: boolean) => (
      <svg width="48" height="36" viewBox="0 0 100 75" fill="none" stroke="#ccc" strokeWidth="2">
        <rect x="5" y="5" width="90" height="65" rx="4" fill="#fff" />
        <rect x="5" y="5" width="90" height="12" fill={selected ? "#3b82f6" : "#e5e7eb"} stroke="none" />
        <path d="M5 17 L95 17" />
      </svg>
    )
  },
  {
    // 모바일 웹 홈 + 앱 첫 화면 맨 위 띠 (2026-12-22 사장님: PC 최상단 띠처럼 모바일·앱에도) — PC 그림(1920x80)은 휴대폰에서 글씨가 안 보여 따로
    value: "MOBILE_TOP_STRIP", label: "모바일·앱 최상단 띠", size: "가로 750x100px",
    icon: (selected: boolean) => (
      <svg width="48" height="36" viewBox="0 0 100 75" fill="none" stroke="#ccc" strokeWidth="2">
        <rect x="30" y="4" width="40" height="67" rx="6" fill="#fff" />
        <rect x="33" y="9" width="34" height="8" rx="1" fill={selected ? "#3b82f6" : "#e5e7eb"} stroke="none" />
        <line x1="35" y1="26" x2="65" y2="26" stroke="#e5e7eb" strokeWidth="2" />
        <line x1="35" y1="34" x2="58" y2="34" stroke="#e5e7eb" strokeWidth="2" />
      </svg>
    )
  },
  { 
    value: "HEADER_TEXT", label: "헤더 텍스트", size: "텍스트전용",
    icon: (selected: boolean) => (
      <svg width="48" height="36" viewBox="0 0 100 75" fill="none" stroke="#ccc" strokeWidth="2">
        <rect x="5" y="5" width="90" height="65" rx="4" fill="#fff" />
        <rect x="15" y="15" width="30" height="10" fill="#e5e7eb" stroke="none" />
        <rect x="55" y="15" width="30" height="10" fill={selected ? "#3b82f6" : "#cbd5e1"} stroke="none" />
        <path d="M15 35 L85 35 M15 45 L60 45" stroke="#e5e7eb" strokeWidth="1" />
      </svg>
    )
  },
  { 
    value: "MAIN_TOP", label: "메인 상단", size: "1200x200px",
    icon: (selected: boolean) => (
      <svg width="48" height="36" viewBox="0 0 100 75" fill="none" stroke="#ccc" strokeWidth="2">
        <rect x="5" y="5" width="90" height="65" rx="4" fill="#fff" />
        <path d="M5 20 L95 20" />
        <rect x="5" y="20" width="90" height="15" fill={selected ? "#3b82f6" : "#e5e7eb"} stroke="none" />
      </svg>
    )
  },
  { 
    value: "MAIN_MIDDLE", label: "메인 중간", size: "1200x150px",
    icon: (selected: boolean) => (
      <svg width="48" height="36" viewBox="0 0 100 75" fill="none" stroke="#ccc" strokeWidth="2">
        <rect x="5" y="5" width="90" height="65" rx="4" fill="#fff" />
        <path d="M5 20 L95 20" />
        <path d="M15 15 L35 15 L35 30 L15 30 Z" stroke="#e5e7eb" strokeWidth="1" fill="none" />
        <rect x="45" y="15" width="40" height="15" rx="2" fill={selected ? "#3b82f6" : "#e5e7eb"} stroke="none" />
      </svg>
    )
  },
  { 
    value: "MAIN_BRANDED", label: "메인 중간 3칸", size: "300x250px · 앞 3개",
    icon: (selected: boolean) => (
      <svg width="48" height="36" viewBox="0 0 100 75" fill="none" stroke="#ccc" strokeWidth="2">
        <rect x="5" y="5" width="90" height="65" rx="4" fill="#fff" />
        <rect x="5" y="28" width="90" height="22" fill="#f0f0f0" stroke="none" />
        <rect x="18" y="31" width="18" height="16" fill={selected ? "#3b82f6" : "#cbd5e1"} stroke="none" />
        <rect x="41" y="31" width="18" height="16" fill={selected ? "#3b82f6" : "#cbd5e1"} stroke="none" />
        <rect x="64" y="31" width="18" height="16" fill={selected ? "#3b82f6" : "#cbd5e1"} stroke="none" />
      </svg>
    )
  },
  { 
    value: "MAIN_BOTTOM_FULL", label: "메인 최하단 롤링", size: "1920x800px 투명 PNG",
    icon: (selected: boolean) => (
      <svg width="48" height="36" viewBox="0 0 100 75" fill="none" stroke="#ccc" strokeWidth="2">
        <rect x="5" y="5" width="90" height="65" rx="4" fill="#fff" />
        <rect x="5" y="40" width="90" height="25" fill={selected ? "#3b82f6" : "#e5e7eb"} stroke="none" />
        <path d="M15 15 L85 15 M15 25 L60 25" stroke="#e5e7eb" strokeWidth="1" />
      </svg>
    )
  },
  { 
    value: "SIDEBAR", label: "뉴스상세사이드바", size: "320x500px",
    icon: (selected: boolean) => (
      <svg width="48" height="36" viewBox="0 0 100 75" fill="none" stroke="#ccc" strokeWidth="2">
        <rect x="5" y="5" width="90" height="65" rx="4" fill="#fff" />
        <path d="M5 20 L95 20" />
        <path d="M70 20 L70 70" />
        <rect x="70" y="25" width="25" height="35" fill={selected ? "#3b82f6" : "#e5e7eb"} stroke="none" />
      </svg>
    )
  },
  { 
    value: "LIST_INLINE", label: "뉴스 리스트형", size: "800x120px",
    icon: (selected: boolean) => (
      <svg width="48" height="36" viewBox="0 0 100 75" fill="none" stroke="#ccc" strokeWidth="2">
        <rect x="5" y="5" width="90" height="65" rx="4" fill="#fff" />
        <path d="M5 20 L95 20" />
        <path d="M15 30 L85 30 M15 37 L85 37" stroke="#e5e7eb" strokeWidth="1" />
        <rect x="15" y="42" width="70" height="10" fill={selected ? "#3b82f6" : "#e5e7eb"} stroke="none" />
        <path d="M15 57 L85 57" stroke="#e5e7eb" strokeWidth="1" />
      </svg>
    )
  },
  { 
    value: "LIST_SIDEBAR", label: "뉴스 리스트 사이드바", size: "320x500px",
    icon: (selected: boolean) => (
      <svg width="48" height="36" viewBox="0 0 100 75" fill="none" stroke="#ccc" strokeWidth="2">
        <rect x="5" y="5" width="90" height="65" rx="4" fill="#fff" />
        <rect x="70" y="15" width="20" height="45" rx="2" fill={selected ? "#3b82f6" : "#e5e7eb"} stroke="none" />
        <path d="M10 20 L60 20 M10 30 L60 30 M10 40 L60 40" stroke="#e5e7eb" strokeWidth="1" />
      </svg>
    )
  },
  { 
    value: "NEWS_DETAIL", label: "뉴스 상세하단", size: "800x150px",
    icon: (selected: boolean) => (
      <svg width="48" height="36" viewBox="0 0 100 75" fill="none" stroke="#ccc" strokeWidth="2">
        <rect x="5" y="5" width="90" height="65" rx="4" fill="#fff" />
        <path d="M5 20 L95 20" />
        <path d="M20 30 L80 30 M20 35 L80 35 M20 40 L60 40" stroke="#e5e7eb" strokeWidth="1" />
        <rect x="15" y="47" width="70" height="15" fill={selected ? "#3b82f6" : "#e5e7eb"} stroke="none" />
      </svg>
    )
  },
  { 
    value: "POPUP", label: "공지 팝업", size: "500x500px",
    icon: (selected: boolean) => (
      <svg width="48" height="36" viewBox="0 0 100 75" fill="none" stroke="#ccc" strokeWidth="2">
        <rect x="5" y="5" width="90" height="65" rx="4" fill="#fff" />
        {selected && <rect x="5" y="5" width="90" height="65" rx="4" fill="rgba(0,0,0,0.5)" stroke="none" />}
        <rect x="30" y="20" width="40" height="35" rx="2" fill={selected ? "#3b82f6" : "#e5e7eb"} stroke="none" />
      </svg>
    )
  },
  { 
    value: "MOBILE_NEWS_TOP", label: "모바일 뉴스 상단", size: "모바일 맞춤 (600x260px)",
    icon: (selected: boolean) => (
      <svg width="48" height="36" viewBox="0 0 100 75" fill="none" stroke="#ccc" strokeWidth="2">
        <rect x="30" y="4" width="40" height="67" rx="6" fill="#fff" />
        <rect x="35" y="10" width="30" height="5" rx="1" fill="#e5e7eb" stroke="none" />
        <rect x="35" y="20" width="30" height="16" rx="2" fill={selected ? "#0ea5e9" : "#bae6fd"} stroke="none" />
        <line x1="35" y1="42" x2="65" y2="42" stroke="#e5e7eb" strokeWidth="2" />
        <line x1="35" y1="48" x2="58" y2="48" stroke="#e5e7eb" strokeWidth="2" />
        <circle cx="50" cy="62" r="3" fill="#cbd5e1" stroke="none" />
      </svg>
    )
  },
  {
    // 앱 시작 팝업 — 홈 첫 화면 가운데 네모 창 · [오늘 하루 보지 않기] [닫기]. 여러 개면 순서대로 넘김
    value: "APP_POPUP", label: "앱 · 시작 팝업", size: "세로 600x800px",
    icon: (selected: boolean) => (
      <svg width="48" height="36" viewBox="0 0 100 75" fill="none" stroke="#ccc" strokeWidth="2">
        <rect x="30" y="4" width="40" height="67" rx="6" fill="#fff" />
        <rect x="30" y="4" width="40" height="67" rx="6" fill="rgba(0,0,0,0.35)" stroke="none" />
        <rect x="36" y="18" width="28" height="36" rx="3" fill={selected ? "#f97316" : "#fed7aa"} stroke="none" />
      </svg>
    )
  },
  {
    // 앱 홈 큰 배너 — 홈 매물 칸 아래 (2026-12-01: 사전모집·공실등록도 여기 그림으로, 앱에 박아 둔 배너 없음)
    //  여러 개면 "넘김 초"마다 다음 장(없으면 10초), 순서는 정렬 순서. 앱 칸 비율 4:1
    value: "APP_HOME_STRIP", label: "앱 · 홈 띠 배너", size: "가로 1000x250px",
    icon: (selected: boolean) => (
      <svg width="48" height="36" viewBox="0 0 100 75" fill="none" stroke="#ccc" strokeWidth="2">
        <rect x="30" y="4" width="40" height="67" rx="6" fill="#fff" />
        <rect x="35" y="10" width="30" height="14" rx="2" fill="#e5e7eb" stroke="none" />
        <rect x="35" y="30" width="30" height="10" rx="2" fill={selected ? "#f97316" : "#fed7aa"} stroke="none" />
        <line x1="35" y1="48" x2="65" y2="48" stroke="#e5e7eb" strokeWidth="2" />
      </svg>
    )
  },
  {
    // 앱 종료 창 — 홈에서 뒤로가기를 누르면 "공실뉴스를 종료하시겠습니까?" 위에 이 배너 (직방처럼)
    value: "APP_EXIT", label: "앱 · 종료 창 배너", size: "가로 900x600px",
    icon: (selected: boolean) => (
      <svg width="48" height="36" viewBox="0 0 100 75" fill="none" stroke="#ccc" strokeWidth="2">
        <rect x="30" y="4" width="40" height="67" rx="6" fill="#fff" />
        <rect x="34" y="20" width="32" height="34" rx="3" fill="#fff" stroke="#e5e7eb" strokeWidth="1" />
        <rect x="34" y="20" width="32" height="20" rx="3" fill={selected ? "#f97316" : "#fed7aa"} stroke="none" />
        <line x1="38" y1="48" x2="62" y2="48" stroke="#e5e7eb" strokeWidth="2" />
      </svg>
    )
  },
  {
    // 앱 공실열람 아래 큰 배너 — 아파트·오피스텔 등 공실열람 지도에 들어가면 화면 아래 절반 + ✕ (앱을 켤 때마다 한 번)
    value: "APP_MAP_BOTTOM", label: "앱 · 공실열람 아래 큰 배너", size: "세로 1000x1100px",
    icon: (selected: boolean) => (
      <svg width="48" height="36" viewBox="0 0 100 75" fill="none" stroke="#ccc" strokeWidth="2">
        <rect x="30" y="4" width="40" height="67" rx="6" fill="#e5e7eb" />
        <rect x="30" y="38" width="40" height="33" rx="0" fill={selected ? "#f97316" : "#fed7aa"} stroke="none" />
      </svg>
    )
  },
  {
    // 공실스터디 자료실·커뮤니티, 게시판 목록·글 읽기 오른쪽 위 (폭 260px)
    value: "BOARD_SIDEBAR", label: "게시판·특강 사이드바", size: "260x170px (선명하게 520x340)",
    icon: (selected: boolean) => (
      <svg width="48" height="36" viewBox="0 0 100 75" fill="none" stroke="#ccc" strokeWidth="2">
        <rect x="5" y="5" width="90" height="65" rx="4" fill="#fff" />
        <rect x="70" y="12" width="20" height="14" rx="2" fill={selected ? "#3b82f6" : "#e5e7eb"} stroke="none" />
        <path d="M72 34 L88 34 M72 41 L88 41 M72 48 L88 48" stroke="#e5e7eb" strokeWidth="1.5" />
        <path d="M10 15 L60 15 M10 25 L60 25 M10 35 L60 35 M10 45 L60 45 M10 55 L60 55" stroke="#e5e7eb" strokeWidth="1" />
      </svg>
    )
  },
  {
    value: "CUSTOM", label: "기타 (직접입력)", size: "자유 사이즈",
    icon: (selected: boolean) => (
      <svg width="48" height="36" viewBox="0 0 100 75" fill="none" stroke="#ccc" strokeWidth="2">
        <rect x="5" y="5" width="90" height="65" rx="4" fill="#fff" strokeDasharray="4 4" />
        <text x="50" y="42" fontSize="24" textAnchor="middle" fill={selected ? "#3b82f6" : "#ccc"} stroke="none">?</text>
      </svg>
    )
  }
];

const DEVICE_OPTIONS = [
  { value: "ALL", label: "전체" },
  { value: "PC", label: "PC" },
  { value: "MOBILE", label: "모바일" },
];

function getStatusInfo(banner: any) {
  const now = new Date();
  if (!banner.is_active) return { label: "중지", color: "#9ca3af", bg: "#f3f4f6" };
  if (banner.start_time && new Date(banner.start_time) > now) return { label: "예약", color: "#f59e0b", bg: "#fffbeb" };
  if (banner.end_time && new Date(banner.end_time) < now) return { label: "종료", color: "#ef4444", bg: "#fef2f2" };
  return { label: "진행중", color: "#10b981", bg: "#ecfdf5" };
}

/* ── WebP 압축 유틸리티 ── */
async function compressImageToWebP(file: File, quality = 0.8): Promise<File> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas context is not available"));
        ctx.drawImage(img, 0, 0);
        canvas.toBlob(
          (blob) => {
            if (!blob) return reject(new Error("Blob conversion failed"));
            const extName = file.name.replace(/\.[^/.]+$/, "");
            const newFile = new File([blob], `${extName}.webp`, { type: "image/webp" });
            resolve(newFile);
          },
          "image/webp",
          quality
        );
      };
      img.onerror = (e) => reject(e);
      if (typeof event.target?.result === "string") {
        img.src = event.target.result;
      }
    };
    reader.onerror = (e) => reject(e);
    reader.readAsDataURL(file);
  });
}

export default function BannerSection({ theme }: AdminSectionProps) {
  const { bg, cardBg, textPrimary, textSecondary, darkMode, border } = theme;
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const action = actionFor(searchParams, "ad"); // 다른 메뉴 주소에 남은 action 은 따르지 않는다
  const bannerId = searchParams.get("id");
  
  const [banners, setBanners] = useState<any[]>([]);
  const [filter, setFilter] = useState("전체");
  const [where, setWhere] = useState<"전체" | "사이트" | "앱">("전체"); // 사이트 배너 / 앱 배너 나눠 보기 (2026-11-16)
  const [showForm, setShowForm] = useState(false);
  const [editingBanner, setEditingBanner] = useState<any>(null);
  const [selectedTabs, setSelectedTabs] = useState<string[]>(["all"]);
  const [showStats, setShowStats] = useState(false);
  const [stats, setStats] = useState<any[]>([]);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [compressedImage, setCompressedImage] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 배너 위치 선택 처리
  const [selectedPlacement, setSelectedPlacement] = useState("MAIN_TOP");
  const [customPlacement, setCustomPlacement] = useState("");

  // URL id 파라미터로 editingBanner 복원 (새로고침 대응)
  useEffect(() => {
    if (action === "edit" && bannerId && banners.length > 0 && !editingBanner) {
      const found = banners.find(item => item.id === bannerId);
      if (found) setEditingBanner(found);
    }
  }, [action, bannerId, banners, editingBanner]);

  // editingBanner 변경 시 selectedTabs 동기화
  useEffect(() => {
    if (editingBanner?.link_target) {
      const parts = editingBanner.link_target.split("|");
      if (parts.length > 1 && parts[1]) {
        const saved = parts[1].split(",").filter(Boolean);
        setSelectedTabs(saved.length > 0 ? saved : ["all"]);
        return;
      }
    }
    setSelectedTabs(["all"]);
  }, [editingBanner]);

  // 탭 토글 핸들러 (전체/공실뉴스/부동산경제/AI마케팅/라이프오피니언 5개 탭 각각 자유롭게 선택/해제)
  const handleTabToggle = (tabValue: string) => {
    setSelectedTabs(prev => {
      if (prev.includes(tabValue)) {
        return prev.filter(t => t !== tabValue);
      } else {
        return [...prev, tabValue];
      }
    });
  };

  useEffect(() => {
    if (showForm) {
      if (editingBanner) {
        if (PLACEMENT_OPTIONS.some(p => p.value === editingBanner.placement_code)) {
          setSelectedPlacement(editingBanner.placement_code);
          setCustomPlacement("");
        } else {
          setSelectedPlacement("CUSTOM");
          setCustomPlacement(editingBanner.placement_code || "");
        }
      } else {
        setSelectedPlacement("MAIN_TOP");
        setCustomPlacement("");
      }
    }
  }, [showForm, editingBanner]);

  useEffect(() => {
    loadBanners();
  }, []);

  // URL 파라미터와 컴포넌트 상태 동기화
  useEffect(() => {
    if (!action) {
      setShowForm(false);
      setShowStats(false);
      setEditingBanner(null);
      setImagePreview(null);
      setCompressedImage(null);
      setCustomPlacement("");
    } else if (action === "stats") {
      setShowStats(true);
      setShowForm(false);
    } else if (action === "new" || action === "edit") {
      setShowForm(true);
      setShowStats(false);
    }
  }, [action]);

  const loadBanners = async () => {
    const res = await getBanners();
    if (res.success) setBanners(res.data || []);
  };

  const loadStats = async () => {
    const res = await getBannerStats();
    if (res.success) setStats(res.data || []);
  };

  const filtered = banners.filter(b => {
    if (where === "사이트" && isAppPlacement(b.placement_code)) return false;
    if (where === "앱" && !isAppPlacement(b.placement_code)) return false;
    if (filter === "전체") return true;
    const status = getStatusInfo(b).label;
    return status === filter;
  });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);

    // 타겟 카테고리/탭 데이터 병합 (우회 저장)
    const oldTarget = formData.get("link_target") as string;
    const targetCats = formData.getAll("target_categories") as string[];
    if ((selectedPlacement === "LIST_INLINE" || selectedPlacement === "LIST_SIDEBAR") && targetCats.length > 0) {
      formData.set("link_target", `${oldTarget}|${targetCats.join(",")}`);
    } else if ((selectedPlacement === "MOBILE_NEWS_TOP" || selectedPlacement === "APP_MAP_BOTTOM") && selectedTabs.length > 0) {
      formData.set("link_target", `${oldTarget}|${selectedTabs.join(",")}`);
    } else {
      formData.set("link_target", oldTarget);
    }

    // 압축된 WebP 이미지 파일로 교체
    if (compressedImage) {
      formData.set("image", compressedImage);
    }

    let res;
    if (editingBanner) {
      res = await updateBanner(editingBanner.id, formData);
    } else {
      res = await createBanner(formData);
    }
    
    if (res.success) {
      alert(editingBanner ? "배너가 수정되었습니다." : "배너가 등록되었습니다.");
      setEditingBanner(null);
      setImagePreview(null);
      setCompressedImage(null);
      setCustomPlacement("");
      setShowForm(false);
      router.push(`${pathname}?menu=ad`); // 목록으로 이동
      loadBanners();
    } else {
      alert("오류: " + res.error);
    }
  };

  const handleDelete = async (ids: string[]) => {
    if (!confirm(`${ids.length}건의 배너를 삭제하시겠습니까?`)) return;
    for (const id of ids) await deleteBanner(id);
    setCheckedIds([]);
    loadBanners();
  };

  const handleToggle = async (id: string, current: boolean) => {
    await toggleBannerActive(id, !current);
    loadBanners();
  };

  /* ── 배너 등록/수정 폼 ── */
  if (showForm) {
    const b = editingBanner;
    return (
      <div style={{ flex: 1, overflowY: "auto", padding: "20px 28px", background: bg }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 20 }}>
          <button onClick={() => router.push(`${pathname}?menu=ad`)}
            style={{ padding: "8px 18px", background: darkMode ? "#374151" : "#f3f4f6", color: textPrimary, border: `1px solid ${border}`, borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>← 뒤로가기</button>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: textPrimary, margin: 0 }}>{b ? "배너 수정" : "새 배너 등록"}</h1>
        </div>

        <form onSubmit={handleSubmit} style={{ background: cardBg, borderRadius: 14, padding: 28, boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 24 }}>
            {/* 배너명 */}
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: textPrimary, marginBottom: 6 }}>배너명 *</label>
              <input name="title" defaultValue={b?.title || ""} required placeholder="예: 2026년 봄 이벤트 배너"
                style={{ width: "100%", padding: "12px 14px", border: `1px solid ${border}`, borderRadius: 8, fontSize: 14, color: textPrimary, background: darkMode ? "#1a1b1e" : "#fff", outline: "none", boxSizing: "border-box" }} />
            </div>

            {/* 이미지 */}
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: textPrimary, marginBottom: 6 }}>
                {(b?.placement_code === "HEADER_TEXT" || selectedPlacement === "HEADER_TEXT") ? "텍스트 배너 (이미지 불필요)" : "배너 이미지 *"}
              </label>
              <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                <div onClick={() => {
                  if (b?.placement_code === "HEADER_TEXT" || selectedPlacement === "HEADER_TEXT") return;
                  fileInputRef.current?.click();
                }}
                  style={{ width: 200, height: 100, border: `2px dashed ${border}`, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", cursor: (b?.placement_code === "HEADER_TEXT" || selectedPlacement === "HEADER_TEXT") ? "not-allowed" : "pointer", overflow: "hidden", background: (b?.placement_code === "HEADER_TEXT" || selectedPlacement === "HEADER_TEXT") ? (darkMode ? "#333" : "#eee") : (darkMode ? "#1a1b1e" : "#fafafa") }}>
                  {(b?.placement_code === "HEADER_TEXT" || selectedPlacement === "HEADER_TEXT") ? (
                    <div style={{ textAlign: "center", color: textSecondary, fontSize: 12 }}>텍스트 배너는<br/>이미지가 필요 없습니다.</div>
                  ) : (imagePreview || b?.image_url) ? (
                    <img src={imagePreview || b?.image_url} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  ) : (
                    <div style={{ textAlign: "center", color: textSecondary, fontSize: 12 }}>
                      <div style={{ fontSize: 24, marginBottom: 4 }}><svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0, verticalAlign: "-2px", marginRight: 4 }}><path d="M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" /></svg></div>
                      클릭하여 업로드
                    </div>
                  )}
                </div>
                <input ref={fileInputRef} type="file" name="image" accept="image/*" style={{ display: "none" }}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      try {
                        const webpFile = await compressImageToWebP(file, 0.85); // 85% 품질로 WebP 압축
                        setCompressedImage(webpFile);
                        setImagePreview(URL.createObjectURL(webpFile));
                      } catch (error) {
                        console.error("WebP 압축 실패:", error);
                        alert("이미지 압축 중 오류가 발생했습니다. 원본이 사용됩니다.");
                        setCompressedImage(null);
                        setImagePreview(URL.createObjectURL(file));
                      }
                    } else {
                      setCompressedImage(null);
                    }
                  }} />
                {b?.image_url && <input type="hidden" name="image_url" value={b.image_url} />}
              </div>
            </div>

            {/* 링크 URL */}
            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: textPrimary, marginBottom: 6 }}>링크 URL</label>
              <input name="link_url" defaultValue={b?.link_url || ""} placeholder="https://example.com"
                style={{ width: "100%", padding: "12px 14px", border: `1px solid ${border}`, borderRadius: 8, fontSize: 14, color: textPrimary, background: darkMode ? "#1a1b1e" : "#fff", outline: "none", boxSizing: "border-box" }} />
            </div>

            {/* 링크 방식 및 노출 카테고리 */}
            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: textPrimary, marginBottom: 6 }}>링크 열기 방식</label>
              <select name="link_target" defaultValue={(b?.link_target || "_blank").split("|")[0]}
                style={{ width: "100%", padding: "12px 14px", border: `1px solid ${border}`, borderRadius: 8, fontSize: 14, color: textPrimary, background: darkMode ? "#1a1b1e" : "#fff", outline: "none", boxSizing: "border-box" }}>
                <option value="_blank">새 창에서 열기</option>
                <option value="_self">현재 창에서 열기</option>
              </select>

              {(selectedPlacement === "LIST_INLINE" || selectedPlacement === "LIST_SIDEBAR") && (
                <div style={{ marginTop: 16, padding: "16px", background: darkMode ? "#1a1b1e" : "#f9fafb", borderRadius: 8, border: `1px solid #3b82f6` }}>
                  <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: textPrimary, marginBottom: 12 }}><svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0, verticalAlign: "-2px", marginRight: 4 }}><path d="M20 6 9 17l-5-5" /></svg>노출 카테고리 (중복선택 가능)</label>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    {BANNER_TARGET_CATEGORIES.map(cat => {
                      const isChecked = b?.link_target ? b.link_target.includes(cat.value) : (cat.value === "all");
                      return (
                        <label key={cat.value} style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                          <input type="checkbox" name="target_categories" value={cat.value} defaultChecked={isChecked} style={{ accentColor: "#3b82f6" }} />
                          <span style={{ fontSize: 13, color: textPrimary }}>{cat.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {selectedPlacement === "APP_MAP_BOTTOM" && (
                <div style={{ marginTop: 16, padding: "16px", background: darkMode ? "#3a2412" : "#fff7ed", borderRadius: 8, border: "1px solid #f97316" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                    <label style={{ fontSize: 13, fontWeight: 700, color: darkMode ? "#fdba74" : "#c2410c", margin: 0 }}>공실열람 어느 종류에 띄울지 (중복선택 가능)</label>
                    <span style={{ fontSize: 11, color: darkMode ? "#fdba74" : "#ea580c" }}>{selectedTabs.includes("all") ? "모든 종류" : `${selectedTabs.length}개 종류`}</span>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    {APP_MAP_CATS.map(c => {
                      const isChecked = selectedTabs.includes(c.value);
                      return (
                        <label key={c.value} style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", padding: "6px 10px", borderRadius: 6, background: isChecked ? (darkMode ? "rgba(249,115,22,0.2)" : "#ffedd5") : "transparent", border: isChecked ? "1px solid #f97316" : "1px solid transparent" }}>
                          <input type="checkbox" value={c.value} checked={isChecked}
                            onChange={() => setSelectedTabs(prev => c.value === "all" ? ["all"] : (prev.includes(c.value) ? prev.filter(x => x !== c.value) : [...prev.filter(x => x !== "all"), c.value]))}
                            style={{ accentColor: "#f97316", width: 16, height: 16, cursor: "pointer" }} />
                          <span style={{ fontSize: 13, fontWeight: isChecked ? 700 : 500, color: isChecked ? (darkMode ? "#fdba74" : "#c2410c") : textPrimary }}>{c.label}</span>
                        </label>
                      );
                    })}
                  </div>
                  <div style={{ marginTop: 10, fontSize: 12, color: textSecondary }}>예: 아파트 광고주는 [아파트]만 — 앱에서 아파트 공실열람에 들어갈 때만 뜹니다.</div>
                </div>
              )}

              {selectedPlacement === "MOBILE_NEWS_TOP" && (
                <div style={{ marginTop: 16, padding: "16px", background: darkMode ? "#0c2a4d" : "#f0f9ff", borderRadius: 8, border: `1px solid #0ea5e9` }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                    <label style={{ fontSize: 13, fontWeight: 700, color: darkMode ? "#38bdf8" : "#0369a1", margin: 0 }}>
                      <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0, verticalAlign: "-2px", marginRight: 4 }}><path d="M7 2h10v20H7zM11 18h2" /></svg>노출 탭 선택 (중복선택 가능)
                    </label>
                    <span style={{ fontSize: 11, color: darkMode ? "#93c5fd" : "#0284c7" }}>
                      {selectedTabs.length > 0 ? `${selectedTabs.length}개 탭 선택됨` : "선택된 탭 없음"}
                    </span>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    {MOBILE_NEWS_TABS.map(tab => {
                      const isChecked = selectedTabs.includes(tab.value);
                      return (
                        <label key={tab.value} style={{
                          display: "flex", alignItems: "center", gap: 8, cursor: "pointer",
                          padding: "6px 10px", borderRadius: 6,
                          background: isChecked ? (darkMode ? "rgba(14,165,233,0.2)" : "#e0f2fe") : "transparent",
                          border: isChecked ? "1px solid #0ea5e9" : "1px solid transparent",
                          transition: "all 0.15s"
                        }}>
                          <input
                            type="checkbox"
                            name="target_tabs"
                            value={tab.value}
                            checked={isChecked}
                            onChange={() => handleTabToggle(tab.value)}
                            style={{ accentColor: "#0ea5e9", width: 16, height: 16, cursor: "pointer" }}
                          />
                          <span style={{ fontSize: 13, fontWeight: isChecked ? 700 : 500, color: isChecked ? (darkMode ? "#38bdf8" : "#0369a1") : textPrimary }}>
                            {tab.label}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* 노출 위치 */}
            <div style={{ gridColumn: "1 / -1" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: textPrimary, margin: 0 }}>
                  노출 위치 확인 {b ? "(수정 불가·고정)" : "및 선택 *"}
                </label>
                {b && (
                  <span style={{ fontSize: 11, fontWeight: 700, color: "#dc2626", background: darkMode ? "#450a0a" : "#fee2e2", padding: "3px 10px", borderRadius: 6, border: "1px solid #f87171" }}>
                    <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0, verticalAlign: "-2px", marginRight: 4 }}><path d="M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4" /></svg>노출 위치는 수정할 수 없습니다 (고정)
                  </span>
                )}
              </div>
              <input type="hidden" name="placement_code" value={selectedPlacement === "CUSTOM" ? customPlacement : selectedPlacement} />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 14 }}>
                {PLACEMENT_CARDS.map(card => {
                  const isSelected = selectedPlacement === card.value;
                  const isEdit = !!b;
                  return (
                    <div 
                      key={card.value}
                      onClick={() => {
                        if (!isEdit) setSelectedPlacement(card.value);
                      }}
                      style={{ 
                        border: isSelected ? `2px solid #3b82f6` : `1px solid ${border}`, 
                        background: isSelected ? (darkMode ? "#1e3a8a" : "#eff6ff") : (darkMode ? "#1a1b1e" : "#fff"),
                        borderRadius: 10, 
                        cursor: isEdit ? (isSelected ? "default" : "not-allowed") : "pointer", 
                        opacity: isEdit && !isSelected ? 0.35 : 1,
                        filter: isEdit && !isSelected ? "grayscale(80%)" : "none",
                        display: "flex", flexDirection: "column", 
                        alignItems: "center", justifyContent: "center", padding: "16px",
                        transition: "all 0.15s", 
                        boxShadow: isSelected ? "0 4px 12px rgba(59, 130, 246, 0.15)" : "none",
                        position: "relative"
                      }}
                    >
                      {isEdit && isSelected && (
                        <div style={{ position: "absolute", top: 8, right: 8, fontSize: 11, fontWeight: 700, color: "#1d4ed8", background: "#dbeafe", padding: "2px 6px", borderRadius: 4 }}>
                          고정됨 <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0, verticalAlign: "-2px", marginRight: 4 }}><path d="M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4" /></svg>
                        </div>
                      )}
                      {card.icon(isSelected)}
                      <div style={{ fontSize: 14, fontWeight: 700, color: isSelected ? "#3b82f6" : textPrimary, marginTop: 12, textAlign: "center" }}>{card.label}</div>
                      <div style={{ fontSize: 12, color: isSelected ? "#60a5fa" : textSecondary, marginTop: 4 }}>권장: {card.size}</div>
                    </div>
                  );
                })}
              </div>

              {selectedPlacement === "CUSTOM" && (
                 <div style={{ marginTop: 16, padding: "16px", background: darkMode ? "#1a1b1e" : "#f9fafb", borderRadius: 8, border: `1px solid #3b82f6` }}>
                   <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: textPrimary, marginBottom: 6 }}>Custom 노출 위치 식별자 입력</label>
                   <input value={customPlacement} onChange={(e) => setCustomPlacement(e.target.value)} required disabled={!!b} placeholder="예: CUSTOM_BOTTOM_1"
                      style={{ width: "100%", padding: "12px 14px", border: `1px solid ${border}`, borderRadius: 8, fontSize: 14, color: textPrimary, background: darkMode ? "#25262b" : "#fff", outline: "none", boxSizing: "border-box", opacity: b ? 0.7 : 1, cursor: b ? "not-allowed" : "text" }} />
                   <p style={{ fontSize: 12, color: textSecondary, margin: "8px 0 0 0" }}>* 개발자와 사전에 약속된 영어 코드를 입력해 주세요.</p>
                 </div>
              )}
            </div>

            {/* 기기 — 메인 최하단 롤링은 체크한 배너만 모바일 첫 화면에도 (2026-12-03 사장님) */}
            {selectedPlacement === "MAIN_BOTTOM_FULL" ? (
            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: textPrimary, marginBottom: 6 }}>노출 기기</label>
              <label style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 14px", border: `1px solid ${border}`, borderRadius: 8, fontSize: 14, color: textPrimary, background: darkMode ? "#1a1b1e" : "#fff", cursor: "pointer" }}>
                <input key={b?.id || "new"} type="checkbox" name="device_type" value="BOTH" defaultChecked={b?.device_type === "BOTH"} style={{ width: 16, height: 16 }} />
                모바일 첫 화면에도 보이기 <span style={{ color: textSecondary, fontSize: 12 }}>(체크 안 하면 PC만)</span>
              </label>
            </div>
            ) : (
            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: textPrimary, marginBottom: 6 }}>노출 기기</label>
              <select name="device_type" defaultValue={b?.device_type || "ALL"}
                style={{ width: "100%", padding: "12px 14px", border: `1px solid ${border}`, borderRadius: 8, fontSize: 14, color: textPrimary, background: darkMode ? "#1a1b1e" : "#fff", outline: "none", boxSizing: "border-box" }}>
                {DEVICE_OPTIONS.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
              </select>
            </div>
            )}

            {/* 시작/종료 일시 */}
            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: textPrimary, marginBottom: 6 }}>시작 일시</label>
              <input name="start_time" type="datetime-local" defaultValue={b?.start_time ? new Date(b.start_time).toISOString().slice(0, 16) : ""}
                style={{ width: "100%", padding: "12px 14px", border: `1px solid ${border}`, borderRadius: 8, fontSize: 14, color: textPrimary, background: darkMode ? "#1a1b1e" : "#fff", outline: "none", boxSizing: "border-box" }} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: textPrimary, marginBottom: 6 }}>종료 일시</label>
              <input name="end_time" type="datetime-local" defaultValue={b?.end_time ? new Date(b.end_time).toISOString().slice(0, 16) : ""}
                style={{ width: "100%", padding: "12px 14px", border: `1px solid ${border}`, borderRadius: 8, fontSize: 14, color: textPrimary, background: darkMode ? "#1a1b1e" : "#fff", outline: "none", boxSizing: "border-box" }} />
            </div>

            {/* 정렬순서 */}
            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: textPrimary, marginBottom: 6 }}>정렬 순서</label>
              <input name="sort_order" type="number" defaultValue={b?.sort_order || 0}
                style={{ width: "100%", padding: "12px 14px", border: `1px solid ${border}`, borderRadius: 8, fontSize: 14, color: textPrimary, background: darkMode ? "#1a1b1e" : "#fff", outline: "none", boxSizing: "border-box" }} />
            </div>

            {/* 여백 */}
            <div style={{ display: "flex", gap: 12 }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: textPrimary, marginBottom: 6 }}>상단 여백(px)</label>
                <input name="margin_top" type="number" defaultValue={b?.margin_top || 0}
                  style={{ width: "100%", padding: "12px 14px", border: `1px solid ${border}`, borderRadius: 8, fontSize: 14, color: textPrimary, background: darkMode ? "#1a1b1e" : "#fff", outline: "none", boxSizing: "border-box" }} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: textPrimary, marginBottom: 6 }}>하단 여백(px)</label>
                <input name="margin_bottom" type="number" defaultValue={b?.margin_bottom || 0}
                  style={{ width: "100%", padding: "12px 14px", border: `1px solid ${border}`, borderRadius: 8, fontSize: 14, color: textPrimary, background: darkMode ? "#1a1b1e" : "#fff", outline: "none", boxSizing: "border-box" }} />
              </div>
            </div>

            {/* 자동 롤링 */}
            <div style={{ gridColumn: "1 / -1", display: "flex", gap: 24, alignItems: "center", padding: "16px 20px", background: darkMode ? "#1a1b1e" : "#f9fafb", borderRadius: 10 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
                <input type="hidden" name="auto_rotate" value="false" />
                <input type="checkbox" name="auto_rotate" value="true" defaultChecked={b?.auto_rotate || false}
                  style={{ width: 18, height: 18, accentColor: "#3b82f6" }} />
                <span style={{ fontSize: 14, fontWeight: 600, color: textPrimary }}>자동 롤링</span>
              </label>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 13, color: textSecondary }}>롤링 간격</span>
                <input name="rotate_interval" type="number" min="1" max="30" defaultValue={b?.rotate_interval || 5}
                  style={{ width: 60, padding: "8px 10px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 14, color: textPrimary, background: darkMode ? "#25262b" : "#fff", outline: "none", textAlign: "center" }} />
                <span style={{ fontSize: 13, color: textSecondary }}>초</span>
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", marginLeft: "auto" }}>
                <input type="hidden" name="is_active" value="false" />
                <input type="checkbox" name="is_active" value="true" defaultChecked={b?.is_active !== false}
                  style={{ width: 18, height: 18, accentColor: "#10b981" }} />
                <span style={{ fontSize: 14, fontWeight: 600, color: textPrimary }}>즉시 활성화</span>
              </label>
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", borderTop: `1px solid ${border}`, paddingTop: 20 }}>
            <button type="button" onClick={() => router.push(`${pathname}?menu=ad`)}
              style={{ padding: "12px 24px", background: darkMode ? "#374151" : "#f3f4f6", color: textPrimary, border: `1px solid ${border}`, borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: "pointer" }}>취소</button>
            <button type="submit"
              style={{ padding: "12px 28px", background: "#3b82f6", color: "#fff", border: "none", borderRadius: 8, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>{b ? "수정 저장" : "배너 등록"}</button>
          </div>
        </form>
      </div>
    );
  }

  /* ── 통계 대시보드 ── */
  if (showStats) {
    return (
      <div style={{ flex: 1, overflowY: "auto", padding: "20px 28px", background: bg }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 20 }}>
          <button
            onClick={() => router.push(`${pathname}?menu=ad`)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "8px 16px",
              background: darkMode ? "#374151" : "#f3f4f6",
              color: textPrimary,
              border: `1px solid ${border}`,
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 700,
              cursor: "pointer",
              transition: "all 0.15s ease",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = darkMode ? "#4b5563" : "#e5e7eb";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = darkMode ? "#374151" : "#f3f4f6";
            }}
          >
            ← 뒤로가기
          </button>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: textPrimary, margin: 0 }}><svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0, verticalAlign: "-2px", marginRight: 4 }}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>배너 성과 분석</h1>
        </div>

        {/* 요약 카드 */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginBottom: 24 }}>
          {[
            { label: "전체 배너", value: stats.length, icon: "", color: "#3b82f6" },
            { label: "활성 배너", value: stats.filter(s => s.is_active).length, icon: "", color: "#10b981" },
            { label: "총 클릭수", value: stats.reduce((a, s) => a + (s.click_count || 0), 0).toLocaleString(), icon: "", color: "#f59e0b" },
            { label: "총 노출수", value: stats.reduce((a, s) => a + (s.view_count || 0), 0).toLocaleString(), icon: "", color: "#8b5cf6" },
          ].map((card, i) => (
            <div key={i} style={{ background: cardBg, borderRadius: 12, padding: "20px 24px", boxShadow: "0 2px 8px rgba(0,0,0,0.05)", border: `1px solid ${border}` }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <span style={{ fontSize: 24 }}>{card.icon}</span>
                <span style={{ fontSize: 13, fontWeight: 600, color: textSecondary }}>{card.label}</span>
              </div>
              <div style={{ fontSize: 28, fontWeight: 800, color: card.color }}>{card.value}</div>
            </div>
          ))}
        </div>

        {/* 배너별 성과 테이블 */}
        <div style={{ background: cardBg, borderRadius: 14, boxShadow: "0 2px 8px rgba(0,0,0,0.05)", overflow: "hidden" }}>
          <div style={{ padding: "16px 24px", borderBottom: `1px solid ${border}`, fontWeight: 700, color: textPrimary }}>배너별 클릭 성과 (CTR = 클릭수 ÷ 노출수)</div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ background: darkMode ? "#2c2d31" : "#f9fafb" }}>
                <th style={{ padding: "12px 16px", textAlign: "left", fontWeight: 700, color: textSecondary, borderBottom: `2px solid ${border}` }}>배너명</th>
                <th style={{ padding: "12px 16px", textAlign: "center", fontWeight: 700, color: textSecondary, borderBottom: `2px solid ${border}`, width: 100 }}>위치</th>
                <th style={{ padding: "12px 16px", textAlign: "center", fontWeight: 700, color: textSecondary, borderBottom: `2px solid ${border}`, width: 100 }}>노출수</th>
                <th style={{ padding: "12px 16px", textAlign: "center", fontWeight: 700, color: textSecondary, borderBottom: `2px solid ${border}`, width: 100 }}>클릭수</th>
                <th style={{ padding: "12px 16px", textAlign: "center", fontWeight: 700, color: textSecondary, borderBottom: `2px solid ${border}`, width: 100 }}>CTR</th>
                <th style={{ padding: "12px 16px", textAlign: "center", fontWeight: 700, color: textSecondary, borderBottom: `2px solid ${border}`, width: 200 }}>클릭률 그래프</th>
              </tr>
            </thead>
            <tbody>
              {stats.map(s => {
                const ctrNum = parseFloat(s.ctr);
                const placeName = PLACEMENT_OPTIONS.find(p => p.value === s.placement_code)?.label || s.placement_code;
                return (
                  <tr key={s.id} style={{ borderBottom: `1px solid ${darkMode ? "#333" : "#f3f4f6"}` }}>
                    <td style={{ padding: "14px 16px", fontWeight: 600, color: textPrimary }}>{s.title}</td>
                    <td style={{ padding: "14px 16px", textAlign: "center", color: textSecondary }}>{placeName}</td>
                    <td style={{ padding: "14px 16px", textAlign: "center", color: textPrimary, fontWeight: 600 }}>{(s.view_count || 0).toLocaleString()}</td>
                    <td style={{ padding: "14px 16px", textAlign: "center", color: "#3b82f6", fontWeight: 700 }}>{(s.click_count || 0).toLocaleString()}</td>
                    <td style={{ padding: "14px 16px", textAlign: "center", fontWeight: 700, color: ctrNum > 5 ? "#10b981" : ctrNum > 1 ? "#f59e0b" : textSecondary }}>{s.ctr}%</td>
                    <td style={{ padding: "14px 16px" }}>
                      <div style={{ background: darkMode ? "#1a1b1e" : "#f3f4f6", borderRadius: 4, height: 20, overflow: "hidden" }}>
                        <div style={{ width: `${Math.min(ctrNum * 5, 100)}%`, height: "100%", background: `linear-gradient(90deg, #3b82f6, ${ctrNum > 5 ? "#10b981" : "#60a5fa"})`, borderRadius: 4, transition: "width 0.5s ease" }} />
                      </div>
                    </td>
                  </tr>
                );
              })}
              {stats.length === 0 && (
                <tr><td colSpan={6} style={{ padding: 40, textAlign: "center", color: textSecondary }}>등록된 배너가 없습니다.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  /* ── 배너 목록 ── */
  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "20px 28px", background: bg }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 20 }}>
        <h1 style={{ fontSize: 22, fontWeight: 800, color: textPrimary, margin: 0 }}>광고/배너 관리</h1>
        <span style={{ fontSize: 13, fontWeight: 600, color: textSecondary }}>
          ( 진행중 {banners.filter(b => getStatusInfo(b).label === "진행중").length}건 / 전체 {banners.length}건 )
        </span>
      </div>

      <div style={{ background: cardBg, borderRadius: 14, boxShadow: "0 2px 8px rgba(0,0,0,0.05)", overflow: "hidden" }}>
        {/* 필터 탭 */}
        <div style={{ display: "flex", borderBottom: `1px solid ${border}`, background: darkMode ? "#2c2d31" : "#fafafa", padding: "0 16px" }}>
          {["전체", "진행중", "예약", "종료", "중지"].map(tab => {
            let count = 0;
            if (tab === "전체") count = banners.length;
            else count = banners.filter(b => getStatusInfo(b).label === tab).length;
            return (
              <button key={tab} onClick={() => { setFilter(tab); setCheckedIds([]); }}
                style={{ border: "none", background: "none", padding: "16px 20px", fontSize: 14, fontWeight: filter === tab ? 800 : 600, color: filter === tab ? "#3b82f6" : textSecondary, borderBottom: filter === tab ? "3px solid #3b82f6" : "3px solid transparent", cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
                {tab}
                <span style={{
                  background: tab === "전체" ? "#e5e7eb" : tab === "진행중" ? "#10b981" : tab === "예약" ? "#f59e0b" : tab === "종료" ? "#ef4444" : "#9ca3af",
                  color: tab === "전체" ? "#4b5563" : "#fff", padding: "2px 8px", borderRadius: 10, fontSize: 11, fontWeight: 700
                }}>{count}</span>
              </button>
            );
          })}
        </div>

        {/* 액션 버튼 */}
        <div style={{ padding: "16px 24px", borderBottom: `1px solid ${border}`, display: "flex", gap: 10, alignItems: "center" }}>
          <button onClick={() => { setEditingBanner(null); router.push(`${pathname}?menu=ad&action=new`); }}
            style={{ display: "flex", alignItems: "center", height: 36, padding: "0 16px", background: "#3b82f6", color: "#fff", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 700, cursor: "pointer", gap: 6 }}>+ 새 배너 등록</button>
          <button onClick={() => { loadStats(); router.push(`${pathname}?menu=ad&action=stats`); }}
            style={{ display: "flex", alignItems: "center", height: 36, padding: "0 16px", background: "#8b5cf6", color: "#fff", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 700, cursor: "pointer", gap: 6 }}><svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0, verticalAlign: "-2px", marginRight: 4 }}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>성과 분석</button>
          <button onClick={() => handleDelete(checkedIds)} disabled={checkedIds.length === 0}
            style={{ height: 36, padding: "0 16px", background: darkMode ? "#2c2d31" : "#fff", color: checkedIds.length > 0 ? "#ef4444" : "#ccc", border: `1px solid ${checkedIds.length > 0 ? "#ef4444" : border}`, borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: checkedIds.length > 0 ? "pointer" : "default", display: "flex", alignItems: "center", gap: 6 }}>
            <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0, verticalAlign: "-2px", marginRight: 4 }}><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>선택삭제
          </button>
          {/* 사이트 / 앱 배너 나눠 보기 */}
          <div style={{ marginLeft: "auto", display: "flex", border: `1px solid ${border}`, borderRadius: 8, overflow: "hidden" }}>
            {(["전체", "사이트", "앱"] as const).map((w) => {
              const n = w === "전체" ? banners.length : banners.filter((b) => (w === "앱") === isAppPlacement(b.placement_code)).length;
              return (
                <button key={w} onClick={() => { setWhere(w); setCheckedIds([]); }}
                  style={{ height: 34, padding: "0 14px", border: "none", borderLeft: w === "전체" ? "none" : `1px solid ${border}`, background: where === w ? (w === "앱" ? "#f97316" : "#3b82f6") : (darkMode ? "#2c2d31" : "#fff"), color: where === w ? "#fff" : textSecondary, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
                  {w} {n}
                </button>
              );
            })}
          </div>
        </div>

        {/* 카드형 배너 목록 */}
        <div style={{ padding: 24 }}>
          {filtered.length === 0 ? (
            <div style={{ padding: 60, textAlign: "center", color: textSecondary }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}><svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0, verticalAlign: "-2px", marginRight: 4 }}><path d="M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01" /></svg></div>
              <div style={{ fontSize: 15, fontWeight: 600 }}>등록된 배너가 없습니다.</div>
              <div style={{ fontSize: 13, marginTop: 4 }}>새 배너를 등록해 보세요.</div>
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 20 }}>
              {filtered.map(b => {
                const status = getStatusInfo(b);
                const placeName = PLACEMENT_OPTIONS.find(p => p.value === b.placement_code)?.label || b.placement_code;
                const periodText = b.start_time
                  ? `${new Date(b.start_time).toLocaleDateString('ko-KR')} ~ ${b.end_time ? new Date(b.end_time).toLocaleDateString('ko-KR') : ""}`
                  : "상시 노출";
                return (
                  <div key={b.id} style={{
                    background: cardBg, borderRadius: 12, overflow: "hidden",
                    border: `1px solid ${checkedIds.includes(b.id) ? "#3b82f6" : border}`,
                    boxShadow: "0 2px 8px rgba(0,0,0,0.04)", transition: "all 0.2s",
                  }}>
                    {/* 기간 바 */}
                    <div style={{
                      padding: "8px 14px", fontSize: 11, fontWeight: 700, color: "#fff",
                      background: status.label === "진행중" ? "#10b981" : status.label === "예약" ? "#f59e0b" : status.label === "종료" ? "#ef4444" : "#9ca3af",
                      display: "flex", justifyContent: "space-between", alignItems: "center",
                    }}>
                      <span>{periodText}</span>
                      <span style={{ background: "rgba(255,255,255,0.25)", padding: "2px 8px", borderRadius: 4 }}>{status.label}</span>
                    </div>

                    {/* 이미지 미리보기 */}
                    <div
                      onClick={() => { setEditingBanner(b); router.push(`${pathname}?menu=ad&action=edit&id=${b.id}`); }}
                      style={{
                        width: "100%", height: 160, cursor: "pointer", overflow: "hidden",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        background: darkMode ? "#1a1b1e" : "#f9fafb",
                      }}
                    >
                      <img src={b.image_url} alt={b.title} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                    </div>

                    {/* 배너 정보 */}
                    <div style={{ padding: "12px 14px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                        <input type="checkbox" style={{ accentColor: "#3b82f6" }} checked={checkedIds.includes(b.id)}
                          onChange={(e) => setCheckedIds(e.target.checked ? [...checkedIds, b.id] : checkedIds.filter(id => id !== b.id))} />
                        <span style={{ fontSize: 14, fontWeight: 700, color: textPrimary, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{b.title}</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: textSecondary, marginBottom: 10 }}>
                        <span style={{ padding: "2px 8px", background: darkMode ? "#2c2d31" : "#f3f4f6", borderRadius: 4, fontWeight: 600 }}>{placeName}</span>
                        <span>클릭 <strong style={{ color: "#3b82f6" }}>{(b.click_count || 0).toLocaleString()}</strong></span>
                        <span>노출 <strong style={{ color: textPrimary }}>{(b.view_count || 0).toLocaleString()}</strong></span>
                      </div>

                      {/* 액션 아이콘 */}
                      <div style={{ display: "flex", gap: 6, borderTop: `1px solid ${border}`, paddingTop: 10 }}>
                        <button onClick={() => handleToggle(b.id, b.is_active)} title={b.is_active ? "중지" : "활성"}
                          style={{ flex: 1, height: 32, background: b.is_active ? "#ef4444" : "#10b981", color: "#fff", border: "none", borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                          {b.is_active ? "⏸ 중지" : "▶ 활성"}
                        </button>
                        <button onClick={() => { setEditingBanner(b); router.push(`${pathname}?menu=ad&action=edit&id=${b.id}`); }} title="수정"
                          style={{ flex: 1, height: 32, background: darkMode ? "#374151" : "#4b5563", color: "#fff", border: "none", borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                          <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0, verticalAlign: "-2px", marginRight: 4 }}><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>수정
                        </button>
                        <button onClick={() => handleDelete([b.id])} title="삭제"
                          style={{ flex: 1, height: 32, background: "none", color: "#9ca3af", border: `1px solid ${border}`, borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
                          <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0, verticalAlign: "-2px", marginRight: 4 }}><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>삭제
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
