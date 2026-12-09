import Link from "next/link";

import { SignOutButton } from "@/components/SignOutButton";
import { TimeZoneSync } from "@/components/TimeZoneSync";

/**
 * 应用外壳：侧栏 + 顶栏 + 内容区。
 * 类名沿用旧站 views.js 的 rail()/topbar() 输出（.rail__logo / .rail__nav /
 * .nav-item.is-active / .topbar__crumb / .topbar__hud），样式来自复制过来的 main.css。
 * 旧站的 rail 与 topbar 靠 window.ICON() 注入内联 SVG 字符串，这里不复用，
 * 以避免 dangerouslySetInnerHTML（存储型 XSS 的入口）。
 */
export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="shell">
      <TimeZoneSync />
      <aside className="rail">
        <Link className="rail__logo" href="/daily" aria-label="LINGUA 语灵纪元">
          L
        </Link>
        <nav className="rail__nav" aria-label="主导航">
          <Link className="nav-item is-active" href="/daily">
            <span>今日</span>
          </Link>
        </nav>
        <div className="rail__spacer" />
      </aside>
      <div className="shell-main">
        <header className="topbar">
          <div className="topbar__crumb">
            <div className="topbar__title">
              LINGUA<small>语灵纪元</small>
            </div>
          </div>
          <div className="topbar__hud">
            <SignOutButton />
          </div>
        </header>
        <main className="view">{children}</main>
      </div>
    </div>
  );
}
