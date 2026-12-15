import type { MetadataRoute } from "next";

/**
 * Web App Manifest（V4 PWA）。
 * 用元数据路由生成而不是放一份静态 JSON：名称/描述与 layout.tsx 的 metadata、
 * themeColor 与 viewport.themeColor 共用同一批常量语义，避免三处文案漂移。
 *
 * 注意：文件放在 src/app 根下，Next 会自动注入 <link rel="manifest">，
 * layout.tsx 里不要再手写 metadata.manifest。
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LINGUA · 语灵纪元 — 日光手账",
    short_name: "语灵纪元",
    description:
      "LINGUA 语灵纪元：日光手账版每日学习闭环，复习词、新词与小测，答完即结算。",
    // 已登录直达今日；未登录由 src/proxy.ts 跳 /login
    start_url: "/daily",
    scope: "/",
    display: "standalone",
    // 不锁竖屏：平板与桌面也要能用
    orientation: "any",
    // 与纸面同色，避免启动白闪；theme_color 必须与 layout.tsx 的 themeColor 一致
    background_color: "#f3ead8",
    theme_color: "#f3ead8",
    lang: "zh-CN",
    categories: ["education"],
    prefer_related_applications: false,
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        // maskable：主体收在中心 80% 安全圆内，被系统裁切成圆形也不切字
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
