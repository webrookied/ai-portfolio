import "server-only";

import { cookies } from "next/headers";

/** 客户端时区所在的 cookie（由 TimeZoneSync 写入） */
export const TIMEZONE_COOKIE = "lingua-tz";

/**
 * 读取用户时区；cookie 缺失时返回 null（表示客户端还没上报过真实时区）。
 * 真正的合法性校验在数据库 public.normalize_tz() 里完成，这里不解析时区名。
 *
 * 为什么不能退回 "UTC"：首帧就按 UTC 取数会让 get_daily_task 把今日任务
 * 建在 UTC 日期上。对 UTC+8 用户，本地 00:00–08:00 之间 UTC 还是昨天，
 * 于是先落一条「昨天日期 + UTC」的任务，TimeZoneSync 写完 cookie 再 refresh
 * 又会按本地日期新建第二条 —— 同一个本地日出现两行任务，前一批 attempts
 * 也记在错误日期上。调用方拿到 null 时应跳过取数，等 cookie 写好后再取。
 */
export async function readTimezone(): Promise<string | null> {
  const store = await cookies();
  const value = store.get(TIMEZONE_COOKIE)?.value;
  return value !== undefined && value !== "" ? value : null;
}
