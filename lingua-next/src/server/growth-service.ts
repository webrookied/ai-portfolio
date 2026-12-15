import "server-only";

import { DatabaseError } from "@/lib/errors";
import { levelFromXp, spiritFromDays } from "@/lib/growth";
import type {
  AchievementView,
  GrowthSnapshot,
  LearningStats,
} from "@/lib/growth.types";
import { daysBetweenKeys, localDateKey } from "@/lib/local-date";
import { createSupabaseClient } from "@/server/supabase/client";

/**
 * 成长页用例层（只读）。
 *
 * 只读三张业务表：attempts / daily_task / word_progress（外加 vocab 计数），
 * 不调用 get_daily_task / record_attempt / mark_daily_completed，
 * 因此打开成长页或我的页不会新增任务、不会推进纸灵阶段。
 *
 * PostgREST 单次默认最多 1000 行，这里沿用复习页的分页写法取全，
 * 内存里一次算完成长值、等级、纸灵、成就与我的页统计。
 */

type Supabase = Awaited<ReturnType<typeof createSupabaseClient>>;

const PAGE_SIZE = 1000;

/** attempts 聚合所需的最小字段 */
interface AttemptLite {
  word_id: number;
  task_date: string;
  is_correct: boolean;
  answered_at: string;
}

interface DailyLite {
  task_date: string;
  completed: boolean;
}

interface DayCounter {
  count: number;
  wrong: number;
}

/** 只读聚合结果：成长页与我的页共用，页面层不再各算一遍 */
interface LearningAggregate {
  today: string;
  attempts: number;
  correct: number;
  xp: number;
  xpToday: number;
  correctWords: number;
  mastered: number;
  vocabTotal: number;
  openedDays: number;
  completedDays: number;
  longestStreak: number;
  maxAttemptsPerDay: number;
  hasComeback: boolean;
  hasPerfectDay: boolean;
}

/** 我的页统计（与成长页同源） */
export async function loadLearningStats({
  tz,
}: {
  tz: string;
}): Promise<LearningStats> {
  const aggregate = await loadAggregate(tz);

  return {
    level: levelFromXp(aggregate.xp),
    xp: aggregate.xp,
    attempts: aggregate.attempts,
    accuracy:
      aggregate.attempts === 0
        ? null
        : Math.round((aggregate.correct / aggregate.attempts) * 100),
    mastered: aggregate.mastered,
    vocabTotal: aggregate.vocabTotal,
    openedDays: aggregate.openedDays,
    completedDays: aggregate.completedDays,
    longestStreak: aggregate.longestStreak,
  };
}

/** 成长页快照：等级、纸灵、四项统计与 11 条成就 */
export async function loadGrowth({ tz }: { tz: string }): Promise<GrowthSnapshot> {
  const aggregate = await loadAggregate(tz);
  const achievements = buildAchievements(aggregate);

  return {
    tz,
    today: aggregate.today,
    level: levelFromXp(aggregate.xp),
    spirit: spiritFromDays(aggregate.openedDays),
    stats: {
      xp: aggregate.xp,
      xpToday: aggregate.xpToday,
      attempts: aggregate.attempts,
      mastered: aggregate.mastered,
      vocabTotal: aggregate.vocabTotal,
    },
    achievements,
    unlockedCount: achievements.filter((item) => item.unlocked).length,
    achievementTotal: achievements.length,
  };
}

/** 等级与纸灵公式在 src/lib/growth.ts，这里只做取数与聚合 */

function buildAchievements(aggregate: LearningAggregate): AchievementView[] {
  // 顺序固定为「学习 → 坚持 → 探索」，同一位置不因解锁而跳动
  return [
    cumulative("A1", "初次落笔", "learning", "累计答题 ≥ 1", aggregate.attempts, 1),
    cumulative("A2", "百题成章", "learning", "累计答题 ≥ 100", aggregate.attempts, 100),
    cumulative("A3", "对答如流", "learning", "累计答对 ≥ 300", aggregate.correct, 300),
    cumulative(
      "A4",
      "词汇拾荒",
      "learning",
      "答对过的不同单词 ≥ 50",
      aggregate.correctWords,
      50,
    ),
    cumulative(
      "A11",
      "一次答满",
      "learning",
      "单日答题数最高 ≥ 8",
      aggregate.maxAttemptsPerDay,
      8,
    ),
    cumulative(
      "A6",
      "手账七页",
      "persistence",
      "完成手账天数 ≥ 7",
      aggregate.completedDays,
      7,
    ),
    cumulative(
      "A7",
      "手账三十页",
      "persistence",
      "完成手账天数 ≥ 30",
      aggregate.completedDays,
      30,
    ),
    cumulative(
      "A8",
      "七日不断",
      "persistence",
      "最长连续学习天数 ≥ 7",
      aggregate.longestStreak,
      7,
    ),
    cumulative(
      "A9",
      "三十日不灭",
      "persistence",
      "最长连续学习天数 ≥ 30",
      aggregate.longestStreak,
      30,
    ),
    event("A5", "错题回头", "exploration", "同一单词先答错、之后答对", aggregate.hasComeback),
    event(
      "A10",
      "满页无错",
      "exploration",
      "手账已完成且当天全部答对",
      aggregate.hasPerfectDay,
    ),
  ];
}

