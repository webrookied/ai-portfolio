import { Momo } from "@/components/journal/Momo";
import type {
  AchievementGroup,
  AchievementView,
  GrowthSnapshot,
} from "@/lib/growth.types";
import { formatDotDate } from "@/lib/local-date";

/**
 * 成长页（纯只读服务端组件）。
 *
 * 没有任何可点击内容与客户端状态：成长值、等级、纸灵、成就都由服务端一次算好。
 * 空态即 Lv.1、幼灵、11 条成就全部未解锁，不需要额外分支页面。
 */

const GROUP_LABEL: Record<AchievementGroup, string> = {
  learning: "学习",
  persistence: "坚持",
  exploration: "探索",
};

/** 固定顺序：学习 → 坚持 → 探索，同一位置不因解锁而跳动 */
const GROUP_ORDER: readonly AchievementGroup[] = [
  "learning",
  "persistence",
  "exploration",
];

function momoLine(snapshot: GrowthSnapshot): string {
  const { spirit } = snapshot;
  if (spirit.days === 0) {
    return "幼灵 · Momo 还没和你一起翻开第一页。";
  }
  if (spirit.isMax) {
    return `${spirit.name} · 陪你 ${spirit.days} 天，已经走到满阶。`;
  }
  return `${spirit.name} · 陪你 ${spirit.days} 天，再 ${spirit.remainingDays ?? 0} 天成为${spirit.nextName ?? ""}。`;
}

function AchievementCard({ achievement }: { achievement: AchievementView }) {
  const progressLabel =
    achievement.target === null
      ? achievement.unlocked
        ? "已达成"
        : "未达成"
      : `${achievement.progress ?? 0} / ${achievement.target}`;

  return (
    <article
      className={
        achievement.unlocked
          ? "journal-achievement is-unlocked"
          : "journal-achievement is-locked"
      }
    >
      <div className="journal-achievement__top">
        <h4 className="journal-achievement__name">{achievement.name}</h4>
        <span
          className={
            achievement.unlocked
              ? "journal-chip journal-chip--leaf"
              : "journal-chip journal-chip--paper"
          }
        >
          {achievement.unlocked ? "已解锁" : "未达成"}
        </span>
      </div>
      <p className="journal-achievement__cond">{achievement.condition}</p>
      <p className="journal-achievement__progress journal-num">{progressLabel}</p>
    </article>
  );
}

