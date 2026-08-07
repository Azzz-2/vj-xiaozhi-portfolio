import type { Metadata } from "next";
import "./globals.css";

const title = "VJ 小志｜徐志杰的现场视觉作品集";
const description =
  "徐志杰（VJ 小志）的现场视觉作品集，包含 Demo、完整演出录像与联系方式。";
const siteUrl = "https://azzz4333.top/visual/";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const iconPath = `${basePath}/icon.jpg`;
const ogImageUrl = new URL("og.png", siteUrl).toString();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: iconPath,
    shortcut: iconPath,
  },
  openGraph: {
    title: "VJ 小志｜LIVE VISUAL ARTIST",
    description,
    type: "website",
    locale: "zh_CN",
    url: siteUrl,
    images: [{ url: ogImageUrl, width: 1792, height: 1024 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "VJ 小志｜LIVE VISUAL ARTIST",
    description,
    images: [ogImageUrl],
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
