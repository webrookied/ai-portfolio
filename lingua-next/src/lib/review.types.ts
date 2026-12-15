import type {
  AttemptResult,
  QuestionType,
  ReviewStatus,
} from "@/lib/database.types";

/**
 * 复习页的视图契约。
 * 单独成文件的原因与 daily.types.ts 相同：服务端用例与客户端组件共用，
 * 直接从 `@/server/*` 导入会把 server-only 代码打进浏览器包。
 *
 * 本版复习页只读：不调用 record_attempt，也不在页面内作答。
 */

/** 词卡公共内容，字段与 vocab 对齐 */
export interface ReviewWordView {
  id: number;
  word: string;
  pos: string | null;
  ipa: string | null;
  meaning: string;
  example: string | null;
}

/** 到期复习卡：口径与 get_daily_task 的复习词查询逐字一致 */
export interface DueReviewItem extends ReviewWordView {
  status: ReviewStatus;
  timesSeen: number;
  lastResult: AttemptResult | null;
  nextReviewAt: string;
  /** 按用户本地日算出的逾期天数，0 表示今天到期 */
  overdueDays: number;
  /** overdueDays === 0，用于区分「今天到期」与「逾期 N 天」 */
  isToday: boolean;
  /**
   * status = 'mastered' 且到期：筛选条件不变，只在展示上标成「回炉」。
   * 不单独拆一个列表，否则复习页的到期数会与今日任务的复习词数分叉。
   */
  isMastered: boolean;
}

/** 错词卡：来源是 attempts 里 is_correct = false 的明细 */
export interface WrongReviewItem extends ReviewWordView {
  status: ReviewStatus;
  timesSeen: number;
  lastResult: AttemptResult | null;
  wrongCount: number;
  lastWrongAt: string;
  /** 最近一次答错的本地日期（MM-DD），服务端按时区算好 */
  lastWrongLabel: string;
  /** 错过的题型集合，展示用 */
  questionTypes: QuestionType[];
  /** 该词同时出现在到期清单里：只加标签，不改变任一侧的行数 */
  dueToday: boolean;
}

export interface ReviewSnapshot {
  tz: string;
  /** 本地今天的日期键，用于日期印章 */
  today: string;
  openedDays: number;
  due: DueReviewItem[];
  wrong: WrongReviewItem[];
}
