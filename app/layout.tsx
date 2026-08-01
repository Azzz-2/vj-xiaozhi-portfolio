import type { Metadata } from "next";
import "./globals.css";

const title = "VJ 小志｜徐志杰的现场视觉作品集";
const description =
  "VJ 小志（徐志杰）的个人作品集，展示现场视觉、Demo、演出片段与个人资料。";
const siteUrl = "https://visual.azzz4333.top";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: "/icon.jpg",
    shortcut: "/icon.jpg",
  },
  openGraph: {
    title: "VJ 小志｜LIVE VISUAL ARTIST",
    description: "用节奏、光影与画面，为音乐创造可被看见的能量。",
    type: "website",
    locale: "zh_CN",
    url: siteUrl,
    images: [{ url: "/og.png", width: 1792, height: 1024 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "VJ 小志｜LIVE VISUAL ARTIST",
    description: "用节奏、光影与画面，为音乐创造可被看见的能量。",
    images: ["/og.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
