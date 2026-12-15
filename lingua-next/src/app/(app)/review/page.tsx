import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Momo } from "@/components/journal/Momo";
import { ReviewBoard } from "@/components/review/ReviewBoard";
import { readTimezone } from "@/lib/timezone";
import { getCurrentUserId } from "@/server/auth-service";
import { loadReview } from "@/server/review-service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "复习与错词本 · LINGUA 语灵纪元",
};

/**
 * 复习页（服务端取数）。
 * 到期天数与「最近一次答错」都要按用户本地日算，所以和今日页一样，
 * 时区未知时先不取数，等 TimeZoneSync 写好 cookie 触发刷新。
 */
export default async function ReviewPage() {
  // proxy.ts 已做跳转，这里再判一次：直接命中路由时不会裸奔
  if ((await getCurrentUserId()) === null) {
    redirect("/login");
  }

  const tz = await readTimezone();
  if (tz === null) {
    return (
      <div className="journal-review">
        <div className="journal-loading">
          <Momo className="journal-loading__art" />
          <p>正在校准本地时间…</p>
          <small>逾期天数与错词日期按你所在时区的日期计算。</small>
        </div>
      </div>
    );
  }

  const snapshot = await loadReview({ tz });

  return <ReviewBoard snapshot={snapshot} />;
}
