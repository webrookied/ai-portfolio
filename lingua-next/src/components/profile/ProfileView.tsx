import Link from "next/link";

import { Momo } from "@/components/journal/Momo";
import { TimezoneRecalibrate } from "@/components/profile/TimezoneRecalibrate";
import { SignOutButton } from "@/components/SignOutButton";
import type { ProfileSnapshot } from "@/lib/profile.types";

/**
 * 我的页（服务端视图）。
 *
 * 账号信息、8 项学习统计都由服务端只读取数；
 * 设置区只保留「时区校准」「退出登录」两个真实可用的操作，
 * 不做通知、主题、每日目标等没有后端支撑的假开关。
 */
export function ProfileView({ snapshot }: { snapshot: ProfileSnapshot }) {
  const { stats } = snapshot;

  return (
    <section className="journal-profile">
      <header className="journal-head">
        <div className="journal-head__main">
          <p className="journal-kicker">DAILY JOURNAL · 日光手账</p>
          <h1 className="journal-title">
            我的<span className="journal-hl">手账</span>
          </h1>
          <p className="journal-sub">账号、统计与设置，都在这一页。</p>
        </div>

        <div
          className="journal-stamp"
          aria-label={`注册日期 ${snapshot.joinedAt ?? "未知"}`}
        >
          <span className="journal-stamp__label">SINCE</span>
          <b className="journal-num">{snapshot.joinedAt ?? "—"}</b>
          <span className="journal-stamp__tz">{snapshot.tz}</span>
        </div>
      </header>

      <div className="journal-momo-strip">
        <Momo className="journal-momo-strip__art" />
        <div className="journal-momo-strip__say">
          <b>纸灵 Momo</b>
          <p>这是你的手账封面，数据只属于你。</p>
        </div>
        <span className="journal-chip journal-chip--ink">
          已陪你 {stats.openedDays} 天
        </span>
      </div>

      <section className="journal-block">
        <div className="journal-section-head">
          <h2 className="journal-section-title">账号</h2>
        </div>

        <dl className="journal-account">
          <div className="journal-account__row">
            <dt>邮箱</dt>
            <dd>{snapshot.email ?? "—"}</dd>
          </div>
          <div className="journal-account__row">
            <dt>注册日期</dt>
            <dd className="journal-num">{snapshot.joinedAt ?? "—"}</dd>
          </div>
          <div className="journal-account__row">
            <dt>本地时区</dt>
            <dd>{snapshot.tz}</dd>
          </div>
          <div className="journal-account__row">
            <dt>登录方式</dt>
            <dd>邮箱 + 密码</dd>
          </div>
        </dl>
      </section>

      <section className="journal-block">
        <div className="journal-section-head">
          <h2 className="journal-section-title">学习统计</h2>
          <Link
            className="journal-btn journal-btn--ghost journal-btn--sm"
            href="/growth"
          >
            查看成长手账 →
          </Link>
        </div>

        <div className="journal-stats">
          <div className="journal-stat">
            <span>等级</span>
            <b className="journal-num">Lv.{stats.level.level}</b>
            <small>{stats.level.title}</small>
          </div>
          <div className="journal-stat">
            <span>成长值</span>
            <b className="journal-num">{stats.xp}</b>
            <small>累计成长值</small>
          </div>
          <div className="journal-stat">
            <span>打开天数</span>
            <b className="journal-num">{stats.openedDays}</b>
            <small>打开今日手账</small>
          </div>
          <div className="journal-stat">
            <span>完成天数</span>
            <b className="journal-num">{stats.completedDays}</b>
            <small>完成全部题目</small>
          </div>
          <div className="journal-stat">
            <span>累计答题</span>
            <b className="journal-num">{stats.attempts}</b>
            <small>含不同题型</small>
          </div>
          <div className="journal-stat">
            <span>正确率</span>
            <b className="journal-num">
              {stats.accuracy === null ? "—" : `${stats.accuracy}%`}
            </b>
            <small>答对 / 答题</small>
          </div>
          <div className="journal-stat">
            <span>已掌握</span>
            <b className="journal-num">{stats.mastered}</b>
            <small>词库共 {stats.vocabTotal} 词</small>
          </div>
          <div className="journal-stat">
            <span>最长连续</span>
            <b className="journal-num">{stats.longestStreak}</b>
            <small>历史最长记录</small>
          </div>
        </div>
      </section>

      <section className="journal-block">
        <div className="journal-section-head">
          <h2 className="journal-section-title">设置</h2>
        </div>

        <div className="journal-settings">
          <TimezoneRecalibrate current={snapshot.tz} />

          <div className="journal-setting">
            <div className="journal-setting__main">
              <p className="journal-setting__label">退出登录</p>
              <p className="journal-setting__desc">
                清除本机会话，学习记录仍保留在账号里。
              </p>
            </div>
            <div className="journal-setting__action">
              <SignOutButton />
            </div>
          </div>

          <div className="journal-setting">
            <div className="journal-setting__main">
              <p className="journal-setting__label">数据说明</p>
              <p className="journal-setting__desc">
                学习数据仅本人可见；成长值、成就实时计算，不单独保存。
              </p>
            </div>
          </div>
        </div>
      </section>

      <p className="journal-profile__note">
        学习数据仅本人可见；成长值、成就实时计算，不单独保存。
      </p>
    </section>
  );
}

export default ProfileView;
