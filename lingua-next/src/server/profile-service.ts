import "server-only";

import type { ProfileSnapshot } from "@/lib/profile.types";
import { formatDotDate, localDateKey } from "@/lib/local-date";
import { getCurrentAccount } from "@/server/auth-service";
import { loadLearningStats } from "@/server/growth-service";

/**
 * 我的页用例层（只读）。
 *
 * 账号信息取自 Supabase Auth 当前用户，学习统计与成长页共用 loadLearningStats，
 * 不在本页写库，也不调用 get_daily_task（浏览我的页不计一天）。
 */
export async function loadProfile({ tz }: { tz: string }): Promise<ProfileSnapshot> {
  const [stats, account] = await Promise.all([
    loadLearningStats({ tz }),
    getCurrentAccount(),
  ]);

  // created_at 是 UTC 时刻，必须按用户本地日格式化，避免「晚上注册、次日显示」
  const joinedAt =
    account.createdAt === null
      ? null
      : formatDotDate(localDateKey(tz, new Date(account.createdAt)));

  return {
    tz,
    email: account.email,
    joinedAt,
    stats,
  };
}
