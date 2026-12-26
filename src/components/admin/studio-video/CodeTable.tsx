"use client";

// 편집 번호 — 칸에 마우스를 올리면 번호가 보이는 딱지(CodeTip) · [메뉴 › 도움말 › 번호표] 창(CodeTable)
import React, { useEffect, useMemo, useState } from "react";
import { byCode, CODE_KINDS, CODE_SEL, CODES, codeOfEl } from "./codes";
import { C, FONT, Modal } from "./ui";

export function CodeTip() {
  const [at, setAt] = useState<{ code: string; x: number; y: number } | null>(null);
  useEffect(() => {
    let cur: HTMLElement | null = null;
    const off = () => { cur = null; setAt(null); };
    const over = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest?.<HTMLElement>(CODE_SEL) || null;
      if (el === cur) return;
      const code = el && codeOfEl(el);
      if (!el || !code) { if (cur) off(); return; }
      cur = el;
      const r = el.getBoundingClientRect();
      setAt({ code, x: r.left + 4, y: r.top + 4 });
    };
    window.addEventListener("pointerover", over);
    window.addEventListener("pointerdown", off);
    window.addEventListener("wheel", off, { passive: true });
    document.documentElement.addEventListener("pointerleave", off);
    return () => { window.removeEventListener("pointerover", over); window.removeEventListener("pointerdown", off); window.removeEventListener("wheel", off); document.documentElement.removeEventListener("pointerleave", off); };
  }, []);
  return at ? <span data-code-tip style={{ position: "fixed", left: at.x, top: at.y, zIndex: 9000, pointerEvents: "none", padding: "2px 6px", borderRadius: 4, background: "rgba(0,0,0,.82)", color: "#fff", fontSize: 11.5, fontWeight: 700, lineHeight: 1.35, fontFamily: FONT }}>{at.code}</span> : null;
}

export function CodeTable({ onClose }: { onClose: () => void }) {
  const [kind, setKind] = useState("T"), [q, setQ] = useState(""), [copied, setCopied] = useState("");
  const words = q.replace(/\s+/g, "").toLowerCase();
  const list = useMemo(() => {
    const one = byCode(q);
    if (one) return [one];
    return CODES.filter((x) => !x.off && (words ? `${x.code}${x.group}${x.name}`.replace(/\s+/g, "").toLowerCase().includes(words) : x.kind === kind));
  }, [q, words, kind]);
  const groups = [...new Set(list.map((x) => `${x.kind}|${x.group}`))];
  const chip = (on: boolean): React.CSSProperties => ({ height: 30, padding: "0 12px", borderRadius: 6, border: 0, background: on ? C.sel : C.card, color: on ? C.selText : C.text, fontSize: 13, fontWeight: 600, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" });
  return (
    <Modal title="번호표" onClose={onClose} width={860}>
      <div style={{ padding: "16px 20px 20px", fontFamily: FONT, color: C.text }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder="이름이나 번호로 찾기" autoFocus
          style={{ width: "100%", height: 38, padding: "0 12px", boxSizing: "border-box", borderRadius: 6, border: `1px solid ${C.line2}`, background: C.card, color: C.text, fontSize: 14, fontFamily: FONT, outline: "none" }} />
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "12px 0 6px" }}>
          {CODE_KINDS.map(([k, n]) => <button key={k} type="button" onClick={() => { setQ(""); setKind(k); }} style={chip(!words && kind === k)}>{k} {n} {CODES.filter((x) => x.kind === k && !x.off).length}</button>)}
        </div>
        <div style={{ height: "52vh", overflowY: "auto" }}>
          {groups.map((g) => (
            <div key={g}>
              <div style={{ fontSize: 13, fontWeight: 700, color: C.sub, margin: "14px 0 6px" }}>{words ? `${CODE_KINDS.find((x) => x[0] === g[0])?.[1]} · ` : ""}{g.slice(2)}</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 4 }}>
                {list.filter((x) => `${x.kind}|${x.group}` === g).map((x) => (
                  <button key={x.code} type="button" title={`${x.name} — 누르면 번호 복사`} onClick={() => { void navigator.clipboard?.writeText(x.code).then(() => setCopied(x.code), () => {}); }}
                    style={{ display: "flex", alignItems: "center", gap: 10, height: 32, padding: "0 10px", border: 0, borderRadius: 5, background: C.card, color: C.text, fontSize: 13, fontFamily: FONT, cursor: "pointer", textAlign: "left", minWidth: 0 }}>
                    <b style={{ width: 46, flexShrink: 0, color: C.accent, fontVariantNumeric: "tabular-nums" }}>{x.code}</b>
                    <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.name}</span>
                    {copied === x.code && <span style={{ fontSize: 11.5, color: C.sub }}>복사됨</span>}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {!list.length && <div style={{ padding: "30px 0", textAlign: "center", color: C.sub, fontSize: 14 }}>맞는 것이 없어요.</div>}
        </div>
      </div>
    </Modal>
  );
}
