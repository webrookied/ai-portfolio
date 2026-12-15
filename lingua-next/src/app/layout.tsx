import type { Metadata, Viewport } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "LINGUA · 语灵纪元 — 日光手账",
  description:
    "LINGUA 语灵纪元：日光手账版每日学习闭环，复习词、新词与小测，答完即结算。",
};

export const viewport: Viewport = {
  themeColor: "#f3ead8",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/**
 * 根布局：纸面背景层 + 字体。
 * 字体沿用旧站的做法用 Google Fonts <link>，刻意不用 next/font/google ——
 * 那会把构建期绑到外网（本项目要求离线可构建）。
 * 标题 Fraunces（拉丁）/ Noto Serif SC（中文），正文 Manrope，数据 DM Mono。
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        {/* 该规则只针对 Pages Router（pages/_document 的字体单页生效）；
            App Router 根布局的 <link> 对所有页面生效，此处属误报 */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&family=Manrope:wght@400;500;600;700;800&family=DM+Mono:wght@400;500&family=Noto+Serif+SC:wght@600;700&display=swap"
        />
      </head>
      <body>
        <div className="app-root">
          <div className="paper-scene" aria-hidden="true">
            <div className="paper-scene__wash" />
            <div className="paper-scene__rule" />
            <div className="paper-scene__grain" />
            <div className="paper-scene__edge" />
          </div>
          {children}
        </div>
      </body>
    </html>
  );
}
