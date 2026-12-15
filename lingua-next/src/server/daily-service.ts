import "server-only";

import { z } from "zod";

import type {
  DailyTaskRow,
  QuestionType,
  VocabRow,
} from "@/lib/database.types";
import type {
  DailySnapshot,
  SubmitAnswerResult,
} from "@/lib/daily.types";
import { DatabaseError, NotFoundError } from "@/lib/errors";
import { createSupabaseClient } from "@/server/supabase/client";
import {
  buildQuiz,
  FRESH_LIMIT,
  questionKey,
  REVIEW_LIMIT,
} from "@/server/srs";

/**
 * 今日任务用例层。
 * 路由只做 HTTP 适配（解析入参、映射错误），所有规则都在这里，
 * 以保证「同一份逻辑既能被页面服务端渲染调用，也能被 API 调用」。
 */

const tzSchema = z.string().trim().min(1).max(64);

export const loadDailyInputSchema = z.object({
  // 刻意不给默认值：缺时区时若静默按 UTC 取数，get_daily_task 会把今日任务
  // 建在 UTC 日期上（详见 src/lib/timezone.ts）。调用方必须显式处理「时区未知」。
  tz: tzSchema,
});

export const submitAnswerInputSchema = z.object({
  wordId: z.number().int().positive(),
  type: z.enum(["choice", "reverse", "usage", "spell"]),
  correct: z.boolean(),
  tz: tzSchema.default("UTC"),
});

export type LoadDailyInput = z.input<typeof loadDailyInputSchema>;
export type SubmitAnswerInput = z.infer<typeof submitAnswerInputSchema>;

function asQuestionType(value: string): QuestionType | null {
  return value === "choice" ||
    value === "reverse" ||
    value === "usage" ||
    value === "spell"
    ? value
    : null;
}

/** 当天任务与题目（不存在则原子地生成） */
export async function loadDaily(input: LoadDailyInput): Promise<DailySnapshot> {
  const parsed = loadDailyInputSchema.parse(input);
  const supabase = await createSupabaseClient();

  const { data: task, error: taskError } = await supabase
    .rpc("get_daily_task", {
      p_tz: parsed.tz,
      p_review_limit: REVIEW_LIMIT,
      p_fresh_limit: FRESH_LIMIT,
    })
    .single();

  if (taskError !== null) {
    throw new DatabaseError(`生成今日任务失败：${taskError.message}`, taskError);
  }
  if (task === null) {
    throw new NotFoundError("今日任务不存在");
  }

  const typedTask = task as DailyTaskRow;
  const wordIds = typedTask.word_ids;

  if (wordIds.length === 0) {
    return {
      taskDate: typedTask.task_date,
      tz: typedTask.tz,
      completed: typedTask.completed,
      openedDays: await fetchOpenedDays(supabase),
      words: [],
      questions: [],
      answered: {},
    };
  }

  const [rows, attempts, openedDays] = await Promise.all([
    fetchWordsInOrder(supabase, wordIds),
    fetchAnswered(supabase, typedTask.task_date),
    fetchOpenedDays(supabase),
  ]);

  // 复习词的边界由数据库记录：word_ids 的前 review_count 个来自复习查询，其余是新词。
  // 不能按 REVIEW_LIMIT 取前缀——复习词不足时新词会顶到前面被误标成复习词，
  // 全新用户（零进度）更是会把前 3 个新词全部标错。
  const reviewIds = new Set(wordIds.slice(0, typedTask.review_count));

  // 兼容规则（V4 §1.5）：当天已有答题记录的词锁定为库里记录的题型，
  // 只有当天没有任何记录的词才按 index % N 轮转。否则发版把 N 从 3 改 4 后，
  // 已答过的词会冒出「同词不同题型」的第二题，导致同一天两次推进 SRS。
  const lockedTypes = new Map<number, QuestionType>();
  for (const [wordId, attempt] of attempts) {
    lockedTypes.set(wordId, attempt.type);
  }

  const questions = buildQuiz(rows, lockedTypes);
  const answered: Record<string, boolean> = {};
  for (const question of questions) {
    const attempt = attempts.get(question.wordId);
    if (attempt !== undefined) {
      answered[question.key] = attempt.correct;
    }
  }

  return {
    taskDate: typedTask.task_date,
    tz: typedTask.tz,
    completed: typedTask.completed,
    openedDays,
    words: rows.map((row) => ({
      id: row.id,
      word: row.word,
      pos: row.pos,
      ipa: row.ipa,
      meaning: row.meaning,
      example: row.example,
      isReview: reviewIds.has(row.id),
    })),
    questions,
    answered,
  };
}

/** 按 word_ids 的原顺序取词；缺词时明确报错，不再像旧版那样 filter(Boolean) 静默丢词 */
async function fetchWordsInOrder(
  supabase: Awaited<ReturnType<typeof createSupabaseClient>>,
  wordIds: readonly number[],
): Promise<VocabRow[]> {
  const { data, error } = await supabase
    .from("vocab")
    .select("id,word,pos,ipa,meaning,example,batch,created_at")
    .in("id", [...wordIds]);

  if (error !== null) {
    throw new DatabaseError(`读取词库失败：${error.message}`, error);
  }

  const byId = new Map<number, VocabRow>();
  for (const row of data ?? []) {
    byId.set(row.id, row);
  }

  const missing = wordIds.filter((id) => !byId.has(id));
  if (missing.length > 0) {
    // 旧版这里静默丢词，导致 daily_task.word_ids 与题目数悄悄对不上
    console.warn(
      `[daily] 今日任务引用了 ${missing.length} 个已不存在的 word_id：${missing.join(",")}`,
    );
  }

  return wordIds
    .map((id) => byId.get(id))
    .filter((row): row is VocabRow => row !== undefined);
}

