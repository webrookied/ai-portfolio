/**
 * 与 db/schema.sql 对齐的数据层类型。
 * 说明：这里手写而不是跑 `supabase gen types`，是因为本地没有真实库连接；
 * 一旦线上库建好，可用 `npx supabase gen types typescript --linked` 覆盖本文件。
 */

export type ReviewStatus = "new" | "reviewing" | "mastered";
export type AttemptResult = "correct" | "wrong";
/**
 * 题型：与 db/schema.sql 的 attempts.question_type CHECK 一一对应。
 * V4 由 3 值扩为 4 值（追加 spell），历史三类值不变。
 */
export type QuestionType = "choice" | "reverse" | "usage" | "spell";

/** 词库内容表 public.vocab */
export type VocabRow = {
  id: number;
  word: string;
  pos: string | null;
  ipa: string | null;
  meaning: string;
  example: string | null;
  batch: number;
  created_at: string;
}

/** 每日任务表 public.daily_task */
export type DailyTaskRow = {
  id: number;
  user_id: string;
  task_date: string;
  tz: string;
  batch: number;
  word_ids: number[];
  /** word_ids 中属于复习词的前缀长度，由 get_daily_task 写入 */
  review_count: number;
  completed: boolean;
  created_at: string;
}

/** public.get_daily_task() 的返回 */
export type GetDailyTaskResult = DailyTaskRow;

/** public.record_attempt() 的单行返回 */
export type RecordAttemptRow = {
  recorded: boolean;
  task_date: string;
  status: ReviewStatus;
  times_seen: number;
  next_review_at: string;
}

/** public.word_progress 行 */
export type WordProgressRow = {
  user_id: string;
  word_id: number;
  status: ReviewStatus;
  times_seen: number;
  last_result: AttemptResult | null;
  next_review_at: string;
  created_at: string;
  updated_at: string;
}

/** public.attempts 行 */
export type AttemptRow = {
  id: number;
  user_id: string;
  word_id: number;
  task_date: string;
  question_type: QuestionType;
  is_correct: boolean;
  answered_at: string;
}

/**
 * Supabase 侧的 schema 描述，供 createServerClient 泛型使用。
 * 必须满足 postgrest-js 的 GenericSchema 形状：每张表要带 Relationships，
 * 顶层要有 Views，且整体必须是 type 别名而不是 interface——interface 没有隐式
 * 索引签名，会被判定为不满足 GenericSchema，进而让 Row/Args 全部推成 never。
 * 写操作全部收在 RPC 里，因此 Insert/Update 声明为「不接受任何字段」，
 * 从类型层面挡住绕过事务的直接写入。
 */
export type Database = {
  public: {
    Tables: {
      vocab: {
        Row: VocabRow;
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
      word_progress: {
        Row: WordProgressRow;
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
      daily_task: {
        Row: DailyTaskRow;
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
      attempts: {
        Row: AttemptRow;
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      get_daily_task: {
        Args: {
          p_tz?: string;
          p_review_limit?: number;
          p_fresh_limit?: number;
        };
        Returns: GetDailyTaskResult;
        SetofOptions: {
          from: "daily_task";
          to: "daily_task";
          isSetofReturn: false;
          isOneToOne: false;
          isNotNullable: true;
        };
      };
      record_attempt: {
        Args: {
          p_word_id: number;
          p_question_type: QuestionType;
          p_is_correct: boolean;
          p_tz?: string;
        };
        Returns: RecordAttemptRow[];
      };
      mark_daily_completed: {
        Args: { p_tz?: string };
        Returns: boolean;
        SetofOptions: {
          from: "";
          to: "";
          isSetofReturn: false;
          isOneToOne: false;
          isNotNullable: false;
        };
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
