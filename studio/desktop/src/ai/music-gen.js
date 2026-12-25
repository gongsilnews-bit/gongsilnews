// AI 음악 — 회원 본인 Gemini API 키로 Google Lyria (2026-12-25 사장님: "AI음악만들기, 제미나이API 넣으면 만들어지게")
//  POST v1beta/interactions — aistudio.google.com/docs/music-generation (2026-12-25 확인)
//   30초: lyria-3-clip-preview (길이 고정) · 그보다 긴 곡: lyria-4 (약 45초~5분, 길이·반주만은 글로 적는다)
//  답: steps[].content[] 의 type "audio" → data(base64) · mime_type (기본 MP3)
//  요금: 유료 등급 키만 (무료 없음) — 30초 한 곡 $0.04 · 긴 곡 한 번 $0.10 (2026-12-25 Google 가격표)
const api = require("./api");
const busy = require("../ai-busy");

const URL_ = "https://generativelanguage.googleapis.com/v1beta/interactions";
const CLIP = "lyria-3-clip-preview", SONG = "lyria-4";

function errText(status, body) {
  const e = (body && (body.error || body)) || {};
  const msg = String(e.message || e.status || "").slice(0, 200), code = String(e.code || "");
  if (/prohibited_content|recitation|safety|blocklist|content_blocked/i.test(`${code} ${msg}`)) return "이 설명으로는 음악을 만들 수 없대요 (Google 안전·저작권 기준). 가수·노래 이름을 빼고 분위기와 악기로 다시 써 주세요.";
  if (status === 401 || status === 403 || /api key not valid|invalid.*key/i.test(msg)) return "Gemini API 키가 맞지 않거나 이 기능을 쓸 수 없는 키예요. 설정 › API 연결에서 확인해 주세요.";
  if (/free|paid|billing/i.test(msg)) return "AI 음악은 Gemini 유료 등급 키에서만 돼요. Google AI Studio에서 결제를 켜 주세요.";
  if (status === 429) return "Gemini 사용 한도가 찼어요. 잠시 뒤 다시 하거나 Google AI Studio에서 결제·한도를 확인해 주세요.";
  if (status === 404) return "Gemini 음악 모델을 찾지 못했어요. 앱을 최신 버전으로 업데이트해 주세요.";
  if (status === 503 || status === 529) return "Gemini 서버가 바빠요. 잠시 뒤 다시 해 주세요.";
  return `Gemini 음악 오류 (${status})${msg ? `: ${msg}` : ""}`;
}

/** 답 안의 소리 덩어리 */
function findAudio(o, depth = 0) {
  if (!o || typeof o !== "object" || depth > 12) return null;
  const mt = String(o.mime_type || o.mimeType || "");
  if ((mt.startsWith("audio/") || o.type === "audio") && typeof o.data === "string" && o.data) return { data: o.data, mime: mt };
  for (const v of Array.isArray(o) ? o : Object.values(o)) { const f = findAudio(v, depth + 1); if (f) return f; }
  return null;
}

/** 한 곡 — prompt(분위기 글), seconds(30 이면 짧은 곡), vocal(노래 넣기). 돌려주는 것: { buf, ext } */
function make({ prompt, seconds = 30, vocal = false }, onProgress = () => {}) {
  const key = api.keyOf("gemini");
  if (!key) throw new Error("AI 음악은 Gemini API 키로 만들어요. 설정 › API 연결에서 키를 넣어 주세요 (유료 등급 키).");
  const text = String(prompt || "").trim();
  if (!text) throw new Error("어떤 음악인지 써 주세요.");
  const sec = Math.max(30, Math.min(300, Math.round(Number(seconds)) || 30));
  const model = sec <= 30 ? CLIP : SONG;
  const input = [text, model === SONG ? `The song should be about ${sec} seconds long.` : "", vocal ? "Include vocals. Sing in Korean unless another language is requested above." : "Instrumental only, no vocals."].filter(Boolean).join("\n");
  return busy.during(
    "Gemini가 음악을 만들고 있습니다",
    async () => {
      onProgress("Gemini가 음악을 만드는 중…");
      await require("./usage").guard("gemini"); // 이번 달 API 한도 (켠 회원만)
      let r;
      try {
        r = await fetch(URL_, {
          method: "POST",
          headers: { "x-goog-api-key": key, "Content-Type": "application/json", "Api-Revision": "2026-05-20" },
          body: JSON.stringify({ model, input }),
          signal: AbortSignal.any([AbortSignal.timeout(6 * 60 * 1000), busy.signal()]),
        });
      } catch (e) {
        if (busy.isStopped()) throw busy.stopError();
        if (e && e.name === "TimeoutError") throw new Error("Gemini 음악을 6분 안에 받지 못했어요. 다시 해 주세요.");
        throw new Error("Gemini에 연결하지 못했어요. 인터넷을 확인해 주세요.");
      }
      const body = await r.json().catch(() => null);
      if (busy.isStopped()) throw busy.stopError();
      if (!r.ok) throw new Error(errText(r.status, body));
      const a = findAudio(body);
      if (!a) throw new Error(body && body.status === "failed" ? errText(400, (body.errors || [])[0]) : "Gemini가 음악을 돌려주지 않았어요. 설명을 바꿔 다시 해 주세요.");
      require("./usage").record({ provider: "gemini", feature: "AI 음악", model, inTok: 0, outTok: 0, images: 1 }); // 소리를 받은 것만 요금
      return { buf: Buffer.from(a.data, "base64"), ext: /wav/i.test(a.mime) ? "wav" : "mp3" };
    },
    "회원 Gemini API 키로 만들어요",
  );
}

module.exports = { make };
