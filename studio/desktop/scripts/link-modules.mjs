// 개발용: studio-app 의 node_modules 를 빌려 쓴다 (설치 없이 바로 실행). 바로가기(junction)라 지워도 원본은 그대로
import fs from "node:fs";
import path from "node:path";
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
// node_modules(Electron 등) · vendor(ffmpeg·whisper) 둘 다
for (const name of ["node_modules", "vendor"]) {
  const to = path.join(here, "..", name);
  const from = path.join(here, "..", "..", "..", "studio-app", name);
  if (fs.existsSync(to)) console.log("이미 있음:", to);
  else if (!fs.existsSync(from)) console.log(`studio-app/${name} 가 없어요.`);
  else { fs.symlinkSync(from, to, "junction"); console.log("연결:", to, "→", from); }
}
