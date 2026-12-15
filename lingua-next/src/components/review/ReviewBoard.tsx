"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { Momo } from "@/components/journal/Momo";
import { QUESTION_TYPE_LABEL } from "@/lib/daily.types";
import type {
  DueReviewItem,
  ReviewSnapshot,
  WrongReviewItem,
} from "@/lib/review.types";

/**
 * 复习页看板（只读）。
 *
 * 数据在服务端一次性取好整份 snapshot，tab 切换与筛选都不发请求、不刷新。
 * 本版不在复习页作答：底部按钮把人送回今日手账，避免占用当天首答名额、
 * 也避免推进 next_review_at 让词当场从清单里消失（见需求文档 Q1）。
 */

/** 到期清单首屏 20 条，其余展开，纯前端分页 */
const FIRST_SCREEN_DUE = 20;

type TabKey = "due" | "wrong";
type WrongFilter = "all" | "unmastered" | "mastered";

const WRONG_FILTERS: ReadonlyArray<{ key: WrongFilter; label: string }> = [
  { key: "all", label: "全部" },
  { key: "unmastered", label: "未掌握" },
  { key: "mastered", label: "已掌握" },
];

/** 把 YYYY-MM-DD 印成手账日期，不经过 Date，避免服务端/客户端时区差 */
function formatStampDate(dateKey: string): string {
  const [year = "", month = "", day = ""] = dateKey.split("-");
  return `${year}.${month}.${day}`;
}

function DueCard({ item }: { item: DueReviewItem }) {
  return (
    <article className="journal-word">
      <div className="journal-word__top">
        <div className="journal-word__tags">
          {item.isMastered ? (
            <span className="journal-chip journal-chip--leaf">回炉</span>
          ) : (
            <span className="journal-chip journal-chip--citrus">
              {item.isToday ? "今天到期" : `逾期 ${item.overdueDays} 天`}
            </span>
          )}
        </div>
        {item.pos !== null && item.pos !== "" ? (
          <span className="journal-word__pos">{item.pos}</span>
        ) : null}
      </div>

      <div className="journal-word__head">
        <b>{item.word}</b>
        {item.ipa !== null && item.ipa !== "" ? (
          <span className="journal-word__ipa">{item.ipa}</span>
        ) : null}
      </div>

      <p className="journal-word__meaning">
        <span className="journal-hl">{item.meaning}</span>
      </p>

      {item.example !== null && item.example !== "" ? (
        <p className="journal-word__example">{item.example}</p>
      ) : null}

      <p className="journal-word__meta">
        答过 {item.timesSeen} 次
        {item.lastResult !== null
          ? ` · 上次${item.lastResult === "correct" ? "答对" : "答错"}`
          : ""}
      </p>
    </article>
  );
}

function WrongCard({ item }: { item: WrongReviewItem }) {
  return (
    <article className="journal-word">
      <div className="journal-word__top">
        <div className="journal-word__tags">
          <span className="journal-chip journal-chip--citrus">
            错 {item.wrongCount} 次
          </span>
          {item.questionTypes.length > 0 ? (
            <span className="journal-chip journal-chip--paper">
              {item.questionTypes.map((type) => QUESTION_TYPE_LABEL[type]).join(" / ")}
            </span>
          ) : null}
          {item.dueToday ? (
            <span className="journal-chip journal-chip--ink">今日到期</span>
          ) : null}
        </div>
        {item.pos !== null && item.pos !== "" ? (
          <span className="journal-word__pos">{item.pos}</span>
        ) : null}
      </div>

      <div className="journal-word__head">
        <b>{item.word}</b>
        {item.ipa !== null && item.ipa !== "" ? (
          <span className="journal-word__ipa">{item.ipa}</span>
        ) : null}
      </div>

      <p className="journal-word__meaning">
        <span className="journal-hl">{item.meaning}</span>
      </p>

      {item.example !== null && item.example !== "" ? (
        <p className="journal-word__example">{item.example}</p>
      ) : null}

      <p className="journal-word__meta">
        最近一次答错 {item.lastWrongLabel} ·{" "}
        {item.status === "mastered" ? "已掌握" : "仍在复习"}
      </p>
    </article>
  );
}

