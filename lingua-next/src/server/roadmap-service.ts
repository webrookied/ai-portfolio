import "server-only";

import { DatabaseError } from "@/lib/errors";
import { localDateKey } from "@/lib/local-date";
import type {
  RoadmapSnapshot,
  RoadmapStation,
  RoadmapToday,
  RoadmapUnit,
  StationStatus,
} from "@/lib/roadmap.types";
import { readTimezone } from "@/lib/timezone";
import { createSupabaseClient } from "@/server/supabase/client";

/**
 * 路线页用例层（只读）。
 *
 * 数据来源只有两个：vocab（id, word, batch）与 word_progress（status）。
 * 分组规则：
 *   单元 = vocab.batch 升序，本期没有自定义单元名称；
 *   站   = 单元内按 id 升序，每 10 词一站，末站取余数。
 *
 * 不改 get_daily_task：它取新词的顺序本来就是 `order by v.batch, v.id`，
 * 与站序完全一致，因此「今天的新词来自第几站」可以直接由当日任务算出来。
 */

type Supabase = Awaited<ReturnType<typeof createSupabaseClient>>;

/** 每站词量（V2 定稿：10 词一站，约两次打开的量） */
const STATION_SIZE = 10;

interface VocabLite {
  id: number;
  word: string;
  batch: number;
}

export async function loadRoadmap(): Promise<RoadmapSnapshot> {
  const supabase = await createSupabaseClient();

  const [vocab, progress] = await Promise.all([
    fetchVocab(supabase),
    fetchProgress(supabase),
  ]);

  const statusByWord = new Map<number, string>();
  for (const row of progress) {
    statusByWord.set(row.word_id, row.status);
  }

  const masteredTotal = progress.filter((row) => row.status === "mastered").length;

  if (vocab.length === 0) {
    return {
      totalWords: 0,
      masteredTotal,
      units: [],
      current: null,
      today: null,
    };
  }

  const units = buildUnits(vocab, statusByWord);
  const current = findCurrentStation(units);
  const today = await loadTodayStation(supabase, vocab);

  return {
    totalWords: vocab.length,
    masteredTotal,
    units,
    current,
    today,
  };
}

async function fetchVocab(supabase: Supabase): Promise<VocabLite[]> {
  // 路线页按 2000 词设计，PostgREST 单次默认上限 1000 行，这里分页取完
  const PAGE_SIZE = 1000;
  const rows: VocabLite[] = [];

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("vocab")
      .select("id,word,batch")
      .order("batch", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error !== null) {
      throw new DatabaseError(`读取词库失败：${error.message}`, error);
    }

    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }

  return rows;
}

async function fetchProgress(
  supabase: Supabase,
): Promise<Array<{ word_id: number; status: string }>> {
  const PAGE_SIZE = 1000;
  const rows: Array<{ word_id: number; status: string }> = [];

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("word_progress")
      .select("word_id,status")
      .order("word_id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error !== null) {
      throw new DatabaseError(`读取学习进度失败：${error.message}`, error);
    }

    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }

  return rows;
}

/** 站点状态：全 mastered → 已完成；有非 new → 进行中；其余 → 未开始 */
function stationStatus(
  wordIds: readonly number[],
  statusByWord: ReadonlyMap<number, string>,
): StationStatus {
  if (wordIds.length === 0) return "todo";

  let allMastered = true;
  let anyStarted = false;
  for (const wordId of wordIds) {
    const status = statusByWord.get(wordId);
    if (status !== "mastered") allMastered = false;
    if (status !== undefined && status !== "new") anyStarted = true;
  }

  if (allMastered) return "done";
  if (anyStarted) return "doing";
  return "todo";
}

function buildUnits(
  vocab: readonly VocabLite[],
  statusByWord: ReadonlyMap<number, string>,
): RoadmapUnit[] {
  const byBatch = new Map<number, VocabLite[]>();
  for (const row of vocab) {
    const list = byBatch.get(row.batch);
    if (list === undefined) {
      byBatch.set(row.batch, [row]);
    } else {
      list.push(row);
    }
  }

  const units: RoadmapUnit[] = [];
  for (const batch of [...byBatch.keys()].sort((left, right) => left - right)) {
    const words = byBatch.get(batch) ?? [];
    const stations: RoadmapStation[] = [];

    for (let offset = 0; offset < words.length; offset += STATION_SIZE) {
      const slice = words.slice(offset, offset + STATION_SIZE);
      const wordIds = slice.map((word) => word.id);
      const masteredCount = wordIds.filter(
        (wordId) => statusByWord.get(wordId) === "mastered",
      ).length;

      stations.push({
        index: stations.length + 1,
        wordCount: slice.length,
        masteredCount,
        status: stationStatus(wordIds, statusByWord),
        preview: slice.slice(0, 3).map((word) => word.word),
      });
    }

    const masteredCount = words.filter(
      (word) => statusByWord.get(word.id) === "mastered",
    ).length;

    units.push({
      batch,
      title: `第 ${batch} 单元`,
      wordCount: words.length,
      masteredCount,
      status: stationStatus(
        words.map((word) => word.id),
        statusByWord,
      ),
      stations,
    });
  }

  return units;
}

function findCurrentStation(
  units: readonly RoadmapUnit[],
): RoadmapSnapshot["current"] {
  for (const unit of units) {
    for (const station of unit.stations) {
      if (station.status !== "done") {
        return { batch: unit.batch, station: station.index };
      }
    }
  }
  return null;
}

/**
 * 今日新词落在哪一站。
 * 时区未知时直接跳过（路线页不依赖时区，照常渲染），
 * 任务未生成时也返回 null，文案会退化成「打开今日手账后标出」。
 */
async function loadTodayStation(
  supabase: Supabase,
  vocab: readonly VocabLite[],
): Promise<RoadmapToday | null> {
  const tz = await readTimezone();
  if (tz === null) return null;

  const todayKey = localDateKey(tz, new Date());
  const { data, error } = await supabase
    .from("daily_task")
    .select("word_ids,review_count")
    .eq("task_date", todayKey)
    .maybeSingle();

  if (error !== null) {
    throw new DatabaseError(`读取今日任务失败：${error.message}`, error);
  }
  if (data === null) return null;

  // word_ids 前 review_count 个是复习词，其余才是今天的新词
  const newWordIds = data.word_ids.slice(data.review_count);
  if (newWordIds.length === 0) return null;

  // vocab 已按 batch 升序、id 升序，这里的位置即该词在单元内的序号
  const positionById = new Map<number, { batch: number; position: number }>();
  const counters = new Map<number, number>();
  for (const word of vocab) {
    const position = counters.get(word.batch) ?? 0;
    positionById.set(word.id, { batch: word.batch, position });
    counters.set(word.batch, position + 1);
  }

  // 取最小 batch，再取该 batch 内 id 最小的新词，落到对应站（与取词顺序一致）
  let chosen: { batch: number; position: number } | null = null;
  for (const wordId of newWordIds) {
    const at = positionById.get(wordId);
    if (at === undefined) continue;
    if (
      chosen === null ||
      at.batch < chosen.batch ||
      (at.batch === chosen.batch && at.position < chosen.position)
    ) {
      chosen = at;
    }
  }

  if (chosen === null) return null;

  return {
    batch: chosen.batch,
    station: Math.floor(chosen.position / STATION_SIZE) + 1,
    newCount: newWordIds.length,
  };
}
