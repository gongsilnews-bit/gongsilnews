// 공실뉴스 MCP 도구 (2026-12-15 사장님 회의 · 계획서 docs/2026-12-15_gongsilnews_mcp_plan.md)
//  회원이 자기 ChatGPT·Claude 에 말하면, 그 AI 가 이 도구들을 불러 공실뉴스에 공실을 올린다.
//  · 저장은 앱 공실 API(/api/app/vacancy)와 같은 함수(createVacancy · updateVacancy · updateVacancyStatus) — 등록 한도·단지 연결 그대로
//  · 주인은 언제나 토큰의 회원. 남의 공실은 보지도 고치지도 못한다 (최고관리자 제외)
//  · 지금은 부동산 회원·최고관리자만 (12-15 회의: 부동산 먼저, 임대인은 앱 목록 심사 뒤)
//  · 가짜 값 금지 — 말하지 않은 값은 빈칸. 면적은 ㎡. 입주가능일은 표시·광고 기준 세 꼴만
import { createVacancy, updateVacancy, updateVacancyStatus } from "@/app/actions/vacancy";
import { searchNearbyInfrastructure } from "@/app/actions/geocode";
import { isValidMoveIn } from "@/utils/moveIn";
import type { AdminDb } from "../app/auth";

export type Me = { db: AdminDb; user: { id: string }; member: { id: string; name: string | null; role: string | null }; isAdmin: boolean; isRealtor: boolean; ownerRole: string };
export type Ctx = { me: Me; origin: string; token: string };
type Args = Record<string, unknown>;
type ToolResult = { text: string; data?: unknown; isError?: boolean };

export const SUB_CATEGORIES: Record<string, string[]> = {
  "아파트·오피스텔": ["아파트", "아파트분양권", "오피스텔", "오피스텔분양권"],
  "빌라·주택": ["빌라/연립", "다세대(통매매)", "단독/다가구", "전원주택", "상가주택"],
  "원룸·투룸(풀옵션)": ["원룸", "1.5룸", "투룸"],
  "상가·사무실·건물·공장·토지": ["상가", "사무실", "건물/빌딩", "공장/창고", "지식산업센터", "토지"],
  "분양": ["아파트", "오피스텔", "빌라", "도시형생활주택", "생활숙박시설", "상가/업무"],
};
const TRADES = ["매매", "전세", "월세", "단기"];
const STATUS_NAME: Record<string, string> = { ACTIVE: "광고중", DRAFT: "임시저장", STOPPED: "광고종료", PENDING: "검토중" };

const s = (v: unknown) => (v === undefined || v === null ? "" : String(v).trim());
const num = (v: unknown) => { const n = Number(String(v ?? "").replace(/[, ]/g, "")); return Number.isFinite(n) && String(v ?? "").trim() !== "" ? n : undefined; };
const won = (manwon?: number) => (manwon === undefined ? undefined : Math.round(manwon * 10000));
const manLabel = (w?: number | null) => {
  if (!w) return "0";
  const m = Math.round(w / 10000);
  const eok = Math.floor(m / 10000), rest = m % 10000;
  return [eok ? `${eok.toLocaleString("ko-KR")}억` : "", rest ? `${rest.toLocaleString("ko-KR")}만` : ""].filter(Boolean).join(" ") + "원";
};

