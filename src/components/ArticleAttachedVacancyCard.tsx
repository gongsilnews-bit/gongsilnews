"use client";

import React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { formatAreaWithPy } from "@/app/(map)/gongsil/gongsilHelpers";

interface ArticleAttachedVacancyCardProps {
  vacancy: {
    id: string;
    title: string;
    building_name?: string;
    dong?: string;
    trade_type: string;
    deposit?: number;
    monthly_rent?: number;
    property_type?: string;
    exclusive_m2?: number;
    room_count?: number;
    bath_count?: number;
    themes?: string[];
    photo_url?: string;
  };
  isMobile?: boolean;
}

function formatMoney(val?: number) {
  if (!val || val === 0) return "0";
  const m = Math.round(val / 10000);
  if (m === 0) return "0";
  const e = Math.floor(m / 10000);
  const r = m % 10000;
  let result = "";
  if (e > 0) result += `${e}억`;
  if (r > 0) {
    const c = Math.floor(r / 1000);
    const rem = r % 1000;
    let rest = "";
    if (c > 0) rest += `${c}천`;
    if (rem > 0) rest += `${rem}`;
    result += (result ? " " : "") + rest + "만";
  }
  return result || "0";
}

export default function ArticleAttachedVacancyCard({
  vacancy,
  isMobile = false,
}: ArticleAttachedVacancyCardProps) {
  const router = useRouter();
  if (!vacancy || !vacancy.id) return null;

  let priceText = vacancy.trade_type;
  if (vacancy.trade_type === "매매" || vacancy.trade_type === "전세") {
    priceText += ` ${formatMoney(vacancy.deposit)}`;
  } else if (vacancy.trade_type === "월세") {
    priceText += ` ${formatMoney(vacancy.deposit || 0)} / ${formatMoney(vacancy.monthly_rent || 0)}`;
  } else if (vacancy.trade_type === "단기") {
    priceText += ` ${formatMoney(vacancy.deposit || 0)} / ${formatMoney(vacancy.monthly_rent || 0)}`;
  }

  // 매물 광고라 "㎡ (평)" 같이 적지 않음 — 고른 단위 하나만 (2026-12-10 사장님)
  const areaText = vacancy.exclusive_m2 ? formatAreaWithPy(vacancy.exclusive_m2, "m2") : "";

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isMobile) {
      router.push(`/m/gongsil/detail/${encodeURIComponent(vacancy.id)}`);
      return;
    }

    const popupW = 620;
    const popupH = 880;
    const left = Math.max(20, window.screen.width - popupW - 40);
    const top = 60;
    const features = `width=${popupW},height=${popupH},left=${left},top=${top},resizable=yes,scrollbars=yes,status=no,toolbar=no,menubar=no,location=no`;
    window.open(`/gongsil/detail/${vacancy.id}`, `gongsil_popup_${vacancy.id}`, features);
  };

  return (
    <div
      className="sb-widget"
      style={{
        background: "#fff",
        borderRadius: 12,
        border: "1px solid #e5e7eb",
        padding: "16px",
        marginBottom: "20px",
        boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
      }}
    >
      <div
        onClick={handleClick}
        style={{
          cursor: "pointer",
          borderRadius: 8,
          transition: "transform 0.15s ease, background 0.15s ease",
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = "translateY(-2px)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = "translateY(0)";
        }}
      >
        {vacancy.photo_url && (
          <div
            style={{
              position: "relative",
              width: "100%",
              height: 160,
              borderRadius: 8,
              overflow: "hidden",
              background: "#f3f4f6",
            }}
          >
            <Image
              src={vacancy.photo_url}
              alt={vacancy.title || "공실 사진"}
              fill
              sizes="(max-width: 768px) 100vw, 320px"
              style={{ objectFit: "cover" }}
            />
            {/* AD 마크 - 사진 우측 하단 라운드 안쪽 */}
            <span
              style={{
                position: "absolute",
                top: 6,
                right: 6,
                background: "rgba(0,0,0,0.08)",
                color: "#9ca3af",
                fontSize: 9,
                fontWeight: 700,
                padding: "1px 5px",
                borderRadius: 3,
                letterSpacing: "0.5px",
                lineHeight: "13px",
              }}
            >
              AD
            </span>
          </div>
        )}

        <div>
          <div
            style={{
              fontSize: 15,
              fontWeight: 700,
              color: "#111827",
              marginBottom: 4,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
            title={vacancy.title}
          >
            {vacancy.title}
          </div>

          <div
            style={{
              color: "#1a73e8",
              fontWeight: 800,
              fontSize: 18,
              marginBottom: 6,
            }}
          >
            {priceText}
          </div>

          <div
            style={{
              fontSize: 13,
              color: "#4b5563",
              display: "flex",
              alignItems: "center",
              gap: 6,
              flexWrap: "wrap",
              marginBottom: 6,
            }}
          >
            <span>{vacancy.property_type || "부동산"}</span>
            {areaText && (
              <>
                <span style={{ color: "#d1d5db" }}>|</span>
                <span>{areaText}</span>
              </>
            )}
            {((vacancy.room_count || 0) > 0 || (vacancy.bath_count || 0) > 0) && (
              <>
                <span style={{ color: "#d1d5db" }}>|</span>
                <span>
                  룸 {vacancy.room_count || 0} / 욕실 {vacancy.bath_count || 0}
                </span>
              </>
            )}
          </div>

          {vacancy.themes && vacancy.themes.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 6 }}>
              {vacancy.themes.slice(0, 3).map((theme: string, idx: number) => (
                <span
                  key={idx}
                  style={{ background: "#f3f4f6", color: "#4b5563", fontSize: 12, padding: "2px 8px", borderRadius: 4, fontWeight: 500, whiteSpace: "nowrap", flexShrink: 0 }}
                >
                  {theme.replace(/^#\s*/, "")}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
