"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/**
 * 휴대폰 미리보기 틀 (2026-12-02 사장님: "모바일에서는 모바일에 맞는 진짜 모습")
 *
 * 편집 화면은 넓은 창이라, 홈페이지 안의 @media(min-width:1024px) 같은 규칙이 늘 PC 쪽으로 걸린다.
 * 그래서 휴대폰 폭의 빈 iframe 을 만들고 그 안에 홈페이지를 그린다 — iframe 안에서는 화면 폭이 390 이라
 * 휴대폰 규칙이 그대로 걸린다. 그리는 것은 같은 React 화면(createPortal)이라 저장 전 고친 것도 바로 보인다.
 * 스타일은 편집 화면의 것을 iframe 머리에 그대로 옮기고, 새로 붙는 스타일(개발 중 화면 갱신 등)도 따라 붙인다.
 */
export default function PreviewFrame({ width = 390, children }: { width?: number; children: React.ReactNode }) {
  const [frame, setFrame] = useState<HTMLIFrameElement | null>(null);
  const [body, setBody] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (!frame) return;
    const doc = frame.contentDocument;
    if (!doc) return;
    doc.open();
    doc.write('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body></body></html>');
    doc.close();

    // 글꼴·전역 스타일 옮기기
    const copy = (n: Node) => {
      if (n instanceof HTMLLinkElement && n.rel === "stylesheet") doc.head.appendChild(n.cloneNode(true));
      else if (n instanceof HTMLStyleElement) doc.head.appendChild(n.cloneNode(true));
    };
    document.head.querySelectorAll('link[rel="stylesheet"], style').forEach(copy);
    const mo = new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(copy)));
    mo.observe(document.head, { childList: true });

    doc.documentElement.className = document.documentElement.className;
    doc.body.className = document.body.className;
    doc.body.style.margin = "0";
    doc.body.style.background = "#fff";
    setBody(doc.body);
    return () => mo.disconnect();
  }, [frame]);

  return (
    <iframe
      ref={setFrame}
      title="휴대폰 미리보기"
      style={{ display: "block", width, height: "100%", border: 0, background: "#fff" }}
    >
      {body && createPortal(children, body)}
    </iframe>
  );
}
