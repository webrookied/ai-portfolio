import Link from "next/link";

import { Momo } from "@/components/journal/Momo";
import { SignOutButton } from "@/components/SignOutButton";
import { TimeZoneSync } from "@/components/TimeZoneSync";

/**
 * 应用外壳（日光手账版）：左侧索引栏 + 顶栏 + 纸面内容区。
 * 本版只迁移了「今日任务」一页，所以索引栏只开一个标签，
 * 不做冒险 / 课堂 / 复习 / 成长的空链接，避免点进去 404。
 * TimeZoneSync 必须保留：今日任务按用户本地日期取数。
 */
export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="journal-shell">
      <TimeZoneSync />
      <aside className="journal-rail">
        <Link className="journal-rail__mark" href="/daily" aria-label="LINGUA 语灵纪元">
          <span>L</span>
          <small>LINGUA</small>
        </Link>

        <nav className="journal-rail__nav" aria-label="主导航">
          <Link className="journal-tab is-active" href="/daily">
            <span className="journal-tab__dot" aria-hidden="true" />
            今日
          </Link>
        </nav>

        <div className="journal-rail__spacer" />

        <p className="journal-rail__note">本版只开今日这一页</p>

        <div className="journal-rail__momo">
          <Momo className="journal-rail__momo-art" />
          <span>Momo</span>
        </div>
      </aside>

      <div className="journal-main">
        <header className="journal-topbar">
          <div className="journal-brand">
            LINGUA
            <small>语灵纪元 · 日光手账</small>
          </div>
          <div className="journal-topbar__right">
            <span className="journal-chip journal-chip--ink">每日闭环</span>
            <SignOutButton />
          </div>
        </header>
        <main className="journal-view">{children}</main>
      </div>
    </div>
  );
}
