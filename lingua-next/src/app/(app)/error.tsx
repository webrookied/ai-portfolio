"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";

import { Momo } from "@/components/journal/Momo";

/**
 * (app) 路由组的错误边界：库或密钥异常时不再落到 Next 默认错误页，
 * 给出中性文案和就地重试。这个边界同时服务今日 / 复习 / 路线三页，
 * 所以不能硬写「今日任务没取到」。
 * 重试必须同时 reset()（清掉错误边界）和 router.refresh()（重新发 RSC 请求），
 * 只 reset() 不会重新取数，页面看起来「点了没反应」。
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    console.error("[app] 页面渲染失败", error);
  }, [error]);

  const handleRetry = (): void => {
    startTransition(() => {
      router.refresh();
      reset();
    });
  };

  return (
    <section className="journal-error-page" role="alert">
      <Momo className="journal-error-page__art" />
      <p className="journal-kicker">OUT OF INK · 出错了</p>
      <h1 className="journal-title">这一页暂时没取到</h1>
      <p className="journal-sub">
        可能是网络或数据库暂时不可用，已经记录的进度不会丢。稍后重试一次。
      </p>
      <button
        type="button"
        className="journal-btn journal-btn--citrus"
        onClick={handleRetry}
        disabled={pending}
      >
        {pending ? "重试中…" : "重试"}
      </button>
    </section>
  );
}
