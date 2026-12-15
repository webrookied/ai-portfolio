/**
 * SRS / 出题引擎（唯一实现）。
 * 旧版在 supa.js:187 与 views.js:64 各有一份逐字相同的 questionKey，
 * 且 key = type + '::' + prompt，把「题目身份」绑到了题干文案上——
 * 改一个词的释义就等于丢掉该题已答记录。这里改为绑定 (wordId, type)，
 * 并且全站只允许从本文件出题、只允许从本文件算 key。
 */
import type { QuestionType, VocabRow } from "@/lib/database.types";
import type { QuizQuestion } from "@/lib/daily.types";

/**
 * 题型轮转表（V4：3 → 4，spell 追加在末尾，已有三类相对次序不变）。
 * 轮转只按位置：QUESTION_TYPES[index % N]。
 */
export const QUESTION_TYPES = ["choice", "reverse", "usage", "spell"] as const;

export const REVIEW_LIMIT = 3;
export const FRESH_LIMIT = 5;

/** spell 输入框的长度余量：maxLength = 字母数 + 10 */
const SPELL_INPUT_SLACK = 10;

/**
 * 当天已答题型锁：wordId → 库中已记录的题型。
 * 兼容规则（V4 §1.5）：题型由位置现算，一旦 N 从 3 变 4，同一个词在发版前后
 * 会算出不同题型；若已答过的词改了题型，key 随之变化 → 该词当天冒出第二题、
 * 被再答一次，而 record_attempt 只按 (word, date, type) 去重，于是同一天两次
 * 推进 SRS。因此「当天有记录的词」必须锁定为库里那个题型。
 */
export type LockedQuestionTypes = ReadonlyMap<number, QuestionType>;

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

/** 字母数（去掉连字符/空格等非字母字符），用于 spell 的提示行与输入框长度 */
function letterCount(word: string): number {
  return word.replace(/[^A-Za-z]/g, "").length;
}

/**
 * 按当天单词生成一组可复现的题目。
 * lockedTypes：当天已有答题记录的词 → 已记录题型（兼容规则，见 LockedQuestionTypes）。
 */
export function buildQuiz(
  words: readonly VocabRow[],
  lockedTypes?: LockedQuestionTypes,
): QuizQuestion[] {
  const meanings: string[] = [];
  const wordPool: string[] = [];

  for (const item of words) {
    if (item.meaning !== "" && !meanings.includes(item.meaning)) {
      meanings.push(item.meaning);
    }
    if (!wordPool.includes(item.word)) wordPool.push(item.word);
  }

  return words.map((item, index) => {
    const locked = lockedTypes?.get(item.id);
    let type: QuestionType =
      locked ?? (QUESTION_TYPES[index % QUESTION_TYPES.length] as QuestionType);

    const blankMatch =
      item.example !== null && item.example !== ""
        ? findBlankMatch(item.example, item.word)
        : null;

    // usage 降级只对「本次按位置新分配」的题生效。已锁定的题型代表当天已经答过，
    // 此时改题型会让题目 key 变化 → 同词出现第二题、重复推进 SRS（V4 §1.5）。
    if (locked === undefined && type === "usage" && blankMatch === null) {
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
        mode: "options",
        hint: null,
        maxLength: null,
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
        mode: "options",
        hint: null,
        maxLength: null,
        options: buildOptions(item.word, wordPool, PAD_WORDS, seed),
        answer: item.word,
        explain:
          `${item.pos !== null ? `${item.pos} ` : ""}${item.word} 表示“${meaning}”。` +
          examplePart,
      };
    }

    if (type === "spell") {
      // 题面只有中文释义 + 提示行；不出现 word / example / ipa（需求 §1.4.2）
      const letters = letterCount(item.word);
      return {
        key: questionKey(item.id, type),
        type,
        wordId: item.id,
        word: item.word,
        prompt: `“${meaning}”的英文拼写是？`,
        mode: "text",
        hint:
          item.pos !== null && item.pos !== ""
            ? `${item.pos} · ${letters} 个字母`
            : `${letters} 个字母`,
        maxLength: letters + SPELL_INPUT_SLACK,
        options: [],
        answer: item.word,
        explain:
          `${item.pos !== null ? `${item.pos} ` : ""}${item.word} 表示“${meaning}”。` +
          examplePart,
      };
    }

    // usage：把例句里的目标词挖成 ____（此处 blankMatch 必不为 null，
    // 否则会已在上面被降级为 choice，或该词已被锁定为 usage）
    const blankRegExp = new RegExp(`\\b${escapeRegExp(item.word)}\\b`, "i");
    const example = item.example ?? "";
    return {
      key: questionKey(item.id, type),
      type,
      wordId: item.id,
      word: item.word,
      prompt: example.replace(blankRegExp, "____"),
      mode: "options",
      hint: null,
      maxLength: null,
      options: buildOptions(item.word, wordPool, PAD_WORDS, seed),
      answer: item.word,
      explain: `原句：${example}（${item.word}：${meaning}）`,
    };
  });
}
