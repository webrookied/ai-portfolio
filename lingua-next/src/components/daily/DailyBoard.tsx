"use client";

import { useCallback, useMemo, useRef, useState } from "react";

import { SpellAnswer } from "@/components/daily/SpellAnswer";
import { Momo } from "@/components/journal/Momo";
import type {
  DailySnapshot,
  QuizQuestion,
  SubmitAnswerResult,
} from "@/lib/daily.types";
import { QUESTION_TYPE_LABEL } from "@/lib/daily.types";
import { useOnlineStatus } from "@/lib/online";
import { isSpellingCorrect } from "@/lib/spell";

/**
 * 今日任务看板（日光手账版）。
 *
 * 规则层完全沿用服务端：题目、题序、正确答案、是否已答都由 loadDaily/buildQuiz
 * 决定，本组件只做展示与提交。
 *   · 题目身份 key 由服务端算好，前端只回传（不重新计算）；
 *   · 提交后锁住该题全部选项，双击重复计分挡在 UI 层，
 *     record_attempt() 的幂等是第二道保险；
 *   · 小测规则未改动：每题只答一次、答错次日重排。
 *
 * 新增的只是「结算层」：墨点、进度、完成结算与结算后的分享入口。
 * 墨点是展示值，按本次作答累计，不落库（本版不改表结构）。
 */

const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F"] as const;

const POINTS_CORRECT = 10;
const POINTS_WRONG = 3;

interface ApiFailure {
  ok: false;
  error: { code: string; message: string };
}

function isFailure(payload: unknown): payload is ApiFailure {
  if (typeof payload !== "object" || payload === null) return false;
  const candidate = payload as { ok?: unknown; error?: unknown };
  if (candidate.ok !== false || typeof candidate.error !== "object") return false;
  if (candidate.error === null) return false;
  return typeof (candidate.error as { message?: unknown }).message === "string";
}

interface AnswerState {
  correct: boolean;
  /** 用户点选的选项文本；服务端回填的历史答题没有这一项 */
  picked: string | null;
}

type ShareState = "idle" | "copied" | "error";

/** 把 YYYY-MM-DD 印成手账日期，不经过 Date，避免服务端/客户端时区差 */
function formatStampDate(taskDate: string): string {
  const [year = "", month = "", day = ""] = taskDate.split("-");
  return `${year}.${month}.${day}`;
}

interface CompletionCardProps {
  taskDate: string;
  tz: string;
  total: number;
  correctCount: number;
  accuracy: number;
  points: number;
  openedDays: number;
  reviewCount: number;
  freshCount: number;
  shareState: ShareState;
  onShare: () => void;
}

/** 完成结算：只在所有题都答完后出现，分享入口也只在这里露出 */
function CompletionCard({
  taskDate,
  tz,
  total,
  correctCount,
  accuracy,
  points,
  openedDays,
  reviewCount,
  freshCount,
  shareState,
  onShare,
}: CompletionCardProps) {
  return (
    <section className="journal-complete" aria-labelledby="journal-complete-title">
      <div className="journal-complete__stamp" aria-hidden="true">
        今日
        <br />
        完成
      </div>

      <div className="journal-complete__body">
        <p className="journal-kicker">SETTLEMENT · 今日结算</p>
        <h2 className="journal-complete__title" id="journal-complete-title">
          这一页<span className="journal-hl">写完了</span>
        </h2>
        <p className="journal-complete__line">
          答对 <b className="journal-num">{correctCount}</b> / {total} 题 · 复习 {reviewCount} · 新词{" "}
          {freshCount}
        </p>

        <div className="journal-complete__stats">
          <div>
            <b className="journal-num">+{points}</b>
            <span>墨点</span>
          </div>
          <div>
            <b className="journal-num">{accuracy}%</b>
            <span>正确率</span>
          </div>
          <div>
            <b className="journal-num">{openedDays}</b>
            <span>打开天数</span>
          </div>
        </div>

        <div className="journal-next">
          <b>明日提示</b>
          <p>答错的词已经排进下次复习，明天会先回来；答对的词间隔会拉长。</p>
        </div>

        <div className="journal-complete__momo">
          <Momo className="journal-complete__momo-art" />
          <p>今天这一页收好啦，去喝口水，明天见。</p>
        </div>

        <div className="journal-share">
          <button
            type="button"
            className="journal-btn journal-btn--citrus journal-btn--block"
            onClick={onShare}
            disabled={shareState === "copied"}
          >
            分享今日手账
          </button>
          <small role="status" aria-live="polite">
            {shareState === "copied"
              ? "已复制分享文案"
              : shareState === "error"
                ? "复制失败，请手动选择文本"
                : "优先调用系统分享，不支持时复制文案"}
          </small>
        </div>

        <p className="journal-complete__foot">
          累计打开 {openedDays} 天 · 结清于 {taskDate} · {tz}
        </p>
      </div>
    </section>
  );
}

