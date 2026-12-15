import "server-only";

import type {
  AttemptResult,
  QuestionType,
  ReviewStatus,
} from "@/lib/database.types";
import { DatabaseError } from "@/lib/errors";
import {
  daysBetweenKeys,
  formatMonthDay,
  localDateKey,
} from "@/lib/local-date";
import type {
  DueReviewItem,
  ReviewSnapshot,
  ReviewWordView,
  WrongReviewItem,
} from "@/lib/review.types";
import { createSupabaseClient } from "@/server/supabase/client";

/**
 * 复习页用例层（只读）。
 *
 * 两条口径都直接对齐现有结构，不新增表/列/索引/RPC：
 *   到期复习 = word_progress.status <> 'new' AND next_review_at <= now()
 *              排序 next_review_at ASC, word_id ASC（与 get_daily_task 逐字一致）
 *   错词本   = attempts 中 is_correct = false 的词，去重后聚合错误次数与最近答错时间
 *
 * 错词本刻意不用 word_progress.last_result：它只保留最近一次对错，
 * 一个词答错三次后再答对就会从错词本里消失，且没有次数可用于排序。
 */

type Supabase = Awaited<ReturnType<typeof createSupabaseClient>>;

/** word_progress 中到期判定只需要这几个字段 */
interface DueProgressRow {
  word_id: number;
  status: ReviewStatus;
  times_seen: number;
  last_result: AttemptResult | null;
  next_review_at: string;
}

/** attempts 中错词聚合的原始明细 */
interface WrongAttemptRow {
  word_id: number;
  question_type: QuestionType;
  answered_at: string;
}

interface WrongAggregate {
  wrongCount: number;
  lastWrongAt: string;
  types: QuestionType[];
}

export async function loadReview({ tz }: { tz: string }): Promise<ReviewSnapshot> {
  const supabase = await createSupabaseClient();
  const now = new Date();
  const nowIso = now.toISOString();
  const todayKey = localDateKey(tz, now);

  const [dueProgress, wrongAttempts, openedDays] = await Promise.all([
    fetchDueProgress(supabase, nowIso),
    fetchWrongAttempts(supabase),
    fetchOpenedDays(supabase),
  ]);

  const wrongAggregates = aggregateWrongAttempts(wrongAttempts);
  const wordIds = [
    ...new Set([
      ...dueProgress.map((row) => row.word_id),
      ...wrongAggregates.keys(),
    ]),
  ];
  const words = await fetchVocab(supabase, wordIds);
  const wrongProgress = await fetchProgressFor(supabase, [...wrongAggregates.keys()]);

  const due: DueReviewItem[] = [];
  for (const row of dueProgress) {
    const word = words.get(row.word_id);
    if (word === undefined) {
      // vocab 删除会级联删掉 word_progress，正常不会出现；真出现时不静默丢词
      console.warn(`[review] 到期记录引用了不存在的 word_id：${row.word_id}`);
      continue;
    }

    const dueKey = localDateKey(tz, new Date(row.next_review_at));
    const overdueDays = Math.max(0, daysBetweenKeys(dueKey, todayKey));

    due.push({
      ...word,
      status: row.status,
      timesSeen: row.times_seen,
      lastResult: row.last_result,
      nextReviewAt: row.next_review_at,
      overdueDays,
      isToday: overdueDays === 0,
      isMastered: row.status === "mastered",
    });
  }

  const dueTodayIds = new Set(due.map((item) => item.id));
  const wrong: WrongReviewItem[] = [];
  for (const [wordId, aggregate] of wrongAggregates) {
    const word = words.get(wordId);
    if (word === undefined) {
      console.warn(`[review] 错词记录引用了不存在的 word_id：${wordId}`);
      continue;
    }

    const progress = wrongProgress.get(wordId);
    const lastWrongKey = localDateKey(tz, new Date(aggregate.lastWrongAt));

    wrong.push({
      ...word,
      status: progress?.status ?? "new",
      timesSeen: progress?.times_seen ?? 0,
      lastResult: progress?.last_result ?? null,
      wrongCount: aggregate.wrongCount,
      lastWrongAt: aggregate.lastWrongAt,
      lastWrongLabel: formatMonthDay(lastWrongKey),
      questionTypes: aggregate.types,
      dueToday: dueTodayIds.has(wordId),
    });
  }

  // 未掌握优先，其次错误次数降序，再次最近答错时间降序；最后用 word_id 保证稳定
  wrong.sort((left, right) => {
    const leftMastered = left.status === "mastered" ? 1 : 0;
    const rightMastered = right.status === "mastered" ? 1 : 0;
    if (leftMastered !== rightMastered) return leftMastered - rightMastered;
    if (left.wrongCount !== right.wrongCount) return right.wrongCount - left.wrongCount;
    if (left.lastWrongAt !== right.lastWrongAt) {
      return left.lastWrongAt < right.lastWrongAt ? 1 : -1;
    }
    return left.id - right.id;
  });

  return {
    tz,
    today: todayKey,
    openedDays,
    due,
    wrong,
  };
}

