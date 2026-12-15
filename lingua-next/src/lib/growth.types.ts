/**
 * 成长页与我的页的视图契约（纯只读）。
 *
 * 三个口径都在服务端一次算好，页面只负责渲染，避免两页各写一套公式：
 *   成长值 = 3 × 答题数 + 7 × 答对数（与今日页墨点同算法）
 *   等级    = 100 × (N-1) × N 的累计起点，本级满格 = 200 × N
 *   纸灵    = 累计打开天数（daily_task 行数），阶段阈值 7 / 30 / 60 / 120
 *
 * 成就全部实时判定，不保存解锁状态、不发奖励、不显示解锁日期；
 * 指标一律选单调不减的口径，避免答错或掌握回退让成就重新锁上。
 */

export type AchievementGroup = "learning" | "persistence" | "exploration";

export type AchievementKind = "cumulative" | "event";

export interface AchievementView {
  id: string;
  name: string;
  group: AchievementGroup;
  /** 达成条件的短句，直接显示在卡片上 */
  condition: string;
  kind: AchievementKind;
  /** 累计型为 n / target；事件型为 null */
  progress: number | null;
  target: number | null;
  unlocked: boolean;
}

export interface LevelView {
  /** 当前等级，1 起 */
  level: number;
  /** 等级称号：初行者 / 觅语者 / 旅语者 / 吟游者 / 星语者 / 织言者 / 传说语灵 */
  title: string;
  /** 本级累计起点 */
  startXp: number;
  /** 本级满格值 = 200 × level */
  spanXp: number;
  /** 本级进度 = 累计成长值 - 本级起点 */
  progressXp: number;
  remainingXp: number;
  /** 进度条宽度百分比，0–100，保留一位小数 */
  percent: number;
}

export type SpiritStageState = "done" | "current" | "todo";

export interface SpiritStageDot {
  index: number;
  name: string;
  state: SpiritStageState;
}

export interface SpiritStageView {
  /** 当前阶段序号，1–5 */
  index: number;
  name: string;
  /** 累计打开天数 */
  days: number;
  /** 本阶段已走天数（满阶时为本阶段内天数） */
  progressDays: number;
  /** 本阶段跨度；满阶时为 0 */
  spanDays: number;
  /** 距下一阶段天数；满阶为 null */
  remainingDays: number | null;
  nextName: string | null;
  /** 进度条宽度百分比，满阶固定 100 */
  percent: number;
  isMax: boolean;
  /** 五阶段点，按顺序标出已完成 / 当前 / 未到 */
  dots: SpiritStageDot[];
}

/** 成长页与我的页共用的只读统计 */
export interface LearningStats {
  level: LevelView;
  xp: number;
  attempts: number;
  /** 答对 / 答题，四舍五入到整数；0 题时为 null（页面显示「—」） */
  accuracy: number | null;
  mastered: number;
  vocabTotal: number;
  openedDays: number;
  completedDays: number;
  longestStreak: number;
}

export interface GrowthSnapshot {
  tz: string;
  /** 用户本地今天（YYYY-MM-DD） */
  today: string;
  level: LevelView;
  spirit: SpiritStageView;
  stats: {
    xp: number;
    xpToday: number;
    attempts: number;
    mastered: number;
    vocabTotal: number;
  };
  achievements: AchievementView[];
  unlockedCount: number;
  achievementTotal: number;
}
