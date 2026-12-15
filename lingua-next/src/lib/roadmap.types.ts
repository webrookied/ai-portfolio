/**
 * 路线页的视图契约（纯只读，服务端组件直接渲染，无客户端状态）。
 *
 * 分组规则：单元 = vocab.batch，站 = 单元内按 id 升序每 10 词一站。
 * `vocab.batch` 只有编号没有名称，因此标题由编号生成，不引入自定义文案。
 */

export type StationStatus = "done" | "doing" | "todo";

export interface RoadmapStation {
  /** 站号，1 起 */
  index: number;
  wordCount: number;
  masteredCount: number;
  status: StationStatus;
  /** 该站前 3 个词，用于一行预览 */
  preview: string[];
}

export interface RoadmapUnit {
  batch: number;
  /** 「第 N 单元」 */
  title: string;
  wordCount: number;
  masteredCount: number;
  status: StationStatus;
  stations: RoadmapStation[];
}

export interface RoadmapToday {
  batch: number;
  /** 今日新词落在该单元的第几站 */
  station: number;
  newCount: number;
}

export interface RoadmapSnapshot {
  totalWords: number;
  /** 全库已掌握词数，对应 word_progress.status = 'mastered' */
  masteredTotal: number;
  units: RoadmapUnit[];
  /** 全局升序第一个非「已完成」的站 */
  current: { batch: number; station: number } | null;
  /** 当日 daily_task 为空（或时区未知）时为 null */
  today: RoadmapToday | null;
}
