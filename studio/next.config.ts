import path from "path";
import type { NextConfig } from "next";

/**
 * 새 studio — 지금은 공실뉴스 저장소 안 studio/ 폴더에서, 부모 폴더의 node_modules 를 같이 쓴다 (따로 설치 안 함).
 * 따로 떼어 낼 때는 이 폴더에서 npm install 하고 turbopack.root 를 지우면 된다.
 */
const nextConfig: NextConfig = {
  turbopack: { root: path.join(__dirname, "..") },
  typescript: { ignoreBuildErrors: true },
  images: { remotePatterns: [{ protocol: "https", hostname: "**" }] },
};

export default nextConfig;
