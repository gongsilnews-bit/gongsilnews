// 개발용 앱 켜기 — 앱 실행기를 바탕화면 밖(%LOCALAPPDATA%)에 복사해 두고 거기서 켠다
//  2026-12-26: 바탕화면 폴더에 다른 프로그램(Aside)의 권한이 붙으면 일렉트론이 "GPU process isn't usable" 로 바로 꺼진다. 같은 파일도 다른 폴더에서는 잘 켜진다.
import fs from "fs";
import path from "path";
import { createRequire } from "module";
import { spawn } from "child_process";
import { fileURLToPath } from "url";

const here = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
let exe = require("electron");
if (process.platform === "win32" && process.env.LOCALAPPDATA) {
  const { version } = require("electron/package.json");
  const to = path.join(process.env.LOCALAPPDATA, "gongsil-studio-dev", `electron-${version}`), ok = path.join(to, ".ok");
  try {
    if (!fs.existsSync(ok)) {
      fs.cpSync(path.dirname(exe), to, { recursive: true, force: true });
      fs.writeFileSync(ok, version);
    }
    exe = path.join(to, path.basename(exe));
  } catch (e) { console.warn(`앱 실행기를 복사하지 못해 원래 자리에서 켜요: ${e.message}`); }
}
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
spawn(exe, [here, ...process.argv.slice(2)], { cwd: here, stdio: "inherit", env }).on("close", (c) => process.exit(c ?? 0));
