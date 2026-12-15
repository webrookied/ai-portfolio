"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * 左侧索引栏（移动端为底部横条）。
 *
 * layout 是服务端组件，拿不到当前路径，所以高亮必须放在客户端判断：
 * V1 把 is-active 写死在「今日」上，进入其它页面后高亮会错位。
 */
const TABS = [
  { href: "/daily", label: "今日" },
  { href: "/review", label: "复习" },
  { href: "/roadmap", label: "路线" },
  { href: "/growth", label: "成长" },
  { href: "/profile", label: "我的" },
] as const;

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function JournalNav() {
  const pathname = usePathname();

  return (
    <nav className="journal-rail__nav" aria-label="主导航">
      {TABS.map((tab) => {
        const active = isActive(pathname, tab.href);
        return (
          <Link
            aria-current={active ? "page" : undefined}
            className={active ? "journal-tab is-active" : "journal-tab"}
            href={tab.href}
            key={tab.href}
          >
            <span className="journal-tab__dot" aria-hidden="true" />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

export default JournalNav;