/** 当天已答记录：wordId → 首次作答的题型与对错（一天一词最多一条） */
interface AnsweredAttempt {
  type: QuestionType;
  correct: boolean;
}

async function fetchAnswered(
  supabase: Awaited<ReturnType<typeof createSupabaseClient>>,
  taskDate: string,
): Promise<Map<number, AnsweredAttempt>> {
  const { data, error } = await supabase
    .from("attempts")
    .select("word_id,question_type,is_correct")
    .eq("task_date", taskDate);

  if (error !== null) {
    throw new DatabaseError(`读取答题记录失败：${error.message}`, error);
  }

  // 用 wordId 作键而不是 `${wordId}:${type}`：题型要反过来去锁定出题，
  // 若键里带上题型就没法回答「这个词今天答的是哪一类」。
  // 同词多行理论上不会出现（唯一约束），真出现时以先读到的一行为准，结果稳定。
  const map = new Map<number, AnsweredAttempt>();
  for (const row of data ?? []) {
    const type = asQuestionType(row.question_type);
    if (type === null) continue;
    if (map.has(row.word_id)) continue;
    map.set(row.word_id, { type, correct: row.is_correct });
  }
  return map;
}

/**
 * 累计打开天数 = 本人的 daily_task 行数（unique(user_id, task_date) 保证一人一天一条）。
 * 只读聚合，不新增表/列；RLS 会自动把范围收窄到本人。
 * 语义是「累计打开」，不做连续天数与中断惩罚。
 */
async function fetchOpenedDays(
  supabase: Awaited<ReturnType<typeof createSupabaseClient>>,
): Promise<number> {
  const { count, error } = await supabase
    .from("daily_task")
    .select("id", { count: "exact", head: true });

  if (error !== null) {
    throw new DatabaseError(`读取打开天数失败：${error.message}`, error);
  }
  return count ?? 0;
}

/**
 * 提交一次答题：写流水与改复习状态由 record_attempt() 在一条 RPC 内原子完成。
 * 重复提交幂等（recorded=false），此时回读首次作答的对错一并返回，
 * 前端据此锁定选项并给出反馈，不会出现「点了没反应」。
 */
export async function submitAnswer(
  input: SubmitAnswerInput,
): Promise<SubmitAnswerResult> {
  const parsed = submitAnswerInputSchema.parse(input);
  const supabase = await createSupabaseClient();

  const { data, error } = await supabase
    .rpc("record_attempt", {
      p_word_id: parsed.wordId,
      p_question_type: parsed.type,
      p_is_correct: parsed.correct,
      p_tz: parsed.tz,
    })
    .single();

  if (error !== null) {
    throw new DatabaseError(`提交答题失败：${error.message}`, error);
  }
  if (data === null) {
    throw new DatabaseError("提交答题失败：数据库未返回结果");
  }

  let correct = parsed.correct;
  if (!data.recorded) {
    // 重复提交：以库里首次作答的结果为准（不采信本次点击）
    const { data: stored, error: storedError } = await supabase
      .from("attempts")
      .select("is_correct")
      .eq("word_id", parsed.wordId)
      .eq("task_date", data.task_date)
      .eq("question_type", parsed.type)
      .maybeSingle();

    if (storedError !== null) {
      throw new DatabaseError(
        `读取已答记录失败：${storedError.message}`,
        storedError,
      );
    }
    if (stored !== null) {
      correct = stored.is_correct;
    }
  }

  const key = questionKey(parsed.wordId, parsed.type);
  const completed = await syncDailyCompletion(supabase, parsed.tz);

  return {
    recorded: data.recorded,
    questionKey: key,
    correct,
    status: data.status,
    timesSeen: data.times_seen,
    nextReviewAt: data.next_review_at,
    taskDate: data.task_date,
    completed,
  };
}

/**
 * 服务端自行判定「今日是否已全部作答」并回写 completed，
 * 不采信客户端传来的完成标志（旧版由前端决定，容易被绕过）。
 */
async function syncDailyCompletion(
  supabase: Awaited<ReturnType<typeof createSupabaseClient>>,
  tz: string,
): Promise<boolean> {
  const { data: task, error } = await supabase
    .rpc("get_daily_task", {
      p_tz: tz,
      p_review_limit: REVIEW_LIMIT,
      p_fresh_limit: FRESH_LIMIT,
    })
    .single();

  if (error !== null || task === null) {
    return false;
  }

  const typedTask = task as DailyTaskRow;
  if (typedTask.completed || typedTask.word_ids.length === 0) {
    return typedTask.completed;
  }

  const attempts = await fetchAnswered(supabase, typedTask.task_date);
  // 题目类型按位置轮转生成，这里只要求「当天任务的每个词都至少答过一题」
  const allCovered = typedTask.word_ids.every((wordId) => attempts.has(wordId));

  if (!allCovered) {
    return false;
  }

  // 不取返回值：标量返回的 JSON 形状依赖 PostgREST 版本，这里以「无错误」为成功判据
  const { error: flipError } = await supabase.rpc("mark_daily_completed", {
    p_tz: tz,
  });

  return flipError === null;
}
