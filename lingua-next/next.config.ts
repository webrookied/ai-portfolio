import type { NextConfig } from "next";

/**
 * Next.js 配置。
 * cacheComponents 会要求所有动态渲染包在 Suspense 里，与「每次请求都按会话取数」的
 * 学习站模型冲突，因此关闭；改为在需要的路由上显式声明动态行为。
 * 注意：Next 16 已移除 next.config 的 eslint 选项（next lint 一并废弃），
 * lint 由 `npm run lint`（ESLint CLI）执行，并已在 CI/构建脚本中与 build 串联。
 */
const nextConfig: NextConfig = {
  cacheComponents: false,
  poweredByHeader: false,
  typescript: {
    // 类型错误必须让构建失败，禁止静默放过
    ignoreBuildErrors: false,
  },
};

export default nextConfig;
