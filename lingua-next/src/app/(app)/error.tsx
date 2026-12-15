"use client";

import { useEffect } from "react";

import { Momo } from "@/components/journal/Momo";

/**
 * (app) 路由组的错误边界：库或密钥异常时不再落到 Next 默认错误页，
 * 给出「今日任务没取到」和就地重试（reset 只重渲染当前路由段）。
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app] 今日任务渲染失败", error);
  }, [error]);

  return (
    <section className="journal-error-page" role="alert">
      <Momo className="journal-error-page__art" />
      <p className="journal-kicker">OUT OF INK · 出错了</p>
      <h1 className="journal-title">今日任务没取到</h1>
      <p className="journal-sub">
        可能是网络或数据库暂时不可用，已经记录的进度不会丢。稍后重试一次。
      </p>
      <button
        type="button"
        className="journal-btn journal-btn--citrus"
        onClick={() => reset()}
      >
        重试
      </button>
    </section>
  );
}
