import { jsonFromError, jsonOk, parseInput } from "@/lib/http";
import { submitAnswer, submitAnswerInputSchema } from "@/server/daily-service";
import { requireUserId } from "@/server/supabase/client";

/**
 * 答题提交接口。
 * 幂等性由数据库侧的 record_attempt() 保证：同一 (user, word, date, type)
 * 只有首答会写入流水并累加统计，重复提交返回 recorded=false。
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  try {
    await requireUserId();
    const body: unknown = await request.json().catch(() => null);
    const input = parseInput(submitAnswerInputSchema, body);
    return jsonOk(await submitAnswer(input));
  } catch (error) {
    return jsonFromError(error);
  }
}
