import { getArticleDetail } from "@/app/actions/article";
import NetworkNewsBack from "./NetworkNewsBack";

export const dynamic = "force-dynamic";

/**
 * 지도용 뉴스 상세 (모바일 웹) — 앱의 지도 뉴스 화면과 같은 모양 (2026-12-06 사장님)
 *  지도 → [뉴스 N] → 뉴스 목록 → 여기. ‹ 는 늘 뉴스 목록으로 돌아간다 (공실뉴스 기사 페이지는 ‹ 가 뉴스 첫 화면으로 가서 지도에서 왔을 땐 맞지 않았다)
 *  ‹ 공실뉴스 > 아파트 · 제목 · 기자 | 작성 날짜 · [원본보기](공실뉴스 기사 페이지) · 주황 줄 요약 · 본문(사진·영상)
 *  아래 메뉴는 공실네트워크 그대로
 */
export default async function NetworkNewsDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await getArticleDetail(id, true);
  const a: any = res.success ? res.data : null;
  const ORANGE = "#ff8e15";
  const when = (s?: string) => {
    if (!s) return "";
    const d = new Date(s);
    if (Number.isNaN(d.getTime())) return "";
    const k = new Date(d.getTime() + 9 * 3600 * 1000).toISOString(); // 한국 시각
    return `${k.slice(0, 10)} ${k.slice(11, 16)}`;
  };
  const html = String(a?.content || "")
    .replace(/<button[^>]*class="editor-media-delete"[^>]*>.*?<\/button>/gi, "")
    .replace(/<video([^>]*src="\/api\/drone\/[^"]*"[^>]*)>/gi, '<video$1 controlslist="nodownload" disablepictureinpicture oncontextmenu="return false;">');

  return (
    <div style={{ background: "#fff", minHeight: "100vh", paddingBottom: 90 }}>
      <style>{`.gs-mnews img,.gs-mnews video,.gs-mnews iframe{max-width:100%!important;height:auto;border-radius:8px}.gs-mnews iframe{aspect-ratio:16/9;width:100%}.gs-mnews p{margin:0 0 14px}.gs-mnews figure{margin:0 0 16px}.gs-mnews figcaption{font-size:13px;color:#6b7280;text-align:center;margin-top:6px}`}</style>
      <div style={{ position: "sticky", top: 0, zIndex: 20, display: "flex", alignItems: "center", gap: 6, height: 56, padding: "0 12px 0 4px", background: "#fff" }}>
        <NetworkNewsBack />
        <span style={{ fontSize: 18, fontWeight: 800, color: "#111827" }}>공실뉴스</span>
        {a?.section2 && <><span style={{ color: "#9ca3af", fontSize: 15 }}>&gt;</span><span style={{ fontSize: 18, fontWeight: 800, color: ORANGE }}>{a.section2}</span></>}
      </div>
      {!a ? (
        <div style={{ textAlign: "center", color: "#6b7280", padding: "80px 16px", lineHeight: 1.7 }}>기사를 찾을 수 없습니다.<br />삭제되었거나 볼 수 없는 기사입니다.</div>
      ) : (
        <div style={{ padding: "8px 18px 0" }}>
          <div style={{ fontSize: 13, color: "#6b7280" }}>[{[a.section1 || "공실뉴스", a.section2].filter(Boolean).join(" > ")}]</div>
          <h1 style={{ margin: "8px 0 0", fontSize: 22, fontWeight: 900, lineHeight: 1.4, color: "#111827", letterSpacing: "-0.4px" }}>{a.title}</h1>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 14 }}>
            <span style={{ fontSize: 14, fontWeight: 800, color: "#111827" }}>{a.author_name || "공실뉴스"}</span>
            <span style={{ color: "#d1d5db" }}>|</span>
            <span style={{ fontSize: 13.5, color: "#6b7280", flex: 1 }}>작성 {when(a.published_at || a.created_at)}</span>
            <a href={`/m/news/${a.article_no || a.id}`} style={{ flexShrink: 0, padding: "5px 12px", borderRadius: 999, border: "1px solid #3b82f6", color: "#2563eb", fontSize: 13, fontWeight: 700, textDecoration: "none" }}>원본보기</a>
          </div>
          {a.subtitle && (
            <div style={{ marginTop: 18, padding: "14px 16px", borderLeft: `4px solid ${ORANGE}`, background: "#f8fafc", borderRadius: "0 8px 8px 0", fontSize: 15.5, fontWeight: 700, color: "#1f2937", lineHeight: 1.6, whiteSpace: "pre-line" }}>{a.subtitle}</div>
          )}
          {a.thumbnail_url && !html.includes(a.thumbnail_url) && !a.youtube_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={a.thumbnail_url} alt="" style={{ display: "block", width: "100%", borderRadius: 8, marginTop: 18 }} />
          )}
          <div className="gs-mnews" style={{ marginTop: 18, fontSize: 16.5, lineHeight: 1.75, color: "#1f2937", wordBreak: "keep-all", overflowWrap: "anywhere" }} dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      )}
    </div>
  );
}
