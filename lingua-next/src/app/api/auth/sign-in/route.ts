import { jsonFromError, jsonOk, parseInput } from "@/lib/http";
import { credentialsSchema, signIn } from "@/server/auth-service";

/** 登录：成功后会话写在 HttpOnly cookie 里 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  try {
    const body: unknown = await request.json().catch(() => null);
    const credentials = parseInput(credentialsSchema, body);
    return jsonOk(await signIn(credentials));
  } catch (error) {
    return jsonFromError(error);
  }
}
