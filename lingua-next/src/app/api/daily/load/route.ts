import type { NextRequest } from "next/server";

import { jsonFromError, jsonOk, parseInput } from "@/lib/http";
import { readTimezone } from "@/lib/timezone";
import { loadDaily, loadDailyInputSchema } from "@/server/daily-service";
import { requireUserId } from "@/server/supabase/client";

/** 今日任务读取接口（密钥与身份都在服务端，浏览器不持有任何 Supabase key） */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<Response> {
  try {
    await requireUserId();
    // 显式 query 优先，否则读 cookie；两者都拿不到时按 ValidationError 返回 400，
    // 不能在这里兜底成 UTC —— 那会建出错日期的今日任务。
    const input = parseInput(loadDailyInputSchema, {
      tz: request.nextUrl.searchParams.get("tz") ?? (await readTimezone()),
    });
    return jsonOk(await loadDaily(input));
  } catch (error) {
    return jsonFromError(error);
  }
}