export function ReviewBoard({ snapshot }: { snapshot: ReviewSnapshot }) {
  const [tab, setTab] = useState<TabKey>("due");
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState<WrongFilter>("all");

  const reworkCount = snapshot.due.filter((item) => item.isMastered).length;
  const unmasteredWrongCount = snapshot.wrong.filter(
    (item) => item.status !== "mastered",
  ).length;
  const maxOverdue = snapshot.due.reduce(
    (max, item) => Math.max(max, item.overdueDays),
    0,
  );

  const visibleDue = expanded
    ? snapshot.due
    : snapshot.due.slice(0, FIRST_SCREEN_DUE);

  const filteredWrong = useMemo(() => {
    if (filter === "unmastered") {
      return snapshot.wrong.filter((item) => item.status !== "mastered");
    }
    if (filter === "mastered") {
      return snapshot.wrong.filter((item) => item.status === "mastered");
    }
    return snapshot.wrong;
  }, [filter, snapshot.wrong]);

  const momoLine = useMemo(() => {
    if (snapshot.due.length === 0) {
      return "今天没有到期的词，翻翻错词本也能找回手感。";
    }
    return `到期 ${snapshot.due.length} 个，最久的欠了 ${maxOverdue} 天。`;
  }, [maxOverdue, snapshot.due.length]);

  return (
    <section className="journal-review">
      <header className="journal-head">
        <div className="journal-head__main">
          <p className="journal-kicker">DAILY JOURNAL · 日光手账</p>
          <h1 className="journal-title">
            复习<span className="journal-hl">与错词本</span>
          </h1>
          <p className="journal-sub">到期的词先清，错过的词再看一遍。</p>
        </div>

        <div className="journal-stamp" aria-label={`本地日期 ${snapshot.today}`}>
          <span className="journal-stamp__label">TODAY</span>
          <b className="journal-num">{formatStampDate(snapshot.today)}</b>
          <span className="journal-stamp__tz">{snapshot.tz}</span>
        </div>
      </header>

      <div className="journal-momo-strip">
        <Momo className="journal-momo-strip__art" />
        <div className="journal-momo-strip__say">
          <b>纸灵 Momo</b>
          <p>{momoLine}</p>
        </div>
        <span className="journal-chip journal-chip--ink">
          累计打开 {snapshot.openedDays} 天
        </span>
      </div>

      <div className="journal-stats">
        <div className="journal-stat">
          <span>到期</span>
          <b className="journal-num">{snapshot.due.length}</b>
          <small>含已掌握回炉</small>
        </div>
        <div className="journal-stat">
          <span>回炉</span>
          <b className="journal-num">{reworkCount}</b>
          <small>已掌握又到期</small>
        </div>
        <div className="journal-stat">
          <span>错词</span>
          <b className="journal-num">{snapshot.wrong.length}</b>
          <small>答错过的词</small>
        </div>
        <div className="journal-stat">
          <span>未掌握</span>
          <b className="journal-num">{unmasteredWrongCount}</b>
          <small>错词里还没掌握</small>
        </div>
      </div>

      <div className="journal-block">
        <div className="journal-tabs" role="tablist" aria-label="复习视图">
          <button
            aria-controls="review-due-panel"
            aria-selected={tab === "due"}
            className={
              tab === "due" ? "journal-tabs__btn is-active" : "journal-tabs__btn"
            }
            id="review-due-tab"
            onClick={() => {
              setTab("due");
            }}
            role="tab"
            type="button"
          >
            到期复习 ({snapshot.due.length})
          </button>
          <button
            aria-controls="review-wrong-panel"
            aria-selected={tab === "wrong"}
            className={
              tab === "wrong" ? "journal-tabs__btn is-active" : "journal-tabs__btn"
            }
            id="review-wrong-tab"
            onClick={() => {
              setTab("wrong");
            }}
            role="tab"
            type="button"
          >
            错词本 ({snapshot.wrong.length})
          </button>
        </div>

        {tab === "due" ? (
          <div
            aria-labelledby="review-due-tab"
            id="review-due-panel"
            role="tabpanel"
          >
            {snapshot.due.length === 0 ? (
              <p className="journal-empty">
                今天没有到期的词。到期清单空了，去今日手账学新词。
              </p>
            ) : (
              <>
                <p className="journal-review__count">
                  按到期时间排序，与今日任务的复习词同源。
                </p>
                <div className="journal-words">
                  {visibleDue.map((item) => (
                    <DueCard item={item} key={item.id} />
                  ))}
                </div>
                {snapshot.due.length > FIRST_SCREEN_DUE ? (
                  <button
                    className="journal-btn journal-btn--ghost journal-btn--sm journal-review__more"
                    onClick={() => {
                      setExpanded((previous) => !previous);
                    }}
                    type="button"
                  >
                    {expanded
                      ? "收起，只看首屏"
                      : `展开全部（共 ${snapshot.due.length} 个）`}
                  </button>
                ) : null}
              </>
            )}
          </div>
        ) : (
          <div
            aria-labelledby="review-wrong-tab"
            id="review-wrong-panel"
            role="tabpanel"
          >
            {snapshot.wrong.length === 0 ? (
              <p className="journal-empty">
                还没有错词记录。答错过的词会留在这里，方便专门回看。
              </p>
            ) : (
              <>
                <div
                  aria-label="按掌握状态筛选错词"
                  className="journal-filter"
                  role="group"
                >
                  {WRONG_FILTERS.map((option) => (
                    <button
                      aria-pressed={filter === option.key}
                      className={
                        filter === option.key
                          ? "journal-filter__btn is-active"
                          : "journal-filter__btn"
                      }
                      key={option.key}
                      onClick={() => {
                        setFilter(option.key);
                      }}
                      type="button"
                    >
                      {option.label}
                    </button>
                  ))}
                  <span className="journal-review__count">
                    当前 {filteredWrong.length} 个
                  </span>
                </div>

                {filteredWrong.length === 0 ? (
                  <p className="journal-empty">这个筛选下还没有词。</p>
                ) : (
                  <div className="journal-words">
                    {filteredWrong.map((item) => (
                      <WrongCard item={item} key={item.id} />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      <div className="journal-review__foot">
        <Link className="journal-btn journal-btn--citrus journal-btn--block" href="/daily">
          去今日手账，把到期的词答掉
        </Link>
      </div>
    </section>
  );
}

export default ReviewBoard;
