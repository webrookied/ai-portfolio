import type { LearningStats } from "@/lib/growth.types";

/**
 * 我的页视图契约（只读）。
 * 账号信息来自 Supabase Auth 的当前用户（邮箱、created_at），
 * 统计与成长页共用同一份聚合，避免两页数字不一致。
 */
export interface ProfileSnapshot {
  tz: string;
  email: string | null;
  /** 注册日期按用户本地日格式化为 YYYY.MM.DD；取不到时为 null */
  joinedAt: string | null;
  stats: LearningStats;
}
