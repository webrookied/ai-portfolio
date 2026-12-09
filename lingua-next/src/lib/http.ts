import { NextResponse } from "next/server";
import type { z } from "zod";

import { isAppError, ValidationError } from "@/lib/errors";

/**
 * 统一入参校验入口：把 zod 的失败转成领域内的 ValidationError，
 * 这样路由层只需要一个 try/catch。
 */
export function parseInput<S extends z.ZodType>(schema: S, value: unknown): z.infer<S> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`)
      .join("；");
    throw new ValidationError(`参数不合法 —— ${detail}`);
  }
  return parsed.data;
}

/**
 * API 路由的统一响应封装。
 * 约定：成功 `{ ok: true, data }`；失败 `{ ok: false, error: { code, message } }`。
 */
export function jsonOk<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json({ ok: true as const, data }, init);
}

export function jsonError(
  code: string,
  message: string,
  status: number,
): NextResponse {
  return NextResponse.json({ ok: false as const, error: { code, message } }, {
    status,
  });
}

/** 把任意抛出的异常收敛成标准错误响应；未知错误一律不外泄细节 */
export function jsonFromError(error: unknown): NextResponse {
  if (isAppError(error)) {
    const publicError = error.toPublicJSON();
    if (error.code === "db_error" || error.code === "internal") {
      console.error("[api] 依赖层错误", error.cause ?? error);
    }
    return jsonError(publicError.code, publicError.message, error.status);
  }
  console.error("[api] 未处理异常", error);
  return jsonError("internal", "服务暂时不可用，请稍后重试", 500);
}
