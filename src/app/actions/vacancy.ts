"use server"

import { createClient } from "@supabase/supabase-js"
import { networkKindShown, NETWORK_PICKS_ONLY } from "@/utils/networkKinds";
import { getEffectivePlan } from "@/utils/planCheck"
import { getTierLimits } from "@/utils/tierLimits";
import { memberTier, isHomepageOnly, HOMEPAGE_ONLY } from "@/utils/tier"
import { createNotification } from "./notification"
import { webpForUpload } from "@/utils/serverWebp";
import { timeoutFetch } from "@/utils/supabase/timeoutFetch";

function getAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch: timeoutFetch }, // 10초 넘는 조회는 끊는다 (2026-12-02)
  });
}

// ── 공실 등록 ──
const BIZ_NO_VACANCY = "비즈니스회원은 공실을 등록할 수 없어요. 공실 등록은 부동산회원 전용이에요.";
/**
 * 광고 중 공실 한도 (2026-11-04 사장님 등급 회의) — 공실뉴스부동산(무료) 3건 · PRO 20건 · 최고관리자 없음
 *  비즈니스회원은 광고하는 일반 업체라 공실을 걸지 않는다 (2026-11-11) — 최고관리자가 회원 개별 한도를 주면 그만큼은 된다
 * 회원마다 따로: [회원관리]에서 "개별 한도 사용"(use_custom_registration_limits)을 켜면 그 회원의 max_vacancies
 * 광고 중(ACTIVE)만 센다 — 광고를 내리거나 거래가 끝난 공실·임시저장은 안 센다. exceptId = 지금 광고로 바꾸려는 공실
 */
async function vacancyRoom(supabase: ReturnType<typeof getAdminClient>, ownerId: string, exceptId?: string, homepageOnly = false, asDraft = false): Promise<string | null> {
  const { data: m } = await supabase.from('members').select('role, plan_type, plan_end_date, studio_end_date, max_vacancies, use_custom_registration_limits').eq('id', ownerId).maybeSingle();
  if (!m) return null;
  const tier = memberTier(m);
  const L = await getTierLimits(); // 등급별 한도 화면 값 (2026-11-09)
  // 공실뉴스부동산 — 전체 50건(광고 중 + 임시저장, 광고종료는 안 셈) 안에서 마음대로, 그중 공실뉴스 광고만 20건까지 (2026-11-10 사장님)
  //  내 홈페이지 전용·임시저장은 50건 안에서 따로 막지 않는다
  if (tier === 'pro' && !(m.use_custom_registration_limits && typeof m.max_vacancies === 'number' && m.max_vacancies > 0)) {
    let tq = supabase.from('vacancies').select('id', { count: 'exact', head: true }).eq('owner_id', ownerId).in('status', ['ACTIVE', 'DRAFT']);
    if (exceptId) tq = tq.neq('id', exceptId);
    const { count: tc, error: te } = await tq;
    if (te) return '공실 수를 확인하지 못했어요. 잠시 뒤 다시 해 주세요.';
    if ((tc || 0) >= L.proTotalVacancies) return `공실은 ${L.proTotalVacancies}건까지 쓸 수 있어요. 안 쓰는 공실의 광고를 내리거나 임시저장을 지워 주세요.`;
    if (homepageOnly || asDraft) return null;
    let pq = supabase.from('vacancies').select('id', { count: 'exact', head: true }).eq('owner_id', ownerId).eq('status', 'ACTIVE').or(`exposure_type.is.null,exposure_type.neq.${HOMEPAGE_ONLY}`);
    if (exceptId) pq = pq.neq('id', exceptId);
    const { count: pc, error: pe } = await pq;
    if (pe) return '광고 중인 공실 수를 확인하지 못했어요. 잠시 뒤 다시 해 주세요.';
    return (pc || 0) < L.proVacancies ? null : `공실뉴스 광고는 ${L.proVacancies}건까지예요. 다른 공실의 광고를 내리거나 내 홈페이지 전용으로 바꿔 주세요.`;
  }
  if (asDraft) return null; // 임시저장은 공실뉴스부동산만 50건 안에서 센다
  // 내 홈페이지 전용 — PRO 만, 공실뉴스 공실과 따로 20건 (2026-11-04)
  if (homepageOnly) {
    if (tier === 'free' || tier === 'user') return "'내 홈페이지만'은 공실뉴스부동산에서 고를 수 있어요.";
    if (tier === 'biz') return BIZ_NO_VACANCY;
    if (tier !== 'pro') return null; // 최고관리자는 한도 없음
    let hq = supabase.from('vacancies').select('id', { count: 'exact', head: true }).eq('owner_id', ownerId).eq('status', 'ACTIVE').eq('exposure_type', HOMEPAGE_ONLY);
    if (exceptId) hq = hq.neq('id', exceptId);
    const { count: hc, error: he } = await hq;
    if (he) return '광고 중인 공실 수를 확인하지 못했어요. 잠시 뒤 다시 해 주세요.';
    return (hc || 0) < L.proHomepageVacancies ? null : `내 홈페이지 전용 공실은 ${L.proHomepageVacancies}건까지 걸 수 있어요. 다른 공실의 광고를 내린 뒤 다시 해 주세요.`;
  }
  if (tier !== 'free' && tier !== 'pro' && tier !== 'biz') return null; // 일반회원은 아래 예전 규칙, 최고관리자는 없음
  // 비즈니스회원은 광고하는 일반 업체라 공실을 걸지 않는다 — 등급 값 0 = 못 건다 (2026-11-11 사장님: "빼줘", 전엔 0 = 제한 없음)
  const tierLimit = tier === 'free' ? L.freeVacancies : tier === 'pro' ? L.proVacancies : L.bizVacancies;
  const limit = m.use_custom_registration_limits && typeof m.max_vacancies === 'number' && m.max_vacancies > 0 ? m.max_vacancies : tierLimit;
  if (limit === null) return null;
  if (tier === 'biz' && limit <= 0) return BIZ_NO_VACANCY;
  // 공실뉴스에 거는 공실만 센다 — 내 홈페이지 전용은 따로 (값이 비어 있는 예전 공실도 공실뉴스 쪽)
  let q = supabase.from('vacancies').select('id', { count: 'exact', head: true }).eq('owner_id', ownerId).eq('status', 'ACTIVE').or(`exposure_type.is.null,exposure_type.neq.${HOMEPAGE_ONLY}`);
  if (exceptId) q = q.neq('id', exceptId);
  const { count, error } = await q;
  if (error) return '광고 중인 공실 수를 확인하지 못했어요. 잠시 뒤 다시 해 주세요.';
  if ((count || 0) < limit) return null;
  return tier === 'free'
    ? `광고 중인 공실은 ${limit}건까지 걸 수 있어요. 다른 공실의 광고를 내리거나, 공실뉴스부동산에서 ${L.proVacancies}건까지 걸 수 있어요.`
    : `광고 중인 공실은 ${limit}건까지 걸 수 있어요. 다른 공실의 광고를 내린 뒤 다시 해 주세요.`;
}

