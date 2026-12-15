import type { QuestionType, ReviewStatus } from "@/lib/database.types";

/**
 * 今日任务的视图契约。
 * 单独成文件的原因：这些类型同时被服务端（出题/用例层）和客户端组件使用，
 * 若直接从 `@/server/*` 导入，会触发 `server-only` 报错并把服务端代码打进浏览器包。
 */

export interface QuizQuestion {
  /** 题目唯一身份 = `${wordId}:${type}`，由服务端生成，客户端只回传不计算 */
  key: string;
  type: QuestionType;
  wordId: number;
  word: string;
  prompt: string;
  /** 作答方式：options = 四选一；text = 文本输入（spell） */
  mode: "options" | "text";
  /** 题面辅助提示行（spell：词性 · 字母数）；无提示的题型为 null */
  hint: string | null;
  /** 文本输入题的最大长度（spell = 字母数 + 10）；选项题为 null */
  maxLength: number | null;
  /**
   * 选项列表。spell 为空数组——「不出现空按钮区」由 UI 判断 options.length > 0，
   * 这里不用可选字段，避免每个调用方多一层 undefined 判断。
   */
  options: string[];
  answer: string;
  explain: string;
}

export interface DailyWordView {
  id: number;
  word: string;
  pos: string | null;
  ipa: string | null;
  meaning: string;
  example: string | null;
  /** true = 到期复习词，false = 今日新词 */
  isReview: boolean;
}

export interface DailySnapshot {
  taskDate: string;
  tz: string;
  completed: boolean;
  /**
   * 累计「打开天数」：本人 daily_task 记录数（一人一天一条）。
   * 只按累计天数统计，不做连续天数判定，中断不回退。
   */
  openedDays: number;
  words: DailyWordView[];
  questions: QuizQuestion[];
  /** key -> 是否答对；未作答的题不出现在表中 */
  answered: Record<string, boolean>;
}

export interface SubmitAnswerResult {
  recorded: boolean;
  questionKey: string;
  /**
   * 该题在库中的对错结果：重复提交（recorded=false）时回读首次作答，
   * 前端用它锁定选项并展示反馈，避免「点了没反应」。
   */
  correct: boolean;
  status: ReviewStatus;
  timesSeen: number;
  nextReviewAt: string;
  taskDate: string;
  completed: boolean;
}

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  choice: "看词选义",
  reverse: "看义选词",
  usage: "例句填空",
  spell: "看义拼写",
};
