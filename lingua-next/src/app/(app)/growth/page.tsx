import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { GrowthView } from "@/components/growth/GrowthView";
import { Momo } from "@/components/journal/Momo";
import { readTimezone } from "@/lib/timezone";
import { getCurrentUserId } from "@/server/auth-service";
import { loadGrowth } from "@/server/growth-service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "成长手账 · LINGUA 语灵纪元",
};

/**
 * 成长页（服务端只读）。
 * 今日成长值要按用户本地日期取数，时区未知时先不取数，
 * 等 TimeZoneSync 写好 cookie 触发刷新，避免先按 UTC 渲染一版错误日期。
 * 本页不调用 get_daily_task：仅浏览成长页不计入打开天数。
 */
export default async function GrowthPage() {
  // proxy.ts 已做跳转，这里再判一次：直接命中路由时不会裸奔
  if ((await getCurrentUserId()) === null) {
    redirect("/login");
  }

  const tz = await readTimezone();
  if (tz === null) {
    return (
      <div className="journal-growth">
        <div className="journal-loading">
          <Momo className="journal-loading__art" />
          <p>正在校准本地时间…</p>
          <small>今日成长值与注册日期按你所在时区计算。</small>
        </div>
      </div>
    );
  }

  const snapshot = await loadGrowth({ tz });

  return <GrowthView snapshot={snapshot} />;
}
