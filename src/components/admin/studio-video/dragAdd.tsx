"use client";

// 타임라인 편집 왼쪽 칸 — 캡컷처럼: 눌러도 바로 안 들어가고, 끌어다 놓거나 [+]를 눌러야 들어간다 (2026-12-25 사장님 "드래그 해야 들어가는 것으로 · 캡컷과 같이")
import React from "react";
import { C, Icon } from "./ui";
import { DRAG_STICKER, mediaDrag, stickerDrag } from "./types";

/** 끄는 동안 타임라인에 보이는 길이 (넣으면 3초) */
export const markDrag = (name: string) => { Object.assign(mediaDrag, { len: 3, name, thumb: "", audio: false }); };
export const dragDone = () => { mediaDrag.len = 0; stickerDrag.put = null; };
/** 칸에 펼쳐 쓰는 끌기 — put 은 놓았을 때 할 일 (놓은 시각·줄은 Editor 가 안다) */
export const addDrag = (name: string, put: () => void) => ({
  draggable: true,
  onDragStart: (e: React.DragEvent) => {
    e.dataTransfer.setData(DRAG_STICKER, name);
    e.dataTransfer.effectAllowed = "copy";
    stickerDrag.make = null;
    stickerDrag.put = put;
    markDrag(name);
  },
  onDragEnd: dragDone,
});
export const DRAG_TIP = "끌어서 타임라인에 놓으세요";
/** 칸에 마우스를 올리면 나오는 [+] — 재생 막대 자리에 넣기. 칸은 className="drag-tile" · position: relative */
export function PlusDot({ onAdd }: { onAdd: () => void }) {
  return (
    <span role="button" className="drag-plus" title="재생 막대 자리에 넣기" onClick={(e) => { e.stopPropagation(); onAdd(); }}
      style={{ position: "absolute", right: 4, bottom: 4, width: 22, height: 22, borderRadius: 11, display: "flex", alignItems: "center", justifyContent: "center", background: C.sel, color: C.selText, cursor: "pointer" }}>
      <style>{".drag-plus{opacity:0}.drag-tile:hover .drag-plus{opacity:1}"}</style>
      <Icon name="plus" size={14} stroke={2.4} />
    </span>
  );
}
