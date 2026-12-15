import Link from "next/link";

import { JournalNav } from "@/components/journal/JournalNav";
import { Momo } from "@/components/journal/Momo";
import { SignOutButton } from "@/components/SignOutButton";
import { TimeZoneSync } from "@/components/TimeZoneSync";

/**
 * 应用外壳（日光手账版）：左侧索引栏 + 顶栏 + 纸面内容区。
 * V3 开五个入口：今日 / 复习 / 路线 / 成长 / 我的，仍不做冒险 / 课堂的空链接。
 * 高亮交给 JournalNav 用 usePathname() 判断——服务端 layout 拿不到当前路径。
 * TimeZoneSync 必须保留：今日、复习、成长、我的都按用户本地日期取数。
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

        <JournalNav />

        <div className="journal-rail__spacer" />

        <p className="journal-rail__note">每天一页，先清复习再学新词</p>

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
