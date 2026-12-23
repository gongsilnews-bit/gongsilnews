import { createDecipheriv, createHash } from "crypto";

/**
 * 공실뉴스studio "크롬에서 연결하기" 신호 풀기 (2026-12-21 사장님 "이전에 사용했던 방법 그대로")
 *  공실뉴스 사이트의 /studio/connect?app=new 가 만든 신호 — 만드는 쪽은 ../../src/utils/studioConnect.ts (같은 키·같은 방식)
 *  신호 안에는 Supabase 1회용 로그인 토큰이 암호화되어 있고, 5분이 지나면 못 쓴다.
 */
type Payload = { th: string; uid: string; exp: number };

function key() {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("SUPABASE_SERVICE_ROLE_KEY 없음");
  return createHash("sha256").update(`gongsil-studio-connect:${secret}`).digest();
}

/** 위조됐거나 5분이 지났으면 null */
export function openStudioCode(code: string): Payload | null {
  try {
    const raw = Buffer.from(code, "base64url");
    if (raw.length < 29) return null;
    const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const text = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
    const payload = JSON.parse(text) as Payload;
    if (!payload.th || !payload.uid || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}
