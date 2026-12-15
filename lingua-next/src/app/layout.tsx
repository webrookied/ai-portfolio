import type { Metadata, Viewport } from "next";

import { PwaRegistrar } from "@/components/pwa/PwaRegistrar";

import "./globals.css";

export const metadata: Metadata = {
  title: "LINGUA · 语灵纪元 — 日光手账",
  description:
    "LINGUA 语灵纪元：日光手账版每日学习闭环，复习词、新词与小测，答完即结算。",
  applicationName: "语灵纪元",
  // iOS 添加到主屏后的表现：可全屏、状态栏半透明（配合 viewportFit: cover 与
  // journal.css 里的 safe-area-inset-top，顶栏背景一直铺到状态栏下面）
  appleWebApp: {
    capable: true,
    title: "语灵纪元",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  // 避免 iOS 把数字/邮箱自动识别成可点链接（答题与释义里有大量数字）
  formatDetection: { telephone: false, email: false, address: false },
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
 *
 * manifest 由 src/app/manifest.ts 自动注入 <link rel="manifest">，此处不再手写。
 * <PwaRegistrar /> 挂在这里而不是应用外壳：它是纯客户端副作用（注册 SW、
 * 更新提示、离线提示），登录页也要能提示「当前离线」。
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
        <PwaRegistrar />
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
