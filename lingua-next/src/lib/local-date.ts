/**
 * 用户本地日历日期的纯函数工具。
 *
 * 为什么不能把 ISO 字符串切前 10 位：`next_review_at` 是 UTC 时刻，
 * 对 UTC+8 用户来说，UTC 的 16:00 已经是本地第二天。到期天数、错词日期
 * 都必须先按用户时区换算成本地日，再做日期差。
 */

/** 取某一时刻在指定时区下的本地日期键（YYYY-MM-DD） */
export function localDateKey(timeZone: string, at: Date): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(at);
    const pick = (type: string): string =>
      parts.find((part) => part.type === type)?.value ?? "";
    return `${pick("year")}-${pick("month")}-${pick("day")}`;
  } catch {
    // cookie 里理论上不会出现非法时区；真出现时退回 UTC，至少不崩页面。
    return at.toISOString().slice(0, 10);
  }
}

/** 两个本地日期键相差的天数（to - from），按 UTC 日历计算，不受夏令时影响 */
export function daysBetweenKeys(from: string, to: string): number {
  const fromMs = Date.UTC(
    Number(from.slice(0, 4)),
    Number(from.slice(5, 7)) - 1,
    Number(from.slice(8, 10)),
  );
  const toMs = Date.UTC(
    Number(to.slice(0, 4)),
    Number(to.slice(5, 7)) - 1,
    Number(to.slice(8, 10)),
  );
  return Math.round((toMs - fromMs) / 86_400_000);
}

/** YYYY-MM-DD → MM-DD，用于「最近一次答错」这类短标签 */
export function formatMonthDay(key: string): string {
  return `${key.slice(5, 7)}-${key.slice(8, 10)}`;
}

/** YYYY-MM-DD → YYYY.MM.DD，用于手账印章与注册日期 */
export function formatDotDate(key: string): string {
  const [year = "", month = "", day = ""] = key.split("-");
  return `${year}.${month}.${day}`;
}
