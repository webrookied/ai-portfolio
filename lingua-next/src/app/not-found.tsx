import Link from "next/link";

/**
 * 404 页面。旧版 hash 路由对未知 hash 会静默当成首页，
 * 这里给出明确反馈，避免「跳错页面却看不出来」。
 */
export default function NotFound() {
  return (
    <main className="journal-view">
      <section className="journal-daily">
        <div className="journal-empty-card">
          <p className="journal-kicker">404 · LOST PAGE</p>
          <h1 className="journal-section-title">
            这一页<span className="journal-hl">被撕掉了</span>
          </h1>
          <p className="journal-section-sub">地址可能写错了，或者这一版还没迁过来。</p>
          <Link className="journal-btn journal-btn--ink" href="/daily">
            回到今日手账
          </Link>
        </div>
      </section>
    </main>
  );
}
