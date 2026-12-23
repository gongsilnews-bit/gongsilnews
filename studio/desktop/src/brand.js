// 이름·appId·PC 폴더 — studio/brand.json 한 곳 (개발: ../../brand.json · 설치판: resources/brand.json)
const fs = require("fs");
const path = require("path");
const tries = [path.join(__dirname, "..", "..", "brand.json"), process.resourcesPath && path.join(process.resourcesPath, "brand.json")].filter(Boolean);
const file = tries.find((f) => fs.existsSync(f));
module.exports = file ? JSON.parse(fs.readFileSync(file, "utf8")) : { name: "공실뉴스studio", pcFolder: "gongsilnews studio", appId: "com.newstudio.app", protocol: "gongsilnewsstudio" };
