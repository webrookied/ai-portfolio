import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { DailyBoard } from "@/components/daily/DailyBoard";
import { Momo } from "@/components/journal/Momo";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";
import { readTimezone } from "@/lib/timezone";
import { getCurrentUserId } from "@/server/auth-service";
import { loadDaily } from "@/server/daily-service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "今日任务 · LINGUA 语灵纪元",
};

/**
 * 今日任务页（服务端渲染首屏）。
 * 数据在服务端直接取，不走客户端 fetch，避免首屏闪烁与多一次往返；
 * 后续答题才由 DailyBoard 调 /api/daily/answer。
 */
export default async function DailyPage() {
  // proxy.ts 已做跳转，这里再判一次：直接命中路由、或代理规则被改动时不会裸奔
  if ((await getCurrentUserId()) === null) {
    redirect("/login");
  }

  const tz = await readTimezone();
  if (tz === null) {
    // 首帧时区未知：绝不建任务，否则任务会落在 UTC 日期上（见 readTimezone 注释）。
    // (app)/layout 里的 TimeZoneSync 写好 cookie 后会 router.refresh()，届时正常取数。
    return (
      <div className="journal-daily">
        <div className="journal-loading">
          <Momo className="journal-loading__art" />
          <p>正在校准本地时间…</p>
          <small>今日任务按你所在时区的日期生成。</small>
        </div>
      </div>
    );
  }

  const snapshot = await loadDaily({ tz });

  return (
    <>
      <DailyBoard snapshot={snapshot} />
      {/* 安装引导放在今日页尾部：不遮挡任何题目，且只在已登录页面出现 */}
      <InstallPrompt />
    </>
  );
}
