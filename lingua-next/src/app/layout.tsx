import type { Metadata, Viewport } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "LINGUA · 语灵纪元 — 游戏化多语种学习",
  description:
    "LINGUA 语灵纪元：游戏化多语种学习，在冒险中记单词、练听力、做听写与阅读。",
};

export const viewport: Viewport = {
  themeColor: "#0b1022",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/**
 * 根布局：全局背景层 + 字体。
 * 字体沿用旧站的 Google Fonts <link>（Baloo 2 + Nunito），
 * 刻意不用 next/font/google —— 那会把构建期绑到外网。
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
          href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;600;700;800&family=Nunito:wght@400;600;700;800;900&display=swap"
        />
      </head>
      <body>
        <div className="app-root">
          <div className="scene" aria-hidden="true">
            <div className="scene__aurora scene__aurora--a" />
            <div className="scene__aurora scene__aurora--b" />
            <div className="scene__aurora scene__aurora--c" />
            <div className="scene__stars" />
            <div className="scene__grid" />
            <div className="scene__vignette" />
          </div>
          {children}
        </div>
      </body>
    </html>
  );
}
