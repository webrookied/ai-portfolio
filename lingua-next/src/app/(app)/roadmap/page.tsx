import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Momo } from "@/components/journal/Momo";
import type { RoadmapSnapshot, StationStatus } from "@/lib/roadmap.types";
import { getCurrentUserId } from "@/server/auth-service";
import { loadRoadmap } from "@/server/roadmap-service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "学习路线 · LINGUA 语灵纪元",
};

const STATUS_LABEL: Record<StationStatus, string> = {
  done: "已掌握",
  doing: "进行中",
  todo: "未开始",
};

const STATUS_CHIP: Record<StationStatus, string> = {
  done: "journal-chip journal-chip--leaf",
  doing: "journal-chip journal-chip--citrus",
  todo: "journal-chip journal-chip--paper",
};

/**
 * 路线页（纯只读服务端组件）。
 * 没有可点击内容，因此不需要客户端状态；也不依赖时区，时区未知时照常渲染，
 * 只是无法标注「今天的新词来自第几站」。
 */
export default async function RoadmapPage() {
  if ((await getCurrentUserId()) === null) {
    redirect("/login");
  }

  const snapshot = await loadRoadmap();

  return <RoadmapView snapshot={snapshot} />;
}

function RoadmapView({ snapshot }: { snapshot: RoadmapSnapshot }) {
  const stationTotal = snapshot.units.reduce(
    (total, unit) => total + unit.stations.length,
    0,
  );
  const percent =
    snapshot.totalWords > 0
      ? Math.round((snapshot.masteredTotal / snapshot.totalWords) * 100)
      : 0;

  return (
    <section className="journal-roadmap">
      <header className="journal-head">
        <div className="journal-head__main">
          <p className="journal-kicker">DAILY JOURNAL · 日光手账</p>
          <h1 className="journal-title">
            学习<span className="journal-hl">路线</span>
          </h1>
          <p className="journal-sub">
            {snapshot.totalWords > 0
              ? `按词库顺序把 ${snapshot.totalWords} 个词分成 ${snapshot.units.length} 个单元、${stationTotal} 站。`
              : "词库还没有内容，路线暂时画不出来。"}
          </p>
        </div>
      </header>

      {snapshot.totalWords === 0 ? (
        <div className="journal-empty-card">
          <p className="journal-kicker">EMPTY SHELF · 词库为空</p>
          <h2 className="journal-section-title">词库还没有内容</h2>
          <p className="journal-sub">
            这一版不做种子数据，需要先在数据库中导入词库再回来看路线。
          </p>
        </div>
      ) : (
        <>
          <div className="journal-momo-strip">
            <Momo className="journal-momo-strip__art" />
            <div className="journal-momo-strip__say">
              <b>纸灵 Momo</b>
              <p>
                {snapshot.current === null
                  ? "整本词库都标成了已掌握，回复习页保持手感。"
                  : `下一站是第 ${snapshot.current.batch} 单元第 ${snapshot.current.station} 站，每站最多 10 个词。`}
              </p>
            </div>
            <span className="journal-chip journal-chip--ink">
              已掌握 {snapshot.masteredTotal} / {snapshot.totalWords}
            </span>
          </div>

          <div className="journal-progress">
            <div className="journal-progress__row">
              <span>全局进度</span>
              <div className="journal-progress__meta">
                <b className="journal-num">
                  {snapshot.masteredTotal} / {snapshot.totalWords}
                </b>
              </div>
            </div>
            <div
              aria-label="全局掌握进度"
              aria-valuemax={snapshot.totalWords}
              aria-valuemin={0}
              aria-valuenow={snapshot.masteredTotal}
              className="journal-progress__bar"
              role="progressbar"
            >
              <span style={{ width: `${percent}%` }} />
            </div>
            <p className="journal-progress__note">
              进度按 word_progress 中 status = mastered 的词计算。
            </p>
          </div>

          {snapshot.units.map((unit) => (
            <section className="journal-unit" key={unit.batch}>
              <header className="journal-unit__head">
                <div className="journal-unit__main">
                  <h2 className="journal-unit__title">{unit.title}</h2>
                  <p className="journal-unit__sub">
                    {unit.wordCount} 词 · 已掌握 {unit.masteredCount}/{unit.wordCount}
                  </p>
                </div>
                <span className={STATUS_CHIP[unit.status]}>
                  {STATUS_LABEL[unit.status]}
                </span>
              </header>

              <ol className="journal-stations">
                {unit.stations.map((station) => {
                  const isCurrent =
                    snapshot.current !== null &&
                    snapshot.current.batch === unit.batch &&
                    snapshot.current.station === station.index;
                  const className = [
                    "journal-station",
                    station.status === "done" ? "is-done" : "",
                    isCurrent ? "is-current" : "",
                  ]
                    .filter((name) => name !== "")
                    .join(" ");

                  return (
                    <li className={className} key={station.index}>
                      <span className="journal-station__no">
                        {String(station.index).padStart(2, "0")}
                      </span>
                      <span className="journal-station__count">
                        {station.wordCount} 词
                      </span>
                      <span className="journal-station__progress">
                        <b className="journal-num">{station.masteredCount}</b>
                        /{station.wordCount}
                      </span>
                      <span className="journal-station__chip">
                        <span className={STATUS_CHIP[station.status]}>
                          {STATUS_LABEL[station.status]}
                        </span>
                      </span>
                      <span className="journal-station__words">
                        {station.preview.join(" · ")}
                        {station.wordCount > station.preview.length ? " …" : ""}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}

          <p className="journal-roadmap__note">
            {snapshot.today === null
              ? "今天还没生成任务，打开今日手账后这里会标出今天的新词来自哪一站。路线只读，不能跳站。"
              : `路线顺序与今日取词顺序一致：今天的新词（${snapshot.today.newCount} 个）来自第 ${snapshot.today.batch} 单元第 ${snapshot.today.station} 站。路线只读，不能跳站。`}
          </p>
        </>
      )}
    </section>
  );
}