/** 到期清单：条件与排序和 get_daily_task 的 review CTE 完全一致 */
async function fetchDueProgress(
  supabase: Supabase,
  nowIso: string,
): Promise<DueProgressRow[]> {
  const { data, error } = await supabase
    .from("word_progress")
    .select("word_id,status,times_seen,last_result,next_review_at")
    .neq("status", "new")
    .lte("next_review_at", nowIso)
    .order("next_review_at", { ascending: true })
    .order("word_id", { ascending: true });

  if (error !== null) {
    throw new DatabaseError(`读取到期复习失败：${error.message}`, error);
  }
  return data ?? [];
}

/** 错词明细：只取答错的流水，聚合放到内存里做（单人数据量很小） */
async function fetchWrongAttempts(supabase: Supabase): Promise<WrongAttemptRow[]> {
  // PostgREST 单次默认最多返回 1000 行，累计答题流水可能超过这个量，
  // 这里按页取完，保证「错 N 次」与明细一致。
  const PAGE_SIZE = 1000;
  const rows: WrongAttemptRow[] = [];

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("attempts")
      .select("id,word_id,question_type,answered_at")
      .eq("is_correct", false)
      .order("answered_at", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error !== null) {
      throw new DatabaseError(`读取错词记录失败：${error.message}`, error);
    }

    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }

  return rows;
}

function aggregateWrongAttempts(
  rows: readonly WrongAttemptRow[],
): Map<number, WrongAggregate> {
  const map = new Map<number, WrongAggregate>();
  for (const row of rows) {
    const existing = map.get(row.word_id);
    if (existing === undefined) {
      map.set(row.word_id, {
        wrongCount: 1,
        lastWrongAt: row.answered_at,
        types: [row.question_type],
      });
      continue;
    }
    existing.wrongCount += 1;
    if (row.answered_at > existing.lastWrongAt) {
      existing.lastWrongAt = row.answered_at;
    }
    if (!existing.types.includes(row.question_type)) {
      existing.types.push(row.question_type);
    }
  }
  return map;
}

/** 按 id 批量取词，缺字段保持 null（卡片不写占位文字） */
async function fetchVocab(
  supabase: Supabase,
  ids: readonly number[],
): Promise<Map<number, ReviewWordView>> {
  if (ids.length === 0) return new Map();

  const { data, error } = await supabase
    .from("vocab")
    .select("id,word,pos,ipa,meaning,example")
    .in("id", [...ids]);

  if (error !== null) {
    throw new DatabaseError(`读取词库失败：${error.message}`, error);
  }

  const map = new Map<number, ReviewWordView>();
  for (const row of data ?? []) {
    map.set(row.id, {
      id: row.id,
      word: row.word,
      pos: row.pos,
      ipa: row.ipa,
      meaning: row.meaning,
      example: row.example,
    });
  }
  return map;
}

/** 错词当前状态：只读 word_progress，不写回 */
async function fetchProgressFor(
  supabase: Supabase,
  ids: readonly number[],
): Promise<Map<number, DueProgressRow>> {
  if (ids.length === 0) return new Map();

  const { data, error } = await supabase
    .from("word_progress")
    .select("word_id,status,times_seen,last_result,next_review_at")
    .in("word_id", [...ids]);

  if (error !== null) {
    throw new DatabaseError(`读取错词进度失败：${error.message}`, error);
  }

  const map = new Map<number, DueProgressRow>();
  for (const row of data ?? []) {
    map.set(row.word_id, row);
  }
  return map;
}

/** 与今日页同口径的「累计打开天数」：本人 daily_task 行数 */
async function fetchOpenedDays(supabase: Supabase): Promise<number> {
  const { count, error } = await supabase
    .from("daily_task")
    .select("id", { count: "exact", head: true });

  if (error !== null) {
    throw new DatabaseError(`读取打开天数失败：${error.message}`, error);
  }
  return count ?? 0;
}