export function GrowthView({ snapshot }: { snapshot: GrowthSnapshot }) {
  const { level, spirit, stats } = snapshot;

  return (
    <section className="journal-growth">
      <header className="journal-head">
        <div className="journal-head__main">
          <p className="journal-kicker">DAILY JOURNAL · 日光手账</p>
          <h1 className="journal-title">
            成长<span className="journal-hl">手账</span>
          </h1>
          <p className="journal-sub">每一道题都会长成看得见的进步。</p>
        </div>

        <div className="journal-stamp" aria-label={`本地日期 ${snapshot.today}`}>
          <span className="journal-stamp__label">TODAY</span>
          <b className="journal-num">{formatDotDate(snapshot.today)}</b>
          <span className="journal-stamp__tz">{snapshot.tz}</span>
        </div>
      </header>

      <div className="journal-momo-strip">
        <Momo className="journal-momo-strip__art" />
        <div className="journal-momo-strip__say">
          <b>纸灵 Momo</b>
          <p>{momoLine(snapshot)}</p>
        </div>
        <span className="journal-chip journal-chip--ink">
          Lv.{level.level} {level.title}
        </span>
      </div>

      <div className="journal-stats">
        <div className="journal-stat">
          <span>累计成长值</span>
          <b className="journal-num">{stats.xp}</b>
          <small>全部答题累计</small>
        </div>
        <div className="journal-stat">
          <span>今日成长值</span>
          <b className="journal-num">{stats.xpToday}</b>
          <small>按本地日期</small>
        </div>
        <div className="journal-stat">
          <span>累计答题</span>
          <b className="journal-num">{stats.attempts}</b>
          <small>答对 +10、答错 +3</small>
        </div>
        <div className="journal-stat">
          <span>已掌握</span>
          <b className="journal-num">{stats.mastered}</b>
          <small>词库共 {stats.vocabTotal} 词</small>
        </div>
      </div>

      <section className="journal-block">
        <div className="journal-section-head">
          <h2 className="journal-section-title">等级与经验</h2>
          <span className="journal-chip journal-chip--citrus">
            Lv.{level.level} {level.title}
          </span>
        </div>

        <div className="journal-panel">
          <div className="journal-progress__row">
            <span>本级进度</span>
            <div className="journal-progress__meta">
              <b className="journal-num">
                {level.progressXp} / {level.spanXp}
              </b>
              <span>还差 {level.remainingXp}</span>
            </div>
          </div>
          <div
            aria-label="等级经验进度"
            aria-valuemax={level.spanXp}
            aria-valuemin={0}
            aria-valuenow={level.progressXp}
            className="journal-progress__bar"
            role="progressbar"
          >
            <span style={{ width: `${level.percent}%` }} />
          </div>
          <p className="journal-progress__note">
            答对 +10、答错 +3；同一题重复提交不重复计。
          </p>
        </div>
      </section>

      <section className="journal-block">
        <div className="journal-section-head">
          <h2 className="journal-section-title">纸灵 Momo</h2>
          <span className="journal-chip journal-chip--citrus">
            {spirit.name} · {spirit.index}/5
          </span>
        </div>

        <div className="journal-spirit">
          <Momo className="journal-spirit__art" />
          <div className="journal-spirit__body">
            <p className="journal-spirit__line">
              <b className="journal-num">{spirit.days}</b> 天 ·{" "}
              {spirit.isMax
                ? "已满阶，星辉常伴。"
                : `本阶段 ${spirit.progressDays}/${spirit.spanDays}，还差 ${spirit.remainingDays ?? 0} 天。`}
            </p>
            <div
              aria-label="纸灵阶段进度"
              aria-valuemax={100}
              aria-valuemin={0}
              aria-valuenow={Math.round(spirit.percent)}
              className="journal-progress__bar"
              role="progressbar"
            >
              <span style={{ width: `${spirit.percent}%` }} />
            </div>
            <ol className="journal-spirit__stages">
              {spirit.dots.map((dot) => (
                <li
                  aria-current={dot.state === "current" ? "step" : undefined}
                  className={`journal-spirit__stage is-${dot.state}`}
                  key={dot.name}
                >
                  <span className="journal-spirit__stage-dot" aria-hidden="true">
                    {dot.state === "done" ? "✓" : ""}
                  </span>
                  {dot.name}
                </li>
              ))}
            </ol>
            <p className="journal-progress__note">
              阶段只改变文案与视觉，不提供经验加成。
            </p>
          </div>
        </div>
      </section>

      <section className="journal-block">
        <div className="journal-section-head">
          <div>
            <h2 className="journal-section-title">成就墙</h2>
            <p className="journal-achievement__summary">
              11 枚徽记，全部由已有答题与手账记录实时判定。
            </p>
          </div>
          <span className="journal-chip journal-chip--ink">
            已解锁 {snapshot.unlockedCount} / {snapshot.achievementTotal}
          </span>
        </div>

        {GROUP_ORDER.map((group) => {
          const items = snapshot.achievements.filter(
            (achievement) => achievement.group === group,
          );
          if (items.length === 0) return null;

          return (
            <div className="journal-achievement__group" key={group}>
              <h3 className="journal-achievement__group-title">
                {GROUP_LABEL[group]} · {items.length}
              </h3>
              <div className="journal-achievements">
                {items.map((achievement) => (
                  <AchievementCard
                    achievement={achievement}
                    key={achievement.id}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </section>

      <p className="journal-growth__note">
        成长值来自答题流水；纸灵来自打开天数；成就实时判定，不额外保存。
      </p>
    </section>
  );
}

export default GrowthView;
