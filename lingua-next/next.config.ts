import { execSync } from "node:child_process";

import type { NextConfig } from "next";

/**
 * 构建标识（V4 PWA 的版本号来源）。
 * 用途：service worker 通过注册 URL 的 ?b=<BUILD_ID> 拿到它，拼成缓存名
 * `lingua-next-v4-<BUILD_ID>`，因此**每次构建都会装出新的 SW**，
 * 浏览器能检测到更新，旧版本的 cache 在 activate 时删掉。
 *
 * 取值建议 git short sha + 构建时间戳：同一提交重复构建也能产生新版本，
 * 便于验收「发布第二个构建后出现更新提示」。
 * 说明：值只在客户端使用（PwaRegistrar 读 process.env.NEXT_PUBLIC_APP_BUILD_ID），
 * 不参与任何渲染输出，因此多次加载配置导致的差异不会造成 hydration 不一致。
 */
const globalForBuild = globalThis as { __linguaBuildId?: string };

function resolveBuildId(): string {
  if (globalForBuild.__linguaBuildId !== undefined) {
    return globalForBuild.__linguaBuildId;
  }
  const stamp = Date.now().toString(36);
  let sha = "nogit";
  try {
    sha = execSync("git rev-parse --short HEAD", {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    // 没有 git（如从 zip 部署）时退化为纯时间戳，不影响功能
  }
  const buildId = `${sha}-${stamp}`;
  globalForBuild.__linguaBuildId = buildId;
  return buildId;
}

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
  env: {
    NEXT_PUBLIC_APP_BUILD_ID: resolveBuildId(),
  },
  typescript: {
    // 类型错误必须让构建失败，禁止静默放过
    ignoreBuildErrors: false,
  },
};

export default nextConfig;
