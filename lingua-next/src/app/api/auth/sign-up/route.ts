import { jsonFromError, jsonOk, parseInput } from "@/lib/http";
import { credentialsSchema, signUp } from "@/server/auth-service";

/** 注册：项目开启邮箱确认时返回 needsEmailConfirm=true */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  try {
    const body: unknown = await request.json().catch(() => null);
    const credentials = parseInput(credentialsSchema, body);
    return jsonOk(await signUp(credentials));
  } catch (error) {
    return jsonFromError(error);
  }
}
