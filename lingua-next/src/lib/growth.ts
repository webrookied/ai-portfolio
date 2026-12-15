/**
 * 成长值 / 等级 / 纸灵的纯计算函数（无 IO、无副作用）。
 *
 * 放在 lib 层是为了让服务端用例层与静态检查共用同一套公式，
 * 常量只在这里定义一次，改动不会出现两套口径。
 */

import type { LevelView, SpiritStageView } from "@/lib/growth.types";

/** 等级曲线：Lv.N 的累计起点 = 100 × (N-1) × N，本级满格 = 200 × N */
const LEVEL_BASE = 100;
const LEVEL_STEP = 200;

/** 称号每两级换一次，Lv.13 起固定「传说语灵」 */
const LEVEL_TITLES = ["初行者", "觅语者", "旅语者", "吟游者", "星语者", "织言者"];
const LEGEND_TITLE = "传说语灵";

interface SpiritStageDef {
  name: string;
  startDays: number;
}

/** 纸灵阶段：累计打开天数落在哪个区间（0–6 / 7–29 / 30–59 / 60–119 / 120+） */
const SPIRIT_STAGES: readonly SpiritStageDef[] = [
  { name: "幼灵", startDays: 0 },
  { name: "灵童", startDays: 7 },
  { name: "灵使", startDays: 30 },
  { name: "守护灵", startDays: 60 },
  { name: "星辉", startDays: 120 },
];

const FIRST_SPIRIT_STAGE: SpiritStageDef = { name: "幼灵", startDays: 0 };

/** 等级：满足「累计成长值 ≥ 100 × (N-1) × N」的最大 N */
export function levelFromXp(xp: number): LevelView {
  let level = 1;
  while (xp >= levelStart(level + 1)) {
    level += 1;
  }

  const startXp = levelStart(level);
  const spanXp = LEVEL_STEP * level;
  const progressXp = Math.max(0, xp - startXp);
  const remainingXp = Math.max(0, spanXp - progressXp);
  const percent = Math.min(100, Math.round((progressXp / spanXp) * 1000) / 10);

  return {
    level,
    title: levelTitle(level),
    startXp,
    spanXp,
    progressXp,
    remainingXp,
    percent,
  };
}

function levelStart(level: number): number {
  return LEVEL_BASE * (level - 1) * level;
}

function levelTitle(level: number): string {
  const index = Math.floor((level - 1) / 2);
  return LEVEL_TITLES[index] ?? LEGEND_TITLE;
}

/** 纸灵：按累计打开天数分五阶段，满阶显示 100% 且不显示「还差」 */
export function spiritFromDays(days: number): SpiritStageView {
  let index = 0;
  for (let cursor = SPIRIT_STAGES.length - 1; cursor >= 0; cursor -= 1) {
    const stage = SPIRIT_STAGES[cursor];
    if (stage !== undefined && days >= stage.startDays) {
      index = cursor;
      break;
    }
  }

  const current = SPIRIT_STAGES[index] ?? FIRST_SPIRIT_STAGE;
  const next = SPIRIT_STAGES[index + 1] ?? null;
  const progressDays = Math.max(0, days - current.startDays);
  const isMax = next === null;
  const spanDays = next === null ? 0 : next.startDays - current.startDays;

  return {
    index: index + 1,
    name: current.name,
    days,
    progressDays,
    spanDays,
    remainingDays: next === null ? null : Math.max(0, next.startDays - days),
    nextName: next?.name ?? null,
    percent: isMax
      ? 100
      : Math.min(100, Math.round((progressDays / spanDays) * 1000) / 10),
    isMax,
    dots: SPIRIT_STAGES.map((stage, dotIndex) => ({
      index: dotIndex + 1,
      name: stage.name,
      state:
        dotIndex < index ? "done" : dotIndex === index ? "current" : "todo",
    })),
  };
}