export function DailyBoard({ snapshot }: { snapshot: DailySnapshot }) {
  const [answers, setAnswers] = useState<Record<string, AnswerState>>(() => {
    const initial: Record<string, AnswerState> = {};
    for (const [key, correct] of Object.entries(snapshot.answered)) {
      initial[key] = { correct, picked: null };
    }
    return initial;
  });
  const [pendingKeys, setPendingKeys] = useState<ReadonlySet<string>>(
    () => new Set<string>(),
  );
  const [failure, setFailure] = useState<string | null>(null);
  const [shareState, setShareState] = useState<ShareState>("idle");
  // 断网时禁用提交，但不做本地暂存/补传（V4 Q8）：恢复在线后自动解除
  const online = useOnlineStatus();

  const total = snapshot.questions.length;
  const answeredCount = useMemo(
    () =>
      snapshot.questions.filter((question) => answers[question.key] !== undefined)
        .length,
    [answers, snapshot.questions],
  );
  const correctCount = useMemo(
    () => Object.values(answers).filter((answer) => answer.correct).length,
    [answers],
  );
  const points = useMemo(
    () =>
      Object.values(answers).reduce(
        (sum, answer) => sum + (answer.correct ? POINTS_CORRECT : POINTS_WRONG),
        0,
      ),
    [answers],
  );
  const accuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
  const percent = total > 0 ? Math.round((answeredCount / total) * 100) : 0;
  const finished = total > 0 && answeredCount >= total;

  const reviewWords = useMemo(
    () => snapshot.words.filter((word) => word.isReview),
    [snapshot.words],
  );
  const freshWords = useMemo(
    () => snapshot.words.filter((word) => !word.isReview),
    [snapshot.words],
  );

  // 提交后把焦点留在题目卡内：选项按钮随即禁用，不接管的话焦点会掉到 body
  const quizRefs = useRef(new Map<string, HTMLElement>());
  // 结算入口：只在答完后出现，由用户点击触发定位，不做自动滚动，
  // 避免刚答完最后一题就把解析滚出视野
  const completeRef = useRef<HTMLDivElement>(null);
  const scrollToComplete = useCallback((): void => {
    completeRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const momoLine = useMemo(() => {
    if (total === 0) return "今天没有排到卡片，明天再来翻一页。";
    if (finished) return `今天 ${total} 张卡片都翻完了，手账盖章成功。`;
    if (answeredCount === 0) {
      return `今天有 ${total} 张卡片：复习 ${reviewWords.length} 张、新词 ${freshWords.length} 张。先看一遍再开答。`;
    }
    return `还剩 ${total - answeredCount} 题，答完就结算今天的墨点。`;
  }, [answeredCount, finished, freshWords.length, reviewWords.length, total]);

  const submitAnswer = useCallback(
    async (
      question: QuizQuestion,
      picked: string,
      correct: boolean,
    ): Promise<void> => {
      if (answers[question.key] !== undefined || pendingKeys.has(question.key)) {
        return;
      }
      // 离线时请求必然失败，直接拦在 UI 层，避免把「网络问题」显示成「数据问题」
      if (!online) {
        setFailure("当前离线，本次答题未提交");
        return;
      }

      setFailure(null);
      setPendingKeys((previous) => new Set(previous).add(question.key));
      // 选项即将禁用，先把焦点交给题目卡，键盘/读屏用户不会掉出题目区域
      quizRefs.current.get(question.key)?.focus({ preventScroll: true });

      try {
        const response = await fetch("/api/daily/answer", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            wordId: question.wordId,
            type: question.type,
            correct,
            tz: snapshot.tz,
          }),
        });
        const payload: unknown = await response.json().catch(() => null);

        if (!response.ok || isFailure(payload)) {
          const message = isFailure(payload)
            ? payload.error.message
            : `提交失败（HTTP ${response.status}）`;
          setFailure(message);
          return;
        }

        const result = (payload as { data: SubmitAnswerResult }).data;
        // 无论 recorded 为 true 还是 false 都回填：重复提交时服务端回读首次作答的
        // 对错，避免「点了没反应」；选项随即锁定，不会重复计分。
        setAnswers((previous) => ({
          ...previous,
          [question.key]: { correct: result.correct, picked },
        }));
      } catch {
        setFailure("网络异常，本次答题未记录，请重试");
      } finally {
        setPendingKeys((previous) => {
          const next = new Set(previous);
          next.delete(question.key);
          return next;
        });
      }
    },
    [answers, online, pendingKeys, snapshot.tz],
  );

  const optionClass = useCallback(
    (question: QuizQuestion, option: string): string => {
      const record = answers[question.key];
      if (record === undefined) return "journal-opt";
      if (option === question.answer) return "journal-opt is-correct";
      if (record.picked === option) return "journal-opt is-wrong";
      return "journal-opt is-dim";
    },
    [answers],
  );

  const handleShare = useCallback(async (): Promise<void> => {
    const summary = [
      `LINGUA 日光手账 · ${snapshot.taskDate}`,
      `答对 ${correctCount}/${total} 题，正确率 ${accuracy}%，拿到 ${points} 墨点。`,
      `累计打开 ${snapshot.openedDays} 天。`,
    ].join("\n");

    const copySummary = async (): Promise<boolean> => {
      try {
        if (typeof navigator.clipboard?.writeText !== "function") {
          return false;
        }
        await navigator.clipboard.writeText(summary);
        return true;
      } catch {
        return false;
      }
    };

    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "LINGUA 日光手账", text: summary });
        setShareState("idle");
        return;
      } catch (error) {
        // 用户主动取消：不提示、也不复制
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }
        // 系统分享不可用（非取消）时继续走复制
      }
    }

    setShareState((await copySummary()) ? "copied" : "error");
  }, [
    accuracy,
    correctCount,
    points,
    snapshot.openedDays,
    snapshot.taskDate,
    total,
  ]);

  const handleShareClick = useCallback((): void => {
    void handleShare();
  }, [handleShare]);

  return (
    <section className="journal-daily">
      <header className="journal-head">
        <div className="journal-head__main">
          <p className="journal-kicker">DAILY JOURNAL · 日光手账</p>
          <h1 className="journal-title">
            今日<span className="journal-hl">手账</span>
          </h1>
          <p className="journal-sub">复习词 → 新词 → 小测，答完自动结算。</p>
        </div>

        <div className="journal-stamp" aria-label={`任务日期 ${snapshot.taskDate}`}>
          <span className="journal-stamp__label">TODAY</span>
          <b className="journal-num">{formatStampDate(snapshot.taskDate)}</b>
          <span className="journal-stamp__tz">{snapshot.tz}</span>
        </div>
      </header>

      <div className="journal-momo-strip">
        <Momo className="journal-momo-strip__art" />
        <div className="journal-momo-strip__say">
          <b>纸灵 Momo</b>
          <p>{momoLine}</p>
        </div>
        <span className="journal-chip journal-chip--ink">
          累计打开 {snapshot.openedDays} 天
        </span>
      </div>

      <div className="journal-stats">
        <div className="journal-stat">
          <span>打开天数</span>
          <b className="journal-num">{snapshot.openedDays}</b>
          <small>每天一条去重，含今天</small>
        </div>
        <div className="journal-stat">
          <span>复习词</span>
          <b className="journal-num">{reviewWords.length}</b>
          <small>到期的词先来报到</small>
        </div>
        <div className="journal-stat">
          <span>新词</span>
          <b className="journal-num">{freshWords.length}</b>
          <small>今天补的卡片</small>
        </div>
        <div className="journal-stat">
          <span>墨点</span>
          <b className="journal-num">+{points}</b>
          <small>按本次作答累计</small>
        </div>
      </div>

      <div className="journal-progress">
        <div className="journal-progress__row">
          <span>今日进度</span>
          <div className="journal-progress__meta">
            <b className="journal-num">
              {answeredCount} / {total}
            </b>
            {finished ? (
              <button
                type="button"
                className="journal-jump"
                onClick={scrollToComplete}
                aria-controls="journal-complete"
              >
                查看今日结算
              </button>
            ) : null}
          </div>
        </div>
        <div
          className="journal-progress__bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={Math.max(total, 1)}
          aria-valuenow={answeredCount}
          aria-label="今日答题进度"
        >
          <span style={{ width: `${percent}%` }} />
        </div>
        <p className="journal-progress__note">
          答对 +{POINTS_CORRECT} 墨点 · 答错 +{POINTS_WRONG} 墨点，每题只计一次。
        </p>
      </div>

      <div className="journal-block">
        <div className="journal-section-head">
          <h2 className="journal-section-title">
            今日<span className="journal-hl">单词</span>
          </h2>
          <p className="journal-section-sub">
            复习 {reviewWords.length} · 新词 {freshWords.length}
          </p>
        </div>

        {snapshot.words.length === 0 ? (
          <p className="journal-empty">今天的清单是空的，明天再来翻一页。</p>
        ) : (
          <>
            <h3 className="journal-subtitle">复习词</h3>
            {reviewWords.length === 0 ? (
              <p className="journal-none">今天没有到期的复习词，从新词开始。</p>
            ) : (
              <div className="journal-words">
                {reviewWords.map((word) => (
                  <article className="journal-word" key={word.id}>
                    <div className="journal-word__top">
                      <span className="journal-chip journal-chip--citrus">复习</span>
                      {word.pos !== null && word.pos !== "" ? (
                        <span className="journal-word__pos">{word.pos}</span>
                      ) : null}
                    </div>
                    <div className="journal-word__head">
                      <b>{word.word}</b>
                      {word.ipa !== null && word.ipa !== "" ? (
                        <span className="journal-word__ipa">{word.ipa}</span>
                      ) : null}
                    </div>
                    <p className="journal-word__meaning">
                      <span className="journal-hl">{word.meaning}</span>
                    </p>
                    {word.example !== null && word.example !== "" ? (
                      <p className="journal-word__example">{word.example}</p>
                    ) : null}
                  </article>
                ))}
              </div>
            )}

            <h3 className="journal-subtitle">新词</h3>
            {freshWords.length === 0 ? (
              <p className="journal-none">今天没有新词，把复习词写熟就够了。</p>
            ) : (
              <div className="journal-words">
                {freshWords.map((word) => (
                  <article className="journal-word" key={word.id}>
                    <div className="journal-word__top">
                      <span className="journal-chip journal-chip--leaf">新词</span>
                      {word.pos !== null && word.pos !== "" ? (
                        <span className="journal-word__pos">{word.pos}</span>
                      ) : null}
                    </div>
                    <div className="journal-word__head">
                      <b>{word.word}</b>
                      {word.ipa !== null && word.ipa !== "" ? (
                        <span className="journal-word__ipa">{word.ipa}</span>
                      ) : null}
                    </div>
                    <p className="journal-word__meaning">
                      <span className="journal-hl">{word.meaning}</span>
                    </p>
                    {word.example !== null && word.example !== "" ? (
                      <p className="journal-word__example">{word.example}</p>
                    ) : null}
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <div className="journal-block">
        <div className="journal-section-head">
          <h2 className="journal-section-title">
            今日<span className="journal-hl">小测</span>
          </h2>
          <p className="journal-section-sub">每题只计一次 · 答错次日再来</p>
        </div>

        {failure !== null ? (
          <p className="journal-alert" role="alert">
            {failure}
          </p>
        ) : null}

        {total === 0 ? (
          <p className="journal-empty">今天没有题目。</p>
        ) : (
          <div className="journal-quiz-grid">
            {snapshot.questions.map((question, index) => {
              const record = answers[question.key];
              const locked = record !== undefined || pendingKeys.has(question.key);
              return (
                <article
                  className={`journal-quiz ${record !== undefined ? "is-done" : ""}`}
                  key={question.key}
                  ref={(node) => {
                    if (node === null) {
                      quizRefs.current.delete(question.key);
                    } else {
                      quizRefs.current.set(question.key, node);
                    }
                  }}
                  tabIndex={-1}
                  aria-busy={pendingKeys.has(question.key)}
                >
                  <div className="journal-quiz__top">
                    <span className="journal-quiz__idx">Q{index + 1}</span>
                    <span className="journal-chip journal-chip--paper">
                      {QUESTION_TYPE_LABEL[question.type]}
                    </span>
                  </div>

                  <p className="journal-quiz__prompt">{question.prompt}</p>

                  {question.hint !== null ? (
                    <p className="journal-quiz__hint">{question.hint}</p>
                  ) : null}

                  {question.mode === "text" ? (
                    <SpellAnswer
                      question={question}
                      record={record}
                      locked={locked}
                      offline={!online}
                      onSubmit={(value) => {
                        void submitAnswer(
                          question,
                          value,
                          isSpellingCorrect(value, question.answer),
                        );
                      }}
                    />
                  ) : null}

                  {/* spell 没有选项：options 为空时不渲染选项区，避免出现空按钮盒子 */}
                  {question.options.length > 0 ? (
                    <div className="journal-quiz__opts">
                      {question.options.map((option, optionIndex) => {
                        const handleClick = (): void => {
                          void submitAnswer(
                            question,
                            option,
                            option === question.answer,
                          );
                        };
                        return (
                          <button
                            className={optionClass(question, option)}
                            disabled={locked || !online}
                            key={`${question.key}:${optionIndex}`}
                            onClick={handleClick}
                            type="button"
                          >
                            <span className="journal-opt__mark">
                              {OPTION_LETTERS[optionIndex] ?? optionIndex + 1}
                            </span>
                            <span className="journal-opt__label">{option}</span>
                            {record !== undefined && option === question.answer ? (
                              <span className="journal-opt__tag">正确答案</span>
                            ) : null}
                            {record !== undefined &&
                            record.picked === option &&
                            option !== question.answer ? (
                              <span className="journal-opt__tag journal-opt__tag--wrong">
                                你的选择
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  ) : null}

                  <div
                    className="journal-feedback-slot"
                    role="status"
                    aria-live="polite"
                    aria-atomic="true"
                  >
                    {record !== undefined ? (
                      <div className="journal-feedback">
                        <div className="journal-feedback__top">
                          <b className={record.correct ? "is-ok" : "is-no"}>
                            {record.correct ? "答对了" : "这次没对"}
                          </b>
                          <span className="journal-points">
                            +{record.correct ? POINTS_CORRECT : POINTS_WRONG} 墨点
                          </span>
                        </div>
                        <p className="journal-explain">{question.explain}</p>
                      </div>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {finished ? (
        <div
          className="journal-complete-anchor"
          id="journal-complete"
          ref={completeRef}
        >
          <CompletionCard
            taskDate={snapshot.taskDate}
            tz={snapshot.tz}
            total={total}
            correctCount={correctCount}
            accuracy={accuracy}
            points={points}
            openedDays={snapshot.openedDays}
            reviewCount={reviewWords.length}
            freshCount={freshWords.length}
            shareState={shareState}
            onShare={handleShareClick}
          />
        </div>
      ) : null}
    </section>
  );
}

export default DailyBoard;
