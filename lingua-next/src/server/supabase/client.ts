import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { getServerEnv } from "@/lib/env";
import { UnauthorizedError } from "@/lib/errors";
import type { Database } from "@/lib/database.types";

/**
 * 服务端 Supabase 客户端（唯一入口）。
 * 密钥只从这里读取，浏览器包里不出现任何 Supabase key —— 这是「后端代持密钥」的落点。
 * 身份与权限仍然由数据库 RLS（auth.uid() = user_id）兜底，路由层的过滤只是第二道防线。
 * Next 16 起 cookies() 只能 await，因此本函数是异步的。
 */
export async function createSupabaseClient() {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = getServerEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Component 渲染期间 cookieStore 是只读的，写回会被拒绝。
          // 会话刷新与写回统一由 src/proxy.ts 承担，此处静默即可。
        }
      },
    },
  });
}

/**
 * 取当前登录用户 id；未登录抛 UnauthorizedError，由路由层映射为 401。
 * 用 getSession 而非 getUser 之外再无其它途径，避免伪造本地 token。
 */
export async function requireUserId(): Promise<string> {
  const supabase = await createSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user === null) {
    throw new UnauthorizedError();
  }
  return user.id;
}
