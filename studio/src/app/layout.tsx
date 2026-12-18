import type { Metadata } from "next";
import brand from "@studio/brand.json";
import "./globals.css";

export const metadata: Metadata = { title: brand.name, description: "대본 → 큐시트 → 녹화 → 편집 → SNS" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
