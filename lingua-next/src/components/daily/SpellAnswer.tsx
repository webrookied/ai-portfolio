"use client";

import { useCallback, useRef, useState } from "react";

import type { QuizQuestion } from "@/lib/daily.types";
import { isEmptySpelling } from "@/lib/spell";

/**
 * 拼写题作答区（spell · 看义拼写）。
 *
 * 只负责输入与反馈展示，判分由 src/lib/spell.ts 单点提供，
 * 提交仍走 DailyBoard 的 submitAnswer（与选择题同一条链路、同一套幂等）。
 *
 * 关键约束（V4 §1.4.2 / §1.7）：
 *   · 每词提示一次首字母，不影响判分与墨点；
 *   · 空输入不提交、不锁定、不产生答题记录；
 *   · IME 组字期间的 Enter 只用于选字，不触发提交；
 *   · 已答后输入框与按钮一起禁用，重复点击/回车都不会再发请求；
 *   · 离线时提交禁用但**不清空已输入内容**。
 */

interface SpellAnswerProps {
  question: QuizQuestion;
  /** 已答记录；picked 为本会话输入过的原文，服务端回填的历史答题为 null */
  record: { correct: boolean; picked: string | null } | undefined;
  /** 已答或有请求在飞：不可再提交 */
  locked: boolean;
  /** 离线：禁提交，但保留输入 */
  offline: boolean;
  onSubmit: (value: string) => void;
}

export function SpellAnswer({
  question,
  record,
  locked,
  offline,
  onSubmit,
}: SpellAnswerProps) {
  const [value, setValue] = useState("");
  const [hintShown, setHintShown] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const answered = record !== undefined;
  const inputId = `spell-${question.key}`;
  const submitDisabled = locked || offline;
  // 刷新后没有本地输入：已答时直接把标准写法显示在禁用的输入框里
  const shownValue = answered && value === "" ? question.answer : value;
  const firstLetter = question.answer.slice(0, 1);

  const submit = useCallback((): void => {
    if (locked) return;
    if (offline) {
      setNotice("离线状态不会提交");
      return;
    }
    if (isEmptySpelling(value)) {
      setNotice("先写出单词再检查");
      return;
    }
    setNotice(null);
    onSubmit(value);
  }, [locked, offline, onSubmit, value]);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>): void => {
      // 中文输入法组字中按 Enter 是「选字」，不能当提交（否则选字即扣分）
      if (event.nativeEvent.isComposing || event.keyCode === 229) return;
      if (event.key !== "Enter") return;
      event.preventDefault();
      submit();
    },
    [submit],
  );

  // iOS 软键盘弹出后把输入框滚进可视区，避免提交按钮被键盘盖住
  const handleFocus = useCallback((): void => {
    inputRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, []);

  const handleHint = useCallback((): void => {
    setHintShown(true);
  }, []);

  const wrapClass = [
    "journal-spell",
    answered ? (record.correct ? "is-ok" : "is-no") : "",
  ]
    .filter((item) => item !== "")
    .join(" ");

  return (
    <div className={wrapClass}>
      {/* 视觉上与题面重复，因此只留给读屏：T5 要求题面只出现释义 + 提示行 */}
      <label className="journal-spell__label" htmlFor={inputId}>
        写出对应的英文单词
      </label>
      <input
        ref={inputRef}
        id={inputId}
        className="journal-spell__input"
        type="text"
        value={shownValue}
        onChange={(event) => {
          setValue(event.target.value);
          if (notice !== null) setNotice(null);
        }}
        onFocus={handleFocus}
        onKeyDown={handleKeyDown}
        disabled={answered || offline}
        readOnly={answered}
        placeholder="输入英文单词"
        maxLength={question.maxLength ?? undefined}
        inputMode="text"
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="done"
        aria-describedby={notice !== null ? `${inputId}-notice` : undefined}
      />

      <div className="journal-spell__actions">
        <button
          type="button"
          className="journal-btn journal-btn--ghost journal-btn--sm journal-spell__hint-btn"
          onClick={handleHint}
          disabled={hintShown || answered}
        >
          {hintShown ? "已给提示" : "首字母提示"}
        </button>
        <button
          type="button"
          className="journal-btn journal-btn--citrus journal-spell__submit"
          onClick={submit}
          disabled={submitDisabled}
        >
          检查
        </button>
      </div>

      {hintShown ? (
        <p className="journal-spell__hint">
          首字母：<b>{firstLetter}</b>　（提示不影响判分）
        </p>
      ) : null}

      {notice !== null ? (
        <p className="journal-spell__notice" id={`${inputId}-notice`} role="status">
          {notice}
        </p>
      ) : null}

      {answered && !record.correct ? (
        <p className="journal-spell__answer">
          正确写法：<b>{question.answer}</b>
        </p>
      ) : null}
    </div>
  );
}

export default SpellAnswer;
