"use client";

import React, { useState, useEffect } from "react";
import { AdminTheme } from "../types";
import { getCustomerLogs, addCustomerLog, updateCustomerStatus, getRelatedCustomers, getCustomerDetail, sendSmsToCustomer, sendKakaoToCustomer } from "@/app/actions/customer";
import { getVacancyFlyers } from "@/app/actions/vacancy";
import { Ico, ICON, NAVY } from "@/components/admin/studioLight";

// 고객 상세 — 기사관리·대본 작성과 같은 차분한 톤(남색 하나 · 회색 글씨 · 선 아이콘) (2026-12-17)
const I_MEMO = ICON.pen;
const I_SMS = "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z";
const I_TALK = "M12 4C7 4 3 7.1 3 11c0 2.4 1.6 4.6 4 5.9L6 21l4.2-2.6c.6.1 1.2.1 1.8.1 5 0 9-3.1 9-7s-4-7-9-7z";
const I_LIST = "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01";
const I_BACK = "M19 12H5M12 19l-7-7 7-7";
/** 이력 글 앞의 그림 글자([💬 …], [🟡 …], [🖥️ …])는 화면에서만 뺀다 — 저장된 글은 그대로 */
const plainLog = (t: string) => String(t || "").replace(/^\[\s*(?:💬|🟡|🖥️|🖥|📋|📝)\uFE0F?\s*/u, "[");

interface CustomerDetailPanelProps {
  theme: AdminTheme;
  customerId: string;
  customer?: any;
  onClose: () => void;
}

export default function CustomerDetailPanel({ theme, customerId, customer, onClose }: CustomerDetailPanelProps) {
  const { bg, cardBg, textPrimary, textSecondary, darkMode, border } = theme;
  const ACC = darkMode ? "#60a5fa" : NAVY;
  const tabBtn = (on: boolean): React.CSSProperties => ({ flex: 1, height: 34, borderRadius: 6, fontSize: 13, fontWeight: on ? 700 : 500, cursor: "pointer", border: `1px solid ${on ? ACC : border}`, background: on ? ACC : (darkMode ? "#2c2d31" : "#fff"), color: on ? "#fff" : textSecondary, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, transition: "all 0.15s" });
  const priBtn = (off: boolean): React.CSSProperties => ({ padding: "8px 16px", background: ACC, color: "#fff", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: off ? "not-allowed" : "pointer", opacity: off ? 0.5 : 1 });
  const label: React.CSSProperties = { color: textSecondary, fontWeight: 500 };
  const value: React.CSSProperties = { color: textPrimary, fontWeight: 500 };
  
  const [localCustomer, setLocalCustomer] = useState<any>(customer || null);
  const [customerLoading, setCustomerLoading] = useState(!customer);
  
  // API로 연동할 데이터
  const [memos, setMemos] = useState<any[]>([]);
  const [newMemo, setNewMemo] = useState("");
  const [activeRightTab, setActiveRightTab] = useState<"memo" | "sms" | "kakao">("memo");
  const [smsContent, setSmsContent] = useState("");
  const [isSendingSms, setIsSendingSms] = useState(false);
  const [kakaoContent, setKakaoContent] = useState("");
  const [isSendingKakao, setIsSendingKakao] = useState(false);
  const [loading, setLoading] = useState(true);
  const [flyers, setFlyers] = useState<any[]>([]);
  const [selectedFlyer, setSelectedFlyer] = useState<any>(null);
  const [relatedCustomers, setRelatedCustomers] = useState<any[]>([]);

  const loadCustomer = async () => {
    if (!customer || String(customer.id) !== String(customerId)) {
      setCustomerLoading(true);
      const res = await getCustomerDetail(customerId);
      if (res.success && res.data) {
        setLocalCustomer(res.data);
      }
      setCustomerLoading(false);
    } else {
      setLocalCustomer(customer);
      setCustomerLoading(false);
    }
  };

  const fetchLogs = async () => {
    setLoading(true);
    const res = await getCustomerLogs(customerId);
    if (res.success && res.data) {
      setMemos(res.data);
    }
    setLoading(false);
  };

  const fetchFlyers = async () => {
    const res = await getVacancyFlyers();
    if (res.success && res.data) {
      setFlyers(res.data);
      if (res.data.length > 0) {
        setSelectedFlyer(res.data[0]);
      }
    }
  };

  const fetchRelatedCustomers = async () => {
    if (!localCustomer?.phone) return;
    const res = await getRelatedCustomers(localCustomer.phone, customerId);
    if (res.success && res.data) {
      setRelatedCustomers(res.data);
    }
  };

  useEffect(() => {
    loadCustomer();
  }, [customerId, customer]);

  useEffect(() => {
    if (localCustomer) {
      fetchLogs();
      fetchFlyers();
      fetchRelatedCustomers();
    }
  }, [customerId, localCustomer]);

  const handleAddMemo = async () => {
    if (!newMemo.trim()) return;
    
    // UI에 먼저 반영
    const tempMemo = {
      id: Date.now().toString(),
      type: "memo",
      content: newMemo,
      created_at: new Date().toISOString()
    };
    setMemos([...memos, tempMemo]);
    setNewMemo("");
    
    // DB 저장
    await addCustomerLog(customerId, "memo", newMemo);
    fetchLogs(); // 재조회
  };

  const handleSendSms = async () => {
    if (!smsContent.trim()) return;
    setIsSendingSms(true);
    try {
      const res = await sendSmsToCustomer(customerId, smsContent);
      if (res.success) {
        alert("💬 문자가 정상적으로 발송되었습니다.");
        setSmsContent("");
        fetchLogs();
      } else {
        alert("⚠️ 문자 발송 실패: " + res.message);
      }
    } catch (err: any) {
      alert("⚠️ 오류 발생: " + err.message);
    } finally {
      setIsSendingSms(false);
    }
  };

  const handleSendKakao = async () => {
    if (!kakaoContent.trim()) return;
    setIsSendingKakao(true);
    try {
      // 1. 클립보드 복사
      await navigator.clipboard.writeText(kakaoContent);
      
      // 2. DB 이력 저장 (카카오톡 공유 타입)
      await addCustomerLog(customerId, "kakao", `[🟡 카톡 공유]\n${kakaoContent}`);
      
      // 3. PC/모바일 카카오톡 앱 실행
      window.location.href = "kakaotalk://";
      
      alert("📋 문구가 클립보드에 복사되었으며 카카오톡이 열립니다!\n채팅창에 붙여넣기(Ctrl+V)하여 전송하세요.");
      setKakaoContent("");
      fetchLogs();
    } catch (err: any) {
      alert("⚠️ 오류 발생: " + err.message);
    } finally {
      setIsSendingKakao(false);
    }
  };

  const handleStatusChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    if (!localCustomer) return;
    const newStatus = e.target.value;
    
    // DB 업데이트
    await updateCustomerStatus(customerId, newStatus);
    await addCustomerLog(customerId, "system", `상태를 [${localCustomer.status}]에서 [${newStatus}](으)로 변경함.`);
    setLocalCustomer((prev: any) => ({ ...prev, status: newStatus }));
    fetchLogs();
  };

  if (customerLoading) {
    return (
      <div style={{ flex: 1, padding: 40, textAlign: "center", color: textSecondary, background: bg, fontSize: 14 }}>
        문의 상세 정보를 불러오는 중입니다...
      </div>
    );
  }

  if (!localCustomer) {
    return (
      <div style={{ flex: 1, padding: 40, textAlign: "center", color: textSecondary, background: bg, fontSize: 14 }}>
        문의 정보를 찾을 수 없습니다.
      </div>
    );
  }

  // 1. 거래 구분 및 금액 파싱
  const budgetStr = localCustomer.budget || "";
  let transactionType = "정보 없음";
  let priceText = budgetStr;
  
  if (budgetStr.startsWith("[")) {
    const match = budgetStr.match(/^\[(.*?)\]\s*(.*)$/);
    if (match) {
      transactionType = match[1]; // "매매", "월세", "전세" 등
      priceText = match[2]; // "매매 21억 (관비 10)"
    }
  }

  // 1-2. 매물 구분, 희망 지역, 입주 조건 파싱
  let propertyType = "아파트";
  let areaText = localCustomer.area || "지역 미정";
  let moveInCondition = "즉시 입주 / 협의 가능";
  if (localCustomer.area && localCustomer.area.includes(" / ")) {
    const parts = localCustomer.area.split(" / ");
    propertyType = parts[0];
    areaText = parts[1] || "지역 미정";
    if (parts[2]) {
      moveInCondition = parts[2];
    }
  }

  // 2. 접수일 포맷팅
  const dt = new Date(localCustomer.created_at);
  const dateStr = dt.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" }) + ' ' + dt.toLocaleTimeString("ko-KR", { timeZone: "Asia/Seoul", hour: '2-digit', minute: '2-digit' });

  // 3. 상담 메모 파싱 (전체 메모를 역순으로 렌더링)
  const allNotes = memos.filter(memo => memo.type !== "system").reverse();

  const getByteLength = (str: string) => {
    let b = 0;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      b += c >> 7 ? 2 : 1;
    }
    return b;
  };
  const smsByteCount = getByteLength(smsContent);
  const isSmsLms = smsByteCount > 90;

  const templates = [
    {
      name: "접수안내",
      text: `안녕하세요, ${localCustomer.name} 고객님. 공실뉴스입니다. 신청해주신 [${propertyType}] ${areaText} ${localCustomer.type || "매물"} 문의 건에 대해 상담 준비가 완료되어 연락 드립니다.`
    },
    {
      name: "추천매물",
      text: `안녕하세요, ${localCustomer.name} 고객님. 찾으시는 조건(${areaText} ${priceText})에 맞는 추천 매물 리스트를 안내해 드립니다.\n\n[매물 링크: ]`
    },
    {
      name: "방문일정",
      text: `안녕하세요, ${localCustomer.name} 고객님. 예약하신 미팅 일정 안내입니다.\n• 일시: \n• 장소: [사무실 주소]`
    }
  ];

  const kakaoTemplates = [
    {
      name: "접수안내 (카톡)",
      text: `안녕하세요, ${localCustomer.name} 고객님. 공실뉴스입니다. 신청해주신 [${propertyType}] ${areaText} ${localCustomer.type || "매물"} 문의 건에 대해 상담 준비가 완료되어 연락 드립니다.`
    },
    {
      name: "추천매물 (카톡)",
      text: `안녕하세요, ${localCustomer.name} 고객님. 찾으시는 조건(${areaText} ${priceText})에 맞는 추천 매물 리스트를 안내해 드립니다.\n\n[매물 링크: ]`
    },
    {
      name: "방문일정 (카톡)",
      text: `안녕하세요, ${localCustomer.name} 고객님. 예약하신 미팅 일정 안내입니다.\n• 일시: \n• 장소: [사무실 주소]`
    }
  ];

  return (
    <div style={{
      display: "flex", gap: "24px", padding: "20px 28px", background: bg, minHeight: "100%", width: "100%", overflowY: "auto"
    }}>
      {/* 좌측 상세 정보 영역 */}
      <div style={{ flex: 1.5, display: "flex", flexDirection: "column", gap: "20px", minWidth: 0 }}>
        
        {/* 상단 컨트롤 바 */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: cardBg, padding: "16px 24px", borderRadius: 12, border: `1px solid ${border}`, boxShadow: "0 2px 8px rgba(0,0,0,0.02)" }}>
          <button onClick={onClose} style={{ display: "flex", alignItems: "center", gap: 6, background: darkMode ? "#2c2d31" : "#fff", border: `1px solid ${border}`, borderRadius: 6, padding: "8px 16px", fontSize: 13, fontWeight: 600, color: textPrimary, cursor: "pointer" }}>
            <Ico size={14} d={I_BACK} />문의 목록
          </button>
          
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: 13, fontWeight: 500, color: textSecondary }}>진행상태</span>
            <select value={localCustomer.status} onChange={handleStatusChange}
              style={{
                height: 36, padding: "0 12px", border: `1px solid ${border}`, borderRadius: 6, 
                fontSize: 13, fontWeight: 600,
                color: textPrimary,
                background: darkMode ? "#1f2023" : "#fff", outline: "none"
            }}>
              <option value="신규">신규접수</option>
              <option value="진행중">진행중</option>
              <option value="계약완료">계약 완료</option>
              <option value="보류/종료">보류 및 종료</option>
            </select>
          </div>
        </div>

        {/* 메인 상세 정보 카드 */}
        <div style={{ background: cardBg, borderRadius: 12, border: `1px solid ${border}`, padding: "28px", boxShadow: "0 2px 8px rgba(0,0,0,0.02)" }}>
          {/* 고객 기본 정보 */}
          <div style={{ borderBottom: `1px solid ${border}`, paddingBottom: "20px", marginBottom: "20px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: textPrimary }}>{localCustomer.name}</h2>
              <span style={{ fontSize: 12, fontWeight: 500, padding: "3px 10px", borderRadius: 30, background: darkMode ? "#2c2d31" : "#f3f4f6", color: textSecondary, border: `1px solid ${border}` }}>
                {localCustomer.source || "유입 정보 없음"}
              </span>
              {localCustomer.user_id && (
                <span style={{ fontSize: 12, fontWeight: 700, padding: "3px 10px", background: "transparent", color: ACC, border: `1px solid ${ACC}`, borderRadius: 30 }}>
                  가입회원
                </span>
              )}
            </div>
            
            <div style={{ fontSize: 17, color: textPrimary, fontWeight: 500, letterSpacing: "-0.2px" }}>{localCustomer.phone}</div>
            
            {localCustomer.user_id && (
              <div style={{ marginTop: 12, fontSize: 12, color: textSecondary, background: darkMode ? "#1f2023" : "#f8fafc", padding: "8px 12px", borderRadius: 6, border: `1px solid ${border}`, display: "inline-block" }}>
                웹사이트 계정: <span style={{ fontWeight: 500, color: textPrimary }}>{localCustomer.account_email}</span>
              </div>
            )}
          </div>

          {/* 상세 요약 그리드 */}
          <div style={{ display: "grid", gridTemplateColumns: "130px 1fr", gap: "18px 16px", fontSize: 14 }}>
            <div style={label}>의뢰 구분</div>
            <div style={value}>
              {localCustomer.type}
            </div>
            
            <div style={label}>매물 구분</div>
            <div style={value}>{propertyType}</div>

            <div style={label}>희망 지역</div>
            <div style={value}>{areaText}</div>
            
            <div style={label}>거래 구분</div>
            <div style={value}>{transactionType}</div>
            
            <div style={label}>금액 / 예산</div>
            <div style={value}>{priceText}</div>
            
            <div style={label}>입주 조건</div>
            <div style={value}>{moveInCondition}</div>
            
            <div style={label}>접수일시</div>
            <div style={value}>{dateStr}</div>
          </div>

          {/* 물건접수홈페이지에서 첨부한 사진. 클릭하면 원본이 새 탭에서 열린다. */}
          {Array.isArray(localCustomer.photo_urls) && localCustomer.photo_urls.length > 0 && (
            <div style={{ marginTop: 24, paddingTop: 20, borderTop: `1px solid ${border}` }}>
              <div style={{ fontSize: 14, color: textSecondary, fontWeight: 500, marginBottom: 12 }}>
                접수 사진 <span style={{ color: textPrimary, fontWeight: 600 }}>{localCustomer.photo_urls.length}장</span>
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                {localCustomer.photo_urls.map((url: string, i: number) => (
                  <a
                    key={url + i}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="원본 보기"
                    style={{ display: "block", width: 116, height: 116, borderRadius: 10, overflow: "hidden", border: `1px solid ${border}`, background: darkMode ? "#1f2023" : "#f8fafc" }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt={`접수 사진 ${i + 1}`} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

      </div>

      {/* 우측 상담 기록(상담 메모) 영역 */}
      <div style={{ width: 400, display: "flex", flexDirection: "column", gap: "20px", flexShrink: 0 }}>
        
        {/* 메모 입력 및 내역 카드 */}
        <div style={{ background: cardBg, borderRadius: 12, border: `1px solid ${border}`, padding: "24px", boxShadow: "0 2px 8px rgba(0,0,0,0.02)", display: "flex", flexDirection: "column", height: "calc(100vh - 120px)" }}>
          {/* 탭 헤더 */}
          <div style={{ display: "flex", gap: "6px", borderBottom: `1px solid ${border}`, paddingBottom: "12px", marginBottom: "16px" }}>
            <button 
              onClick={() => setActiveRightTab("memo")} style={tabBtn(activeRightTab === "memo")}>
              <Ico size={14} d={I_MEMO} />메모
            </button>
            <button 
              onClick={() => setActiveRightTab("sms")} style={tabBtn(activeRightTab === "sms")}>
              <Ico size={14} d={I_SMS} />문자
            </button>
            <button 
              onClick={() => setActiveRightTab("kakao")} style={tabBtn(activeRightTab === "kakao")}>
              <Ico size={14} d={I_TALK} />카톡
            </button>
          </div>
          
          {activeRightTab === "memo" && (
            /* 메모 입력창 */
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 20, padding: "16px", background: darkMode ? "#2c2d31" : "#f8fafc", borderRadius: 12, border: `1px solid ${border}` }}>
              <textarea 
                value={newMemo} onChange={(e) => setNewMemo(e.target.value)}
                placeholder="상담 내용, 특이사항, 다음 약속일정 등을 기록해 보세요."
                style={{ width: "100%", height: 80, padding: 0, border: "none", background: "transparent", color: textPrimary, outline: "none", resize: "none", fontFamily: "inherit", fontSize: 14 }}
              />
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button onClick={handleAddMemo} disabled={!newMemo.trim()} style={priBtn(!newMemo.trim())}>
                  기록 등록
                </button>
              </div>
            </div>
          )}

          {activeRightTab === "sms" && (
            /* 문자 발송창 */
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 20, padding: "16px", background: darkMode ? "#2c2d31" : "#f8fafc", borderRadius: 12, border: `1px solid ${border}` }}>
              {/* 상용구 선택 목록 */}
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "4px" }}>
                {templates.map(t => (
                  <button 
                    key={t.name}
                    onClick={() => setSmsContent(t.text)}
                    style={{
                      padding: "4px 10px", borderRadius: "20px", fontSize: "12px", fontWeight: 500, cursor: "pointer",
                      border: `1px solid ${border}`,
                      background: darkMode ? "#1f2023" : "#fff",
                      color: textSecondary,
                      transition: "all 0.15s"
                    }}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
              <textarea 
                value={smsContent} onChange={(e) => setSmsContent(e.target.value)}
                placeholder="발송할 문자 메시지 내용을 입력하세요."
                style={{ width: "100%", height: 80, padding: 0, border: "none", background: "transparent", color: textPrimary, outline: "none", resize: "none", fontFamily: "inherit", fontSize: 14 }}
              />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "12px", color: textSecondary, fontWeight: 500 }}>
                  {smsByteCount} Byte ({isSmsLms ? "LMS 장문" : "SMS 단문"})
                </span>
                <button 
                  onClick={handleSendSms}
                  disabled={isSendingSms || !smsContent.trim()}
                  style={priBtn(isSendingSms || !smsContent.trim())}
                >
                  {isSendingSms ? "발송 중..." : "문자 발송"}
                </button>
              </div>
            </div>
          )}

          {activeRightTab === "kakao" && (
            /* 카카오톡 발송창 */
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 20, padding: "16px", background: darkMode ? "#2c2d31" : "#f8fafc", borderRadius: 12, border: `1px solid ${border}` }}>
              {/* 상용구 선택 목록 */}
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "4px" }}>
                {kakaoTemplates.map(t => (
                  <button 
                    key={t.name}
                    onClick={() => setKakaoContent(t.text)}
                    style={{
                      padding: "4px 10px", borderRadius: "20px", fontSize: "12px", fontWeight: 500, cursor: "pointer",
                      border: `1px solid ${border}`,
                      background: darkMode ? "#1f2023" : "#fff",
                      color: textSecondary,
                      transition: "all 0.15s"
                    }}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
              <textarea 
                value={kakaoContent} onChange={(e) => setKakaoContent(e.target.value)}
                placeholder="발송할 알림톡 메시지 내용을 입력하세요."
                style={{ width: "100%", height: 80, padding: 0, border: "none", background: "transparent", color: textPrimary, outline: "none", resize: "none", fontFamily: "inherit", fontSize: 14 }}
              />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "12px", color: textSecondary, fontWeight: 500 }}>
                  카카오 알림톡
                </span>
                <button 
                  onClick={handleSendKakao}
                  disabled={isSendingKakao || !kakaoContent.trim()}
                  style={priBtn(isSendingKakao || !kakaoContent.trim())}
                >
                  {isSendingKakao ? "발송 중..." : "카톡 발송"}
                </button>
              </div>
            </div>
          )}

          <h3 style={{ margin: "0 0 12px 0", fontSize: 14, fontWeight: 700, color: textPrimary, borderTop: `1px solid ${border}`, paddingTop: "16px", display: "flex", alignItems: "center", gap: 6 }}><span style={{ color: textSecondary, display: "inline-flex" }}><Ico size={15} d={I_LIST} /></span>상담 이력</h3>
          
          {/* 상담 이력 리스트 */}
          <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 12, paddingRight: 4 }}>
            {allNotes.length === 0 ? (
              <div style={{ fontSize: 14, color: textSecondary, textAlign: "center", padding: "40px 0" }}>
                등록된 상담 기록이 없습니다.
              </div>
            ) : (
              allNotes.map(memo => {
                const dt = new Date(memo.created_at);
                const dateStr = dt.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" }) + ' ' + dt.toLocaleTimeString("ko-KR", { timeZone: "Asia/Seoul", hour: '2-digit', minute: '2-digit' });
                const isSmsLog = memo.content?.startsWith("[💬");
                const isKakaoLog = memo.content?.startsWith("[🟡");
                
                const kind = isSmsLog ? { d: I_SMS, t: "문자" } : isKakaoLog ? { d: I_TALK, t: "카톡" } : null;

                return (
                  <div key={memo.id} style={{ 
                    padding: "16px", 
                    background: darkMode ? "#2c2d31" : "#fff", 
                    borderRadius: 10, 
                    border: `1px solid ${border}`,
                    display: "flex",
                    flexDirection: "column",
                    gap: 6
                  }}>
                    <div style={{ fontSize: 12, color: textSecondary, fontWeight: 400, display: "flex", alignItems: "center", gap: 6 }}>
                      {kind && <span style={{ display: "inline-flex", alignItems: "center", gap: 3, color: textSecondary }}><Ico size={12} d={kind.d} />{kind.t}</span>}
                      {kind && <span>·</span>}{dateStr}
                    </div>
                    <div style={{ fontSize: 14, color: textPrimary, fontWeight: 400, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
                      {plainLog(memo.content)}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
