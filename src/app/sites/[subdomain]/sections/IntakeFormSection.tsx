"use client";

import React, { useEffect, useRef, useState } from "react";
import { submitPropertyIntake, type IntakeType } from "@/app/actions/intake";
import { uploadHomepageFile } from "@/app/actions/homepage";
import SectionTitle from "./SectionTitle";
import {
  formatPhone,
  onlyDigits,
  openPostcode,
  openRegionPostcode,
  readMoney,
  shrinkToWebp,
  toPyeong,
  withComma,
  type Theme,
} from "../theme";

/** 물건 접수 오른쪽 안내 기본 문구 — 편집기 칸의 placeholder 로도 쓴다 */
export const INTAKE_WHY_DEFAULT = {
  title: "공실네트워크로 함께 중개합니다",
  call: "급하시면 연락주세요",
  desc: "제휴 부동산들과 매물을 함께 나눕니다. 내놓으신 물건은 더 많은 손님에게, 찾으시는 물건은 네트워크 매물까지 넓혀 찾아 드립니다.",
  items: [
    { t: "이름과 연락처만 남기세요", d: "물건 주소나 원하시는 조건은 나중에 알려 주셔도 됩니다." },
    { t: "확인 후 바로 연락드립니다", d: "남겨 주신 번호로 담당자가 직접 전화드립니다." },
    { t: "공실네트워크로 함께 중개합니다", d: "제휴 부동산들이 함께 움직여 혼자 알릴 때보다 빠르게 맞는 손님과 물건을 찾습니다." },
  ],
};

/** 안내 줄 그림(픽토그램) — 편집기에서 고른다. 0 사람 · 1 전화 · 2 네트워크(강조) · 3 체크 · 4~ 더 고를 것 */
export const WHY_ICONS = [
  "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19 8v6M22 11h-6",
  "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z",
  "M9.5 5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M2.5 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M16.5 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M10.8 7.2 6.2 15.8M13.2 7.2l4.6 8.6M7.5 18h9",
  "M20 6 9 17l-5-5",
  "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z", // 집
  "M15.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM12 11v10M12 15h3M12 18h2", // 열쇠
  "M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z", // 위치
  "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2", // 시계
  "M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6zM9 12l2 2 4-4", // 안심
  "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z", // 말풍선
  "M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5M9 13h6M9 17h4", // 서류
  "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z", // 별
  "M3 7h18v12H3zM8 7V5h8v2M3 12h18", // 가방(사업)
  "M4 20V10M10 20V4M16 20v-7M22 20H2", // 그래프
];

interface Props {
  subdomain: string;
  theme: Theme;
  cfg: any;
  /** 이 중개사가 접수에서 사진을 받을 수 있는가. 무료 요금제는 받지 않는다 */
  allowPhoto?: boolean;
  /** 접수 후 "이 번호로 연락드립니다" 에 쓴다 */
  phone?: string;
  /** 물건 접수 페이지: 위 회색 페이지 제목이 있어 첫 칸 제목은 뺀다 — 접수 뒤("접수되었습니다")만 보인다 (2026-12-01 사장님: 기사·칼럼과 같이) */
  pageMode?: boolean;
  /** PC 접수 창 안에서 (2026-12-06 사장님: 페이지 이동 없이 위에 창) — 사진 배경·오른쪽 안내 없이 접수 상자만 */
  modal?: boolean;
  /** 문의 내용 칸에 미리 넣을 말 — 매물 상세에서 열면 "매물번호 87708 문의" */
  initialNotes?: string;
}

const MAX_PHOTOS = 5;
const PROPERTY_TYPES = ["아파트", "빌라·주택", "상가", "사무실", "토지", "기타"];
const TRADE_TYPES = ["매매", "전세", "월세", "단기"];

/** 공실등록과 같은 금액 빠른입력 단위 (만원) */
const AMOUNT_STEPS = [
  { label: "+50억", val: 500000 },
  { label: "+5억", val: 50000 },
  { label: "+1억", val: 10000 },
  { label: "+5000만", val: 5000 },
  { label: "+1000만", val: 1000 },
  { label: "+500만", val: 500 },
  { label: "+100만", val: 100 },
  { label: "+50만", val: 50 },
  { label: "+10만", val: 10 },
];

/** 입주 시점. 달력에서 날짜를 고르게 하면 대부분 대충 찍거나 그냥 건너뛴다. */
/*
 * 구하는 쪽이 고르는 금액대.
 *
 * 내놓는 사람은 자기 물건을 보고 숫자를 적으면 되지만, 구하는 사람은 아직
 * 물건이 없다. 보증금·월세를 만원 단위까지 적어 넣으라 하면 거기서 창을 닫는다.
 * 목돈(매매·전세)과 다달이 내는 돈(월세·단기)은 자릿수가 달라 따로 둔다.
 */
const BUDGET_LUMP = ["5천만", "1억", "2억", "3억", "5억", "7억", "10억", "15억", "20억", "30억", "50억", "100억"];
/** 월세·단기의 보증금은 자릿수가 다르다. 매매가와 같은 목록을 쓰면 고를 것이 없다 */
const BUDGET_DEPOSIT = ["500만", "1000만", "2000만", "3000만", "5000만", "7000만", "1억", "2억", "3억", "5억", "10억"];
const BUDGET_MONTHLY = ["30만", "50만", "70만", "100만", "150만", "200만", "300만", "500만", "700만", "1000만"];

const MOVE_IN_LISTING = ["공실", "1주 이내", "1달 이내", "협의"];
const MOVE_IN_SEEKING = ["즉시", "1주 이내", "1달 이내", "협의"];

/**
 * 물건 접수 — 두 걸음으로 받는다.
 *
 * 1) 이름·연락처만 받고 곧바로 저장한다. 여기서 이미 중개사 폰에 알림이 간다.
 * 2) 저장된 뒤에 물건 내용을 묻는다. 채우면 같은 고객 기록에 붙고, 그냥 나가도
 *    연락처는 이미 남아 있다.
 *
 * 폼의 목적은 물건 정보를 다 받는 것이 아니라 연락처를 받는 것이다. 나머지는
 * 전화로 물으면 된다. 열여섯 칸을 한 번에 세워두면 대부분 세 번째 칸에서 나간다.
 */
