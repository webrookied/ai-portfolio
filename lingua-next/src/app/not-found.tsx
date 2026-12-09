import Link from "next/link";

/**
 * 404 页面。旧版 hash 路由对未知 hash 会静默当成首页，
 * 这里给出明确反馈，避免「跳错页面却看不出来」。
 */
export default function NotFound() {
  return (
    <main className="view">
      <section className="daily-block">
        <header className="sec-head">
          <h1 className="sec-head__title">页面不存在</h1>
          <p className="sec-head__sub">地址可能写错了，或者这一版还没迁过来。</p>
        </header>
        <div className="empty-note">
          <Link className="chip chip--violet" href="/daily">
            回到今日任务
          </Link>
        </div>
      </section>
    </main>
  );
}
