import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Momo } from "@/components/journal/Momo";
import { ProfileView } from "@/components/profile/ProfileView";
import { readTimezone } from "@/lib/timezone";
import { getCurrentUserId } from "@/server/auth-service";
import { loadProfile } from "@/server/profile-service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "我的手账 · LINGUA 语灵纪元",
};

/**
 * 我的页（服务端只读）。
 * 注册日期按用户本地日格式化，时区未知时先校准再取数；
 * 本页不调用 get_daily_task，仅浏览我的页不计入打开天数。
 */
export default async function ProfilePage() {
  if ((await getCurrentUserId()) === null) {
    redirect("/login");
  }

  const tz = await readTimezone();
  if (tz === null) {
    return (
      <div className="journal-profile">
        <div className="journal-loading">
          <Momo className="journal-loading__art" />
          <p>正在校准本地时间…</p>
          <small>今日成长值与注册日期按你所在时区计算。</small>
        </div>
      </div>
    );
  }

  const snapshot = await loadProfile({ tz });

  return <ProfileView snapshot={snapshot} />;
}
