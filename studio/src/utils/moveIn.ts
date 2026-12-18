/**
 * 입주가능일(사용가능일) — 중개대상물 표시·광고 세부기준에 맞춘 세 가지 꼴만 쓴다 (2026-12-10 사장님)
 *   1) 즉시     : "즉시입주(공실)" · "즉시사용" (예전 값 그대로)
 *   2) 날짜     : "2027-03-15"
 *   3) 시기     : "2027년 3월 초순" (초순·중순·하순 — 당사자 합의로 조정할 수 있을 때만 허용되는 꼴)
 * "날짜 협의"·"N개월 이내" 같은 예전 값은 기준에 맞지 않아, 고칠 때 다시 고르게 한다.
 * 화면 없는 파일 — 서버·앱 어디서 불러도 된다. 앱(gongsilnews-app/src/lib/moveIn.ts)과 같은 규칙.
 */

export type MoveInKind = "now" | "date" | "period" | "legacy" | "empty";
export type MoveInPart = "초순" | "중순" | "하순";
export const MOVE_IN_PARTS: MoveInPart[] = ["초순", "중순", "하순"];

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const PERIOD_RE = /^(\d{4})년\s*(\d{1,2})월\s*(초순|중순|하순)$/;

export interface ParsedMoveIn { kind: MoveInKind; y?: number; m?: number; d?: number; part?: MoveInPart }

export function parseMoveIn(value: unknown): ParsedMoveIn {
  const s = String(value ?? "").trim();
  if (!s) return { kind: "empty" };
  if (s.includes("즉시") || s === "공실") return { kind: "now" };
  let m = DATE_RE.exec(s);
  if (m) return { kind: "date", y: +m[1], m: +m[2], d: +m[3] };
  m = PERIOD_RE.exec(s);
  if (m) return { kind: "period", y: +m[1], m: +m[2], part: m[3] as MoveInPart };
  return { kind: "legacy" };
}

/** 오늘 날짜 'YYYY-MM-DD' (한국 시간) */
export function todayYmd(now = new Date()): string {
  const k = new Date(now.getTime() + 9 * 3600 * 1000);
  return k.toISOString().slice(0, 10);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** 그 시기가 끝나는 날 (초순 10일 · 중순 20일 · 하순 말일) */
function periodEnd(y: number, m: number, part: MoveInPart): string {
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const d = part === "초순" ? 10 : part === "중순" ? 20 : last;
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** 이미 지난 날짜·시기면 true — 광고에는 "즉시"로 보인다 */
export function isMoveInPassed(value: unknown, now = new Date()): boolean {
  const p = parseMoveIn(value);
  const today = todayYmd(now);
  if (p.kind === "date") return `${p.y}-${pad(p.m!)}-${pad(p.d!)}` <= today;
  if (p.kind === "period") return periodEnd(p.y!, p.m!, p.part!) < today;
  return false;
}

/** 저장할 수 있는 값인지 — 즉시 · 날짜 · 시기만 */
export function isValidMoveIn(value: unknown): boolean {
  const k = parseMoveIn(value).kind;
  return k === "now" || k === "date" || k === "period";
}

/**
 * 광고에 보일 글자. 지난 날짜·시기는 "즉시입주"(또는 nowLabel) 로 — 날짜가 지났으면 바로 들어갈 수 있는 상태
 * 예전 값(날짜 협의 등)은 그대로 둔다 — 회원이 고칠 때 다시 고르게.
 */
export function formatMoveIn(value: unknown, nowLabel = "즉시입주", now = new Date()): string {
  const s = String(value ?? "").trim();
  const p = parseMoveIn(s);
  if (p.kind === "empty") return "";
  if (p.kind === "now") return s;
  if (isMoveInPassed(s, now)) return nowLabel;
  if (p.kind === "date") return `${p.y}.${pad(p.m!)}.${pad(p.d!)}`;
  return s;
}

/** 오늘부터 n개월 안에 들어갈 수 있는지 (검색 필터용). 즉시·지난 날짜는 true, 예전 값은 글자로 대강 */
export function moveInWithinMonths(value: unknown, n: number, now = new Date()): boolean {
  const s = String(value ?? "").trim();
  const p = parseMoveIn(s);
  if (p.kind === "empty" || p.kind === "now" || isMoveInPassed(s, now)) return true;
  const limit = new Date(now.getTime());
  limit.setMonth(limit.getMonth() + n);
  const lim = todayYmd(limit);
  if (p.kind === "date") return `${p.y}-${pad(p.m!)}-${pad(p.d!)}` <= lim;
  if (p.kind === "period") return `${p.y}-${pad(p.m!)}-${p.part === "초순" ? "01" : p.part === "중순" ? "11" : "21"}` <= lim;
  const mm = /(\d)개월/.exec(s);
  return !!mm && +mm[1] <= n;
}

/** 시기 고르기 목록 — 이번 달부터 12개월 [{ y, m, label: "2027년 3월" }] */
export function moveInMonths(now = new Date(), count = 12): { y: number; m: number; label: string }[] {
  const t = todayYmd(now);
  let y = +t.slice(0, 4), m = +t.slice(5, 7);
  const out: { y: number; m: number; label: string }[] = [];
  for (let i = 0; i < count; i++) {
    out.push({ y, m, label: `${y}년 ${m}월` });
    m++; if (m > 12) { m = 1; y++; }
  }
  return out;
}