function cumulative(
  id: string,
  name: string,
  group: AchievementView["group"],
  condition: string,
  value: number,
  target: number,
): AchievementView {
  // 进度封顶，避免出现 9/8 这类数字
  const progress = Math.min(value, target);
  return {
    id,
    name,
    group,
    condition,
    kind: "cumulative",
    progress,
    target,
    unlocked: value >= target,
  };
}

function event(
  id: string,
  name: string,
  group: AchievementView["group"],
  condition: string,
  unlocked: boolean,
): AchievementView {
  return {
    id,
    name,
    group,
    condition,
    kind: "event",
    progress: null,
    target: null,
    unlocked,
  };
}

async function loadAggregate(tz: string): Promise<LearningAggregate> {
  const supabase = await createSupabaseClient();
  const today = localDateKey(tz, new Date());

  const [attempts, daily, mastered, vocabTotal] = await Promise.all([
    fetchAttempts(supabase),
    fetchDailyRows(supabase),
    countMastered(supabase),
    countVocab(supabase),
  ]);

  return aggregate({ today, attempts, daily, mastered, vocabTotal });
}

function aggregate(input: {
  today: string;
  attempts: readonly AttemptLite[];
  daily: readonly DailyLite[];
  mastered: number;
  vocabTotal: number;
}): LearningAggregate {
  const { today, attempts, daily } = input;

  let correct = 0;
  let xpToday = 0;
  const correctWordIds = new Set<number>();
  const perDay = new Map<string, DayCounter>();
  const earliestWrong = new Map<number, string>();
  const latestCorrect = new Map<number, string>();

  for (const row of attempts) {
    const counter = perDay.get(row.task_date) ?? { count: 0, wrong: 0 };
    counter.count += 1;
    if (row.is_correct) {
      correct += 1;
      correctWordIds.add(row.word_id);
      const previous = latestCorrect.get(row.word_id);
      if (previous === undefined || row.answered_at > previous) {
        latestCorrect.set(row.word_id, row.answered_at);
      }
    } else {
      counter.wrong += 1;
      const previous = earliestWrong.get(row.word_id);
      if (previous === undefined || row.answered_at < previous) {
        earliestWrong.set(row.word_id, row.answered_at);
      }
    }
    perDay.set(row.task_date, counter);

    if (row.task_date === today) {
      xpToday += row.is_correct ? 10 : 3;
    }
  }

  const completedDates = new Set(
    daily.filter((row) => row.completed).map((row) => row.task_date),
  );

  let maxAttemptsPerDay = 0;
  let hasPerfectDay = false;
  for (const [day, counter] of perDay) {
    maxAttemptsPerDay = Math.max(maxAttemptsPerDay, counter.count);
    if (counter.count > 0 && counter.wrong === 0 && completedDates.has(day)) {
      hasPerfectDay = true;
    }
  }

  let hasComeback = false;
  for (const [wordId, wrongAt] of earliestWrong) {
    const correctAt = latestCorrect.get(wordId);
    if (correctAt !== undefined && correctAt > wrongAt) {
      hasComeback = true;
      break;
    }
  }

  return {
    today,
    attempts: attempts.length,
    correct,
    // 成长值 = 3 × 答题数 + 7 × 答对数（答对 +10、答错 +3）
    xp: 3 * attempts.length + 7 * correct,
    xpToday,
    correctWords: correctWordIds.size,
    mastered: input.mastered,
    vocabTotal: input.vocabTotal,
    openedDays: daily.length,
    completedDays: completedDates.size,
    longestStreak: longestStreak(daily),
    maxAttemptsPerDay,
    hasComeback,
    hasPerfectDay,
  };
}

/** 只比较 task_date 字符串，不经过 Date，避免服务端/客户端时区差 */
function longestStreak(daily: readonly DailyLite[]): number {
  const days = [...new Set(daily.map((row) => row.task_date))].sort();

  let longest = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of days) {
    run = previous !== null && daysBetweenKeys(previous, day) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = day;
  }
  return longest;
}

async function fetchAttempts(supabase: Supabase): Promise<AttemptLite[]> {
  const rows: AttemptLite[] = [];

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("attempts")
      .select("word_id,task_date,is_correct,answered_at")
      .order("answered_at", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error !== null) {
      throw new DatabaseError(`读取答题流水失败：${error.message}`, error);
    }

    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }

  return rows;
}

async function fetchDailyRows(supabase: Supabase): Promise<DailyLite[]> {
  const rows: DailyLite[] = [];

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("daily_task")
      .select("task_date,completed")
      .order("task_date", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error !== null) {
      throw new DatabaseError(`读取打开天数失败：${error.message}`, error);
    }

    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }

  return rows;
}

async function countMastered(supabase: Supabase): Promise<number> {
  const { count, error } = await supabase
    .from("word_progress")
    .select("word_id", { count: "exact", head: true })
    .eq("status", "mastered");

  if (error !== null) {
    throw new DatabaseError(`读取已掌握词数失败：${error.message}`, error);
  }
  return count ?? 0;
}

async function countVocab(supabase: Supabase): Promise<number> {
  const { count, error } = await supabase
    .from("vocab")
    .select("id", { count: "exact", head: true });

  if (error !== null) {
    throw new DatabaseError(`读取词库总量失败：${error.message}`, error);
  }
  return count ?? 0;
}
