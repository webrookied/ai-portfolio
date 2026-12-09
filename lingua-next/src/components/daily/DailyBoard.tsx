"use client";

import { useCallback, useMemo, useState } from "react";

import type {
  DailySnapshot,
  QuizQuestion,
  SubmitAnswerResult,
} from "@/lib/daily.types";
import { QUESTION_TYPE_LABEL } from "@/lib/daily.types";

/**
 * 今日任务看板。
 *
 * 与旧版 views.js daily() 的差异：
 *   1. 全部走 JSX 文本插值，不拼接 innerHTML，词库里的 <img onerror> 之类内容
 *      不可能被当成脚本执行（旧版 P0 存储型 XSS）。
 *   2. 题目身份 key 由服务端算好放在 question.key 里，前端只回传不重新计算
 *      （旧版在两个文件里各有一份 questionKey，且 key 绑题干文案）。
 *   3. 提交后立即锁住该题的全部选项，把「双击重复计分」挡在 UI 层；
 *      后端 record_attempt() 的幂等只是第二道保险。
 */

const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F"] as const;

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

  const answeredCount = useMemo(
    () =>
      snapshot.questions.filter((question) => answers[question.key] !== undefined)
        .length,
    [answers, snapshot.questions],
  );
  const finished = snapshot.questions.length > 0 && answeredCount >= snapshot.questions.length;

  const submitAnswer = useCallback(
    async (question: QuizQuestion, option: string): Promise<void> => {
      if (answers[question.key] !== undefined || pendingKeys.has(question.key)) {
        return;
      }

      const correct = option === question.answer;
      setFailure(null);
      setPendingKeys((previous) => new Set(previous).add(question.key));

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
        // recorded=false 表示这道题今天已经答过（重复提交），本地状态保持不变
        if (result.recorded) {
          setAnswers((previous) => ({
            ...previous,
            [question.key]: { correct, picked: option },
          }));
        }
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
    [answers, pendingKeys, snapshot.tz],
  );

  const optionClass = useCallback(
    (question: QuizQuestion, option: string): string => {
      const record = answers[question.key];
      if (record === undefined) return "daily-opt";
      if (option === question.answer) return "daily-opt is-correct";
      if (record.picked === option) return "daily-opt is-wrong";
      return "daily-opt is-dim";
    },
    [answers],
  );

  return (
    <section className="daily-view">
      <div className="academy-head">
        <div className="academy-head__title">
          今日任务
          <span>DAILY MISSION</span>
        </div>
        <div className="academy-head__meta">
          <span className={`chip ${finished ? "chip--green" : "chip--violet"}`}>
            {answeredCount}/{snapshot.questions.length} 题
          </span>
          <span className="chip chip--cyan">{snapshot.taskDate}</span>
        </div>
      </div>

      <p className="daily-note">
        答错的词次日重新出现，连对两次进入 3 天间隔，再连对进入 30 天间隔。
      </p>

      <div className="daily-block">
        <div className="sec-head">
          <div className="sec-head__title">今日单词</div>
          <div className="sec-head__sub">
            {snapshot.words.length > 0
              ? `复习 ${snapshot.words.filter((word) => word.isReview).length} · 新词 ${snapshot.words.filter((word) => !word.isReview).length}`
              : "暂无内容"}
          </div>
        </div>
        {snapshot.words.length === 0 ? (
          <p className="empty-note">词库里还没有可学的单词。</p>
        ) : (
          <div className="daily-words">
            {snapshot.words.map((word) => (
              <article className="daily-word" key={word.id}>
                <div className="daily-word__top">
                  <span className={`chip ${word.isReview ? "chip--gold" : "chip--cyan"}`}>
                    {word.isReview ? "复习" : "新词"}
                  </span>
                </div>
                <div className="daily-word__head">
                  <b>{word.word}</b>
                  {word.ipa !== null && word.ipa !== "" ? (
                    <span className="daily-word__ipa">{word.ipa}</span>
                  ) : null}
                </div>
                <div className="daily-word__meaning">
                  {word.pos !== null && word.pos !== "" ? <em>{word.pos}</em> : null}
                  <span>{word.meaning}</span>
                </div>
                {word.example !== null && word.example !== "" ? (
                  <p className="daily-word__example">{word.example}</p>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </div>

      <div className="daily-block">
        <div className="sec-head">
          <div className="sec-head__title">今日练习</div>
          <div className="sec-head__sub">每题只计分一次</div>
        </div>

        {failure !== null ? (
          <p className="daily-error" role="alert">
            {failure}
          </p>
        ) : null}

        {snapshot.questions.length === 0 ? (
          <p className="empty-note">今天没有题目。</p>
        ) : (
          <div className="daily-quiz-grid">
            {snapshot.questions.map((question, index) => {
              const record = answers[question.key];
              const locked = record !== undefined || pendingKeys.has(question.key);
              return (
                <article
                  className={`daily-quiz ${record !== undefined ? "is-done" : ""}`}
                  key={question.key}
                >
                  <div className="daily-quiz__top">
                    <span className="daily-quiz__idx">Q{index + 1}</span>
                    <span className="chip chip--violet">
                      {QUESTION_TYPE_LABEL[question.type]}
                    </span>
                  </div>
                  <p className="daily-quiz__prompt">{question.prompt}</p>
                  <div className="daily-quiz__opts">
                    {question.options.map((option, optionIndex) => {
                      const handleClick = (): void => {
                        void submitAnswer(question, option);
                      };
                      return (
                        <button
                          className={optionClass(question, option)}
                          disabled={locked}
                          key={`${question.key}:${optionIndex}`}
                          onClick={handleClick}
                          type="button"
                        >
                          <span className="daily-opt__mark">
                            {OPTION_LETTERS[optionIndex] ?? optionIndex + 1}
                          </span>
                          <span>{option}</span>
                        </button>
                      );
                    })}
                  </div>
                  {record !== undefined ? (
                    <div className="daily-quiz__explain is-show">
                      <b className={record.correct ? "is-ok" : "is-no"}>
                        {record.correct ? "回答正确" : "回答错误"}
                      </b>
                      <span>{question.explain}</span>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </div>

      <p className="daily-foot">
        任务日期 {snapshot.taskDate} · 时区 {snapshot.tz}
      </p>
    </section>
  );
}

export default DailyBoard;
