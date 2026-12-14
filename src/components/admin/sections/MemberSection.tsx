"use client";

import { useStudioLight, StudioListCss, C_GREEN, C_RED, C_AMBER, C_GRAY } from "@/components/admin/studioLight";
import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AdminSectionProps } from "./types";
import MemberRegisterForm from "@/components/admin/MemberRegisterForm";
import RealtyMenuDefaultSettings from "./RealtyMenuDefaultSettings";
import ThemeTileDefaultSettings from "./ThemeTileDefaultSettings";
import { adminGetMembers, adminSoftDeleteMember, adminRestoreMember, adminHardDeleteMember, adminApproveRealtorApplication, adminRejectRealtorApplication, adminApproveBusinessApplication, adminRejectBusinessApplication, adminGetLimitPolicies, adminUpdateLimitPolicies, adminToggleMemberHomepage } from "@/app/admin/actions";
import { isStudioMember } from "@/utils/permissionCheck";

interface MemberSectionProps extends AdminSectionProps {
  activeSubmenu: string;
  onSubmenuChange?: (submenu: string) => void;
  initialData?: any[];
}

export default function MemberSection({ theme, activeSubmenu, onSubmenuChange, initialData }: MemberSectionProps) {
  const { bg, cardBg, textPrimary, textSecondary, darkMode, border } = theme;
  const st = useStudioLight(darkMode); // 곤색 디자인 (2026-11-03 사장님)
  const [dbMembers, setDbMembers] = useState<any[]>(initialData || []);
  const [checkedMemberIds, setCheckedMemberIds] = useState<string[]>([]);
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("editId");

  const showMemberRegister = !!editId;
  const selectedMemberId = editId && editId !== "new" ? editId : null;

  const [searchMemberId, setSearchMemberId] = useState("");
  const [rejectModalFor, setRejectModalFor] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("사업자등록증이 불분명합니다");

  const [searchRole, setSearchRole] = useState("전체");
  const [searchKeyword, setSearchKeyword] = useState("");
  const [activeFilters, setActiveFilters] = useState({ memberId: "", role: "전체", keyword: "" });

  /**
   * 목록에서 홈페이지를 바로 열고 닫는다.
   *
   * 화면을 먼저 바꾸고 서버에 보낸다. 실패하면 되돌린다 — 화면만 바뀌어
   * 있으면 켰다고 착각한 채 넘어간다.
   */
  const toggleHomepage = async (member: any) => {
    const next = !member.can_homepage;
    setDbMembers((prev: any[]) => prev.map((x) => (x.id === member.id ? { ...x, can_homepage: next } : x)));
    const res = await adminToggleMemberHomepage(member.id, next);
    if (!res.success) {
      setDbMembers((prev: any[]) => prev.map((x) => (x.id === member.id ? { ...x, can_homepage: !next } : x)));
      alert("홈페이지 상태를 바꾸지 못했습니다: " + ((res as any).error || ""));
    }
  };

  useEffect(() => {
    if (!editId) {
      adminGetMembers().then(res => { if (res?.success && res.data) setDbMembers(res.data); });
    }
  }, [editId]);

  if (showMemberRegister) {
    return (
      <MemberRegisterForm
        darkMode={darkMode}
        editMemberId={selectedMemberId}
        isAdmin={true}
        onBack={() => {
          router.push("?menu=members");
        }}
      />
    );
  }

  const processedMembers = dbMembers.map(m => {
    let agencyStatus = null;
    let agencyUpdatedAt = null;
    if (m.agencies) {
      const ag = Array.isArray(m.agencies) ? m.agencies[0] : m.agencies;
      agencyStatus = ag?.status;
      agencyUpdatedAt = ag?.updated_at || ag?.created_at;
    }
    let bizStatus = null;
    let bizUpdatedAt = null;
    if (m.business_profiles) {
      const bp = Array.isArray(m.business_profiles) ? m.business_profiles[0] : m.business_profiles;
      bizStatus = bp?.status;
      bizUpdatedAt = bp?.updated_at || bp?.created_at;
    }
    // 최고관리자(ADMIN)는 항상 '정상'
    let computedStatus = '정상';
    if (m.role === 'ADMIN') {
      computedStatus = '정상';
    } else if (agencyStatus) {
      if (agencyStatus === 'APPROVED') computedStatus = '정상';
      else if (agencyStatus === 'REJECTED') computedStatus = '서류보완';
      else if (agencyStatus === 'PENDING') computedStatus = '승인대기';
      else computedStatus = '승인대기';
    } else if (bizStatus) {
      if (bizStatus === 'APPROVED') computedStatus = '정상';
      else if (bizStatus === 'REJECTED') computedStatus = '서류보완';
      else if (bizStatus === 'PENDING') computedStatus = '승인대기';
      else computedStatus = '승인대기';
    } else if (m.role === 'REALTOR' || m.role === 'BIZ') {
      computedStatus = '정상';
    } else {
      // 서류 신청 내역이 없는 순수 일반회원은 가입 즉시 항상 '정상'
      computedStatus = '정상';
    }

    let isLongTermPending = false;
    if (computedStatus === '승인대기') {
      const targetTime = m.role === 'BIZ' ? bizUpdatedAt : agencyUpdatedAt;
      if (targetTime) {
        const diffMs = new Date().getTime() - new Date(targetTime).getTime();
        if (diffMs > 48 * 60 * 60 * 1000) {
          isLongTermPending = true;
        }
      }
    }

    return { ...m, computedStatus, isLongTermPending };
  });

  const activeMembers = processedMembers.filter(m => !m.is_deleted);
  const counts = {
    all: activeMembers.length,
    approved: activeMembers.filter(m => m.computedStatus === '정상').length,
    pending: activeMembers.filter(m => m.computedStatus === '승인대기').length,
    rejected: activeMembers.filter(m => m.computedStatus === '서류보완').length,
    dormant: processedMembers.filter(m => m.is_deleted).length,
  };
  const roleCounts = {
    admin: activeMembers.filter(m => m.role === 'ADMIN' || m.role === '최고관리자').length,
    realtor: activeMembers.filter(m => m.role === 'REALTOR' || m.role === '부동산회원').length,
    business: activeMembers.filter(m => m.role === 'BIZ' || m.role === '비즈니스회원').length,
    user: activeMembers.filter(m => m.role === 'USER' || m.role === '일반회원' || !m.role).length,
  };

  const currentTab = activeSubmenu === "members_list" ? "all" : activeSubmenu;
  const isDormant = currentTab === "dormant";

  let displayMembers = processedMembers.filter(m => {
    if (currentTab === 'dormant') return m.is_deleted;
    if (m.is_deleted) return false;
    if (currentTab === 'approved') return m.computedStatus === '정상';
    if (currentTab === 'pending') return m.computedStatus === '승인대기';
    if (currentTab === 'rejected') return m.computedStatus === '서류보완';
    return true; // "all"
  });

  if (activeFilters.memberId) {
    displayMembers = displayMembers.filter(m => {
       const memberNumber = String(dbMembers.length - dbMembers.findIndex(x => x.id === m.id)).padStart(6, '0');
       return memberNumber.includes(activeFilters.memberId);
    });
  }
  if (activeFilters.role !== "전체") {
    displayMembers = displayMembers.filter(m => {
      const roleMap: any = { 'ADMIN': '최고관리자', 'REALTOR': '부동산회원', 'BIZ': '비즈니스회원', 'USER': '일반회원' };
      const displayRole = roleMap[m.role] || m.role || '일반회원';
      return displayRole === activeFilters.role;
    });
  }
  if (activeFilters.keyword) {
    const k = activeFilters.keyword.toLowerCase();
    displayMembers = displayMembers.filter(m => {
      return (m.name && m.name.toLowerCase().includes(k)) || (m.email && m.email.toLowerCase().includes(k));
    });
  }

  return (
    <div className={st ? "gs-al" : undefined} style={{ flex: 1, overflowY: "auto", padding: "20px 28px", background: bg }}>
      {st && <StudioListCss colors={{ approved: C_GREEN, pending: C_AMBER, rejected: C_RED, dormant: C_GRAY, 정상: C_GREEN, 승인대기: C_AMBER, 서류보완: C_RED }} />}
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 20 }}>
        <h1 style={{ fontSize: 22, fontWeight: 800, color: textPrimary, margin: 0 }}>회원관리</h1>
        <span style={{ fontSize: 13, fontWeight: 600, color: textSecondary }}>
          ( <span>관리자 {roleCounts.admin}명</span> / <span>부동산회원 {roleCounts.realtor}명</span> / <span>비즈니스회원 {roleCounts.business}명</span> / <span>일반 {roleCounts.user}명</span> / 전체 {counts.all}명 )
        </span>
      </div>

      {/* 필터 (상단으로 분리) */}
      {currentTab !== "policy" && currentTab !== "realty_menu" && currentTab !== "theme_tiles" && (
        <div style={{ background: cardBg, borderRadius: 14, boxShadow: "0 2px 8px rgba(0,0,0,0.05)", padding: "16px 24px", marginBottom: 20, display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: textSecondary, whiteSpace: "nowrap" }}>회원번호</label>
            <input type="text" value={searchMemberId} onChange={e => setSearchMemberId(e.target.value)} onKeyDown={e => { if(e.key === 'Enter') { setActiveFilters({ memberId: searchMemberId, role: searchRole, keyword: searchKeyword }); if (searchMemberId || searchKeyword || searchRole !== "전체") onSubmenuChange?.("members_list"); } }} placeholder="번호 검색" style={{ height: 36, padding: "0 12px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 13, color: textPrimary, background: darkMode ? "#2c2d31" : "#fff", outline: "none", width: 130 }} />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: textSecondary, whiteSpace: "nowrap" }}>회원구분</label>
            <select value={searchRole} onChange={e => setSearchRole(e.target.value)} style={{ height: 36, padding: "0 12px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 13, color: textPrimary, background: darkMode ? "#2c2d31" : "#fff", outline: "none", minWidth: 80 }}>
              <option value="전체">전체</option><option value="최고관리자">최고관리자</option><option value="부동산회원">부동산회원</option><option value="비즈니스회원">비즈니스회원</option><option value="일반회원">일반회원</option>
            </select>
          </div>
          <input type="text" value={searchKeyword} onChange={e => setSearchKeyword(e.target.value)} onKeyDown={e => { if(e.key === 'Enter') { setActiveFilters({ memberId: searchMemberId, role: searchRole, keyword: searchKeyword }); if (searchMemberId || searchKeyword || searchRole !== "전체") onSubmenuChange?.("members_list"); } }} placeholder="이름 또는 이메일 검색" style={{ height: 36, padding: "0 12px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 13, color: textPrimary, background: darkMode ? "#2c2d31" : "#fff", outline: "none", flex: 1, minWidth: 180 }} />
          <button onClick={() => { setActiveFilters({ memberId: searchMemberId, role: searchRole, keyword: searchKeyword }); if (searchMemberId || searchKeyword || searchRole !== "전체") onSubmenuChange?.("members_list"); }} style={{ height: 36, padding: "0 18px", background: darkMode ? "#2c2d31" : "#374151", color: "#fff", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>검색</button>
          <button onClick={() => { setSearchMemberId(""); setSearchRole("전체"); setSearchKeyword(""); setActiveFilters({ memberId: "", role: "전체", keyword: "" }); onSubmenuChange?.("members_list"); }} style={{ height: 36, padding: "0 14px", background: darkMode ? "#2c2d31" : "#fff", color: textSecondary, border: `1px solid ${border}`, borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>초기화</button>
        </div>
      )}

      {/* 서브메뉴 탭 */}
      <div style={{ display: "flex", borderBottom: `1px solid ${border}`, marginBottom: 20, gap: 24 }}>
        {[
          { key: "all", label: "전체", count: counts.all, color: "#3b82f6", activeColor: "#2563eb" },
          { key: "approved", label: "승인완료", count: counts.approved, color: "#10b981", activeColor: "#059669" },
          { key: "pending", label: "승인대기", count: counts.pending, color: "#f59e0b", activeColor: "#d97706" },
          { key: "rejected", label: "서류보완", count: counts.rejected, color: "#ef4444", activeColor: "#dc2626" },
          { key: "dormant", label: "휴지통", count: counts.dormant, color: "#6b7280", activeColor: "#4b5563" },
          { key: "policy", label: "등급별 한도 설정", color: "#6b7280", activeColor: "#4b5563" },
          { key: "realty_menu", label: "중개사 메뉴 기본값", color: "#6b7280", activeColor: "#1a3a6b" },
          { key: "theme_tiles", label: "홈페이지 테마 그림", color: "#6b7280", activeColor: "#1a3a6b" }
        ].map(tab => (
          <button
            key={tab.key}
            className={currentTab === tab.key ? "gs-al-tab on" : "gs-al-tab"}
            onClick={() => {
              setActiveFilters({ memberId: "", role: "전체", keyword: "" });
              setSearchMemberId(""); setSearchRole("전체"); setSearchKeyword("");
              onSubmenuChange?.(tab.key);
            }}
            style={{
              display: "flex", alignItems: "center", gap: 6,
              padding: "0 4px 12px",
              background: "none",
              border: "none",
              borderBottom: currentTab === tab.key ? `3px solid ${tab.activeColor}` : "3px solid transparent",
              color: currentTab === tab.key ? tab.activeColor : textSecondary,
              fontSize: 15,
              fontWeight: currentTab === tab.key ? 800 : 700,
              cursor: "pointer",
              transition: "all 0.2s"
            }}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span className="gs-al-cnt" data-k={tab.key} style={{
                background: tab.key === "all" && currentTab !== "all" ? (darkMode ? "#333" : "#e5e7eb") : tab.color,
                color: tab.key === "all" && currentTab !== "all" ? textSecondary : "#fff",
                padding: "2px 8px", borderRadius: 12, fontSize: 12, fontWeight: 800, transition: "all 0.2s"
              }}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {currentTab === "theme_tiles" ? (
        <ThemeTileDefaultSettings theme={theme} />
      ) : currentTab === "realty_menu" ? (
        <RealtyMenuDefaultSettings theme={theme} />
      ) : currentTab === "policy" ? (
        <MemberPolicySettings theme={theme} darkMode={darkMode} />
      ) : (
        <div style={{ background: cardBg, borderRadius: 14, boxShadow: "0 2px 8px rgba(0,0,0,0.05)", overflow: "hidden" }}>
        {/* 액션 */}
        <div style={{ padding: "16px 24px", borderBottom: `1px solid ${border}`, display: "flex", gap: 10, alignItems: "center" }}>
          {isDormant ? (
            <button onClick={async () => {
              if (checkedMemberIds.length === 0) { alert("재등록할 회원을 선택해주세요."); return; }
              if (confirm(`선택한 ${checkedMemberIds.length}명의 회원을 복구하시겠습니까?`)) {
                for (const id of checkedMemberIds) await adminRestoreMember(id);
                adminGetMembers().then(r => { if (r.success) setDbMembers(r.data || []) });
                setCheckedMemberIds([]);
                onSubmenuChange?.("members_list");
              }
            }} style={{ height: 36, padding: "0 16px", background: "#3b82f6", color: "#fff", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>재등록</button>
          ) : (
            <>
              <button onClick={() => router.push("?menu=members&editId=new")} style={{ height: 36, padding: "0 16px", background: "#3b82f6", color: "#fff", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>+ 회원등록</button>
            </>
          )}
          <button onClick={async () => {
            if (checkedMemberIds.length === 0) { alert("삭제할 회원을 선택해주세요."); return; }
            if (isDormant) {
              if (confirm(`선택한 ${checkedMemberIds.length}명을 영구 삭제하시겠습니까?`)) {
                const fails: string[] = [];
                for (const id of checkedMemberIds) {
                  const r = await adminHardDeleteMember(id);
                  if (!r.success) fails.push(r.error || "알 수 없는 오류");
                }
                if (fails.length) alert(`${fails.length}명 삭제 실패:\n` + fails.join("\n"));
                adminGetMembers().then(r => { if (r.success) setDbMembers(r.data || []) });
                setCheckedMemberIds([]);
              }
            } else {
              if (confirm(`선택한 ${checkedMemberIds.length}명을 휴지통으로 이동하시겠습니까?`)) {
                for (const id of checkedMemberIds) await adminSoftDeleteMember(id);
                adminGetMembers().then(r => { if (r.success) setDbMembers(r.data || []) });
                setCheckedMemberIds([]);
              }
            }
          }} style={{ height: 36, padding: "0 16px", background: darkMode ? "#2c2d31" : "#fff", color: isDormant ? "#ef4444" : textPrimary, border: `1px solid ${isDormant ? "#ef4444" : border}`, borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>{isDormant ? "영구삭제" : "선택삭제"}</button>
        </div>

        {/* 테이블 */}
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 900 }}>
            <thead>
              <tr style={{ background: darkMode ? "#2c2d31" : "#f9fafb" }}>
                <th style={{ padding: "12px 10px", textAlign: "center", fontWeight: 700, color: textSecondary, fontSize: 14, borderBottom: `2px solid ${darkMode ? "#555" : "#e5e7eb"}`, width: 40 }}>
                  <input type="checkbox" style={{ accentColor: "#3b82f6" }}
                    checked={displayMembers.length > 0 && checkedMemberIds.length === displayMembers.length}
                    onChange={(e) => { if (e.target.checked) setCheckedMemberIds(displayMembers.map((m: any) => m.id)); else setCheckedMemberIds([]); }} />
                </th>
                {["회원번호","아이디","이름","연락처","회원구분","가입일","승인상태","공실","기사(mon)","홈페이지ID","종료"].map((h,i) => (
                  <th key={i} style={{ padding: "12px 10px", textAlign: i===0?"right":i===1?"left":"center" as any, fontWeight: 700, color: textSecondary, fontSize: 14, borderBottom: `2px solid ${darkMode ? "#555" : "#e5e7eb"}` }}>{h}</th>
                ))}
                <th style={{ width: "auto", borderBottom: `2px solid ${darkMode ? "#555" : "#e5e7eb"}` }}></th>
                <th style={{ padding: "12px 10px", textAlign: "center", fontWeight: 700, color: textSecondary, fontSize: 14, borderBottom: `2px solid ${darkMode ? "#555" : "#e5e7eb"}`, width: 220 }}>관리</th>
              </tr>
            </thead>
            <tbody>
              {displayMembers.length > 0 ? displayMembers.map((member, idx) => {
                const roleMap: any = { 'ADMIN': '최고관리자', 'REALTOR': '부동산회원', 'BIZ': '비즈니스', 'USER': '일반회원' };
                let displayRole = roleMap[member.role] || member.role || '일반회원';
                const memberAgency = Array.isArray(member.agencies) ? member.agencies[0] : member.agencies;
                const memberBiz = Array.isArray(member.business_profiles) ? member.business_profiles[0] : member.business_profiles;
                if (member.role === 'USER' && memberAgency) {
                  displayRole = '부동산(신청)';
                } else if (member.role === 'USER' && memberBiz) {
                  displayRole = '비즈니스(신청)';
                }
                // 부동산회원은 공실마케팅 이용기간 하나로 가른다 (2026-10-26)
                if (member.role === 'REALTOR' && isStudioMember(member)) displayRole = '공실뉴스부동산'; // 2026-11-04 등급 회의
                if (member.role === 'BIZ' && member.plan_type === 'biz_premium') {
                  displayRole = '비즈니스';
                }
                const createdDate = member.created_at ? new Date(member.created_at).toISOString().split('T')[0] : "-";
                
                let displayStatus = member.computedStatus;
                let statusColor = textSecondary, statusBg = "transparent";
                if (displayStatus === '정상') {
                  statusColor = "#065f46"; 
                  statusBg = "#d1fae5"; 
                } else if (displayStatus === '서류보완') {
                  statusColor = "#b91c1c"; 
                  statusBg = "#fee2e2"; 
                } else if (displayStatus === '승인대기') {
                  statusColor = "#92400e"; 
                  statusBg = "#fef3c7"; 
                }

                return (
                  <tr key={member.id || idx} style={{ borderBottom: `1px solid ${darkMode ? "#333" : "#f3f4f6"}`, transition: "background 0.15s" }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = darkMode ? "#3a3b3f" : "#f1f3f5"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
                    <td style={{ padding: "16px 10px", textAlign: "center", verticalAlign: "middle" }}>
                      <input type="checkbox" style={{ accentColor: "#3b82f6" }} checked={checkedMemberIds.includes(member.id)} onChange={(e) => { if (e.target.checked) setCheckedMemberIds(prev => [...prev, member.id]); else setCheckedMemberIds(prev => prev.filter(id => id !== member.id)); }} />
                    </td>
                    <td style={{ padding: "16px 20px 16px 10px", textAlign: "right", verticalAlign: "middle", fontSize: 14, color: textSecondary }}>{String(dbMembers.length - dbMembers.findIndex(m => m.id === member.id)).padStart(6, '0')}</td>
                    <td style={{ padding: "16px 10px", verticalAlign: "middle", textAlign: "left" }}>
                      <a href="#" style={{ fontSize: 15, fontWeight: 600, color: textSecondary, textDecoration: "none", cursor: "pointer" }}
                        onMouseOver={(e) => (e.currentTarget.style.textDecoration = "underline")}
                        onMouseOut={(e) => (e.currentTarget.style.textDecoration = "none")}
                        onClick={(e) => { e.preventDefault(); router.push(`?menu=members&editId=${member.id}`); }}>{member.email}</a>
                      {/* 로그인 방식 딱지 — 구글·카카오·이메일 (2026-12-12 사장님) */}
                      {Array.isArray(member.login_methods) && member.login_methods.length > 0 && (
                        <span style={{ display: "inline-flex", gap: 4, marginLeft: 8, verticalAlign: "middle" }}>
                          {(["google", "kakao", "email"] as const).filter(p => member.login_methods.includes(p)).map(p => (
                            <span key={p} title={p === "google" ? "구글로 로그인" : p === "kakao" ? "카카오로 로그인" : "이메일·비밀번호로 로그인"}
                              style={{ fontSize: 11, fontWeight: 700, padding: "2px 7px", borderRadius: 10, whiteSpace: "nowrap",
                                ...(p === "google" ? { background: "#eff6ff", color: "#1d4ed8", border: "1px solid #bfdbfe" }
                                  : p === "kakao" ? { background: "#FEE500", color: "#3C1E1E", border: "1px solid #f5dc00" }
                                  : { background: "#f1f5f9", color: "#334155", border: "1px solid #cbd5e1" }) }}>
                              {p === "google" ? "구글" : p === "kakao" ? "카카오" : "이메일"}
                            </span>
                          ))}
                        </span>
                      )}
                    </td>
                    <td style={{ padding: "16px 10px", textAlign: "center", verticalAlign: "middle", fontSize: 15, fontWeight: 600, color: textPrimary }}>
                      <div style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, whiteSpace: "nowrap" }}>
                        {member.use_custom_registration_limits && (
                          <span
                            title="등급별 일괄 적용에서 제외하고 공실·기사·강의 한도를 회원별로 적용 중입니다."
                            aria-label="회원별 개별 한도 적용"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              padding: "2px 6px",
                              borderRadius: 4,
                              background: darkMode ? "#312e81" : "#eef2ff",
                              color: darkMode ? "#c7d2fe" : "#4f46e5",
                              border: `1px solid ${darkMode ? "#4338ca" : "#c7d2fe"}`,
                              fontSize: 10,
                              fontWeight: 800,
                              lineHeight: 1.3,
                            }}
                          >
                            개별
                          </span>
                        )}
                        <span>{member.name || '-'}</span>
                      </div>
                    </td>
                    <td style={{ padding: "16px 10px", textAlign: "center", verticalAlign: "middle", fontSize: 14, color: textSecondary }}>
                      {member.phone || '-'}
                      {/* 수신 동의 (2026-11-09) — 칸이 없으면(SQL 전) 안 보인다 */}
                      {(member.marketing_sms || member.marketing_kakao) && (
                        <div title="광고성 정보 수신 동의" style={{ marginTop: 3, fontSize: 10.5, fontWeight: 800, color: darkMode ? "#86efac" : "#15803d" }}>
                          {[member.marketing_sms && "문자", member.marketing_kakao && "카톡"].filter(Boolean).join("·")} 동의
                        </div>
                      )}
                    </td>
                    <td style={{ padding: "16px 10px", textAlign: "center", verticalAlign: "middle", fontSize: 14, color: textSecondary }}>{displayRole}</td>
                    <td style={{ padding: "16px 10px", textAlign: "center", verticalAlign: "middle", fontSize: 14, color: textSecondary }}>
                      {createdDate}
                      {/* 가입 경로 — 링크 꼬리표 (2026-11-09) */}
                      {member.signup_ref && (
                        <div title={member.signup_landing ? `처음 들어온 주소: ${member.signup_landing}` : "가입 경로"} style={{ marginTop: 3, fontSize: 10.5, fontWeight: 700, color: darkMode ? "#93c5fd" : "#1a3a6b", maxWidth: 120, margin: "3px auto 0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          경로 {member.signup_ref}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: "16px 10px", textAlign: "center", verticalAlign: "middle", fontSize: 14 }}>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, justifyContent: "center" }}>
                        <span onClick={() => router.push(`?menu=members&editId=${member.id}`)}
                          style={{ display: "inline-block", padding: "4px 8px", borderRadius: 4, background: statusBg, color: statusColor, fontWeight: 700, fontSize: 12, cursor: "pointer" }}>{displayStatus}</span>
                        {member.isLongTermPending && (
                          <span style={{ 
                            display: "inline-flex", alignItems: "center", gap: 3, padding: "2px 6px", borderRadius: 4, 
                            background: "#fee2e2", color: "#ef4444", fontWeight: 700, fontSize: 10, border: "1px solid #fca5a5",
                            animation: "pulseBlink 1.5s infinite ease-in-out"
                          }}>
                            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#ef4444" }} />
                            장기 미승인
                          </span>
                        )}
                      </div>
                    </td>
                    <td style={{ padding: "16px 10px", textAlign: "center", verticalAlign: "middle", fontSize: 14, color: textPrimary, fontWeight: 700 }}>
                      {member.vacancies_count ?? 0} / {member.max_vacancies ?? 5}
                    </td>
                    <td style={{ padding: "16px 10px", textAlign: "center", verticalAlign: "middle", fontSize: 14, color: textPrimary, fontWeight: 700 }}>
                      {member.articles_count ?? 0} / {member.max_articles_per_month ?? 0}
                    </td>
                    <td style={{ padding: "16px 10px", textAlign: "center", verticalAlign: "middle", fontSize: 14, color: textSecondary, fontWeight: 600 }}>
                      {member.homepage_id ? (
                        <div style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", gap: 5 }}>
                          {/* 주소를 누르면 그 중개사의 홈페이지가 새 창에서 바로 열린다 */}
                          <a
                            href={`https://${member.homepage_id}.gongsilnews.com`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`${member.homepage_id}.gongsilnews.com 열기`}
                            style={{ color: "#2563eb", fontWeight: 700, textDecoration: "none" }}
                          >
                            {member.homepage_id} ↗
                          </a>
                          <button
                            type="button"
                            onClick={() => toggleHomepage(member)}
                            title={member.can_homepage ? "누르면 홈페이지를 닫습니다" : "누르면 홈페이지를 엽니다"}
                            style={{
                              padding: "2px 9px",
                              borderRadius: 999,
                              border: `1px solid ${member.can_homepage ? "#86efac" : border}`,
                              background: member.can_homepage ? (darkMode ? "#052e24" : "#f0fdf4") : (darkMode ? "#111827" : "#f8fafc"),
                              color: member.can_homepage ? "#059669" : textSecondary,
                              fontSize: 11.5,
                              fontWeight: 800,
                              cursor: "pointer",
                            }}
                          >
                            {member.can_homepage ? "사용 중" : "중지"}
                          </button>
                        </div>
                      ) : (
                        <span title="정보설정(상호·등록번호)을 채우면 주소가 발급됩니다">미발급</span>
                      )}
                    </td>
                    <td style={{ padding: "16px 10px", textAlign: "center", verticalAlign: "middle", fontSize: 14, color: textSecondary }}>
                      {member.role === 'REALTOR' ? (member.studio_end_date ? `~${new Date(member.studio_end_date).toISOString().split('T')[0]}` : '-') : member.plan_type !== 'free' && member.plan_end_date ? new Date(member.plan_end_date).toISOString().split('T')[0] : '-'}
                    </td>
                    <td></td>
                    <td style={{ padding: "16px 10px", textAlign: "right", verticalAlign: "middle" }}>
                      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                        <button onClick={() => router.push(`?menu=members&editId=${member.id}`)} style={{ height: 30, padding: "0 12px", background: darkMode ? "#374151" : "#4b5563", color: "#fff", border: "none", borderRadius: 4, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                          수정
                        </button>
                        <button onClick={async () => {
                          if (isDormant) {
                            if (confirm("영구 삭제하시겠습니까? 되돌릴 수 없습니다.")) {
                              const res = await adminHardDeleteMember(member.id);
                              if (res.success) adminGetMembers().then(r => { if (r.success) setDbMembers(r.data || []) });
                              else alert("삭제 실패: " + res.error);
                            }
                          } else {
                            if (confirm("휴지통으로 이동하시겠습니까?")) {
                              const res = await adminSoftDeleteMember(member.id);
                              if (res.success) { adminGetMembers().then(r => { if (r.success) setDbMembers(r.data || []) }); onSubmenuChange?.("dormant"); }
                              else alert("삭제 실패: " + res.error);
                            }
                          }
                        }} style={{ height: 30, padding: "0 12px", background: darkMode ? "#2c2d31" : "#fff", color: isDormant ? "#ef4444" : "#9ca3af", border: `1px solid ${isDormant ? "#ef4444" : (darkMode ? "#444" : "#d1d5db")}`, borderRadius: 4, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 4, whiteSpace: "nowrap", flexShrink: 0 }}>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                          {isDormant ? "영구삭제" : "삭제"}
                        </button>
                        <button style={{ height: 30, padding: "0 12px", background: darkMode ? "#2c2d31" : "#fff", color: "#6b7280", border: `1px solid ${darkMode ? "#444" : "#d1d5db"}`, borderRadius: 4, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 4, whiteSpace: "nowrap", flexShrink: 0 }}>수정내역</button>
                        {/* 승인대기/서류보완 상태 원클릭 버튼 (부동산 + 비즈니스 + USER 신청자) */}
                        {(member.computedStatus === '승인대기' || member.computedStatus === '서류보완') && (member.role === 'REALTOR' || member.role === 'BIZ' || memberAgency || memberBiz) && (
                          <>
                            <button onClick={async () => {
                              const hasAgency = memberAgency;
                              const hasBiz = memberBiz && !memberAgency;
                              const roleLabel = hasBiz ? '비즈니스회원' : '부동산회원';
                              if (confirm(`'${member.name || member.email}' 회원을 ${roleLabel}으로 승인하시겠습니까?`)) {
                                const res = hasBiz
                                  ? await adminApproveBusinessApplication(member.id)
                                  : await adminApproveRealtorApplication(member.id);
                                if (res.success) { alert('✅ 승인 완료!'); adminGetMembers().then(r => { if (r.success) setDbMembers(r.data || []) }); }
                                else alert('승인 실패: ' + res.error);
                              }
                            }} style={{ height: 30, padding: "0 12px", background: "#10b981", color: "#fff", border: "none", borderRadius: 4, fontSize: 12, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 4, whiteSpace: "nowrap", flexShrink: 0 }}>
                              ✓ 승인
                            </button>
                            <button onClick={() => setRejectModalFor(member.id)} style={{ height: 30, padding: "0 12px", background: "#fff3cd", color: "#92400e", border: "1px solid #fbbf24", borderRadius: 4, fontSize: 12, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 4, whiteSpace: "nowrap", flexShrink: 0 }}>
                              ✗ 반려
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              }) : (
                <tr><td colSpan={10} style={{ padding: "40px 0", textAlign: "center", color: textSecondary, fontSize: 14 }}>{isDormant ? "삭제된 회원이 없습니다." : "가입된 회원이 없습니다."}</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div style={{ padding: "16px 24px", display: "flex", justifyContent: "center", gap: 4, borderTop: `1px solid ${border}` }}>
          <button style={{ width: 32, height: 32, border: "none", borderRadius: 4, background: "#4b5563", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>1</button>
        </div>
      </div>
    )}
      

      {/* 반려 사유 모달 */}
      {rejectModalFor && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center" }} onClick={() => setRejectModalFor(null)}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: cardBg, borderRadius: 14, padding: "28px 32px", width: 420, maxWidth: "90%", boxShadow: "0 25px 50px rgba(0,0,0,0.25)" }}>
            <h3 style={{ fontSize: 18, fontWeight: 800, color: textPrimary, margin: "0 0 16px" }}>반려 사유</h3>
            <select value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} style={{ width: "100%", height: 42, padding: "0 14px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 14, color: textPrimary, background: darkMode ? "#2c2d31" : "#fff", outline: "none", marginBottom: 12 }}>
              <option value="사업자등록증이 불분명합니다">사업자등록증이 불분명합니다</option>
              <option value="중개업등록증이 누락되었습니다">중개업등록증이 누락되었습니다</option>
              <option value="서류 정보가 일치하지 않습니다">서류 정보가 일치하지 않습니다</option>
              <option value="필수 정보가 미입력 되었습니다">필수 정보가 미입력 되었습니다</option>
              <option value="기타">기타 (직접 입력)</option>
            </select>
            <textarea
              placeholder="반려 사유를 직접 입력해주세요..."
              value={rejectReason === "기타" ? "" : undefined}
              onChange={(e) => setRejectReason(e.target.value)}
              style={{ width: "100%", height: 80, padding: "12px 14px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 14, color: textPrimary, background: darkMode ? "#2c2d31" : "#fff", outline: "none", marginBottom: 16, resize: "none", fontFamily: "inherit", boxSizing: "border-box",
                ...( ["사업자등록증이 불분명합니다","중개업등록증이 누락되었습니다","서류 정보가 일치하지 않습니다","필수 정보가 미입력 되었습니다"].includes(rejectReason) ? { display: "none" } : {})
              }}
            />
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <button onClick={() => setRejectModalFor(null)} style={{ height: 40, padding: "0 20px", background: darkMode ? "#2c2d31" : "#f3f4f6", color: textSecondary, border: `1px solid ${border}`, borderRadius: 6, fontSize: 14, fontWeight: 600, cursor: "pointer" }}>취소</button>
              <button onClick={async () => {
                const finalReason = rejectReason === "기타" ? "기타 사유" : rejectReason;
                if (!finalReason.trim()) { alert("반려 사유를 입력해주세요."); return; }
                // 해당 회원의 agency/biz 신청을 찾아서 적절한 반려 함수 호출
                const targetMember = dbMembers.find(m => m.id === rejectModalFor);
                const targetBiz = targetMember?.business_profiles && (Array.isArray(targetMember.business_profiles) ? targetMember.business_profiles[0] : targetMember.business_profiles);
                const targetAgency = targetMember?.agencies && (Array.isArray(targetMember.agencies) ? targetMember.agencies[0] : targetMember.agencies);
                const isBizReject = (targetMember?.role === 'BIZ') || (targetBiz && !targetAgency);
                const res = isBizReject
                  ? await adminRejectBusinessApplication(rejectModalFor, finalReason)
                  : await adminRejectRealtorApplication(rejectModalFor, finalReason);
                if (res.success) { alert('반려 처리 완료'); adminGetMembers().then(r => { if (r.success) setDbMembers(r.data || []) }); setRejectModalFor(null); setRejectReason("사업자등록증이 불분명합니다"); }
                else alert('반려 실패: ' + res.error);
              }} style={{ height: 40, padding: "0 20px", background: "#ef4444", color: "#fff", border: "none", borderRadius: 6, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>반려 확정</button>
            </div>
          </div>
        </div>
      )}
      <style>{`
        @keyframes pulseBlink {
          0% { opacity: 0.6; }
          50% { opacity: 1; }
          100% { opacity: 0.6; }
        }
      `}</style>
    </div>
  );
}

/** 물건접수홈페이지 구역의 줄 순서. 위 표와 같은 순서로 세운다. */
const HOMEPAGE_ROWS: [string, string][] = [
  ["일반회원", "USER"],
  ["부동산회원 (무료)", "REALTOR_FREE"],
  ["공실뉴스부동산 (유료)", "REALTOR_NEWS"],
  ["비즈니스회원", "BIZ"],
];

function MemberPolicySettings({ theme, darkMode }: { theme: any, darkMode: boolean }) {
  const { cardBg, textPrimary, textSecondary, border } = theme;
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    LIMIT_USER_VACANCY: 10,
    LIMIT_USER_ARTICLE: 0,
    LIMIT_REALTOR_FREE_VACANCY: 3,
    LIMIT_REALTOR_FREE_ARTICLE: 0,
    LIMIT_REALTOR_FREE_WRITES: 3,
    LIMIT_REALTOR_NEWS_HOMEPAGE_VACANCY: 20,
    LIMIT_REALTOR_NEWS_VACANCY: 20,
    LIMIT_REALTOR_NEWS_ARTICLE: 4,
    LIMIT_REALTOR_STUDY_VACANCY: 20,
    LIMIT_REALTOR_STUDY_ARTICLE: 4,
    LIMIT_BIZ_VACANCY: 0,
    LIMIT_BIZ_ARTICLE: 10,
    LIMIT_USER_LECTURE: 0,
    LIMIT_REALTOR_FREE_LECTURE: 0,
    LIMIT_REALTOR_STUDY_LECTURE: 3,
    LIMIT_REALTOR_NEWS_LECTURE: 3,
    LIMIT_BIZ_LECTURE: 3,
    PERM_USER_ARTICLE_BANNER: 0,
    PERM_USER_ARTICLE_VACANCY: 0,
    PERM_USER_HOMEPAGE: 0,
    LIMIT_USER_HERO_SLIDES: 1,
    PERM_USER_FOOTER_HIDE: 0,
    PERM_USER_INTAKE_PHOTO: 0,
    PERM_USER_SITE_LOGO: 0,
    PERM_USER_HERO_VIDEO: 0,
    PERM_USER_SNS_LINKS: 0,
    PERM_REALTOR_FREE_ARTICLE_BANNER: 0,
    PERM_REALTOR_FREE_ARTICLE_VACANCY: 0,
    PERM_REALTOR_FREE_HOMEPAGE: 0,
    LIMIT_REALTOR_FREE_HERO_SLIDES: 1,
    PERM_REALTOR_FREE_FOOTER_HIDE: 0,
    PERM_REALTOR_FREE_INTAKE_PHOTO: 0,
    PERM_REALTOR_FREE_SITE_LOGO: 0,
    PERM_REALTOR_FREE_HERO_VIDEO: 0,
    PERM_REALTOR_FREE_SNS_LINKS: 0,
    PERM_REALTOR_STUDY_ARTICLE_BANNER: 1,
    PERM_REALTOR_STUDY_ARTICLE_VACANCY: 0,
    PERM_REALTOR_STUDY_HOMEPAGE: 1,
    LIMIT_REALTOR_STUDY_HERO_SLIDES: 3,
    PERM_REALTOR_STUDY_FOOTER_HIDE: 1,
    PERM_REALTOR_STUDY_INTAKE_PHOTO: 1,
    PERM_REALTOR_STUDY_SITE_LOGO: 1,
    PERM_REALTOR_STUDY_HERO_VIDEO: 1,
    PERM_REALTOR_STUDY_SNS_LINKS: 1,
    PERM_REALTOR_NEWS_ARTICLE_BANNER: 1,
    PERM_REALTOR_NEWS_ARTICLE_VACANCY: 1,
    PERM_REALTOR_NEWS_HOMEPAGE: 1,
    LIMIT_REALTOR_NEWS_HERO_SLIDES: 3,
    PERM_REALTOR_NEWS_FOOTER_HIDE: 1,
    PERM_REALTOR_NEWS_INTAKE_PHOTO: 1,
    PERM_REALTOR_NEWS_SITE_LOGO: 1,
    PERM_REALTOR_NEWS_HERO_VIDEO: 1,
    PERM_REALTOR_NEWS_SNS_LINKS: 1,
    PERM_BIZ_ARTICLE_BANNER: 1,
    PERM_BIZ_ARTICLE_VACANCY: 0,
    PERM_BIZ_HOMEPAGE: 1,
    LIMIT_BIZ_HERO_SLIDES: 3,
    PERM_BIZ_FOOTER_HIDE: 1,
    PERM_BIZ_INTAKE_PHOTO: 1,
    PERM_BIZ_SITE_LOGO: 1,
    PERM_BIZ_HERO_VIDEO: 1,
    PERM_BIZ_SNS_LINKS: 1,
  });

  useEffect(() => {
    setLoading(true);
    adminGetLimitPolicies().then(res => {
      if (res.success && res.policies) {
        setFormData(res.policies);
      }
      setLoading(false);
    });
  }, []);

  const handleChange = (key: string, value: number) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    setSaving(true);
    const res = await adminUpdateLimitPolicies(formData);
    setSaving(false);
    if (res.success) {
      const n = (res as any).applied ?? 0;
      alert(n > 0 ? `저장했습니다. 회원 ${n}명에게 적용되었습니다.` : "저장했습니다. 바뀐 회원은 없습니다.");
    } else {
      alert("오류가 발생했습니다: " + res.error);
    }
  };

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", padding: "60px 0", color: textSecondary }}>
        정책 데이터를 불러오는 중...
      </div>
    );
  }

  const inputStyle = {
    height: 38,
    padding: "0 12px",
    border: `1px solid ${border}`,
    borderRadius: 6,
    fontSize: 14,
    color: textPrimary,
    background: darkMode ? "#2c2d31" : "#fff",
    outline: "none",
    width: 100,
    textAlign: "right" as const,
  };

  const labelStyle = {
    fontSize: 14,
    fontWeight: 600,
    color: textSecondary,
    width: 250,
  };

  const sectionStyle = {
    display: "flex",
    flexDirection: "column" as const,
    gap: 16,
    padding: "20px 0",
    borderBottom: `1px solid ${border}`,
  };

  const rowStyle = {
    display: "flex",
    alignItems: "center",
    gap: 16,
  };

  /* 권한 칸. 숫자 입력칸과 같은 폭을 잡아 열이 어긋나지 않게 한다 */
  const permCellStyle = {
    width: 140,
    display: "flex",
    justifyContent: "center",
  };

  const perm = (key: keyof typeof formData) => (
    <div style={permCellStyle}>
      <input
        type="checkbox"
        checked={!!formData[key]}
        onChange={e => handleChange(key, e.target.checked ? 1 : 0)}
        style={{ accentColor: "#3b82f6", width: 18, height: 18, cursor: "pointer" }}
      />
    </div>
  );

  return (
    <div style={{ background: cardBg, borderRadius: 14, boxShadow: "0 2px 8px rgba(0,0,0,0.05)", border: `1px solid ${border}`, padding: 28 }}>
      <h2 style={{ fontSize: 18, fontWeight: 800, color: textPrimary, margin: "0 0 8px 0" }}>회원 등급별 기본 한도 설정</h2>
      <p style={{ fontSize: 13, color: textSecondary, margin: "0 0 24px 0" }}>
        신규 회원가입 및 승인 시 적용되는 각 회원 등급별 기본 등록 한도를 관리합니다. 회원 수정에서 [회원별 적용]을 선택한 공실·기사·강의 한도는 일괄 적용에서 제외됩니다.
      </p>

      <div style={sectionStyle}>
        <div style={rowStyle}>
          <span style={{ fontSize: 14, fontWeight: 700, color: textPrimary, width: 250 }}>회원 구분 / 요금제</span>
          <span style={{ fontSize: 13, fontWeight: 700, color: textSecondary, width: 100, textAlign: "center" }}>최대 공실 등록</span>
          <span style={{ fontSize: 13, fontWeight: 700, color: textSecondary, width: 100, textAlign: "center" }}>월간 최대 기사 작성</span>
          <span style={{ fontSize: 13, fontWeight: 700, color: textSecondary, width: 100, textAlign: "center" }}>최대 강의 등록</span>
          <span style={{ fontSize: 13, fontWeight: 700, color: textSecondary, width: 140, textAlign: "center" }}>기사 배너광고 권한</span>
          <span style={{ fontSize: 13, fontWeight: 700, color: textSecondary, width: 140, textAlign: "center" }}>기사 공실배너 권한</span>
          <span style={{ fontSize: 13, fontWeight: 700, color: textSecondary, width: 140, textAlign: "center" }}>공실홈페이지 권한</span>
        </div>
      </div>

      {/* 일반회원 */}
      <div style={sectionStyle}>
        <div style={rowStyle}>
          <span style={labelStyle}>일반회원</span>
          <input type="number" value={formData.LIMIT_USER_VACANCY} onChange={e => handleChange("LIMIT_USER_VACANCY", parseInt(e.target.value) || 0)} style={inputStyle} min={0} />
          <input type="number" value={formData.LIMIT_USER_ARTICLE} onChange={e => handleChange("LIMIT_USER_ARTICLE", parseInt(e.target.value) || 0)} style={inputStyle} min={0} />
          <input type="number" value={formData.LIMIT_USER_LECTURE} onChange={e => handleChange("LIMIT_USER_LECTURE", parseInt(e.target.value) || 0)} style={inputStyle} min={0} />
          {perm("PERM_USER_ARTICLE_BANNER")}
          {perm("PERM_USER_ARTICLE_VACANCY")}
          {perm("PERM_USER_HOMEPAGE")}
        </div>
      </div>

      {/* 공실뉴스부동산 (무료) — 공실마케팅 이용기간 없음 */}
      <div style={sectionStyle}>
        <div style={rowStyle}>
          <span style={labelStyle}>부동산회원 (무료)</span>
          <input type="number" value={formData.LIMIT_REALTOR_FREE_VACANCY} onChange={e => handleChange("LIMIT_REALTOR_FREE_VACANCY", parseInt(e.target.value) || 0)} style={inputStyle} min={0} />
          <input type="number" value={formData.LIMIT_REALTOR_FREE_ARTICLE} onChange={e => handleChange("LIMIT_REALTOR_FREE_ARTICLE", parseInt(e.target.value) || 0)} style={inputStyle} min={0} />
          <input type="number" value={formData.LIMIT_REALTOR_FREE_LECTURE} onChange={e => handleChange("LIMIT_REALTOR_FREE_LECTURE", parseInt(e.target.value) || 0)} style={inputStyle} min={0} />
          {perm("PERM_REALTOR_FREE_ARTICLE_BANNER")}
          {perm("PERM_REALTOR_FREE_ARTICLE_VACANCY")}
          {perm("PERM_REALTOR_FREE_HOMEPAGE")}
        </div>
      </div>

      {/* 공실뉴스부동산 + Pro — 공실마케팅 Pro 이용기간 안 (news_premium, 2026-10-29) */}
      <div style={sectionStyle}>
        <div style={rowStyle}>
          <span style={labelStyle}>공실뉴스부동산 (유료)</span>
          <input type="number" value={formData.LIMIT_REALTOR_NEWS_VACANCY} onChange={e => handleChange("LIMIT_REALTOR_NEWS_VACANCY", parseInt(e.target.value) || 0)} style={inputStyle} min={0} />
          <input type="number" value={formData.LIMIT_REALTOR_NEWS_ARTICLE} onChange={e => handleChange("LIMIT_REALTOR_NEWS_ARTICLE", parseInt(e.target.value) || 0)} style={inputStyle} min={0} />
          <input type="number" value={formData.LIMIT_REALTOR_NEWS_LECTURE} onChange={e => handleChange("LIMIT_REALTOR_NEWS_LECTURE", parseInt(e.target.value) || 0)} style={inputStyle} min={0} />
          {perm("PERM_REALTOR_NEWS_ARTICLE_BANNER")}
          {perm("PERM_REALTOR_NEWS_ARTICLE_VACANCY")}
          {perm("PERM_REALTOR_NEWS_HOMEPAGE")}
        </div>
      </div>

      {/* 비즈니스회원 */}
      <div style={sectionStyle}>
        <div style={rowStyle}>
          <span style={labelStyle}>비즈니스회원</span>
          <input type="number" value={formData.LIMIT_BIZ_VACANCY} onChange={e => handleChange("LIMIT_BIZ_VACANCY", parseInt(e.target.value) || 0)} style={inputStyle} min={0} />
          <input type="number" value={formData.LIMIT_BIZ_ARTICLE} onChange={e => handleChange("LIMIT_BIZ_ARTICLE", parseInt(e.target.value) || 0)} style={inputStyle} min={0} />
          <input type="number" value={formData.LIMIT_BIZ_LECTURE} onChange={e => handleChange("LIMIT_BIZ_LECTURE", parseInt(e.target.value) || 0)} style={inputStyle} min={0} />
          {perm("PERM_BIZ_ARTICLE_BANNER")}
          {perm("PERM_BIZ_ARTICLE_VACANCY")}
          {perm("PERM_BIZ_HOMEPAGE")}
        </div>
      </div>

      {/* 실제 판정에 쓰는 추가 한도 (2026-11-09 사장님: "적용되는 것으로 바꿔줘") */}
      <div style={{ ...sectionStyle, display: "flex", flexWrap: "wrap", gap: 24, alignItems: "center" }}>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: textPrimary, fontWeight: 700 }}>
          부동산회원 (무료) 블로그·SNS 쓰기 · 한 달
          <input type="number" value={(formData as any).LIMIT_REALTOR_FREE_WRITES ?? 3} onChange={e => handleChange("LIMIT_REALTOR_FREE_WRITES", parseInt(e.target.value) || 0)} style={inputStyle} min={0} />번
        </label>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: textPrimary, fontWeight: 700 }}>
          공실뉴스부동산 (유료) 홈페이지 전용 공실
          <input type="number" value={(formData as any).LIMIT_REALTOR_NEWS_HOMEPAGE_VACANCY ?? 20} onChange={e => handleChange("LIMIT_REALTOR_NEWS_HOMEPAGE_VACANCY", parseInt(e.target.value) || 0)} style={inputStyle} min={0} />건
        </label>
        <span style={{ fontSize: 12, color: textSecondary }}>공실뉴스부동산 블로그·SNS는 제한 없음 · 비즈니스회원 공실 0 = 제한 없음 · 저장하면 1분 안에 실제 등록·작성 한도에 바로 적용돼요</span>
      </div>

      {/* ── 물건접수홈페이지 ──
          위 표는 등급이 가로로 늘어나 있어서 항목을 더 붙이면 화면 밖으로 나간다.
          홈페이지 쪽은 등급을 세로로 놓고 따로 본다. */}
      <div style={{ marginTop: 32, paddingTop: 24, borderTop: `2px solid ${border}` }}>
        <h3 style={{ fontSize: 16, fontWeight: 800, color: textPrimary, margin: "0 0 6px 0" }}>공실홈페이지</h3>
        <p style={{ fontSize: 13, color: textSecondary, margin: "0 0 18px 0" }}>
          공실홈페이지는 공실뉴스부동산(비즈니스회원 포함)만 쓰고, 여기서 기능으로 등급을 나눕니다.
          추천공실·기사 노출은 위의 공실·기사 한도를 그대로 따라가므로 따로 설정하지 않습니다.
        </p>

        <div style={sectionStyle}>
          <div style={rowStyle}>
            <span style={{ fontSize: 14, fontWeight: 700, color: textPrimary, width: 250 }}>회원 구분 / 요금제</span>
            <span style={{ fontSize: 13, fontWeight: 700, color: textSecondary, width: 100, textAlign: "center" }}>첫 화면 장수</span>
            <span style={{ fontSize: 13, fontWeight: 700, color: textSecondary, width: 140, textAlign: "center" }}>공실뉴스 표시 숨김</span>
            <span style={{ fontSize: 13, fontWeight: 700, color: textSecondary, width: 140, textAlign: "center" }}>접수 사진 첨부</span>
            <span style={{ fontSize: 13, fontWeight: 700, color: textSecondary, width: 140, textAlign: "center" }}>로고 올리기</span>
            <span style={{ fontSize: 13, fontWeight: 700, color: textSecondary, width: 140, textAlign: "center" }}>첫 화면 영상</span>
            <span style={{ fontSize: 13, fontWeight: 700, color: textSecondary, width: 140, textAlign: "center" }}>SNS 링크</span>
          </div>
        </div>

        {HOMEPAGE_ROWS.map(([label, g]) => (
          <div key={g} style={sectionStyle}>
            <div style={rowStyle}>
              <span style={labelStyle}>{label}</span>
              <input
                type="number"
                value={(formData as any)[`LIMIT_${g}_HERO_SLIDES`]}
                onChange={e => handleChange(`LIMIT_${g}_HERO_SLIDES`, parseInt(e.target.value) || 0)}
                style={inputStyle}
                min={1}
                max={3}
              />
              {perm(`PERM_${g}_FOOTER_HIDE` as keyof typeof formData)}
              {perm(`PERM_${g}_INTAKE_PHOTO` as keyof typeof formData)}
              {perm(`PERM_${g}_SITE_LOGO` as keyof typeof formData)}
              {perm(`PERM_${g}_HERO_VIDEO` as keyof typeof formData)}
              {perm(`PERM_${g}_SNS_LINKS` as keyof typeof formData)}
            </div>
          </div>
        ))}
      </div>

      {/* 저장 버튼 */}
      <div style={{ marginTop: 24 }}>
        <button
          onClick={handleSave}
          disabled={saving}
          style={{
            alignSelf: "flex-start",
            height: 42,
            padding: "0 24px",
            background: "#3b82f6",
            color: "#fff",
            border: "none",
            borderRadius: 6,
            fontSize: 14,
            fontWeight: 700,
            cursor: saving ? "not-allowed" : "pointer",
            opacity: saving ? 0.7 : 1,
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          {saving ? "저장 중..." : "저장 및 등급별 적용"}
        </button>
      </div>
    </div>
  );
}
