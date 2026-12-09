import "server-only";

import { z } from "zod";

/**
 * 服务端环境变量（唯一入口）。
 * 采用惰性校验而非模块顶层校验：`next build` 会在没有 .env.local 的阶段加载模块，
 * 顶层抛错会让构建直接失败。
 */
const serverEnvSchema = z
  .object({
    SUPABASE_URL: z.string().url({ message: "SUPABASE_URL 必须是合法 URL" }),
    SUPABASE_PUBLISHABLE_KEY: z
      .string()
      .min(20, { message: "SUPABASE_PUBLISHABLE_KEY 未配置" }),
  })
  // strict 只作用在下方显式挑出来的那两个键上。
  // 不能直接 safeParse(process.env)：那是整个操作系统的环境变量，
  // strict 会把 Path / HOME / NODE_OPTIONS 等全部判成 Unrecognized keys，
  // 导致无论有没有配 .env.local 都必然校验失败。
  .strict();

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cached !== null) {
    return cached;
  }

  const parsed = serverEnvSchema.safeParse({
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY,
  });
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("；");
    throw new Error(
      `服务端环境变量校验失败。请复制 .env.example 为 .env.local 并填写：${issues}`,
    );
  }

  // 拒绝占位值，避免把「没配环境」误当成「配置正确但数据库是空的」
  if (parsed.data.SUPABASE_URL.includes("your-project")) {
    throw new Error("SUPABASE_URL 仍是 .env.example 中的占位值，请填入真实项目地址");
  }

  cached = parsed.data;
  return cached;
}
