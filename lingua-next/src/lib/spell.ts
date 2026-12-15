/**
 * spell（看义拼写）的归一化与判分 —— 单点实现。
 *
 * 口径逐字沿用旧版 english-app/assets/js/lesson.js:260-266 的 normalizeWrite，
 * 不新增任何容错（不加编辑距离、不做词形还原、不认同义拼写）：
 *   小写化 → 弯引号转直引号 → 标点转空格 → 折叠空白 → 去首尾空白
 *
 * 接受：大小写差异、首尾空格、连续空格、弯/直引号、句末标点。
 * 不接受：少/多一个字母、词形变化（affect ≠ affected）。
 *
 * 只允许从这里判分：UI 与任何后续调用方共用，禁止在组件里再写一份。
 */
const SMART_QUOTES = /[’‘]/g;
const PUNCTUATION = /[.,!?;:"“”…]/g;
const WHITESPACE = /\s+/g;

export function normalizeSpelling(value: string): string {
  return value
    .toLowerCase()
    .replace(SMART_QUOTES, "'")
    .replace(PUNCTUATION, " ")
    .replace(WHITESPACE, " ")
    .trim();
}

/** 判分：归一化后全等 */
export function isSpellingCorrect(input: string, answer: string): boolean {
  return normalizeSpelling(input) === normalizeSpelling(answer);
}

/** 空输入（只有空白）不提交、不判分 */
export function isEmptySpelling(input: string): boolean {
  return input.trim() === "";
}
