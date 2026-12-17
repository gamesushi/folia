import type { RubyRun } from '../core/model/book';

const HAN = /\p{Script=Han}/u;

export interface RubySegmentation {
  runs: RubyRun[];
  /** 音节数与汉字数不一致，只能整词标注 */
  mismatched: boolean;
}

/**
 * 把手写注音分配到原文。
 *
 * - 音节数 = 汉字数：逐字对应，标点、拉丁字母等不占音节。
 * - 只有一个音节串：视为整词注音（如日文 `[今日]{ruby="きょう"}`）。
 * - 其他情况：整词标注并报告不一致，交给作者修正；不猜测多音字。
 */
export function segmentRuby(base: string, annotation: string): RubySegmentation {
  const syllables = annotation.split(/\s+/).filter(Boolean);
  const chars = Array.from(base);
  const hanCount = chars.filter((c) => HAN.test(c)).length;

  if (syllables.length !== hanCount) {
    return {
      runs: [{ base, annotation: syllables.join(' ') }],
      mismatched: syllables.length > 1,
    };
  }

  const runs: RubyRun[] = [];
  let next = 0;
  for (const char of chars) {
    if (HAN.test(char)) {
      runs.push({ base: char, annotation: syllables[next++] });
    } else {
      const previous = runs[runs.length - 1];
      if (previous && previous.annotation === null) previous.base += char;
      else runs.push({ base: char, annotation: null });
    }
  }
  return { runs, mismatched: false };
}