export default function IntakeFormSection({ subdomain, theme, cfg, phone, allowPhoto = false, pageMode, modal, initialNotes }: Props) {
  // 받을 항목 on/off. 저장된 적 없으면 전부 켠 상태가 기본이다.
  const showSeeking = cfg?.show_seeking !== false;
  /*
   * 사진 단계는 두 조건을 다 넘어야 나온다 — 중개사가 켜두었고(show_photos),
   * 요금제가 사진 첨부를 허락해야(allowPhoto) 한다. 무료 회원 페이지에서는
   * 사진 없이도 접수가 끝까지 되므로 임대인이 막히지는 않는다.
   */
  const showPhotos = cfg?.show_photos !== false && allowPhoto;
  const showBudget = cfg?.show_budget !== false;
  const showNotes = cfg?.show_notes !== false;

  const [step, setStep] = useState<"lead" | "detail" | "done">("lead");
  // 1걸음에서 만들어진 접수 건. 2걸음은 새 건을 만들지 않고 여기에 붙는다.
  const [customerId, setCustomerId] = useState<string>("");

  const [type, setType] = useState<IntakeType>("매물내놔요");
  const [name, setName] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [agreed, setAgreed] = useState(false);

  /*
   * 스팸 방어용 두 가지. 손님은 존재를 모른다.
   *  - website : 사람 눈에 안 보이는 칸. 자동 채우기 봇만 채운다
   *  - openedAt: 폼이 화면에 뜬 시각. 뜨자마자 제출되는 것은 사람이 아니다
   */
  const [website, setWebsite] = useState("");
  const openedAt = useRef<number>(Date.now());

  const [area, setArea] = useState("");
  const [propertyType, setPropertyType] = useState("");
  const [tradeType, setTradeType] = useState("");
  const [deposit, setDeposit] = useState("");   // 만원 단위
  const [monthly, setMonthly] = useState("");   // 만원 단위
  const [rooms, setRooms] = useState("");
  const [baths, setBaths] = useState("");
  const [exclusiveM2, setExclusiveM2] = useState("");
  const [supplyM2, setSupplyM2] = useState("");
  const [maintenance, setMaintenance] = useState("");
  /** 구하는 쪽이 고른 금액대 */
  const [budgetMin, setBudgetMin] = useState("");
  const [budgetMax, setBudgetMax] = useState("");
  /** 월세·단기일 때만 쓴다. 위 둘은 그때 보증금이 된다 */
  const [monthlyMin, setMonthlyMin] = useState("");
  const [monthlyMax, setMonthlyMax] = useState("");
  const [exclusivePy, setExclusivePy] = useState("");
  const [supplyPy, setSupplyPy] = useState("");
  const [floor, setFloor] = useState("");
  const [totalFloor, setTotalFloor] = useState("");
  const [detailAddr, setDetailAddr] = useState("");
  const [moveInDate, setMoveInDate] = useState("");
  const [notes, setNotes] = useState(initialNotes || "");

  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const cardRef = useRef<HTMLDivElement>(null);
  const isSeeking = type === "매물구해요";

  useEffect(() => {
    // 미리보기 URL 정리
    return () => previews.forEach((u) => URL.revokeObjectURL(u));
  }, [previews]);

  // 걸음이 바뀌면 카드 머리로 올려준다. 안 그러면 바뀐 화면의 중간이 보인다.
  useEffect(() => {
    if (step === "lead") return;
    cardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [step]);

  const handlePhotos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    if (!picked.length) return;
    const room = MAX_PHOTOS - files.length;
    const next = picked.slice(0, room);
    setFiles((prev) => [...prev, ...next]);
    setPreviews((prev) => [...prev, ...next.map((f) => URL.createObjectURL(f))]);
    e.target.value = "";
  };

  const removePhoto = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
    setPreviews((prev) => {
      URL.revokeObjectURL(prev[idx]);
      return prev.filter((_, i) => i !== idx);
    });
  };

  /** 1걸음 — 연락처만 받고 곧바로 저장한다 */
  const handleLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!name.trim()) return setError("이름을 입력해 주세요.");
    if (!phoneInput.trim()) return setError("연락처를 입력해 주세요.");
    if (!agreed) return setError("개인정보 수집 · 이용에 동의해 주세요.");

    setSubmitting(true);
    try {
      const res = await submitPropertyIntake(subdomain, {
        type,
        name,
        phone: phoneInput,
        phase: "lead",
        website,
        openedAt: openedAt.current,
      });
      if (!res.success) {
        setError((res as any).message || "접수에 실패했습니다.");
        return;
      }
      setCustomerId((res as any).customerId || "");
      setStep("detail");
    } catch {
      setError("접수 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSubmitting(false);
    }
  };

  /** 2걸음 — 물건 내용. 같은 번호라 1걸음에서 만든 고객 기록에 붙는다 */
  const handleDetail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      // 사진은 선택 항목이다. 업로드가 실패해도 접수 자체는 막지 않는다.
      let photoUrls: string[] = [];
      if (!isSeeking && files.length) {
        const uploaded = await Promise.all(
          files.map(async (f) => {
            try {
              const webp = await shrinkToWebp(f);
              const fd = new FormData();
              fd.append("file", webp);
              fd.append("path", `intake/${subdomain}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.webp`);
              const up = await uploadHomepageFile(fd);
              return up.success ? (up as any).url : null;
            } catch {
              return null;
            }
          })
        );
        photoUrls = uploaded.filter(Boolean) as string[];
      }

      // 고객문의 상세 화면이 읽는 형식에 맞춰 조립한다.
      //   area   = "매물종류 / 지역 / 입주조건"
      //   budget = "[거래구분] 금액"
      const fullAddr = [area, detailAddr].filter(Boolean).join(" ").trim();
      const moveInLabel = moveInDate ? `${isSeeking ? "입주희망" : "입주가능"} ${moveInDate}` : "";
      // moveInDate 는 날짜가 아니라 "1주 이내" 같은 문구라 date 컬럼으로 보내지 않는다.
      // 고객문의 목록의 [입주일] 칸은 area 의 세 번째 조각을 읽으므로 그대로 보인다.
      const composedArea = propertyType
        ? [propertyType, fullAddr || "지역 미정", moveInLabel].filter(Boolean).join(" / ")
        : fullAddr;

      let priceText = "";
      if (isSeeking) {
        /*
         * 구하는 쪽은 고른 구간을 그대로 싣는다. 한쪽만 골랐으면 그쪽만 적는다.
         * 월세·단기는 내놓는 쪽과 같은 꼴로 적어야 중개사가 한 줄로 읽는다 —
         *   "보증금 3000만 ~ 5000만 / 월 100만 ~ 200만"
         */
        const band = (min: string, max: string) =>
          min && max ? `${min} ~ ${max}` : min ? `${min} 이상` : max ? `${max} 이하` : "";
        const depositBand = band(budgetMin, budgetMax);
        if (tradeType === "월세" || tradeType === "단기") {
          priceText = [depositBand && `보증금 ${depositBand}`, band(monthlyMin, monthlyMax) && `월 ${band(monthlyMin, monthlyMax)}`]
            .filter(Boolean)
            .join(" / ");
        } else {
          priceText = depositBand;
        }
      } else if (tradeType === "월세" || tradeType === "단기") {
        priceText = [deposit && `보증금 ${withComma(deposit)}만원`, monthly && `월 ${withComma(monthly)}만원`].filter(Boolean).join(" / ");
      } else if (deposit) {
        priceText = `${readMoney(deposit)}`;
      }
      if (!isSeeking && maintenance) priceText = `${priceText} (관리비 ${withComma(maintenance)}만원)`.trim();
      const composedBudget = tradeType ? `[${tradeType}] ${priceText}`.trim() : priceText;

      // 방·욕실·면적은 담을 컬럼이 없어 메모(crm_logs)에 붙여 보낸다.
      // 중개사는 고객문의 상세의 이력에서 그대로 읽는다.
      const specLines: string[] = [];
      if (rooms || baths) specLines.push(`방/욕실: ${rooms || 0} / ${baths || 0}`);
      if (supplyM2) specLines.push(`공급면적: ${supplyM2}㎡ (${supplyPy || toPyeong(supplyM2).replace("평", "")}평)`);
      if (exclusiveM2) specLines.push(`전용면적: ${exclusiveM2}㎡ (${exclusivePy || toPyeong(exclusiveM2).replace("평", "")}평)`);
      if (floor || totalFloor) specLines.push(`층수: ${floor || "-"}층 / 총 ${totalFloor || "-"}층`);
      const composedNotes = [specLines.join("\n"), notes.trim()].filter(Boolean).join("\n\n");

      const nothingFilled = !composedArea && !composedBudget && !composedNotes && !photoUrls.length;
      if (nothingFilled) {
        // 아무것도 안 채우고 눌렀다. 이미 접수는 끝났으니 그냥 넘긴다.
        setStep("done");
        return;
      }

      const res = await submitPropertyIntake(subdomain, {
        type,
        name,
        phone: phoneInput,
        area: composedArea,
        budget: composedBudget,
        notes: composedNotes,
        photoUrls,
        phase: "detail",
        customerId,
      });

      if (!res.success) {
        setError((res as any).message || "추가 정보 저장에 실패했습니다. 접수는 이미 끝났으니 전화로 알려주셔도 됩니다.");
        return;
      }
      setStep("done");
    } catch {
      setError("저장 중 오류가 발생했습니다. 접수는 이미 끝났으니 전화로 알려주셔도 됩니다.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "14px 16px",
    fontSize: 16,
    border: "1px solid #d7dde3",
    borderRadius: 8,
    outline: "none",
    background: "#fff",
    color: "#1e293b",
    boxSizing: "border-box",
  };
  const labelStyle: React.CSSProperties = {
    display: "block",
    fontSize: 14,
    fontWeight: 700,
    color: "#334155",
    marginBottom: 8,
  };
  const cardStyle: React.CSSProperties = {
    background: "#fff",
    borderRadius: 4,
    padding: "30px 22px 34px",
    border: "1px solid #e8ecf0",
    boxShadow: "0 1px 3px rgba(16,24,40,.08)",
  };

  /** 공실등록의 금액 빠른입력과 같은 버튼 묶음 */
  const AmountKeypad = ({ value, setter }: { value: string; setter: (v: string) => void }) => (
    <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 8 }}>
      {AMOUNT_STEPS.map((b) => (
        <button
          key={b.label}
          type="button"
          onClick={() => setter(String(Number(value || 0) + b.val))}
          style={{ padding: "5px 9px", fontSize: 12, background: "#f1f3f5", border: "1px solid #e5e7eb", borderRadius: 6, cursor: "pointer", color: "#64748b", fontWeight: 700 }}
        >
          {b.label}
        </button>
      ))}
      <button
        type="button"
        onClick={() => setter("")}
        style={{ padding: "5px 9px", fontSize: 12, background: "#fef2f2", border: "1px solid #fca5a5", borderRadius: 6, cursor: "pointer", color: "#ef4444", fontWeight: 700 }}
      >
        초기화
      </button>
    </div>
  );

  const errorBox = error ? (
    <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: "#dc2626", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 8, padding: "12px 14px" }}>
      {error}
    </p>
  ) : null;

  // 편집기 [물건 접수]에서 고친 것 (2026-12-02 사장님) — 비우면 기본
  const ikPhoto = String(cfg?.intake_photo || "").replace(/[()'"\\]/g, "") || "/images/homepage-kinds/intake.jpg";
  const ikTitle = String(cfg?.intake_title || "").trim() || "물건 접수";
  const ikDesc = String(cfg?.intake_desc || "").trim() || "이름과 연락처만 남겨 주시면 됩니다";
  const whyShow = cfg?.intake_why_show !== false;
  const whyTitle = String(cfg?.intake_why_title || "").trim();
  const whyDesc = String(cfg?.intake_why_desc || "").trim() || INTAKE_WHY_DEFAULT.desc;
  // 안내 줄 — 편집기에서 지우고 더할 수 있다. 저장한 목록이 없으면 기본 3줄 (icon: 0 사람 · 1 전화 · 2 네트워크 · 3 체크)
  const whyList: { t: string; d: string; icon: number }[] = Array.isArray(cfg?.intake_why_items)
    ? cfg.intake_why_items.map((x: any, n: number) => {
        const icon = Number.isInteger(x?.icon) ? x.icon : Math.min(n, 3);
        const t = String(x?.t || "").trim(), d = String(x?.d || "").trim();
        // 두 칸 다 빈 기본 줄(1·2·3)은 원래 문구 (편집기와 같은 기준)
        const def = !t && !d && icon < 3 ? INTAKE_WHY_DEFAULT.items[icon] : null;
        return { t: def ? def.t : t, d: def ? def.d : d, icon };
      }).filter((x: any) => x.t || x.d)
    : INTAKE_WHY_DEFAULT.items.map((x, n) => ({ ...x, icon: n }));

  return (
    <section id={modal ? undefined : "intake"} className={modal ? "gs-ikm" : "gs-ik"} style={{ background: "#fff", scrollMarginTop: 54 }}>
      {/* PC: 왼쪽 반은 실사 사진 위에 접수 상자, 오른쪽 반은 진행 순서 (2026-12-01 사장님: "사진 위에 넣을 수 있게") · 폰은 예전 그대로 */}
      {/* 창 안에서는 페이지용 넓은 틀(사진 배경·두 칸)을 쓰지 않는다 — 이름도 달리 해 홈의 접수 칸 스타일이 섞이지 않게 */}
      {!modal && <style>{`.gs-ik-ph{padding:${pageMode ? "32px 0 64px" : "56px 0 64px"}}.gs-ik-why{display:none}
@media(min-width:1024px){.gs-ik{display:grid;grid-template-columns:1.45fr 1fr;gap:56px;align-items:stretch;max-width:1192px;margin:0 auto;padding:${pageMode ? "40px 16px 72px" : "64px 16px 72px"};box-sizing:border-box}.gs-ik-ph .gs-ik-box{max-width:none!important}.gs-ik-ph{border-radius:6px;overflow:hidden;padding:52px 56px 60px;background:#e5e7eb url('${ikPhoto}') center/cover no-repeat;position:relative}.gs-ik-ph>*{position:relative}.gs-ik-ph::before{content:"";position:absolute;inset:0;background:rgba(0,0,0,.5)}.gs-ik-tt h2{color:#fff!important}.gs-ik-tt p{color:rgba(255,255,255,.88)!important}.gs-ik-tt>div>span:first-child{color:#fff!important;opacity:.85}.gs-ik-ph form,.gs-ik-ph .gs-ik-card{box-shadow:0 18px 50px rgba(15,23,42,.18)!important;border:0!important}.gs-ik-why{display:flex;flex-direction:column;justify-content:center;padding:0}${whyShow ? "" : ".gs-ik{grid-template-columns:1fr}"}}`}</style>}
      <div className={modal ? undefined : "gs-ik-ph"} style={modal ? { padding: "4px 0 8px" } : undefined}>
{!((pageMode || modal) && step !== "detail" && step !== "done") && (
      // PC 는 사진 위에 검은 막을 깔고 글씨를 희게 — 어떤 사진이든 글씨가 보이게 (2026-12-02 사장님)
      <div className={modal ? undefined : "gs-ik-tt"}>
      <SectionTitle
        theme={theme}
        label="SUBMIT"
        title={step === "detail" ? "접수되었습니다" : ikTitle}
        desc={
          step === "detail"
            ? "조금만 더 알려주시면 더 빠르게 맞춰드릴 수 있습니다"
            : step === "done"
            ? undefined
            : ikDesc
        }
      />
      </div>
      )}

      <div style={{ padding: "0 16px" }}>
        <div ref={cardRef} className="gs-ik-box" style={{ maxWidth: 560, margin: "0 auto", scrollMarginTop: 120 }}>
          {/* ── 끝 ── */}
          {step === "done" && (
            <div className="gs-ik-card" style={{ ...cardStyle, padding: "48px 26px", textAlign: "center" }}>
              <div style={{ fontSize: 44, marginBottom: 14 }}>✅</div>
              <h3 style={{ fontSize: 23, fontWeight: 900, color: theme.dark, margin: "0 0 12px 0" }}>접수되었습니다</h3>
              <p style={{ fontSize: 16, color: "#475569", lineHeight: 1.7, margin: "0 0 26px 0", wordBreak: "keep-all" }}>
                {/*
                  손님이 방금 적어 넣은 번호다. 중개사 번호(phone)를 쓰면 "확인 후
                  02-542-3011 로 연락드리겠습니다" 가 되어, 손님이 자기 번호가 제대로
                  들어갔는지 확인할 방법이 없어진다.
                */}
                확인 후 {phoneInput ? <strong>{phoneInput}</strong> : "남겨주신"} 번호로 연락드리겠습니다.
              </p>
              {/*
                기다리기 답답한 손님에게 길을 하나 더 준다. 접수가 끝난 자리가
                전화를 걸기에 가장 좋은 자리다 — 방금 무엇을 맡겼는지 기억이
                생생하고, 중개사도 그 건으로 바로 상담할 수 있다.
                번호는 눌러서 바로 걸리게 둔다. 폰에서는 그게 전부다.
              */}
              {phone && (
                <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: "18px 20px" }}>
                  <p style={{ fontSize: 14.5, color: "#475569", lineHeight: 1.8, margin: "0 0 12px 0", wordBreak: "keep-all" }}>
                    사무실 <strong style={{ color: theme.dark }}>{phone}</strong> 번호로 문의주시면
                    <br />
                    더 빠르게 {isSeeking ? "찾아드릴" : "도와드릴"} 수 있습니다.
                  </p>
                  <a
                    href={`tel:${phone}`}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 7,
                      padding: "11px 22px",
                      borderRadius: 8,
                      background: theme.primary,
                      color: "#fff",
                      fontSize: 15,
                      fontWeight: 800,
                      textDecoration: "none",
                    }}
                  >
                    전화 걸기
                  </a>
                </div>
              )}
            </div>
          )}

          {/* ── 1걸음 · 연락처 ── */}
          {step === "lead" && (
            <form onSubmit={handleLead} style={cardStyle}>
              {/* 무엇 때문에 오셨는지 — 기본은 내놓기 */}
              <div style={{ display: showSeeking ? "flex" : "none", gap: 10, marginBottom: 24 }}>
                {(["매물내놔요", "매물구해요"] as IntakeType[]).map((t) => {
                  const on = type === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setType(t)}
                      style={{
                        flex: 1,
                        padding: "13px 10px",
                        borderRadius: 8,
                        border: on ? `2px solid ${theme.primary}` : "1px solid #d7dde3",
                        background: on ? `${theme.primary}0f` : "#fff",
                        color: on ? theme.primary : "#64748b",
                        fontSize: 15,
                        fontWeight: on ? 800 : 600,
                        cursor: "pointer",
                      }}
                    >
                      {t === "매물내놔요" ? "내놓을 물건이 있어요" : "구하는 물건이 있어요"}
                    </button>
                  );
                })}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                <div>
                  <label style={labelStyle}>이름 <span style={{ color: "#ef4444" }}>*</span></label>
                  <input style={inputStyle} value={name} onChange={(e) => setName(e.target.value)} placeholder="성함" />
                </div>

                <div>
                  <label style={labelStyle}>연락처 <span style={{ color: "#ef4444" }}>*</span></label>
                  <input style={inputStyle} value={phoneInput} onChange={(e) => setPhoneInput(formatPhone(e.target.value))} placeholder="010-0000-0000" inputMode="numeric" maxLength={13} />
                </div>

                {/*
                  보이지 않는 칸. 화면에서 빼지 않고 감추기만 해야 한다 —
                  display:none 으로 지우면 알아채는 봇이 있다.
                */}
                <div aria-hidden="true" style={{ position: "absolute", left: -9999, width: 1, height: 1, overflow: "hidden" }}>
                  <label htmlFor="gs-website">홈페이지 주소</label>
                  <input
                    id="gs-website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </div>

                <label style={{ display: "flex", alignItems: "flex-start", gap: 10, fontSize: 14, color: "#475569", lineHeight: 1.6, cursor: "pointer" }}>
                  <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} style={{ width: 18, height: 18, marginTop: 1, flexShrink: 0, accentColor: theme.primary }} />
                  <span>
                    <strong>개인정보 수집 · 이용에 동의합니다.</strong>
                    <br />
                    <span style={{ color: "#94a3b8", fontSize: 13 }}>
                      수집 항목: 이름 · 연락처 · 문의 내용{allowPhoto ? " · 첨부 사진" : ""} · 접속 정보(가림 처리) / 목적: 접수 물건 상담
                      <br />
                      보유: 마지막 상담일로부터 1년 · 이후 연락처는 가림 처리{allowPhoto ? "되고 사진은 삭제됩니다" : "됩니다"}
                    </span>
                  </span>
                </label>

                {errorBox}

                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    width: "100%",
                    padding: "17px",
                    background: submitting ? "#94a3b8" : theme.primary,
                    color: "#fff",
                    border: "none",
                    borderRadius: 8,
                    fontSize: 17,
                    fontWeight: 900,
                    cursor: submitting ? "default" : "pointer",
                    boxShadow: submitting ? "none" : `0 8px 20px ${theme.primary}44`,
                  }}
                >
                  {submitting ? "접수 중…" : "접 수 하 기"}
                </button>
              </div>
            </form>
          )}

          {/* ── 2걸음 · 물건 내용 ── */}
          {step === "detail" && (
            <form onSubmit={handleDetail} style={cardStyle}>
              <div style={{ display: "flex", gap: 12, alignItems: "flex-start", background: `${theme.primary}0d`, border: `1px solid ${theme.primary}33`, borderRadius: 8, padding: "16px 18px", marginBottom: 24 }}>
                <span style={{ fontSize: 20, lineHeight: 1.2 }}>✅</span>
                <p style={{ margin: 0, fontSize: 14.5, color: "#334155", lineHeight: 1.7, wordBreak: "keep-all" }}>
                  <strong style={{ color: theme.dark }}>{name}</strong>님, 접수가 끝났습니다. 확인 후 연락드리겠습니다.
                  <br />
                  {isSeeking
                    ? <>더 자세한 정보를 주시면 <strong>원하시는 물건을 더 빠르게</strong> 찾아드릴 수 있어요.</>
                    : <><strong>상세정보</strong>를 입력해 주시면, 더욱 빠르게 물건을 홍보할 수 있습니다.</>}
                </p>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                {/* 주소 — 직접 치는 것보다 검색해서 고르는 편이 빠르고 정확하다.
                    구하는 쪽에는 번지가 필요 없어 아래에서 시·군·동만 따로 받는다 */}
                {!isSeeking && (
                <div>
                  <label style={labelStyle}>물건 소재지</label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input
                      style={{ ...inputStyle, flex: 1, background: "#f8fafc", cursor: "pointer" }}
                      value={area}
                      readOnly
                      onClick={() => openPostcode(setArea)}
                      placeholder="주소를 검색해 주세요"
                    />
                    <button
                      type="button"
                      onClick={() => openPostcode(setArea)}
                      style={{ flexShrink: 0, padding: "0 18px", borderRadius: 8, border: "none", background: "#16202b", color: "#fff", fontSize: 14.5, fontWeight: 800, cursor: "pointer" }}
                    >
                      주소 검색
                    </button>
                  </div>
                  {area && (
                    <input
                      style={{ ...inputStyle, marginTop: 8 }}
                      value={detailAddr}
                      onChange={(e) => setDetailAddr(e.target.value)}
                      placeholder="상세주소 (동·호수 등)"
                    />
                  )}
                </div>
                )}

                {/* 매물 종류 — 타이핑보다 탭 한 번이 빠르다 */}
                <div>
                  <label style={labelStyle}>매물 종류</label>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {PROPERTY_TYPES.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setPropertyType(propertyType === t ? "" : t)}
                        style={{
                          padding: "10px 16px",
                          borderRadius: 999,
                          border: propertyType === t ? `2px solid ${theme.primary}` : "1px solid #d7dde3",
                          background: propertyType === t ? `${theme.primary}12` : "#fff",
                          color: propertyType === t ? theme.primary : "#64748b",
                          fontSize: 14.5,
                          fontWeight: propertyType === t ? 800 : 600,
                          cursor: "pointer",
                        }}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 거래 구분 — 고르면 아래 금액 칸이 그에 맞게 바뀐다 */}
                <div style={{ display: showBudget ? "block" : "none" }}>
                  <label style={labelStyle}>거래 구분</label>
                  <div style={{ display: "flex", gap: 8 }}>
                    {TRADE_TYPES.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => { setTradeType(tradeType === t ? "" : t); setMonthly(""); }}
                        style={{
                          flex: 1,
                          padding: "12px 10px",
                          borderRadius: 8,
                          border: tradeType === t ? `2px solid ${theme.primary}` : "1px solid #d7dde3",
                          background: tradeType === t ? `${theme.primary}12` : "#fff",
                          color: tradeType === t ? theme.primary : "#64748b",
                          fontSize: 15,
                          fontWeight: tradeType === t ? 800 : 600,
                          cursor: "pointer",
                        }}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                {/*
                  구하는 쪽은 금액대만 고른다. 없는 물건의 값을 만원 단위로 적을 수는 없다.
                  칸 이름은 거래 구분을 따라간다 — 매매면 매매가, 전세면 보증금,
                  월세·단기면 보증금과 월세를 따로 받는다. 내놓는 쪽과 같은 짜임이다.
                */}
                {showBudget && isSeeking && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                    {([
                      {
                        key: "deposit",
                        label: tradeType === "매매" ? "희망 매매가" : tradeType ? "희망 보증금" : "희망 금액대",
                        steps: tradeType === "월세" || tradeType === "단기" ? BUDGET_DEPOSIT : BUDGET_LUMP,
                        min: budgetMin, setMin: setBudgetMin, max: budgetMax, setMax: setBudgetMax,
                      },
                      ...(tradeType === "월세" || tradeType === "단기"
                        ? [{
                            key: "monthly",
                            label: "희망 월세",
                            steps: BUDGET_MONTHLY,
                            min: monthlyMin, setMin: setMonthlyMin, max: monthlyMax, setMax: setMonthlyMax,
                          }]
                        : []),
                    ] as const).map((row, rowIdx) => (
                      <div key={row.key}>
                        <label style={labelStyle}>
                          {row.label}
                          {rowIdx === 0 && (
                            <span style={{ marginLeft: 8, fontSize: 13, fontWeight: 600, color: "#94a3b8" }}>대략적인 금액이면 됩니다</span>
                          )}
                        </label>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                          {([
                            { key: "min", label: "최저", value: row.min, set: row.setMin },
                            { key: "max", label: "최고", value: row.max, set: row.setMax },
                          ] as const).map((f, i) => (
                            <React.Fragment key={f.key}>
                              {i === 1 && <span style={{ color: "#94a3b8", fontWeight: 800 }}>~</span>}
                              <div style={{ flex: "1 1 150px", minWidth: 140 }}>
                                <select
                                  value={f.value}
                                  onChange={(e) => f.set(e.target.value)}
                                  style={{ ...inputStyle, cursor: "pointer" }}
                                >
                                  <option value="">{f.label} 무관</option>
                                  {row.steps.map((b) => (
                                    <option key={b} value={b}>{b}</option>
                                  ))}
                                </select>
                              </div>
                            </React.Fragment>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* 구하는 쪽의 지역 — 번지는 묻지 않는다. 시·군·동이면 충분하다 */}
                {isSeeking && (
                  <div>
                    <label style={labelStyle}>희망 지역<span style={{ marginLeft: 8, fontSize: 13, fontWeight: 600, color: "#94a3b8" }}>찾고 계신 지역이면 됩니다</span></label>
                    <div style={{ display: "flex", gap: 8 }}>
                      <input
                        style={{ ...inputStyle, flex: 1, background: "#f8fafc", cursor: "pointer" }}
                        value={area}
                        readOnly
                        onClick={() => openRegionPostcode(setArea)}
                        placeholder="예: 서울 강남구 논현동"
                      />
                      <button
                        type="button"
                        onClick={() => openRegionPostcode(setArea)}
                        style={{ flexShrink: 0, padding: "0 18px", borderRadius: 8, border: "none", background: "#16202b", color: "#fff", fontSize: 14.5, fontWeight: 800, cursor: "pointer" }}
                      >
                        지역 찾기
                      </button>
                    </div>
                  </div>
                )}

                {/* 금액 — 공실등록과 같은 방식. 거래유형에 따라 칸이 바뀐다 */}
                {showBudget && !isSeeking && (
                  <div>
                    <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                      <div style={{ flex: "1 1 200px", minWidth: 180 }}>
                        <label style={labelStyle}>
                          {tradeType === "매매" ? "매매가" : tradeType ? "보증금" : "금액"}
                          {readMoney(deposit) && (
                            <span style={{ marginLeft: 8, color: theme.primary, fontSize: 13, fontWeight: 800 }}>{readMoney(deposit)}</span>
                          )}
                        </label>
                        <div style={{ position: "relative" }}>
                          <input
                            style={{ ...inputStyle, paddingRight: 54, textAlign: "right", fontWeight: 700 }}
                            value={withComma(deposit)}
                            onChange={(e) => setDeposit(onlyDigits(e.target.value))}
                            placeholder={tradeType === "매매" ? "예: 30000" : "예: 20000"}
                            inputMode="numeric"
                          />
                          <span style={{ position: "absolute", right: 16, top: "50%", transform: "translateY(-50%)", fontSize: 14, fontWeight: 700, color: "#94a3b8" }}>만원</span>
                        </div>
                        <AmountKeypad value={deposit} setter={setDeposit} />
                      </div>

                      {(tradeType === "월세" || tradeType === "단기") && (
                        <div style={{ flex: "1 1 200px", minWidth: 180 }}>
                          <label style={labelStyle}>
                            월세
                            {readMoney(monthly) && (
                              <span style={{ marginLeft: 8, color: theme.primary, fontSize: 13, fontWeight: 800 }}>{readMoney(monthly)}</span>
                            )}
                          </label>
                          <div style={{ position: "relative" }}>
                            <input
                              style={{ ...inputStyle, paddingRight: 54, textAlign: "right", fontWeight: 700 }}
                              value={withComma(monthly)}
                              onChange={(e) => setMonthly(onlyDigits(e.target.value))}
                              placeholder="예: 50"
                              inputMode="numeric"
                            />
                            <span style={{ position: "absolute", right: 16, top: "50%", transform: "translateY(-50%)", fontSize: 14, fontWeight: 700, color: "#94a3b8" }}>만원</span>
                          </div>
                          <AmountKeypad value={monthly} setter={setMonthly} />
                        </div>
                      )}
                    </div>

                    {/* 관리비 — 구하는 쪽에는 묻지 않는다. 관리비를 정해두고 구하는 손님은 없다 */}
                    {!isSeeking && (
                    <div style={{ marginTop: 18 }}>
                      <label style={labelStyle}>
                        관리비
                        {readMoney(maintenance) && (
                          <span style={{ marginLeft: 8, color: theme.primary, fontSize: 13, fontWeight: 800 }}>{readMoney(maintenance)}</span>
                        )}
                      </label>
                      <div style={{ position: "relative", maxWidth: 260 }}>
                        <input
                          style={{ ...inputStyle, paddingRight: 54, textAlign: "right", fontWeight: 700 }}
                          value={withComma(maintenance)}
                          onChange={(e) => setMaintenance(onlyDigits(e.target.value))}
                          placeholder="예: 10"
                          inputMode="numeric"
                        />
                        <span style={{ position: "absolute", right: 16, top: "50%", transform: "translateY(-50%)", fontSize: 14, fontWeight: 700, color: "#94a3b8" }}>만원</span>
                      </div>
                    </div>
                    )}
                  </div>
                )}

                {/* 구하는 쪽에는 묻지 않는다. 아직 없는 물건의 방/욕실 수를 적을 수는 없다 */}
                {!isSeeking && (
                <div>
                  <label style={labelStyle}>방 / 욕실</label>
                  <div style={{ display: "flex", gap: 12 }}>
                    {([
                      { key: "rooms", label: "방", value: rooms, set: setRooms },
                      { key: "baths", label: "욕실", value: baths, set: setBaths },
                    ] as const).map((f) => (
                      <div key={f.key} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "space-between", border: "1px solid #d7dde3", borderRadius: 8, padding: "8px 10px" }}>
                        <span style={{ fontSize: 14.5, fontWeight: 700, color: "#64748b" }}>{f.label}</span>
                        <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <button
                            type="button"
                            aria-label={f.label + " 줄이기"}
                            onClick={() => f.set(String(Math.max(0, Number(f.value || 0) - 1)))}
                            style={{ width: 30, height: 30, borderRadius: 6, border: "1px solid #d7dde3", background: "#fff", color: "#475569", fontSize: 17, fontWeight: 800, cursor: "pointer", lineHeight: 1 }}
                          >
                            −
                          </button>
                          <span style={{ minWidth: 22, textAlign: "center", fontSize: 16, fontWeight: 800, color: f.value ? "#1e293b" : "#cbd5e1" }}>
                            {f.value || 0}
                          </span>
                          <button
                            type="button"
                            aria-label={f.label + " 늘리기"}
                            onClick={() => f.set(String(Math.min(20, Number(f.value || 0) + 1)))}
                            style={{ width: 30, height: 30, borderRadius: 6, border: "1px solid #d7dde3", background: "#fff", color: "#475569", fontSize: 17, fontWeight: 800, cursor: "pointer", lineHeight: 1 }}
                          >
                            +
                          </button>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                )}

                {/* 구하는 쪽에는 묻지 않는다. 아직 없는 물건의 면적을 적을 수는 없다 */}
                {!isSeeking && (
                <div>
                  <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                    {([
                      { key: "sp", label: "공급면적", py: supplyPy, setPy: setSupplyPy, m2: supplyM2, setM2: setSupplyM2, phPy: "예: 25.4", phM2: "예: 84" },
                      { key: "ex", label: "전용면적", py: exclusivePy, setPy: setExclusivePy, m2: exclusiveM2, setM2: setExclusiveM2, phPy: "예: 18.8", phM2: "예: 59" },
                    ] as const).map((f) => (
                      <div key={f.key} style={{ flex: "1 1 220px", minWidth: 200 }}>
                        <label style={labelStyle}>{f.label}</label>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <input
                            style={{ ...inputStyle, flex: 1, textAlign: "right", fontWeight: 700 }}
                            value={f.py}
                            onChange={(e) => {
                              const v = e.target.value.replace(/[^0-9.]/g, "").slice(0, 7);
                              f.setPy(v);
                              f.setM2(v ? (Number(v) * 3.3058).toFixed(1) : "");
                            }}
                            placeholder={f.phPy}
                            inputMode="decimal"
                          />
                          <span style={{ color: "#94a3b8", fontSize: 13.5, fontWeight: 700, flexShrink: 0 }}>평</span>
                          <span style={{ color: "#cbd5e1", fontSize: 13.5, flexShrink: 0 }}>=</span>
                          <input
                            style={{ ...inputStyle, flex: 1, textAlign: "right", fontWeight: 700 }}
                            value={f.m2}
                            onChange={(e) => {
                              const v = e.target.value.replace(/[^0-9.]/g, "").slice(0, 7);
                              f.setM2(v);
                              f.setPy(v ? (Number(v) / 3.3058).toFixed(1) : "");
                            }}
                            placeholder={f.phM2}
                            inputMode="decimal"
                          />
                          <span style={{ color: "#94a3b8", fontSize: 13.5, fontWeight: 700, flexShrink: 0 }}>m²</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                )}

                {/* 구하는 쪽에는 묻지 않는다. 아직 없는 물건의 층수을 적을 수는 없다 */}
                {!isSeeking && (
                <div>
                  <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                    <div style={{ flex: "1 1 160px", minWidth: 140 }}>
                      <label style={labelStyle}>해당층</label>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <input
                          style={{ ...inputStyle, flex: 1, fontWeight: 700 }}
                          value={floor}
                          onChange={(e) => setFloor(e.target.value.slice(0, 10))}
                          placeholder="예: 3, 저층, 고층"
                        />
                        <span style={{ color: "#94a3b8", fontSize: 13.5, fontWeight: 700, flexShrink: 0 }}>층</span>
                      </div>
                    </div>
                    <div style={{ flex: "1 1 160px", minWidth: 140 }}>
                      <label style={labelStyle}>전체층</label>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <input
                          style={{ ...inputStyle, flex: 1, textAlign: "right", fontWeight: 700 }}
                          value={totalFloor}
                          onChange={(e) => setTotalFloor(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))}
                          placeholder="예: 5"
                          inputMode="numeric"
                        />
                        <span style={{ color: "#94a3b8", fontSize: 13.5, fontWeight: 700, flexShrink: 0 }}>층</span>
                      </div>
                    </div>
                  </div>
                </div>
                )}

                {/* 입주 시점 — 내놓는 쪽은 '가능일', 구하는 쪽은 '희망일' */}
                <div>
                  <label style={labelStyle}>{isSeeking ? "입주 희망일" : "입주 가능일"}</label>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {(isSeeking ? MOVE_IN_SEEKING : MOVE_IN_LISTING).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setMoveInDate(moveInDate === t ? "" : t)}
                        style={{
                          flex: 1,
                          minWidth: 78,
                          padding: "12px 10px",
                          borderRadius: 8,
                          border: moveInDate === t ? `2px solid ${theme.primary}` : "1px solid #d7dde3",
                          background: moveInDate === t ? `${theme.primary}12` : "#fff",
                          color: moveInDate === t ? theme.primary : "#64748b",
                          fontSize: 14.5,
                          fontWeight: moveInDate === t ? 800 : 600,
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                {!isSeeking && showPhotos && (
                  <div>
                    <label style={labelStyle}>
                      사진 <span style={{ color: "#94a3b8", fontWeight: 600 }}>(선택 · 최대 {MAX_PHOTOS}장)</span>
                    </label>
                    <p style={{ fontSize: 13, color: "#94a3b8", margin: "0 0 10px 0" }}>지금 없으셔도 됩니다. 나중에 보내 주셔도 돼요.</p>

                    {previews.length > 0 && (
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
                        {previews.map((src, i) => (
                          <div key={src} style={{ position: "relative", width: 72, height: 72 }}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 6, border: "1px solid #e2e8f0" }} />
                            <button
                              type="button"
                              onClick={() => removePhoto(i)}
                              aria-label="사진 빼기"
                              style={{ position: "absolute", top: -6, right: -6, width: 22, height: 22, borderRadius: "50%", border: "none", background: "#0f172a", color: "#fff", fontSize: 13, lineHeight: "22px", cursor: "pointer", padding: 0 }}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {files.length < MAX_PHOTOS && (
                      <label
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          height: 56,
                          border: "1px dashed #cbd5e1",
                          borderRadius: 8,
                          fontSize: 14.5,
                          fontWeight: 700,
                          color: "#64748b",
                          cursor: "pointer",
                          background: "#fafbfc",
                        }}
                      >
                        + 사진 추가
                        <input type="file" accept="image/*" multiple hidden onChange={handlePhotos} />
                      </label>
                    )}
                  </div>
                )}

                <div style={{ display: showNotes ? "block" : "none" }}>
                  <label style={labelStyle}>{isSeeking ? "기타 요청사항" : "남기실 말씀"}{isSeeking && <span style={{ marginLeft: 8, fontSize: 13, fontWeight: 600, color: "#94a3b8" }}>층·면적 등 원하시는 조건</span>}</label>
                  <textarea
                    style={{ ...inputStyle, minHeight: 92, resize: "vertical", fontFamily: "inherit" }}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="세부정보를 적어주세요"
                  />
                </div>

                {errorBox}

                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    width: "100%",
                    padding: "17px",
                    background: submitting ? "#94a3b8" : theme.primary,
                    color: "#fff",
                    border: "none",
                    borderRadius: 8,
                    fontSize: 17,
                    fontWeight: 900,
                    cursor: submitting ? "default" : "pointer",
                    boxShadow: submitting ? "none" : `0 8px 20px ${theme.primary}44`,
                  }}
                >
                  {submitting ? "보내는 중…" : "등록완료"}
                </button>

                <button
                  type="button"
                  onClick={() => setStep("done")}
                  style={{ width: "100%", padding: "14px", background: "transparent", color: "#8b95a1", border: "none", fontSize: 14.5, fontWeight: 700, cursor: "pointer" }}
                >
                  나중에 할게요
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
      </div>

      {/* 오른쪽 — 진행 순서 (PC만) */}
      {whyShow && !modal && <div className="gs-ik-why">
        {/* 네트워크 강조 (2026-12-01 사장님: "네트워크로 중개합니다, 네트워크가 강조되면 좋을 것 같아") */}
        <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: "3px", color: theme.primary, marginBottom: 10 }}>NETWORK</div>
        <h3 style={{ margin: "0 0 14px", fontSize: 32, fontWeight: 800, color: "#111827", letterSpacing: "-1px", wordBreak: "keep-all" }}>
          {whyTitle || <><span style={{ color: theme.primary }}>공실네트워크</span>로 함께 중개합니다</>}
        </h3>
        <p style={{ margin: "0 0 36px", fontSize: 16, lineHeight: 1.7, color: "#4b5563", wordBreak: "keep-all", maxWidth: 470 }}>
          {whyDesc}
        </p>
        {whyList.map((x0) => ({ ...x0, i: WHY_ICONS[x0.icon] || WHY_ICONS[3], hl: x0.icon === 2 })).map((x, n) => (
          <div key={n} style={{ display: "flex", gap: 22, marginBottom: 30, maxWidth: 480 }}>
            <div style={{ position: "relative", width: 64, height: 64, flexShrink: 0 }}>
              <div style={{ position: "absolute", left: 8, top: 8, width: 64, height: 64, borderRadius: 4, background: `${theme.primary}1f` }} />
              <div style={{ position: "absolute", inset: 0, borderRadius: 4, border: `1.5px solid ${theme.primary}`, background: x.hl ? theme.primary : "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={x.hl ? "#fff" : theme.primary} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={x.i} /></svg>
              </div>
            </div>
            <div>
              <div style={{ fontSize: 21, fontWeight: 800, color: x.hl ? theme.primary : "#111827", letterSpacing: "-0.5px" }}>{x.t}</div>
              <div style={{ marginTop: 8, fontSize: 15.5, lineHeight: 1.65, color: "#6b7280", wordBreak: "keep-all" }}>{x.d}</div>
            </div>
          </div>
        ))}
        {phone && (
          <a href={`tel:${phone}`} style={{ marginTop: 6, fontSize: 15, color: "#4b5563", textDecoration: "none" }}>
            {String(cfg?.intake_why_call || "").trim() || INTAKE_WHY_DEFAULT.call} <b style={{ marginLeft: 6, fontSize: 22, color: theme.primary, letterSpacing: "-0.3px" }}>{phone}</b>
          </a>
        )}
      </div>}
    </section>
  );
}