/* ── 공실 입력값 정리 (미리보기·등록이 같이 쓴다) ── */
const VACANCY_PROPS = {
  property_type: { type: "string", enum: Object.keys(SUB_CATEGORIES), description: "대분류" },
  sub_category: { type: "string", description: "소분류 — 대분류별: " + Object.entries(SUB_CATEGORIES).map(([k, v]) => `${k}=${v.join("/")}`).join(" · ") },
  trade_type: { type: "string", enum: TRADES, description: "거래유형 (원룸·투룸은 매매 없음)" },
  deposit_manwon: { type: "number", description: "매매가 또는 보증금, 만원 단위 (5천만 원 → 5000, 3억 → 30000)" },
  monthly_rent_manwon: { type: "number", description: "월세, 만원 단위 (월세·단기일 때)" },
  maintenance_fee_manwon: { type: "number", description: "관리비, 만원 단위. 말하지 않았으면 비움" },
  exclusive_m2: { type: "number", description: "전용면적 ㎡. 회원이 평으로 말하면 ×3.3058 로 ㎡ 로 바꾸고 바꾼 값을 회원에게 보여 줄 것" },
  supply_m2: { type: "number", description: "공급면적 ㎡ (평이면 ㎡ 로 바꿈)" },
  land_m2: { type: "number", description: "대지면적 ㎡ (토지·건물)" },
  current_floor: { type: "string", description: "해당 층 (예: 3, 지하1)" },
  total_floor: { type: "string", description: "전체 층" },
  room_count: { type: "number", description: "방 개수" },
  bath_count: { type: "number", description: "욕실(상가는 화장실) 개수" },
  move_in_date: { type: "string", description: "입주가능일 — 세 꼴만: '즉시입주(공실)' · 'YYYY-MM-DD' · 'YYYY년 M월 초순/중순/하순'. '협의' 같은 말은 쓸 수 없다" },
  parking: { type: "string", description: "주차 (예: 가능, 1대, 없음). 말하지 않았으면 비움" },
  sido: { type: "string", description: "find_address 결과 그대로" },
  sigungu: { type: "string", description: "find_address 결과 그대로" },
  dong: { type: "string", description: "법정동, find_address 결과 그대로" },
  detail_addr: { type: "string", description: "나머지 주소(번지·도로명), find_address 결과 그대로" },
  building_name: { type: "string", description: "건물·단지 이름" },
  apt_dong: { type: "string", description: "아파트 동 (예: 101동)" },
  hosu: { type: "string", description: "호수 — 광고에는 기본으로 안 보임" },
  lat: { type: "number", description: "find_address 결과 그대로" },
  lng: { type: "number", description: "find_address 결과 그대로" },
  description: { type: "string", description: "매물 설명 — 회원이 말한 사실만. 지어내지 말 것" },
  landlord_name: { type: "string", description: "(부동산 메모, 광고에 안 보임) 임대인 이름" },
  landlord_phone: { type: "string", description: "(부동산 메모, 광고에 안 보임) 임대인 연락처" },
  landlord_memo: { type: "string", description: "(부동산 메모, 광고에 안 보임)" },
  homepage_only: { type: "boolean", description: "회원이 '내 홈페이지에만 올려 줘'라고 했을 때만 true" },
} as const;

type Draft = { payload: Record<string, unknown>; missing: string[]; problems: string[]; table: [string, string][] };

