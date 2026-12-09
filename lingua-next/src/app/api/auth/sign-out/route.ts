import { jsonFromError, jsonOk } from "@/lib/http";
import { signOut } from "@/server/auth-service";

/** 登出：清理由 @supabase/ssr 写入的会话 cookie */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(): Promise<Response> {
  try {
    await signOut();
    return jsonOk({ signedOut: true });
  } catch (error) {
    return jsonFromError(error);
  }
}
