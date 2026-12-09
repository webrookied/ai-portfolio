"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * 时区同步。
 * 服务端首帧只能看到 cookie 里的时区（默认 UTC），而「今天该复习哪些词」
 * 必须按用户本地日期算，否则 UTC+8 用户会在本地 00:00–08:00 之间拿到昨天的任务。
 * 这里在客户端读到真实时区后写入 cookie 并刷新一次路由。
 */
const COOKIE_NAME = "lingua-tz";
const MAX_AGE_DAYS = 365;

function readCookie(name: string): string | null {
  for (const part of document.cookie.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) {
      return decodeURIComponent(rest.join("="));
    }
  }
  return null;
}

export function TimeZoneSync() {
  const router = useRouter();

  useEffect(() => {
    let zone: string;
    try {
      zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      return;
    }
    if (!zone || readCookie(COOKIE_NAME) === zone) {
      return;
    }

    const expires = new Date();
    expires.setDate(expires.getDate() + MAX_AGE_DAYS);
    document.cookie = `${COOKIE_NAME}=${encodeURIComponent(zone)}; path=/; expires=${expires.toUTCString()}; samesite=lax`;
    router.refresh();
  }, [router]);

  return null;
}