function buildDraft(a: Args, me: Me): Draft {
  const problems: string[] = [];
  const missing: string[] = [];
  const pt = s(a.property_type);
  let sub = s(a.sub_category);
  if (pt && !SUB_CATEGORIES[pt]) problems.push(`대분류 "${pt}"는 없습니다. (${Object.keys(SUB_CATEGORIES).join(" / ")})`);
  if (pt && SUB_CATEGORIES[pt] && sub && !SUB_CATEGORIES[pt].includes(sub)) problems.push(`"${pt}"의 소분류는 ${SUB_CATEGORIES[pt].join(" / ")} 중 하나입니다.`);
  if (pt && SUB_CATEGORIES[pt] && !sub) sub = "";
  const trade = s(a.trade_type);
  if (trade && !TRADES.includes(trade)) problems.push(`거래유형은 ${TRADES.join(" / ")} 중 하나입니다.`);
  if (pt === "원룸·투룸(풀옵션)" && trade === "매매") problems.push("원룸·투룸(풀옵션)은 매매로 올릴 수 없습니다.");

  const deposit = num(a.deposit_manwon), monthly = num(a.monthly_rent_manwon), maint = num(a.maintenance_fee_manwon);
  const ex = num(a.exclusive_m2), sup = num(a.supply_m2), land = num(a.land_m2);
  const rooms = num(a.room_count), baths = num(a.bath_count);
  const moveIn = s(a.move_in_date);
  if (moveIn && !isValidMoveIn(moveIn)) problems.push(`입주가능일 "${moveIn}"은 쓸 수 없습니다. 즉시입주(공실) · 날짜(2027-03-15) · 시기(2027년 3월 초순/중순/하순) 중 하나로 회원에게 물어보세요.`);

  // 필수 항목 — 사이트 공실등록과 같은 기준 (src/app/m/admin/vacancy/write getRequiredMissing)
  const isApt = pt === "아파트·오피스텔", isVilla = pt === "빌라·주택", isOne = pt === "원룸·투룸(풀옵션)";
  const isCom = pt === "상가·사무실·건물·공장·토지", isBun = pt === "분양", isBunBiz = isBun && sub === "상가/업무";
  const wholeSale = trade === "매매" && ((isVilla && ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)"].includes(sub)) || (isCom && ["건물/빌딩", "공장/창고"].includes(sub)));
  const areaReq = (isApt || isCom || isBunBiz) && sub !== "토지" && !wholeSale;
  const roomReq = isApt || isVilla || isOne || (isBun && !isBunBiz);
  if (!pt) missing.push("대분류");
  if (pt && !sub) missing.push("소분류");
  if (!trade) missing.push("거래유형");
  if (!s(a.sido) || !s(a.dong)) missing.push("주소 (find_address 로 먼저 찾기)");
  if (deposit === undefined) missing.push(trade === "매매" ? "매매가" : "보증금");
  if ((trade === "월세" || trade === "단기") && monthly === undefined) missing.push("월세");
  if (areaReq && sup === undefined) missing.push("공급면적");
  if (areaReq && ex === undefined) missing.push("전용면적");
  if (isCom && sub === "토지" && land === undefined) missing.push("대지면적");
  if (roomReq && rooms === undefined) missing.push("방 개수");
  if (roomReq && baths === undefined) missing.push("욕실 개수");
  if (!moveIn) missing.push("입주가능일");

  const homeOnly = a.homepage_only === true;
  const payload: Record<string, unknown> = {
    property_type: pt, sub_category: sub || undefined, trade_type: trade,
    deposit: won(deposit), monthly_rent: won(monthly), maintenance_fee: won(maint),
    exclusive_m2: ex, exclusive_py: ex !== undefined ? Number((ex * 0.3025).toFixed(1)) : undefined,
    supply_m2: sup, supply_py: sup !== undefined ? Number((sup * 0.3025).toFixed(1)) : undefined,
    current_floor: s(a.current_floor) || undefined, total_floor: s(a.total_floor) || undefined,
    room_count: rooms, bath_count: baths,
    move_in_date: moveIn || undefined, parking: s(a.parking) || undefined,
    sido: s(a.sido), sigungu: s(a.sigungu) || undefined, dong: s(a.dong),
    detail_addr: s(a.detail_addr) || undefined, building_name: s(a.building_name) || undefined,
    apt_dong: s(a.apt_dong) || undefined, hosu: s(a.hosu) || undefined,
    // 주소 공개 범위 — 사이트 공실등록 기본값과 같게 (아파트·오피스텔·지식산업센터 = 비공개, 나머지 = 기본주소만공개)
    address_exposure: isApt || sub === "지식산업센터" ? "비공개" : "기본주소만공개",
    lat: num(a.lat), lng: num(a.lng),
    description: s(a.description) || undefined,
    metadata: land !== undefined ? { land_share_m2: land, land_share_py: Number((land * 0.3025).toFixed(1)) } : undefined,
  };
  if (me.isRealtor) {
    payload.realtor_commission = "공동중개";
    payload.exposure_type = homeOnly ? "홈페이지전용" : "부동산노출 + 일반인노출"; // 처음 값은 모두에게 노출 (사이트와 같음)
    payload.landlord_name = s(a.landlord_name) || undefined;
    payload.landlord_phone = s(a.landlord_phone) || undefined;
    payload.landlord_memo = s(a.landlord_memo) || undefined;
  }

  const addr = [payload.sido, payload.sigungu, payload.dong, payload.detail_addr].filter(Boolean).join(" ");
  const table: [string, string][] = [
    ["분류", [pt, sub].filter(Boolean).join(" › ") || "(빈칸)"],
    ["거래", trade || "(빈칸)"],
    [trade === "매매" ? "매매가" : "보증금", deposit === undefined ? "(빈칸)" : manLabel(won(deposit))],
    ...(trade === "월세" || trade === "단기" ? [["월세", monthly === undefined ? "(빈칸)" : manLabel(won(monthly))] as [string, string]] : []),
    ["관리비", maint === undefined ? "(빈칸)" : manLabel(won(maint))],
    ["주소", addr || "(빈칸)"],
    ["건물", s(a.building_name) || "(빈칸)"],
    ["전용면적", ex === undefined ? "(빈칸)" : `${ex}㎡`],
    ["공급면적", sup === undefined ? "(빈칸)" : `${sup}㎡`],
    ["층", [s(a.current_floor), s(a.total_floor)].filter(Boolean).join(" / ") || "(빈칸)"],
    ...(roomReq ? [["방/욕실", `${rooms ?? "?"} / ${baths ?? "?"}`] as [string, string]] : []),
    ["입주가능일", moveIn || "(빈칸)"],
    ["주차", s(a.parking) || "(빈칸)"],
    ["노출", me.isRealtor ? (homeOnly ? "내 홈페이지에만" : "공실뉴스 + 공실네트워크") : "공실뉴스"],
  ];
  return { payload, missing, problems, table };
}

const tableText = (t: [string, string][]) => t.map(([k, v]) => `- ${k}: ${v}`).join("\n");

/* ── 내 공실 찾기 (id 또는 공실번호) ── */
async function findMine(ctx: Ctx, a: Args) {
  const { db, user, isAdmin } = ctx.me;
  const id = s(a.vacancy_id), no = num(a.vacancy_no);
  if (!id && no === undefined) return { error: "vacancy_id 또는 vacancy_no(공실번호)를 넣어 주세요. 모르면 list_my_vacancies 로 찾기" };
  let q = db.from("vacancies").select("id, vacancy_no, owner_id, status, property_type, sub_category, trade_type, deposit, monthly_rent, maintenance_fee, move_in_date, building_name, dong").neq("status", "DELETED");
  q = id ? q.eq("id", id) : q.eq("vacancy_no", no!);
  const { data } = await q.maybeSingle();
  if (!data) return { error: "그 공실을 찾지 못했습니다." };
  if (data.owner_id !== user.id && !isAdmin) return { error: "내 공실이 아닙니다." };
  return { row: data as Record<string, any> };
}

const links = (origin: string, id: string) => ({
  view: `${origin}/gongsil?id=${id}`,
  edit_photos: `${origin}/m/admin/vacancy/write?id=${id}`,
});

/* ── 카카오 주소 검색 ── */
async function kakaoAddress(query: string) {
  const key = process.env.KAKAO_REST_API_KEY;
  if (!key) throw new Error("서버에 카카오 키가 없습니다.");
  const get = async (path: string) => {
    const r = await fetch(`https://dapi.kakao.com/v2/local/search/${path}.json?query=${encodeURIComponent(query)}&size=5`, { headers: { Authorization: `KakaoAK ${key}` }, cache: "no-store" });
    if (!r.ok) throw new Error(`카카오 주소 검색 오류 (${r.status})`);
    return (await r.json()) as { documents: any[] };
  };
  const out: any[] = [];
  const pushAddr = (d: any, place?: string) => {
    const a = d.address || {};
    const road = d.road_address || {};
    if (!a.region_1depth_name && !road.region_1depth_name) return;
    const sido = a.region_1depth_name || road.region_1depth_name || "";
    const sigungu = a.region_2depth_name || road.region_2depth_name || "";
    const dong = a.region_3depth_name || "";
    const jibunNo = a.main_address_no ? `${a.main_address_no}${a.sub_address_no && a.sub_address_no !== "0" ? `-${a.sub_address_no}` : ""}` : "";
    const roadRest = road.road_name ? `${road.road_name} ${road.main_building_no || ""}${road.sub_building_no && road.sub_building_no !== "0" ? `-${road.sub_building_no}` : ""}`.trim() : "";
    out.push({
      jibun_address: a.address_name || "",
      road_address: road.address_name || "",
      sido, sigungu, dong,
      detail_addr: roadRest || jibunNo,
      building_name: place || road.building_name || "",
      lat: Number(d.y), lng: Number(d.x),
    });
  };
  const byAddr = await get("address");
  byAddr.documents.forEach((d) => pushAddr(d));
  if (!out.length) {
    // 건물·단지 이름으로 말했을 때 — 장소 검색 뒤 그 지번으로 다시
    const byPlace = await get("keyword");
    for (const p of byPlace.documents.slice(0, 3)) {
      const again = await fetch(`https://dapi.kakao.com/v2/local/search/address.json?query=${encodeURIComponent(p.address_name)}&size=1`, { headers: { Authorization: `KakaoAK ${process.env.KAKAO_REST_API_KEY}` }, cache: "no-store" }).then((r) => r.json()).catch(() => null);
      if (again?.documents?.[0]) pushAddr(again.documents[0], p.place_name);
    }
  }
  return out.filter((x) => x.dong);
}

/* ── 도구 목록 ── */
export const TOOLS = [
  {
    name: "whoami",
    title: "내 공실뉴스 정보",
    description: "연결된 공실뉴스 회원(이름·등급)과 내 공실 수(광고중·임시저장·광고종료)를 본다.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
  },
  {
    name: "find_address",
    title: "주소 찾기",
    description: "주소나 건물 이름으로 공실 주소를 찾는다. 공실을 올리기 전에 꼭 먼저 부르고, 후보가 여럿이면 회원에게 고르게 한다. 결과의 sido·sigungu·dong·detail_addr·lat·lng 를 그대로 preview_vacancy·create_vacancy 에 넘긴다.",
    inputSchema: { type: "object", properties: { query: { type: "string", description: "예: 역삼동 823-1, 테헤란로 152, 래미안블레스티지" } }, required: ["query"] },
    annotations: { readOnlyHint: true },
  },
  {
    name: "apt_trades",
    title: "아파트 실거래가",
    description: "아파트 단지 이름으로 국토교통부 실거래가(최근 12개월 매매·6개월 전월세) 요약을 본다.",
    inputSchema: { type: "object", properties: { complex: { type: "string", description: "단지 이름 (예: 대치 은마)" } }, required: ["complex"] },
    annotations: { readOnlyHint: true },
  },
  {
    name: "preview_vacancy",
    title: "공실 미리보기 (저장 안 함)",
    description: "회원이 말한 공실 정보를 공실뉴스 공실등록 칸에 맞춰 정리하고, 빠진 필수 항목을 알려 준다. 저장하지 않는다. 회원에게 정리표를 보여 주고 빠진 것만 물어본 뒤, 회원이 '올려'라고 하면 create_vacancy 를 부른다. 회원이 말하지 않은 값은 절대 지어내지 말고 비워 둔다.",
    inputSchema: { type: "object", properties: VACANCY_PROPS },
    annotations: { readOnlyHint: true },
  },
  {
    name: "create_vacancy",
    title: "공실 등록",
    description: "공실뉴스에 공실을 등록한다. 회원이 preview_vacancy 정리표를 보고 '올려'라고 확인한 뒤에만 부른다. 사진이 없어도 바로 광고중으로 올라가고, 사진은 결과의 edit_photos 링크로 넣을 수 있다고 안내한다. 회원이 '저장만 해 둬'라고 하면 draft=true.",
    inputSchema: { type: "object", properties: { ...VACANCY_PROPS, draft: { type: "boolean", description: "회원이 '아직 올리지 말고 저장만'이라고 했을 때만 true (임시저장)" } } },
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
  {
    name: "list_my_vacancies",
    title: "내 공실 목록",
    description: "내가 올린 공실 목록(최근 순). 공실번호·상태·가격·주소를 본다.",
    inputSchema: { type: "object", properties: { status: { type: "string", enum: ["광고중", "임시저장", "광고종료", "전체"], description: "기본 전체" }, keyword: { type: "string", description: "건물 이름·동 이름으로 거르기" } } },
    annotations: { readOnlyHint: true },
  },
  {
    name: "update_vacancy",
    title: "공실 수정",
    description: "내 공실의 가격·관리비·입주가능일·층·주차·설명 등을 고친다. 바뀌는 값을 회원에게 먼저 보여 주고 확인받은 뒤에만 부른다. 넣은 칸만 바뀐다.",
    inputSchema: {
      type: "object",
      properties: {
        vacancy_id: { type: "string" }, vacancy_no: { type: "number", description: "공실번호" },
        deposit_manwon: VACANCY_PROPS.deposit_manwon, monthly_rent_manwon: VACANCY_PROPS.monthly_rent_manwon, maintenance_fee_manwon: VACANCY_PROPS.maintenance_fee_manwon,
        move_in_date: VACANCY_PROPS.move_in_date, current_floor: VACANCY_PROPS.current_floor, total_floor: VACANCY_PROPS.total_floor,
        parking: VACANCY_PROPS.parking, description: VACANCY_PROPS.description,
        exclusive_m2: VACANCY_PROPS.exclusive_m2, supply_m2: VACANCY_PROPS.supply_m2,
        room_count: VACANCY_PROPS.room_count, bath_count: VACANCY_PROPS.bath_count,
      },
    },
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
  {
    name: "set_vacancy_status",
    title: "광고 켜기·끄기 (계약 완료)",
    description: "내 공실 광고를 끄거나(계약 완료·광고 내리기 = 광고종료) 다시 켠다(광고중). 회원에게 확인받은 뒤에만 부른다.",
    inputSchema: { type: "object", properties: { vacancy_id: { type: "string" }, vacancy_no: { type: "number", description: "공실번호" }, status: { type: "string", enum: ["광고중", "광고종료"] } }, required: ["status"] },
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
] as const;

/* ── 도구 실행 ── */
export async function runTool(name: string, a: Args, ctx: Ctx): Promise<ToolResult> {
  const { me } = ctx;
  if (!me.isRealtor) return { isError: true, text: "지금은 공실뉴스 부동산 회원만 AI 연결로 공실을 올릴 수 있습니다. 공실뉴스 사이트·앱의 공실등록을 이용해 주세요." };

  switch (name) {
    case "whoami": {
      const { data } = await me.db.from("vacancies").select("status").eq("owner_id", me.user.id).neq("status", "DELETED");
      const c: Record<string, number> = {};
      (data || []).forEach((r: any) => { const k = STATUS_NAME[r.status] || r.status; c[k] = (c[k] || 0) + 1; });
      return { text: `${me.member.name || "회원"} (${me.isAdmin ? "최고관리자" : "부동산 회원"}) · 내 공실: ${Object.entries(c).map(([k, v]) => `${k} ${v}`).join(", ") || "없음"}`, data: { name: me.member.name, role: me.member.role, counts: c } };
    }

    case "find_address": {
      const q = s(a.query);
      if (q.length < 2) return { isError: true, text: "주소를 두 글자 이상 넣어 주세요." };
      const list = await kakaoAddress(q);
      if (!list.length) return { isError: true, text: `"${q}" 주소를 찾지 못했습니다. 동 이름이나 번지를 같이 넣어 보세요.` };
      return { text: `후보 ${list.length}개:\n` + list.map((x, i) => `${i + 1}. ${x.jibun_address}${x.road_address ? ` (${x.road_address})` : ""}${x.building_name ? ` · ${x.building_name}` : ""}`).join("\n"), data: list };
    }

    case "apt_trades": {
      const q = s(a.complex);
      const r = await fetch(`${ctx.origin}/api/extension/apt-trades?mode=complex&q=${encodeURIComponent(q)}`, { headers: { Authorization: `Bearer ${ctx.token}` }, cache: "no-store" }).then((x) => x.json()).catch(() => null);
      if (!r?.success) return { isError: true, text: r?.error || "실거래가를 불러오지 못했습니다." };
      return { text: `${r.complexName} · ${r.period}`, data: { complex: r.complexName, address: r.target?.address, period: r.period, summary: r.summary, other_candidates: (r.candidates || []).map((c: any) => c.name) } };
    }

    case "preview_vacancy": {
      const d = buildDraft(a, me);
      const lines = [
        "공실 정리표 (아직 저장 안 됨)",
        tableText(d.table),
        d.problems.length ? `\n고쳐야 할 것:\n${d.problems.map((p) => `- ${p}`).join("\n")}` : "",
        d.missing.length ? `\n빠진 필수 항목 (회원에게 물어보기): ${d.missing.join(", ")}` : "\n필수 항목이 다 찼습니다. 회원이 '올려'라고 하면 create_vacancy 를 부르세요.",
      ];
      return { text: lines.filter(Boolean).join("\n"), data: { ready: !d.missing.length && !d.problems.length, missing: d.missing, problems: d.problems } };
    }

    case "create_vacancy": {
      const d = buildDraft(a, me);
      const draft = a.draft === true;
      if (d.problems.length) return { isError: true, text: `등록하지 않았습니다. 고쳐야 할 것:\n${d.problems.map((p) => `- ${p}`).join("\n")}` };
      // 임시저장은 분류·거래·주소만 있으면 된다 (사이트와 같음). 광고중은 필수 항목이 다 있어야
      const hardMissing = d.missing.filter((m) => /대분류|거래유형|주소/.test(m));
      if (hardMissing.length || (!draft && d.missing.length)) return { isError: true, text: `등록하지 않았습니다. 빠진 필수 항목: ${(draft ? hardMissing : d.missing).join(", ")} — 회원에게 물어본 뒤 다시 부르세요.` };
      const p = { ...d.payload };
      if (typeof p.lat === "number" && typeof p.lng === "number") {
        try { p.infrastructure = await searchNearbyInfrastructure(p.lat as number, p.lng as number); } catch { /* 없으면 빈칸 */ }
      }
      const res = await createVacancy({ ...(p as any), owner_id: me.user.id, owner_role: me.ownerRole, consent: true, status: draft ? "DRAFT" : "ACTIVE" });
      if (!res.success) return { isError: true, text: res.error || "등록하지 못했습니다." };
      const id = String((res as { id?: string }).id || "");
      const { data: row } = await me.db.from("vacancies").select("vacancy_no").eq("id", id).maybeSingle();
      const l = links(ctx.origin, id);
      return {
        text: `${draft ? "임시저장했습니다" : "공실뉴스에 등록했습니다 (광고중)"}. 공실번호 ${row?.vacancy_no ?? "-"}\n보기: ${l.view}\n사진을 넣으면 더 잘 보여요 → ${l.edit_photos}`,
        data: { id, vacancy_no: row?.vacancy_no ?? null, status: draft ? "임시저장" : "광고중", ...l },
      };
    }

    case "list_my_vacancies": {
      const want = s(a.status) || "전체";
      const code = Object.entries(STATUS_NAME).find(([, v]) => v === want)?.[0];
      let q = me.db.from("vacancies").select("id, vacancy_no, status, property_type, sub_category, trade_type, deposit, monthly_rent, building_name, sigungu, dong, created_at").eq("owner_id", me.user.id).neq("status", "DELETED").order("created_at", { ascending: false }).limit(30);
      if (code) q = q.eq("status", code);
      const kw = s(a.keyword);
      if (kw) q = q.or(`building_name.ilike.%${kw.replace(/[%,()]/g, "")}%,dong.ilike.%${kw.replace(/[%,()]/g, "")}%`);
      const { data } = await q;
      const rows = (data || []).map((v: any) => ({
        id: v.id, vacancy_no: v.vacancy_no, status: STATUS_NAME[v.status] || v.status,
        kind: [v.property_type, v.sub_category].filter(Boolean).join(" › "), trade: v.trade_type,
        price: v.trade_type === "월세" || v.trade_type === "단기" ? `${manLabel(v.deposit)} / ${manLabel(v.monthly_rent)}` : manLabel(v.deposit),
        place: [v.sigungu, v.dong, v.building_name].filter(Boolean).join(" "),
      }));
      return { text: rows.length ? rows.map((r) => `#${r.vacancy_no} [${r.status}] ${r.trade} ${r.price} · ${r.place}`).join("\n") : "공실이 없습니다.", data: rows };
    }

    case "update_vacancy": {
      const f = await findMine(ctx, a);
      if ("error" in f) return { isError: true, text: f.error! };
      const up: Record<string, unknown> = {};
      const m = (k: string) => num(a[k]);
      if (m("deposit_manwon") !== undefined) up.deposit = won(m("deposit_manwon"));
      if (m("monthly_rent_manwon") !== undefined) up.monthly_rent = won(m("monthly_rent_manwon"));
      if (m("maintenance_fee_manwon") !== undefined) up.maintenance_fee = won(m("maintenance_fee_manwon"));
      if (m("exclusive_m2") !== undefined) { up.exclusive_m2 = m("exclusive_m2"); up.exclusive_py = Number((m("exclusive_m2")! * 0.3025).toFixed(1)); }
      if (m("supply_m2") !== undefined) { up.supply_m2 = m("supply_m2"); up.supply_py = Number((m("supply_m2")! * 0.3025).toFixed(1)); }
      if (m("room_count") !== undefined) up.room_count = m("room_count");
      if (m("bath_count") !== undefined) up.bath_count = m("bath_count");
      for (const k of ["current_floor", "total_floor", "parking", "description"]) if (s(a[k])) up[k] = s(a[k]);
      if (s(a.move_in_date)) {
        if (!isValidMoveIn(s(a.move_in_date))) return { isError: true, text: "입주가능일은 즉시입주(공실) · 날짜(2027-03-15) · 시기(2027년 3월 초순/중순/하순) 중 하나입니다." };
        up.move_in_date = s(a.move_in_date);
      }
      if (!Object.keys(up).length) return { isError: true, text: "바꿀 값이 없습니다." };
      const res = await updateVacancy(f.row.id, up);
      if (!res.success) return { isError: true, text: res.error || "고치지 못했습니다." };
      return { text: `공실번호 ${f.row.vacancy_no} 고쳤습니다: ${Object.keys(up).join(", ")}\n보기: ${links(ctx.origin, f.row.id).view}`, data: { id: f.row.id, vacancy_no: f.row.vacancy_no, changed: up } };
    }

    case "set_vacancy_status": {
      const f = await findMine(ctx, a);
      if ("error" in f) return { isError: true, text: f.error! };
      const want = s(a.status) === "광고중" ? "ACTIVE" : s(a.status) === "광고종료" ? "STOPPED" : "";
      if (!want) return { isError: true, text: "status 는 광고중 또는 광고종료 입니다." };
      const res = await updateVacancyStatus(f.row.id, want);
      if (!res.success) return { isError: true, text: res.error || "바꾸지 못했습니다." };
      return { text: `공실번호 ${f.row.vacancy_no} → ${STATUS_NAME[want]}`, data: { id: f.row.id, vacancy_no: f.row.vacancy_no, status: STATUS_NAME[want] } };
    }
  }
  return { isError: true, text: `없는 도구입니다: ${name}` };
}
