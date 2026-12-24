// 편집기가 쓰는 공개 자료(글꼴·효과음·성우 견본·카메라 보정 모델 등)를 공실뉴스 public 에서 studio/public 으로 복사한다.
// 저장소에는 넣지 않는다(.gitignore) — 따로 떼어 낼 때는 이 자료를 새 저장소·저장소 밖 보관함으로 옮긴다.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const here = path.dirname(fileURLToPath(import.meta.url));
const from = path.join(here, "..", "..", "public");
const to = path.join(here, "..", "public");
const LIST = ["mediapipe", "studio-fonts", "studio-sfx", "studio-voices", "studio-video", "studio-styles", "studio-samples", "studio-brands", "studio-cam-logo.png", "reels-assets/bgm/lib", "reels-assets/bgm/thumbs"]; // 배경 음악 미리듣기·표지 (2026-12-24 없어서 404)
for (const n of LIST) {
  const a = path.join(from, n), b = path.join(to, n);
  if (!fs.existsSync(a)) { console.log("없음:", n); continue; }
  fs.cpSync(a, b, { recursive: true });
  console.log("복사:", n);
}
