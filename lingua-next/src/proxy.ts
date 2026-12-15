import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getServerEnv } from "@/lib/env";

/**
 * 请求边界：刷新 Supabase 会话 + 登录守卫。
 * 说明：本版本 Next 已把 middleware.ts 改名为 proxy.ts（放在 src/ 下、与 app 同级）。
 * 这里只管「有没有会话」，数据权限仍由数据库 RLS（auth.uid() = user_id）决定，
 * 因此守卫被绕过也不会造成越权读写。API 路由各自用 requireUserId() 自检。
 */

/** 需要登录才能访问的页面路径前缀 */
const PROTECTED_PREFIXES = [
  "/daily",
  "/review",
  "/roadmap",
  "/growth",
  "/profile",
  "/guild",
  "/lesson",
] as const;

/** 已登录时不应再访问的路径 */
const GUEST_ONLY_PATHS = ["/login"] as const;

function matches(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const response = NextResponse.next({ request });
  const { pathname } = request.nextUrl;

  let env;
  try {
    env = getServerEnv();
  } catch {
    // 环境变量缺失时不要把整站变成 500，交给页面层报出可读的错误提示
    return response;
  }

  // 会话可能已过期，这里借 getUser() 触发一次刷新，并把新 cookie 写回响应
  const supabase = createServerClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          request.cookies.set(name, value);
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user === null && matches(pathname, PROTECTED_PREFIXES)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (user !== null && matches(pathname, GUEST_ONLY_PATHS)) {
    return NextResponse.redirect(new URL("/daily", request.url));
  }

  return response;
}

export const config = {
  // 排除静态资源，避免每个请求都跑一遍会话刷新。
  // V4 新增两项：manifest.webmanifest（安装元数据）与 offline.html（离线页）——
  // 两者都不含个人数据、也不需要登录态，若被代理拦截，每次都会白跑一次 auth.getUser()，
  // 且断网/未登录场景下拿不到离线页。
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|offline.html|sw.js|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|webmanifest|html)$).*)",
  ],
};