export async function createVacancy(data: {
  owner_id: string;
  owner_role: string;
  property_type: string;
  sub_category?: string;
  trade_type: string;
  deposit?: number;
  monthly_rent?: number;
  maintenance_fee?: number;
  commission_type?: string;
  commission_amount?: string;
  commission_etc?: string;
  supply_m2?: number;
  supply_py?: number;
  exclusive_m2?: number;
  exclusive_py?: number;
  room_count?: number;
  bath_count?: number;
  direction?: string;
  current_floor?: string;
  total_floor?: string;
  parking?: string;
  move_in_date?: string;
  options?: string[];
  sido?: string;
  sigungu?: string;
  dong?: string;
  detail_addr?: string;
  building_name?: string;
  apt_dong?: string;
  hosu?: string;
  address_exposure?: string;
  lat?: number;
  lng?: number;
  client_name?: string;
  client_phone?: string;
  owner_relation?: string;
  description?: string;
  realtor_commission?: string;
  exposure_type?: string;
  landlord_name?: string;
  landlord_phone?: string;
  landlord_memo?: string;
  consent?: boolean;
  infrastructure?: Record<string, string[]>;
  approval_year?: number;
  total_units?: number;
  status?: string;
  metadata?: any;
}) {
  const supabase = getAdminClient();

  try {
    // 1. 유저의 현재 요금제 및 기간 확인
    const { data: member } = await supabase.from('members').select('*').eq('id', data.owner_id).single();
    if (!member) return { success: false, error: "회원 정보를 찾을 수 없습니다." };
    
    // 유틸리티를 통해 실제 적용 중인 플랜(만료 시 free) 판별
    const plan = getEffectivePlan(member);
    
    // 2. 관리자가 아니면 한도 체크 — 부동산·비즈니스회원은 무료·스튜디오회원 모두 제한 없음 (2026-10-31 사장님: 공실이 많을수록 지역 뉴스가 는다)
    // (비즈니스회원은 아래 vacancyRoom 이 막는다 — 2026-11-11)
    const noLimit = ['REALTOR', '부동산회원', 'BIZ', '비즈니스회원'].includes(String(member.role || ''));
    if (plan !== 'admin' && !noLimit) {
      const { count, error: countErr } = await supabase
        .from('vacancies')
        .select('*', { count: 'exact', head: true })
        .eq('owner_id', data.owner_id)
        .neq('status', 'DELETED');
        
      if (countErr) return { success: false, error: "공실광고 개수 확인 중 오류가 발생했습니다." };
      
      const maxVacancies = member.max_vacancies ?? 5; // 요금제별 제한 (기본 5개)
      if ((count || 0) >= maxVacancies) {
        return { 
          success: false, 
          error: `기본 요금제의 공실광고 등록 한도(${maxVacancies}건)를 초과했습니다. 무제한 등록을 위해 요금제를 업그레이드해 주세요.` 
        };
      }
    }

    // 클라이언트가 보낸 status 존중 (DRAFT=임시저장, ACTIVE=바로발행)
    const status = data.status === 'DRAFT' ? 'DRAFT' : 'ACTIVE';
    {
      // 광고로 올리거나, 공실뉴스부동산의 임시저장(전체 50건 안) — 2026-11-10
      const full = await vacancyRoom(supabase, data.owner_id, undefined, isHomepageOnly(data), status === 'DRAFT');
      if (full) return { success: false, error: full };
    }

    const insertData = {
      ...data,
      status,
      deposit: data.deposit || 0,
      monthly_rent: data.monthly_rent || 0,
      maintenance_fee: data.maintenance_fee || 0,
      supply_m2: data.supply_m2 || null,
      supply_py: data.supply_py || null,
      exclusive_m2: data.exclusive_m2 || null,
      exclusive_py: data.exclusive_py || null,
      infrastructure: data.infrastructure || {},
    };

    const { data: result, error } = await supabase
      .from('vacancies')
      .insert(insertData)
      .select('id, vacancy_no')
      .single();

    if (error) return { success: false, error: error.message };
    // 아파트·오피스텔 공실은 주소(번지)로 단지를 정해 둔다 — 앱·웹 등록 모두 여기를 지난다 (2026-11-22, utils/complexLots.ts)
    await import("@/utils/complexLots").then((m) => m.linkVacancyComplex(supabase, String(result.id))).catch(() => {});
    clearServerMapCache();

    // 회원이 올린 공실은 최고관리자가 확인해야 하므로 알림을 남긴다
    if ((data.owner_role || "").toUpperCase() !== "ADMIN") {
      await createNotification({
        recipientRole: "ADMIN",
        type: "vacancy_new",
        title: "새 공실이 등록되었습니다",
        body: `${data.trade_type || ""} · ${data.property_type || ""}`.trim(),
        link: "/admin?menu=gongsil",
        mobileLink: "/m/admin/vacancy",
        sourceId: String(result.id),
      });
    }

    // 이 사무소·단지를 찜한 사람에게 🔔 새 공실 (2026-11-04)
    if (status === "ACTIVE") await import("@/utils/starAlerts").then((m) => m.alertVacancy(String(result.id))).catch(() => {});

    return { success: true, id: result.id, vacancy_no: result.vacancy_no };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ── 공실 사진 업로드 ──
export async function uploadVacancyPhoto(formData: FormData) {
  const file = formData.get('file') as File;
  let path = formData.get('path') as string;

  if (!file || !path) {
    return { success: false, error: "파일 또는 경로가 누락되었습니다." };
  }

  const supabase = getAdminClient();
  try {
    const __up = await webpForUpload(file, path); path = __up.path; // 사진은 무조건 WebP (2026-11-10)
    const { error } = await supabase.storage
      .from('vacancy_images')
      .upload(path, __up.body, { upsert: true, contentType: __up.contentType });

    if (error) return { success: false, error: error.message };

    const { data: urlData } = supabase.storage
      .from('vacancy_images')
      .getPublicUrl(path);

    return { success: true, url: urlData.publicUrl };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ── 공실 사진 DB 저장 ──
export async function saveVacancyPhoto(vacancyId: string, url: string, sortOrder: number) {
  const supabase = getAdminClient();
  try {
    const { error } = await supabase
      .from('vacancy_photos')
      .insert({ vacancy_id: vacancyId, url, sort_order: sortOrder });

    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ── 공실 사진 전체 동기화 (기존 데이터 삭제 후 새로 삽입) ──
export async function syncVacancyPhotos(vacancyId: string, urls: string[]) {
  const supabase = getAdminClient();
  try {
    // 1. 기존 사진 삭제
    await supabase.from('vacancy_photos').delete().eq('vacancy_id', vacancyId);
    
    // 2. 새 사진 URL 삽입
    if (urls.length > 0) {
      const insertData = urls.map((url, i) => ({
        vacancy_id: vacancyId,
        url,
        sort_order: i
      }));
      const { error } = await supabase.from('vacancy_photos').insert(insertData);
      if (error) return { success: false, error: error.message };
    }
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/* ── 공실 탭별 건수 초고속 조회 (HEAD 카운트 쿼리) ── */
export async function getVacancyTabCounts(options?: {
  role?: string;
  ownerId?: string;
  excludeOnbid?: boolean;
}) {
  const supabase = getAdminClient();
  try {
    let queryAll = supabase.from("vacancies").select("id", { count: "exact", head: true }).neq("status", "DELETED");
    // 광고중 = 공실뉴스에 거는 공실 · 홈페이지만 = 광고 중인 내 홈페이지 전용 공실 (2026-11-04 사장님: 탭 따로)
    let queryActive = supabase.from("vacancies").select("id", { count: "exact", head: true }).eq("status", "ACTIVE").or(`exposure_type.is.null,exposure_type.neq.${HOMEPAGE_ONLY}`);
    let queryHome = supabase.from("vacancies").select("id", { count: "exact", head: true }).eq("status", "ACTIVE").eq("exposure_type", HOMEPAGE_ONLY);
    let queryStopped = supabase.from("vacancies").select("id", { count: "exact", head: true }).eq("status", "STOPPED");
    let queryDraft = supabase.from("vacancies").select("id", { count: "exact", head: true }).eq("status", "DRAFT");

    if (options?.role !== "admin" && options?.ownerId) {
      const { data: user } = await supabase.from('members').select('role').eq('id', options.ownerId).single();
      if (user?.role !== 'SUPER_ADMIN' && user?.role !== 'ADMIN' && user?.role !== '최고관리자') {
        queryAll = queryAll.eq('owner_id', options.ownerId);
        queryActive = queryActive.eq('owner_id', options.ownerId);
        queryHome = queryHome.eq('owner_id', options.ownerId);
        queryStopped = queryStopped.eq('owner_id', options.ownerId);
        queryDraft = queryDraft.eq('owner_id', options.ownerId);
      }
    }

    if (options?.excludeOnbid) {
      // is_onbid 는 metadata->>'source_type' = 'ONBID' 를 stored 로 물린 생성 컬럼이다.
      // 이전의 .or("...is.null,...neq.ONBID") 는 JSONB 추출 + 부정 비교라 인덱스를 타지 못해
      // 11,477행을 전수 스캔했다. 등치 조건으로 바꿔 idx_vacancies_admin_list 를 태운다.
      queryAll = queryAll.eq('is_onbid', false);
      queryActive = queryActive.eq('is_onbid', false);
      queryHome = queryHome.eq('is_onbid', false);
      queryStopped = queryStopped.eq('is_onbid', false);
      queryDraft = queryDraft.eq('is_onbid', false);
    }

    const [resAll, resActive, resStopped, resDraft, resHome] = await Promise.all([
      queryAll,
      queryActive,
      queryStopped,
      queryDraft,
      queryHome,
    ]);

    return {
      success: true,
      data: {
        전체: resAll.count || 0,
        광고중: resActive.count || 0,
        광고종료: resStopped.count || 0,
        홈페이지만: resHome.count || 0,
        임시저장: resDraft.count || 0
      }
    };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/* ── 공실 전단지/보고서 상태 일괄 조회 ── */
export async function getVacancyFlyerStates(vacancyIds: string[]) {
  if (!vacancyIds || vacancyIds.length === 0) return { success: true, data: {} };
  const supabase = getAdminClient();
  try {
    const { data: flyers, error } = await supabase
      .from("vacancy_flyers")
      .select("vacancy_id, flyer_state")
      .in("vacancy_id", vacancyIds);

    if (error) return { success: false, error: error.message };

    const map: Record<string, { flyer: boolean; report: boolean }> = {};
    (flyers || []).forEach((f: any) => {
      const state = f.flyer_state;
      const hasFlyer = state ? (('flyer' in state) ? !!state.flyer : true) : false;
      const hasReport = state ? (('report' in state) ? !!state.report : false) : false;
      map[f.vacancy_id] = { flyer: hasFlyer, report: hasReport };
    });
    return { success: true, data: map };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

// ── 공실 목록 조회 ──
// --- Node.js Server-side Global Cache ---
let _serverVacanciesCache: string | null = null;
let _serverVacanciesCacheTime: number = 0;
const SERVER_CACHE_TTL = 3 * 60 * 1000; // 3분 캐시

/** 공실관리 상세검색 값 — 화면 입력 그대로(문자열). 금액 만원 · 면적 평 */
export type VacancyAdvSearch = {
  depositMin?: string; depositMax?: string;
  rentMin?: string; rentMax?: string;
  priceMin?: string; priceMax?: string;
  exMin?: string; exMax?: string;
  supMin?: string; supMax?: string;
  floor?: string;      // 전체 · 지하 · 1층 · 2층이상
  rooms?: string;      // 전체 · 1 · 2 · 3 · 4 (4 = 4개 이상)
  commission?: string; // 전체 · 공동중개 · 수수료25% …
};

const PYEONG_M2 = 3.305785;

/** 상세검색 조건을 공실 목록 쿼리에 붙인다. 층은 글자로 섞여 저장돼(2 · B1 · 2~5 · 저층 …) 범위 대신 묶음으로 찾는다. */
function applyAdvSearch(q: any, adv?: VacancyAdvSearch) {
  if (!adv) return q;
  const num = (v?: string) => { const n = Number(String(v ?? "").replace(/[^0-9.]/g, "")); return String(v ?? "").trim() !== "" && Number.isFinite(n) ? n : null; };
  const won = (v?: string) => { const n = num(v); return n === null ? null : Math.round(n * 10000); };
  // 매매는 매매가를 deposit 에 저장한다 — 보증금(전세·월세)과 매매가(매매)를 나눠 찾는다
  const dMin = won(adv.depositMin), dMax = won(adv.depositMax), pMin = won(adv.priceMin), pMax = won(adv.priceMax);
  const range = (lo: number | null, hi: number | null) => [lo !== null ? `deposit.gte.${lo}` : "", hi !== null ? `deposit.lte.${hi}` : ""].filter(Boolean);
  const hasD = dMin !== null || dMax !== null, hasP = pMin !== null || pMax !== null;
  if (hasD && hasP) {
    q = q.or(`and(trade_type.eq.매매,${range(pMin, pMax).join(",")}),and(trade_type.in.(전세,월세),${range(dMin, dMax).join(",")})`);
  } else if (hasP) {
    q = q.eq("trade_type", "매매");
    if (pMin !== null) q = q.gte("deposit", pMin);
    if (pMax !== null) q = q.lte("deposit", pMax);
  } else if (hasD) {
    q = q.in("trade_type", ["전세", "월세"]); // 경매 등은 빼고 (2026-12-09 시험에서 경매가 섞여 나옴)
    if (dMin !== null) q = q.gte("deposit", dMin);
    if (dMax !== null) q = q.lte("deposit", dMax);
  }
  const rMin = won(adv.rentMin), rMax = won(adv.rentMax);
  if (rMin !== null) q = q.gte("monthly_rent", rMin);
  if (rMax !== null) q = q.lte("monthly_rent", rMax);
  // 평 → ㎡ (끝값이 반올림으로 빠지지 않게 0.01㎡ 여유)
  const m2 = (v: string | undefined, edge: number) => { const n = num(v); return n === null ? null : Math.round((n * PYEONG_M2 + edge) * 100) / 100; };
  const eMin = m2(adv.exMin, -0.01), eMax = m2(adv.exMax, 0.01), sMin = m2(adv.supMin, -0.01), sMax = m2(adv.supMax, 0.01);
  if (eMin !== null) q = q.gte("exclusive_m2", eMin);
  if (eMax !== null) q = q.lte("exclusive_m2", eMax);
  if (sMin !== null) q = q.gte("supply_m2", sMin);
  if (sMax !== null) q = q.lte("supply_m2", sMax);
  if (adv.floor === "지하") q = q.or("current_floor.ilike.B*,current_floor.ilike.b*,current_floor.ilike.*지하*");
  else if (adv.floor === "1층") q = q.in("current_floor", ["1", "1층", "1F", "1f"]);
  else if (adv.floor === "2층이상") q = q.not("current_floor", "is", null).not("current_floor", "in", "(1,1층,1F,1f,ㅡ)").not("current_floor", "ilike", "B*").not("current_floor", "ilike", "*지하*");
  if (adv.rooms && adv.rooms !== "전체") {
    const n = Number(adv.rooms);
    if (n >= 4) q = q.gte("room_count", 4); else if (n > 0) q = q.eq("room_count", n);
  }
  // 중개보수 — 값이 비어 있는 예전 공실은 등록 화면 기본값(공동중개)으로 본다
  if (adv.commission && adv.commission !== "전체") {
    q = adv.commission === "공동중개" ? q.or("realtor_commission.is.null,realtor_commission.eq.공동중개") : q.eq("realtor_commission", adv.commission);
  }
  return q;
}

export async function getVacancies(options?: {
  ownerId?: string;
  status?: string;
  all?: boolean;
  page?: number;
  limit?: number;
  vacancyNo?: string;
  tradeType?: string;
  propertyType?: string;
  subCategory?: string;
  searchKeyword?: string;
  excludeOnbid?: boolean;
  /** public = 공실뉴스에 거는 공실만(광고중 탭) · homepage = 내 홈페이지 전용만(홈페이지만 탭) — 2026-11-04 */
  exposure?: "public" | "homepage";
  stringify?: boolean;
  /** 관리자 목록 화면 전용. 표에 실제로 그려지는 컬럼만 조회한다.
   *  metadata(JSONB 통째), agencies(*), vacancy_photos 조인을 제외해 전송량과 조인 비용을 줄인다.
   *  기존 호출처의 응답 형태를 바꾸지 않기 위해 명시적으로 켠 경우에만 적용된다. */
  slim?: boolean;
  /** 공실관리 상세검색 (2026-12-09 사장님) — 금액은 만원, 면적은 평으로 받는다. 빈 값은 조건 없음 */
  adv?: VacancyAdvSearch;
}) {
  // 1. 서버 캐시 확인 (전체 조회 & stringify 옵션 시에만 적용)
  if (options?.all && options?.stringify) {
    if (_serverVacanciesCache && (Date.now() - _serverVacanciesCacheTime < SERVER_CACHE_TTL)) {
      return { success: true, data: _serverVacanciesCache };
    }
  }

  const supabase = getAdminClient();
  try {
    const selectFields = 'id, vacancy_no, owner_id, status, trade_type, property_type, sub_category, deposit, monthly_rent, maintenance_fee, sido, sigungu, dong, building_name, lat, lng, created_at, address_exposure, exposure_type, realtor_commission, room_count, bath_count, exclusive_m2, supply_m2, parking, total_floor, current_floor, direction, move_in_date, client_name, client_phone, themes, options, metadata, members!vacancies_owner_id_fkey(name, email, role, phone, sns_links, profile_image_url, agencies(*)), vacancy_photos(url, sort_order)';

    // 관리자 공실목록 표가 실제로 읽는 컬럼만 담은 축소 select (VacancySection 기준)
    // detail_addr / apt_dong / hosu 는 VacancySection 이 주소 칸에 그리는데 기존 selectFields 에
    // 빠져 있어 상세주소·동·호수가 표시되지 않았다. 축소 select 에서는 포함시켜 정상 표시한다.
    const slimSelectFields = 'id, vacancy_no, owner_id, status, exposure_type, trade_type, property_type, sub_category, deposit, monthly_rent, sido, sigungu, dong, detail_addr, building_name, apt_dong, hosu, created_at, room_count, exclusive_m2, supply_m2, current_floor, client_name, client_phone, members!vacancies_owner_id_fkey(name, phone, role, agencies(name))';

    // 만약 페이지네이션이 명시된 경우, 단일 쿼리로 최적화해서 수행
    if (options?.page && options?.limit) {
      const from = (options.page - 1) * options.limit;
      const to = from + options.limit - 1;

      // select 문자열은 변수로 받아 string 으로 넓힌다.
      // .select() 인자에 삼항연산자를 인라인으로 두면 PostgREST 가 두 select 리터럴의
      // 결과 타입 union 을 전개하려다 TS2590(union type too complex) 을 낸다.
      const pageSelectFields: string = options?.slim ? slimSelectFields : selectFields;

      let pageQuery = supabase
        .from('vacancies')
        .select(pageSelectFields, { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, to);

      // 역할별 필터
      if (options?.ownerId && !options?.all) {
        const { data: user } = await supabase.from('members').select('role').eq('id', options.ownerId).single();
        if (user?.role !== 'SUPER_ADMIN' && user?.role !== 'ADMIN' && user?.role !== '최고관리자') {
          pageQuery = pageQuery.eq('owner_id', options.ownerId);
        }
      }

      // 노출 필터 — 광고중 탭 / 홈페이지만 탭 (2026-11-04)
      if (options?.exposure === "homepage") pageQuery = pageQuery.eq('exposure_type', HOMEPAGE_ONLY);
      else if (options?.exposure === "public") pageQuery = pageQuery.or(`exposure_type.is.null,exposure_type.neq.${HOMEPAGE_ONLY}`);

      // 상태 필터 (삭제된 것 제외)
      if (options?.status) {
        pageQuery = pageQuery.eq('status', options.status);
      } else {
        pageQuery = pageQuery.neq('status', 'DELETED');
      }

      // 추가적인 검색 필터
      if (options?.vacancyNo) {
        pageQuery = pageQuery.eq('vacancy_no', parseInt(options.vacancyNo, 10));
      }
      if (options?.tradeType && options.tradeType !== "전체") {
        pageQuery = pageQuery.eq('trade_type', options.tradeType);
      }
      if (options?.searchKeyword) {
        const p = `%${options.searchKeyword}%`;
        pageQuery = pageQuery.or(`sido.ilike.${p},sigungu.ilike.${p},dong.ilike.${p},building_name.ilike.${p},client_name.ilike.${p},client_phone.ilike.${p}`);
      }
      if (options?.excludeOnbid) {
        pageQuery = pageQuery.eq('is_onbid', false);
      }
      if (options?.propertyType && options.propertyType !== "전체") {
        pageQuery = pageQuery.eq('property_type', options.propertyType);
      }
      if (options?.subCategory && options.subCategory !== "전체") {
        pageQuery = pageQuery.eq('sub_category', options.subCategory);
      }
      pageQuery = applyAdvSearch(pageQuery, options?.adv);

      const { data, error, count } = await pageQuery;
      if (error) {
        console.error("DEBUG SUPABASE ERROR:", error);
        return { success: false, error: error.message };
      }

      // slim 여부에 따라 select 컬럼이 달라져 행 타입이 정적으로 결정되지 않으므로 명시적으로 받는다
      const lightData = ((data || []) as any[]).map((v: any) => {
        const { infrastructure, description, metadata, members, vacancy_photos, ...rest } = v;
        const lightMetadata = metadata ? {
          cltrUsgLclsCtgrNm: metadata.cltrUsgLclsCtgrNm,
          cltrUsgMclsCtgrNm: metadata.cltrUsgMclsCtgrNm,
          cltrUsgSclsCtgrNm: metadata.cltrUsgSclsCtgrNm,
          cltrMngNo: metadata.cltrMngNo,
          cltr_mng_no: metadata.cltr_mng_no,
          bldSqms: metadata.bldSqms,
          landSqms: metadata.landSqms || metadata.ldSqms,
          cltrAr: metadata.cltrAr,
          apslEvlAmt: metadata.apslEvlAmt,
          appraisal_price: metadata.appraisal_price,
          lowstBidPrcIndctCont: metadata.lowstBidPrcIndctCont,
          lowest_bid_price: metadata.lowest_bid_price,
          pblctBgnDtm: metadata.pblctBgnDtm,
          bid_start_date: metadata.bid_start_date,
          pbctCnt: Number(metadata.fail_count ?? metadata.usbdNft ?? metadata.pbctCnt ?? metadata.pbct_cnt ?? 0) || 0,
          fail_count: Number(metadata.fail_count ?? metadata.usbdNft ?? metadata.pbctCnt ?? metadata.pbct_cnt ?? 0) || 0,
          usbdNft: Number(metadata.usbdNft ?? metadata.fail_count ?? metadata.pbctCnt ?? 0) || 0,
          discount_rate: metadata.discount_rate,
        } : {};
        return { ...rest, metadata: lightMetadata, members, vacancy_photos };
      });

      return { success: true, data: lightData, count: count || 0 };
    }

    // 순차 while 루프 대신 병렬 Promise.all로 최대 10,000건을 한 번에 병렬 조회하여 속도 비약적 향상
    const PAGE_SIZE = 1000;
    const MAX_PAGES = 10; // 최대 10,000건
    
    // Check role before loop
    let isFilteredRole = false;
    if (options?.ownerId && !options?.all) {
      const { data: user } = await supabase.from('members').select('role').eq('id', options.ownerId).single();
      if (user?.role !== 'SUPER_ADMIN' && user?.role !== 'ADMIN' && user?.role !== '최고관리자') {
        isFilteredRole = true;
      }
    }

    const promises = [];
    for (let i = 0; i < MAX_PAGES; i++) {
      const from = i * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      let pageQuery = supabase
        .from('vacancies')
        .select(selectFields)
        .order('created_at', { ascending: false })
        .range(from, to);

      // 역할별 필터
      if (isFilteredRole) {
        pageQuery = pageQuery.eq('owner_id', options!.ownerId);
      }

      // 상태 필터 (삭제된 것 제외)
      if (options?.status) {
        pageQuery = pageQuery.eq('status', options.status);
      } else {
        pageQuery = pageQuery.neq('status', 'DELETED');
      }

      if (options?.excludeOnbid) {
        pageQuery = pageQuery.eq('is_onbid', false);
      }

      promises.push(pageQuery);
    }

    const results = await Promise.all(promises);
    let allData: any[] = [];
    let page = 0;

    for (const res of results) {
      if (res.error) {
        console.error("DEBUG SUPABASE ERROR:", res.error);
        return { success: false, error: res.error.message };
      }
      if (res.data && res.data.length > 0) {
        allData = allData.concat(res.data);
        page++;
        if (res.data.length < PAGE_SIZE) break; // 더 이상 데이터가 없으면 중단
      } else {
        break;
      }
    }

    console.log(`📊 getVacancies: 총 ${allData.length}건 로드 (${page}페이지)`);
    
    // 공개 전체 목록(all)에는 내 홈페이지 전용 공실을 넣지 않는다 (2026-11-04)
    if (options?.all) allData = allData.filter((v) => !isHomepageOnly(v));
    const lightData = allData.map(v => {
      const { infrastructure, description, metadata, members, vacancy_photos, ...rest } = v;
      const lightMetadata = metadata ? {
        cltrUsgLclsCtgrNm: metadata.cltrUsgLclsCtgrNm,
        cltrUsgMclsCtgrNm: metadata.cltrUsgMclsCtgrNm,
        cltrUsgSclsCtgrNm: metadata.cltrUsgSclsCtgrNm,
        cltrMngNo: metadata.cltrMngNo,
        cltr_mng_no: metadata.cltr_mng_no,
        bldSqms: metadata.bldSqms,
        landSqms: metadata.landSqms || metadata.ldSqms,
        cltrAr: metadata.cltrAr,
        apslEvlAmt: metadata.apslEvlAmt,
        appraisal_price: metadata.appraisal_price,
        lowstBidPrcIndctCont: metadata.lowstBidPrcIndctCont,
        lowest_bid_price: metadata.lowest_bid_price,
        pblctBgnDtm: metadata.pblctBgnDtm,
        bid_start_date: metadata.bid_start_date,
        pbctCnt: Number(metadata.fail_count ?? metadata.usbdNft ?? metadata.pbctCnt ?? metadata.pbct_cnt ?? 0) || 0,
        fail_count: Number(metadata.fail_count ?? metadata.usbdNft ?? metadata.pbctCnt ?? metadata.pbct_cnt ?? 0) || 0,
        usbdNft: Number(metadata.usbdNft ?? metadata.fail_count ?? metadata.pbctCnt ?? 0) || 0,
        discount_rate: metadata.discount_rate,
      } : {};
      return { ...rest, metadata: lightMetadata, members, vacancy_photos };
    });

    const finalData = lightData || [];
    const resultString = options?.stringify ? JSON.stringify(finalData) : finalData;

    // 캐시에 저장
    if (options?.all && options?.stringify) {
      _serverVacanciesCache = resultString as string;
      _serverVacanciesCacheTime = Date.now();
    }

    return { success: true, data: resultString };
  } catch (error: any) {
    console.error("DEBUG TRY/CATCH ERROR:", error);
    return { success: false, error: error.message };
  }
}

export async function getVacancyCountByKeyword(keyword: string) {
  const supabase = getAdminClient();
  try {
    const trimmed = keyword.trim();
    if (!trimmed) return { success: true, count: 0 };

    let orConditions = `dong.ilike.%${trimmed}%,sigungu.ilike.%${trimmed}%,sido.ilike.%${trimmed}%,building_name.ilike.%${trimmed}%,detail_addr.ilike.%${trimmed}%`;
    if (/^\d+$/.test(trimmed)) {
      orConditions += `,vacancy_no.eq.${trimmed}`;
    }
    orConditions += `,metadata->>cltrMngNo.ilike.%${trimmed}%,metadata->>cltr_mng_no.ilike.%${trimmed}%`;

    const { count, error } = await supabase
      .from('vacancies')
      .select('id', { count: 'exact', head: true })
      .neq('status', 'DELETED')
      .or(orConditions)
      .or(`exposure_type.is.null,exposure_type.neq.${HOMEPAGE_ONLY}`); // 홈페이지만 공실은 검색에도 안 나온다 (2026-11-09)

    if (error) return { success: false, error: error.message };
    return { success: true, count: count || 0 };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

// ── 공실 상세 조회 ──
export async function getVacancyDetail(vacancyId: string) {
  const supabase = getAdminClient();
  try {
    // 세 조회는 서로 의존하지 않는다. 직렬로 두면 왕복 3회가 그대로 합산되므로 병렬로 묶는다.
    // Flyer 는 테이블이 없을 수도 있어 reject 되더라도 전체가 깨지지 않도록 개별적으로 삼킨다.
    const flyerPromise = supabase
      .from('vacancy_flyers')
      .select('*')
      .eq('vacancy_id', vacancyId)
      .maybeSingle()
      .then((res: any) => res, (e: any) => {
        console.warn("vacancy_flyers table load skipped or failed:", e);
        return { data: null, error: e };
      });

    const [detailRes, photoRes, flyerRes] = await Promise.all([
      supabase
        .from('vacancies')
        .select('*, members!vacancies_owner_id_fkey(name, email, role, phone, sns_links, profile_image_url, agencies(*)), vacancy_photos(url, sort_order)')
        .eq('id', vacancyId)
        .single(),
      supabase
        .from('vacancy_photos')
        .select('*')
        .eq('vacancy_id', vacancyId)
        .order('sort_order', { ascending: true }),
      flyerPromise,
    ]);

    if (detailRes.error) return { success: false, error: detailRes.error.message };

    return {
      success: true,
      data: detailRes.data,
      photos: photoRes.data || [],
      flyer: flyerRes.error ? null : (flyerRes.data ?? null)
    };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ── 물건관리번호(cltrMngNo)로 경매 매물 조회 ──
export async function getVacancyByMngNo(mngNo: string) {
  const supabase = getAdminClient();
  try {
    const { data, error } = await supabase
      .from('vacancies')
      .select('*, members!vacancies_owner_id_fkey(name, email, role, phone, sns_links, profile_image_url, agencies(*)), vacancy_photos(url, sort_order)')
      .eq('trade_type', '경매')
      .eq('status', 'ACTIVE')
      .or(`metadata->>cltrMngNo.eq.${mngNo},metadata->>cltr_mng_no.eq.${mngNo}`)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) return { success: false, error: error.message };
    if (!data) return { success: false, error: '해당 물건관리번호의 매물을 찾을 수 없습니다.' };

    return { success: true, data };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ── 공실번호(vacancy_no)로 매물 조회 ──
export async function getVacancyByVacancyNo(vacancyNo: number) {
  const supabase = getAdminClient();
  try {
    const { data, error } = await supabase
      .from('vacancies')
      .select('*, members!vacancies_owner_id_fkey(name, email, role, phone, sns_links, profile_image_url, agencies(*)), vacancy_photos(url, sort_order)')
      .eq('vacancy_no', vacancyNo)
      .neq('status', 'DELETED')
      .or(`exposure_type.is.null,exposure_type.neq.${HOMEPAGE_ONLY}`) // 홈페이지만 공실은 번호로도 안 찾아진다 (2026-11-09)
      .maybeSingle();

    if (error) return { success: false, error: error.message };
    return { success: true, data };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}


/**
 * 회원 홈페이지 검색 — 공실번호로 찾기 (2026-12-02 사장님: 머리줄 [물건 접수] 옆 검색)
 *  그 홈페이지에서 열 수 있는 공실만 — 주인 매물이거나 공실네트워크 매물(isNetworkVacancy). 아니면 없다고 한다
 */
export async function findSiteVacancyByNo(subdomain: string, no: number): Promise<{ id: string } | null> {
  const n = Math.floor(Number(no));
  if (!subdomain || !Number.isFinite(n) || n <= 0) return null;
  const supabase = getAdminClient();
  try {
    const { data: site } = await supabase.from('homepage_settings').select('owner_id').eq('subdomain', subdomain).maybeSingle();
    const ownerId = site?.owner_id ? String(site.owner_id) : "";
    if (!ownerId) return null;
    const { data: v } = await supabase.from('vacancies')
      .select('id, owner_id, owner_role, exposure_type, status, trade_type, property_type, sub_category')
      .eq('vacancy_no', n).eq('status', 'ACTIVE').maybeSingle();
    if (!v) return null;
    if (v.owner_id === ownerId || (await isNetworkVacancy(v, ownerId))) return { id: String(v.id) };
    return null;
  } catch {
    return null;
  }
}

/** 경매 관리번호(예: 2026-0700-039502)로 전체에서 찾기 — 지도에 불러온 것 밖의 경매도 (2026-11-05 사장님: 검색 고쳐줘) */
export async function getAuctionByMngNo(mngNo: string) {
  const q = String(mngNo || "").trim();
  if (!/^[\d-]{6,30}$/.test(q)) return { success: false, error: "경매번호 형식이 아니에요." };
  const supabase = getAdminClient();
  try {
    const { data, error } = await supabase
      .from('vacancies')
      .select('*, members!vacancies_owner_id_fkey(name, email, role, phone, sns_links, profile_image_url, agencies(*)), vacancy_photos(url, sort_order)')
      .eq('trade_type', '경매')
      .neq('status', 'DELETED')
      .ilike('metadata->>cltrMngNo', `%${q}%`)
      .limit(1)
      .maybeSingle();
    if (error) return { success: false, error: error.message };
    return { success: true, data };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ── 공실 상태 변경 (광고중 ↔ 광고종료, 승인 등) ──
export async function updateVacancyStatus(vacancyId: string, newStatus: string) {
  const supabase = getAdminClient();
  try {
    if (newStatus === 'ACTIVE') {
      const { data: v } = await supabase.from('vacancies').select('owner_id, status, exposure_type').eq('id', vacancyId).maybeSingle();
      if (v && v.status !== 'ACTIVE' && v.owner_id) {
        const full = await vacancyRoom(supabase, v.owner_id, vacancyId, isHomepageOnly(v));
        if (full) return { success: false, error: full };
      }
    }
    const { error } = await supabase
      .from('vacancies')
      .update({ status: newStatus })
      .eq('id', vacancyId);

    if (error) return { success: false, error: error.message };
    clearServerMapCache();
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ── 공실 수정 ──
export async function updateVacancy(vacancyId: string, updates: Record<string, any>) {
  const supabase = getAdminClient();
  try {
    // 광고로 바꾸거나, 광고 중에 노출을 바꿔 다른 칸(공실뉴스 ↔ 내 홈페이지 전용)으로 옮길 때 한도를 본다
    if (updates?.status === 'ACTIVE' || updates?.exposure_type !== undefined) {
      const { data: v } = await supabase.from('vacancies').select('owner_id, status, exposure_type').eq('id', vacancyId).maybeSingle();
      const nextStatus = updates?.status ?? v?.status;
      const nextHome = isHomepageOnly({ exposure_type: updates?.exposure_type ?? v?.exposure_type });
      if (v && v.owner_id && nextStatus === 'ACTIVE' && (v.status !== 'ACTIVE' || nextHome !== isHomepageOnly(v))) {
        const full = await vacancyRoom(supabase, v.owner_id, vacancyId, nextHome);
        if (full) return { success: false, error: full };
      }
    }
    const { error } = await supabase
      .from('vacancies')
      .update(updates)
      .eq('id', vacancyId);

    if (error) return { success: false, error: error.message };
    // 자리·종류가 바뀌었으면 단지를 다시 정한다 (2026-11-22)
    if (['lat', 'lng', 'property_type', 'sub_category', 'trade_type', 'complex_id'].some((k) => k in (updates || {}))) {
      await import("@/utils/complexLots").then((m) => m.linkVacancyComplex(supabase, vacancyId)).catch(() => {});
    }
    clearServerMapCache();
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ── 공실 삭제 (Soft Delete) ──
export async function deleteVacancy(vacancyId: string) {
  const supabase = getAdminClient();
  try {
    const { error } = await supabase
      .from('vacancies')
      .update({ status: 'DELETED' })
      .eq('id', vacancyId);

    if (error) return { success: false, error: error.message };
    clearServerMapCache();
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ── 중개소 정보 조회 ──
export async function getAgencyInfo(ownerId: string) {
  const supabase = getAdminClient();
  try {
    const { data, error } = await supabase.from('agencies').select('*').eq('owner_id', ownerId).single();
    if (error) return { success: false, error: error.message };
    return { success: true, data };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}


// --- Node.js Server-side Global & Regional Cache for Map ---
let _serverMapCache: any[] | null = null;
let _serverMapCacheTime: number = 0;
const SERVER_MAP_CACHE_TTL = 3 * 60 * 1000; // 3분 캐시

// 영역별/조건별 캐시 (최대 200개, 60초 TTL)
const _regionMapCache = new Map<string, { time: number; data: any[] }>();
const REGION_CACHE_TTL = 60 * 1000; // 60초 캐시
const MAX_REGION_CACHE_SIZE = 200;

export async function clearServerMapCache() {
  _serverMapCache = null;
  _serverMapCacheTime = 0;
  _regionMapCache.clear();
}

function getMapCacheKey(options?: any): string | null {
  if (!options) return "global";
  if (options.ownerId || options.siteOwnerId) return null; // 특정 중개사 전용 조회·홈페이지 공실네트워크는 캐시 생략
  if (options.bbox) {
    const swLat = options.bbox.swLat.toFixed(2);
    const swLng = options.bbox.swLng.toFixed(2);
    const neLat = options.bbox.neLat.toFixed(2);
    const neLng = options.bbox.neLng.toFixed(2);
    return `bbox_${swLat}_${swLng}_${neLat}_${neLng}_${options.is_auction ?? ''}`;
  }
  if (options.sido || options.sigungu || options.dong) {
    return `addr_${options.sido || ''}_${options.sigungu || ''}_${options.dong || ''}_${options.is_auction ?? ''}`;
  }
  return "global";
}

export async function getVacanciesForMap(options?: {
  bbox?: {
    swLat: number;
    swLng: number;
    neLat: number;
    neLng: number;
  };
  sido?: string;
  sigungu?: string;
  dong?: string;
  is_auction?: boolean; // 🚀 경공매 모드 스위치 지원을 위한 옵션 정의
  limit?: number; // ⚡️ 로딩 성능 비약적 향상을 위한 limit 파라미터 추가
  ownerId?: string; // 🏢 특정 중개사 매물 필터링용 옵션 추가
  includePhotos?: boolean;
  /** 중개사 홈페이지 공실네트워크 (2026-12-01): 그 홈페이지 주인 매물(홈페이지만 포함) + 공실네트워크 매물만 */
  siteOwnerId?: string;
}) {
  const supabase = getAdminClient();
  try {
    const isGlobalFetch = !options?.bbox && !options?.sido && !options?.sigungu && !options?.dong && options?.is_auction === undefined && !options?.ownerId && !options?.siteOwnerId;
    
    // 1. 글로벌 캐시 확인
    if (isGlobalFetch) {
      if (_serverMapCache && (Date.now() - _serverMapCacheTime < SERVER_MAP_CACHE_TTL)) {
        return { success: true, data: _serverMapCache };
      }
    } else {
      // 2. 지역/BBox 캐시 확인
      const cacheKey = getMapCacheKey(options);
      if (cacheKey) {
        const cached = _regionMapCache.get(cacheKey);
        if (cached && (Date.now() - cached.time < REGION_CACHE_TTL)) {
          return { success: true, data: cached.data };
        }
      }
    }

    const batchSize = 1000;
    const defaultMapLimit = 1200;
    const maxLimit = Math.min(options?.limit ?? defaultMapLimit, 2000);
    // 홈/지도 초기 로딩은 전체 10,000건 풀 로드 대신 제한된 범위만 가져와 초기 응답을 줄인다.
    const pages = Math.max(1, Math.min(2, Math.ceil(maxLimit / batchSize)));
    const promises = [];
    // 홈페이지 공실네트워크는 주인이 가져온 물건만 (2026-12-10 사장님 회의: 직접 보고 고른 것만 내 광고)
    const sitePicks = options?.siteOwnerId && NETWORK_PICKS_ONLY ? await sitePickedIds(supabase, options.siteOwnerId) : [];
    const mapSelectFields = `id, vacancy_no, owner_id, lat, lng, trade_type, property_type, sub_category, deposit, monthly_rent, maintenance_fee, sido, sigungu, dong, detail_addr, building_name, hosu, exclusive_m2, supply_m2, room_count, bath_count, direction, parking, current_floor, total_floor, move_in_date, owner_role, realtor_commission, commission_type, status, themes, options, address_exposure, exposure_type, created_at, metadata${options?.includePhotos === false ? "" : ", vacancy_photos(url, sort_order)"}`;
    
    for (let i = 0; i < pages; i++) {
      let pageQuery = supabase
        .from('vacancies')
        .select(mapSelectFields)
        .eq('status', 'ACTIVE')
        .or(options?.siteOwnerId
          // 홈페이지 공실네트워크: 주인 매물 전부 + 주인이 가져온 네트워크 물건 — getNetworkVacancies 와 같은 기준 (2026-12-10)
          ? (!NETWORK_PICKS_ONLY ? `owner_id.eq.${options.siteOwnerId},and(owner_role.neq.ADMIN,or(exposure_type.eq."부동산노출 + 일반인노출",owner_role.eq.USER))` : sitePicks.length ? `owner_id.eq.${options.siteOwnerId},and(id.in.(${sitePicks.join(",")}),owner_role.neq.ADMIN,or(exposure_type.eq."부동산노출 + 일반인노출",owner_role.eq.USER))` : `owner_id.eq.${options.siteOwnerId}`)
          : `exposure_type.is.null,exposure_type.neq.${HOMEPAGE_ONLY}`) // 내 홈페이지만 공실은 공실뉴스 지도·목록에 안 나온다 (2026-11-09 사장님)
        .not('lat', 'is', null)
        .not('lng', 'is', null);

      if (options?.ownerId) {
        pageQuery = pageQuery.eq('owner_id', options.ownerId);
      }

      if (options?.is_auction !== undefined) {
        if (options.is_auction) {
          pageQuery = pageQuery.eq('trade_type', '경매');
        } else {
          pageQuery = pageQuery.neq('trade_type', '경매');
        }
      }

      if (options?.bbox) {
        pageQuery = pageQuery
          .gte('lat', options.bbox.swLat)
          .lte('lat', options.bbox.neLat)
          .gte('lng', options.bbox.swLng)
          .lte('lng', options.bbox.neLng);
      }

      if (options?.sido) {
        pageQuery = pageQuery.eq('sido', options.sido);
      }
      if (options?.sigungu) {
        pageQuery = pageQuery.eq('sigungu', options.sigungu);
      }
      if (options?.dong) {
        pageQuery = pageQuery.eq('dong', options.dong);
      }

      pageQuery = pageQuery
        .order('created_at', { ascending: false })
        .range(i * batchSize, (i + 1) * batchSize - 1);
      
      promises.push(pageQuery);
    }

    const results = await Promise.all(promises);
    let combinedData: any[] = [];
    for (const res of results) {
      if (res.error) return { success: false, error: res.error.message };
      if (res.data) {
        combinedData = combinedData.concat(res.data);
        // If a page returns fewer than 1000 rows, we reached the end of the records
        if (res.data.length < batchSize) break;
      }
    }

    // 공실뉴스 지도·목록에는 내 홈페이지 전용 공실을 넣지 않는다 (2026-11-04)
    // 홈페이지 공실네트워크: 주인이 숨긴 종류는 뺀다 (주인 매물은 그대로)
    const kindsOff = options?.siteOwnerId ? await siteKindsOff(supabase, options.siteOwnerId) : [];
    const lightData = combinedData.filter((v: any) => (options?.siteOwnerId && v.owner_id === options.siteOwnerId) || (!isHomepageOnly(v) && (!options?.siteOwnerId || networkKindShown(v, kindsOff)))).map(v => {
      const { metadata, vacancy_photos, ...rest } = v;
      const lightMetadata = metadata ? {
        cltrUsgLclsCtgrNm: metadata.cltrUsgLclsCtgrNm,
        cltrUsgMclsCtgrNm: metadata.cltrUsgMclsCtgrNm,
        cltrUsgSclsCtgrNm: metadata.cltrUsgSclsCtgrNm,
        cltrMngNo: metadata.cltrMngNo,
        cltr_mng_no: metadata.cltr_mng_no,
        bldSqms: metadata.bldSqms,
        landSqms: metadata.landSqms || metadata.ldSqms,
        cltrAr: metadata.cltrAr,
        apslEvlAmt: metadata.apslEvlAmt,
        appraisal_price: metadata.appraisal_price,
        lowstBidPrcIndctCont: metadata.lowstBidPrcIndctCont,
        lowest_bid_price: metadata.lowest_bid_price,
        pblctBgnDtm: metadata.pblctBgnDtm,
        bid_start_date: metadata.bid_start_date,
        pbctCnt: Number(metadata.fail_count ?? metadata.usbdNft ?? metadata.pbctCnt ?? metadata.pbct_cnt ?? 0) || 0,
        fail_count: Number(metadata.fail_count ?? metadata.usbdNft ?? metadata.pbctCnt ?? metadata.pbct_cnt ?? 0) || 0,
        usbdNft: Number(metadata.usbdNft ?? metadata.fail_count ?? metadata.pbctCnt ?? 0) || 0,
        discount_rate: metadata.discount_rate,
        // 블럭지도검색 리스트보기 [건축년도] 칸 (2026-12-10)
        approval_year: metadata.approval_year,
        use_approval_date: metadata.use_approval_date,
      } : {};
      return { ...rest, metadata: lightMetadata, vacancy_photos };
    });

    if (isGlobalFetch) {
      _serverMapCache = lightData;
      _serverMapCacheTime = Date.now();
    } else {
      const cacheKey = getMapCacheKey(options);
      if (cacheKey) {
        if (_regionMapCache.size >= MAX_REGION_CACHE_SIZE) {
          const oldestKey = _regionMapCache.keys().next().value;
          if (oldestKey) _regionMapCache.delete(oldestKey);
        }
        _regionMapCache.set(cacheKey, { time: Date.now(), data: lightData });
      }
    }

    return { success: true, data: lightData };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getVacancyListByKeyword(keyword: string) {
  const supabase = getAdminClient();
  try {
    const trimmed = keyword.trim();
    if (!trimmed) return { success: true, data: [] };

    let orConditions = `dong.ilike.%${trimmed}%,sigungu.ilike.%${trimmed}%,sido.ilike.%${trimmed}%,building_name.ilike.%${trimmed}%,detail_addr.ilike.%${trimmed}%`;
    if (/^\d+$/.test(trimmed)) {
      orConditions += `,vacancy_no.eq.${trimmed}`;
    }
    orConditions += `,metadata->>cltrMngNo.ilike.%${trimmed}%,metadata->>cltr_mng_no.ilike.%${trimmed}%`;

    const { data, error } = await supabase
      .from('vacancies')
      .select('*, members!vacancies_owner_id_fkey(name, email, role, phone, sns_links, profile_image_url, agencies(*)), vacancy_photos(url, sort_order)')
      .neq('status', 'DELETED')
      .or(orConditions)
      .or(`exposure_type.is.null,exposure_type.neq.${HOMEPAGE_ONLY}`) // 홈페이지만 공실은 검색에도 안 나온다 (2026-11-09)
      .order('created_at', { ascending: false });

    if (error) throw error;
    const withImages = data?.map(v => ({ ...v, images: v.vacancy_photos ? [...v.vacancy_photos].sort((a: any, b: any) => a.sort_order - b.sort_order).map((p: any) => p.url) : [] })) || [];
    return { success: true, data: withImages };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ── 특정 회원의 공실 목록 조회 (기자 프로필용, role 무관하게 항상 owner_id 필터) ──
/** includeHomepageOnly — 내 물건접수홈페이지(sites)·홈페이지 편집에서만 true. 기자 페이지 등 공실뉴스 화면은 빼고 (2026-11-04) */
export async function getVacanciesByOwnerId(ownerId: string, opts?: { includeHomepageOnly?: boolean }) {
  const supabase = getAdminClient();
  try {
    const { data, error } = await supabase
      .from('vacancies')
      .select('*, members!vacancies_owner_id_fkey(name, email, role, phone, sns_links, profile_image_url, agencies(*)), vacancy_photos(url, sort_order)')
      .eq('owner_id', ownerId)
      .eq('status', 'ACTIVE')
      .order('created_at', { ascending: false });

    if (error) return { success: false, error: error.message };

    const withImages = (data || []).filter((v: any) => opts?.includeHomepageOnly || !isHomepageOnly(v)).map(v => ({
      ...v,
      images: v.vacancy_photos
        ? [...v.vacancy_photos].sort((a: any, b: any) => a.sort_order - b.sort_order).map((p: any) => p.url)
        : [],
    }));

    return { success: true, data: withImages };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * 공실네트워크 — 부동산 홈페이지에 보이는 다른 부동산의 매물 (2026-12-01 사장님: 광고중 = 네트워크 광고)
 *  · 부동산이 올린 매물: 광고중 + "부동산노출 + 일반인노출"만 (부동산노출·홈페이지전용은 빼기)
 *  · 일반인(임대인 등)이 올린 매물: 광고중이면 **무조건** 공실네트워크 매물 (12-01 사장님)
 *  · 홈페이지 주인 매물은 추천공실로 따로 오므로 빼고, 관리자(공실뉴스) 계정 자료도 뺀다
 *  · 지도에 찍을 것이라 좌표 있는 것만, 카드·말풍선에 쓰는 칸만 읽는다
 */
/** 홈페이지 주인이 공실네트워크에서 숨긴 종류 (편집기 [공실네트워크]) */
async function siteKindsOff(supabase: any, ownerId: string): Promise<string[]> {
  try {
    const { data } = await supabase.from('homepage_settings').select('design_settings').eq('owner_id', ownerId).maybeSingle();
    const off = data?.design_settings?.intake?.network_kinds_off;
    return Array.isArray(off) ? off : [];
  } catch { return []; }
}

/** 홈페이지 주인이 경매·공매를 보이게 했나 — 기본은 켜짐 (2026-12-02 사장님: 경매·공매는 기본으로, 끌 수 있게) */
async function siteAuctionOn(supabase: any, ownerId: string): Promise<boolean> {
  try {
    const { data } = await supabase.from('homepage_settings').select('design_settings').eq('owner_id', ownerId).maybeSingle();
    return data?.design_settings?.intake?.network_auction !== false;
  } catch { return true; }
}

/** 홈페이지 주인이 [가져오기]로 고른 네트워크 물건 (network_picks) — 표가 없거나 못 읽으면 [] */
async function sitePickedIds(supabase: any, ownerId: string): Promise<string[]> {
  try {
    const { data, error } = await supabase.from('network_picks').select('vacancy_id').eq('member_id', ownerId).limit(1000);
    if (error) return [];
    return (data || []).map((r: any) => String(r.vacancy_id)).filter((id: string) => /^[0-9a-f-]{36}$/i.test(id));
  } catch { return []; }
}
/** 모바일 공실네트워크(브라우저에서 바로 읽음)에 넘길 가져온 물건 번호 */
export async function getSitePickedIds(ownerId: string): Promise<string[]> {
  if (!ownerId) return [];
  return sitePickedIds(getAdminClient(), ownerId);
}

const NETWORK_OR = 'exposure_type.eq."부동산노출 + 일반인노출",owner_role.eq.USER';
/**
 * 홈페이지 공실네트워크 물건 — 주인이 [가져오기]로 고른 것만 (2026-12-10 사장님 회의: 남의 물건이 자동으로 전부 내 광고가 되지 않게)
 *  candidates: 가져오기 창 — 가져올 수 있는 물건 전부
 */
export async function getNetworkVacancies(ownerId: string, limit = 500, opts?: { allKinds?: boolean; /** 좌표 없는 물건도 — 지도에 안 찍는 곳(네트워크공실 가져오기, 2026-12-03) */ withoutCoords?: boolean; candidates?: boolean }) {
  if (!ownerId) return { success: false, data: [] as any[] };
  const supabase = getAdminClient();
  try {
    const picks = opts?.candidates || !NETWORK_PICKS_ONLY ? null : await sitePickedIds(supabase, ownerId);
    if (picks && !picks.length) return { success: true, data: [] as any[] };
    // 편집기 미리보기는 저장 전 고른 것으로 거르므로 다 받는다 (allKinds)
    const kindsOff = opts?.allKinds ? [] : await siteKindsOff(supabase, ownerId);
    // 숨긴 종류가 있으면 넉넉히 받아 거른 뒤 자른다 — 1건만 받아 거르면 0건이 되어 메뉴에서 공실네트워크가 빠졌다 (2026-12-02)
    // (메뉴 확인용 limit 1 은 100건까지만 — 매 페이지마다 500건을 받으면 DB 가 무거워진다, 2026-12-02 긴급)
    const fetchN = kindsOff.length ? (limit <= 5 ? 100 : Math.max(limit, 500)) : limit;
    let nq = supabase
      .from('vacancies')
      .select('id, vacancy_no, owner_id, owner_role, trade_type, property_type, sub_category, deposit, monthly_rent, sido, sigungu, dong, building_name, lat, lng, exclusive_m2, supply_m2, room_count, bath_count, current_floor, exposure_type, created_at, vacancy_photos(url, sort_order)')
      .eq('status', 'ACTIVE')
      .neq('owner_id', ownerId)
      .neq('owner_role', 'ADMIN')
      .or(NETWORK_OR);
    if (picks) nq = nq.in('id', picks);
    if (!opts?.withoutCoords) nq = nq.not('lat', 'is', null).not('lng', 'is', null);
    const { data, error } = await nq
      .order('created_at', { ascending: false })
      .limit(fetchN);
    if (error) return { success: false, error: error.message, data: [] as any[] };
    return {
      success: true,
      data: (data || []).filter((v: any) => networkKindShown(v, kindsOff)).slice(0, limit).map((v: any) => {
        const { vacancy_photos, ...rest } = v;
        return { ...rest, images: vacancy_photos ? [...vacancy_photos].sort((a: any, b: any) => a.sort_order - b.sort_order).map((p: any) => p.url).slice(0, 1) : [] };
      }),
    };
  } catch (error: any) {
    return { success: false, error: error.message, data: [] as any[] };
  }
}

/** 이 매물을 이 홈페이지에서 공실네트워크 매물로 열어도 되나 — getNetworkVacancies 와 같은 기준
 *  candidate: 가져올 수 있나만 본다 (가져오기 단추) · 아니면 주인이 가져온 물건이어야 연다 (2026-12-10 사장님 회의) */
export async function isNetworkVacancy(v: any, siteOwnerId: string, opts?: { candidate?: boolean }) {
  if (!v || !siteOwnerId || v.owner_id === siteOwnerId || v.status !== 'ACTIVE') return false;
  // 경매·공매 — 공실뉴스가 모은 공개 정보라 주인이 켜 두었으면 연다 (기본 켜짐, 가져오기 없음)
  if (v.trade_type === '경매' || v.trade_type === '공매') return !opts?.candidate && siteAuctionOn(getAdminClient(), siteOwnerId);
  const role = String(v.owner_role || '').toUpperCase();
  if (role === 'ADMIN') return false;
  if (!(role === 'USER' || v.exposure_type === '부동산노출 + 일반인노출')) return false;
  if (!opts?.candidate && NETWORK_PICKS_ONLY && !(await sitePickedIds(getAdminClient(), siteOwnerId)).includes(String(v.id))) return false;
  return networkKindShown(v, await siteKindsOff(getAdminClient(), siteOwnerId));
}

// ── 상세화면 '등록자' 탭 전용: 해당 등록자의 다른 공실 요약 ──
// getVacancies({ ownerId }) 는 owner 의 role 이 관리자면 owner_id 필터를 걸지 않고
// 1,000건 range 쿼리 10개를 한꺼번에 날린다(= 온비드 매물 포함 테이블 전량).
// 등록자 탭은 카드 10장과 거래유형 카운트만 쓰므로 owner_id 를 무조건 고정하고
// 카운트는 head 조회로, 목록은 화면에 그리는 컬럼만 limit 만큼 읽는다.
export async function getOwnerVacancySummary(ownerId: string, options?: {
  tradeType?: string;
  limit?: number;
}) {
  if (!ownerId) return { success: false, error: "ownerId is required" };
  const supabase = getAdminClient();
  try {
    const limit = options?.limit ?? 10;

    // 카드가 실제로 읽는 컬럼만. metadata/조인은 일절 붙이지 않는다.
    let listQuery = supabase
      .from('vacancies')
      .select('id, trade_type, property_type, building_name, dong, deposit, monthly_rent, direction, exclusive_m2')
      .eq('owner_id', ownerId)
      .neq('status', 'DELETED')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (options?.tradeType && options.tradeType !== '전체') {
      listQuery = listQuery.eq('trade_type', options.tradeType);
    }

    // head: true 라 행은 내려오지 않고 count 만 온다 (getVacancyTabCounts 와 같은 방식)
    const countQuery = (tradeType?: string) => {
      let q = supabase
        .from('vacancies')
        .select('id', { count: 'exact', head: true })
        .eq('owner_id', ownerId)
        .neq('status', 'DELETED');
      if (tradeType) q = q.eq('trade_type', tradeType);
      return q;
    };

    const [listRes, resAll, resSale, resJeonse, resMonthly] = await Promise.all([
      listQuery,
      countQuery(),
      countQuery('매매'),
      countQuery('전세'),
      countQuery('월세'),
    ]);

    if (listRes.error) return { success: false, error: listRes.error.message };

    return {
      success: true,
      data: listRes.data || [],
      counts: {
        전체: resAll.count || 0,
        매매: resSale.count || 0,
        전세: resJeonse.count || 0,
        월세: resMonthly.count || 0,
      }
    };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ── AI 매물 상세페이지 (Flyer) 저장/삭제 ──
export async function saveVacancyFlyer(vacancyId: string, flyerState: any, type: 'flyer' | 'report' = 'flyer') {
  const supabase = getAdminClient();
  try {
    if (flyerState === null) {
      const { data: existing } = await supabase
        .from('vacancy_flyers')
        .select('flyer_state')
        .eq('vacancy_id', vacancyId)
        .maybeSingle();

      if (existing && existing.flyer_state) {
        let stateObj = { ...existing.flyer_state };
        if (stateObj.flyer !== undefined || stateObj.report !== undefined) {
          stateObj[type] = null;
          if (stateObj.flyer === null && stateObj.report === null) {
            const { error: deleteFlyerError } = await supabase
              .from('vacancy_flyers')
              .delete()
              .eq('vacancy_id', vacancyId);
            if (deleteFlyerError) return { success: false, error: deleteFlyerError.message };
          } else {
            const { error: updateError } = await supabase
              .from('vacancy_flyers')
              .update({ flyer_state: stateObj, updated_at: new Date().toISOString() })
              .eq('vacancy_id', vacancyId);
            if (updateError) return { success: false, error: updateError.message };
          }
        } else {
          // Legacy format deletion
          const { error: deleteFlyerError } = await supabase
            .from('vacancy_flyers')
            .delete()
            .eq('vacancy_id', vacancyId);
          if (deleteFlyerError) return { success: false, error: deleteFlyerError.message };
        }
      }

      if (type === 'flyer') {
        const { data: vac, error: fetchError } = await supabase
          .from('vacancies')
          .select('infrastructure')
          .eq('id', vacancyId)
          .maybeSingle();

        if (!fetchError && vac && vac.infrastructure) {
          const infra = { ...vac.infrastructure };
          if ('_flyer_settings' in infra) {
            delete infra._flyer_settings;
            await supabase
              .from('vacancies')
              .update({ infrastructure: infra })
              .eq('id', vacancyId);
          }
        }
      }

      return { success: true };
    }

    const { data: existing } = await supabase
      .from('vacancy_flyers')
      .select('flyer_state')
      .eq('vacancy_id', vacancyId)
      .maybeSingle();

    let finalState: any = {};
    if (existing) {
      let existingState = existing.flyer_state || {};
      if ('flyer' in existingState || 'report' in existingState) {
        finalState = { ...existingState };
      } else {
        // Convert legacy single flyer_state to composite
        finalState = {
          flyer: existingState,
          report: null
        };
      }
      finalState[type] = flyerState;

      const { error } = await supabase
        .from('vacancy_flyers')
        .update({ flyer_state: finalState, updated_at: new Date().toISOString() })
        .eq('vacancy_id', vacancyId);
      if (error) return { success: false, error: error.message };
    } else {
      finalState = {
        flyer: type === 'flyer' ? flyerState : null,
        report: type === 'report' ? flyerState : null
      };
      const { error } = await supabase
        .from('vacancy_flyers')
        .insert({ vacancy_id: vacancyId, flyer_state: finalState });
      if (error) return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}


// ── AI 전단지 목록 조회 (고객관리 매칭용) ──
export async function getVacancyFlyers() {
  const supabase = getAdminClient();
  try {
    const { data, error } = await supabase
      .from('vacancy_flyers')
      .select('id, vacancy_id, flyer_state, created_at, vacancies(building_name, sido, sigungu, dong, deposit, monthly_rent, trade_type)')
      .order('created_at', { ascending: false });

    if (error) return { success: false, error: error.message };

    // 실제 등록된 전단지 매핑
    const mapped = data?.map(f => {
      const vacancies = f.vacancies as any;
      const state = f.flyer_state;
      let flyerStateObj = state;
      if (state && typeof state === 'object') {
        if ('flyer' in state) {
          flyerStateObj = state.flyer;
        } else if ('report' in state) {
          flyerStateObj = state.report;
        }
      }
      const title = flyerStateObj?.title || vacancies?.building_name || "이름 없는 전단지";
      const deposit = vacancies?.deposit || 0;
      const monthly_rent = vacancies?.monthly_rent || 0;
      const trade_type = vacancies?.trade_type || "";
      
      let priceText = "";
      if (trade_type === "월세") {
        priceText = `보증금 ${deposit}/${monthly_rent}`;
      } else if (trade_type === "전세") {
        priceText = `전세 ${deposit}`;
      } else if (trade_type === "매매") {
        priceText = `매매 ${deposit}`;
      } else {
        priceText = `금액 ${deposit}`;
      }

      const region = vacancies?.dong || "";

      return {
        id: f.id,
        vacancy_id: f.vacancy_id,
        title: `[전단지] ${title} (${priceText}${region ? ` / ${region}` : ""})`,
        url: `https://www.gongsilnews.com/flyer/${f.vacancy_id}.html`
      };
    });

    return { success: true, data: mapped || [] };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ── 활성 경공매 매물 총 개수 조회 ──
export async function getAuctionCount(): Promise<number> {
  try {
    const supabase = getAdminClient();
    const { count, error } = await supabase
      .from('vacancies')
      .select('id', { count: 'exact', head: true })
      .eq('trade_type', '경매')
      .eq('status', 'ACTIVE');

    if (error || count === null || count === undefined) {
      return 10820; // fallback default
    }
    return count;
  } catch {
    return 10820;
  }
}




/**
 * 홈페이지 [매물 소개글] 편집 — 공실번호로 매물 한 건 요약 (2026-12-02 사장님)
 *  그 홈페이지에서 열 수 있는 매물만(주인 매물·공실네트워크). 원래 상세설명은 전화번호를 지운 채로
 */
export async function getSiteVacancyBrief(subdomain: string, no: number) {
  const hit = await findSiteVacancyByNo(subdomain, no);
  if (!hit) return null;
  const supabase = getAdminClient();
  const [{ data: v }, { data: site }] = await Promise.all([
    supabase.from('vacancies').select('id, vacancy_no, owner_id, trade_type, property_type, sub_category, deposit, monthly_rent, sigungu, dong, exclusive_m2, supply_m2, current_floor, room_count, description, vacancy_photos(url, sort_order)').eq('id', hit.id).maybeSingle(),
    supabase.from('homepage_settings').select('owner_id').eq('subdomain', subdomain).maybeSingle(),
  ]);
  if (!v) return null;
  const photos = [...((v as any).vacancy_photos || [])].sort((a: any, b: any) => a.sort_order - b.sort_order);
  const { stripPhones } = await import("@/utils/vacancyIntro");
  const { getPriceText } = await import("@/app/(map)/gongsil/gongsilHelpers");
  return {
    id: String(v.id),
    no: v.vacancy_no,
    mine: v.owner_id === site?.owner_id,
    kind: String(v.sub_category || "").trim() || String(v.property_type || "").split("·")[0].trim(),
    where: [v.sigungu, v.dong].filter(Boolean).join(" "),
    price: getPriceText(v),
    photo: photos[0]?.url || null,
    original: stripPhones(v.description || ""),
    raw: v,
  };
}
