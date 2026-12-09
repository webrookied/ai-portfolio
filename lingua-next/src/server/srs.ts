/**
 * SRS / 出题引擎（唯一实现）。
 * 旧版在 supa.js:187 与 views.js:64 各有一份逐字相同的 questionKey，
 * 且 key = type + '::' + prompt，把「题目身份」绑到了题干文案上——
 * 改一个词的释义就等于丢掉该题已答记录。这里改为绑定 (wordId, type)，
 * 并且全站只允许从本文件出题、只允许从本文件算 key。
 */
import type { QuestionType, VocabRow } from "@/lib/database.types";
import type { QuizQuestion } from "@/lib/daily.types";

export const QUESTION_TYPES = ["choice", "reverse", "usage"] as const;

export const REVIEW_LIMIT = 3;
export const FRESH_LIMIT = 5;

/** 选项不足 4 个时的兜底池（与旧版一致，保证题目永远凑得出 4 个选项） */
const PAD_WORDS = [
  "ignore",
  "borrow",
  "prevent",
  "suggest",
  "reduce",
  "measure",
  "replace",
  "require",
] as const;

const PAD_MEANINGS = [
  "忽视",
  "借入",
  "阻止",
  "建议",
  "减少",
  "测量",
  "取代",
  "需要",
] as const;

/** 题目身份键的单点实现：只认 (wordId, type)，不认文案 */
export function questionKey(wordId: number, type: QuestionType): string {
  return `${wordId}:${type}`;
}

function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** FNV-1a，与旧版 supa.js:191 保持同一散列，使刷新后题序不变 */
function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** 确定性洗牌（LCG），同一 seed 必得同一结果 */
function seededShuffle<T>(list: readonly T[], seed: string): T[] {
  const arr = [...list];
  let state = hashString(seed);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    const tmp = arr[i] as T;
    arr[i] = arr[j] as T;
    arr[j] = tmp;
  }
  return arr;
}

/**
 * 例句能否用于挖空：必须作为**独立单词**出现。
 * 旧版用 indexOf 子串匹配，`measure` 会命中 `measures` 甚至 `unmeasurable`。
 */
function findBlankMatch(example: string, word: string): RegExpMatchArray | null {
  return example.match(new RegExp(`\\b${escapeRegExp(word)}\\b`, "i"));
}

function buildOptions(
  answer: string,
  pool: readonly string[],
  pads: readonly string[],
  seed: string,
): string[] {
  const options: string[] = [answer];
  const candidates = seededShuffle(
    pool.filter((item) => item !== "" && item !== answer),
    `${seed}::pool`,
  );

  for (const candidate of candidates) {
    if (options.length >= 4) break;
    if (!options.includes(candidate)) options.push(candidate);
  }
  for (const pad of pads) {
    if (options.length >= 4) break;
    if (!options.includes(pad)) options.push(pad);
  }

  return seededShuffle(options, `${seed}::opts`);
}

/** 按当天单词生成一组可复现的题目 */
export function buildQuiz(words: readonly VocabRow[]): QuizQuestion[] {
  const meanings: string[] = [];
  const wordPool: string[] = [];

  for (const item of words) {
    if (item.meaning !== "" && !meanings.includes(item.meaning)) {
      meanings.push(item.meaning);
    }
    if (!wordPool.includes(item.word)) wordPool.push(item.word);
  }

  return words.map((item, index) => {
    let type: QuestionType = QUESTION_TYPES[index % QUESTION_TYPES.length] as QuestionType;
    const blankMatch =
      item.example !== null && item.example !== ""
        ? findBlankMatch(item.example, item.word)
        : null;

    if (type === "usage" && blankMatch === null) {
      type = "choice";
    }

    const meaning = item.meaning;
    const seed = `${item.id}:${type}`;
    const examplePart =
      item.example !== null && item.example !== "" ? `例句：${item.example}` : "";

    if (type === "choice") {
      return {
        key: questionKey(item.id, type),
        type,
        wordId: item.id,
        word: item.word,
        prompt: `${item.word} 的意思是？`,
        options: buildOptions(meaning, meanings, PAD_MEANINGS, seed),
        answer: meaning,
        explain:
          `${item.word}${item.pos !== null ? ` ${item.pos}` : ""} 表示“${meaning}”。` +
          examplePart,
      };
    }

    if (type === "reverse") {
      return {
        key: questionKey(item.id, type),
        type,
        wordId: item.id,
        word: item.word,
        prompt: `“${meaning}”对应的英文单词是？`,
        options: buildOptions(item.word, wordPool, PAD_WORDS, seed),
        answer: item.word,
        explain:
          `${item.pos !== null ? `${item.pos} ` : ""}${item.word} 表示“${meaning}”。` +
          examplePart,
      };
    }

    // usage：把例句里的目标词挖成 ____（此处 blankMatch 必不为 null，
    // 否则会已在上面被降级为 choice）
    const blankRegExp = new RegExp(`\\b${escapeRegExp(item.word)}\\b`, "i");
    const example = item.example ?? "";
    return {
      key: questionKey(item.id, type),
      type,
      wordId: item.id,
      word: item.word,
      prompt: example.replace(blankRegExp, "____"),
      options: buildOptions(item.word, wordPool, PAD_WORDS, seed),
      answer: item.word,
      explain: `原句：${example}（${item.word}：${meaning}）`,
    };
  });
}
