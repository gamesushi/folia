import { describe, expect, it } from 'vitest';
import { compileBook } from '../../src/compiler/compileBook';
import {
  createAnchor,
  createProgressMeter,
  parseAnchor,
  resolveAnchor,
  snapToCodePoint,
} from '../../src/core/model/anchor';
import type { Book } from '../../src/core/model/book';
import { singleChapter } from './memory-source';

const book = (body: string): Book => compileBook(singleChapter(`# 章\n\n${body}`)).book!;
const LONG = '她站定，把两只手拢在冰凉的灯罩上，没有去想旧塔，也没有去想那根树枝。';

describe('阅读锚点', () => {
  const original = book(`第一段。\n\n${LONG}\n\n第三段。`);
  const anchor = createAnchor(original, 0, 2, 5);

  it('同一版本内精确还原', () => {
    expect(resolveAnchor(original, anchor)).toEqual({
      chapterIndex: 0, blockIndex: 2, offset: 5, match: 'exact',
    });
  });

  it('前面插入段落后仍指向同一段', () => {
    const edited = book(`新增。\n\n再增。\n\n第一段。\n\n${LONG}\n\n第三段。`);
    expect(resolveAnchor(edited, anchor)).toMatchObject({ blockIndex: 4, offset: 5, match: 'exact' });
  });

  it('所在段落被修改后用原文片段恢复', () => {
    const edited = book(`第一段。\n\n后来，${LONG}\n\n第三段。`);
    expect(resolveAnchor(edited, anchor)).toMatchObject({ blockIndex: 2, offset: 8, match: 'quote' });
  });

  it('原文片段也消失时退回到同序号的段落，再退回章首', () => {
    expect(resolveAnchor(book('第一段。\n\n完全不同。'), anchor)).toMatchObject({ blockIndex: 2, match: 'index' });
    expect(resolveAnchor(book(''), anchor)).toMatchObject({ blockIndex: 0, match: 'chapter' });
  });

  it('其他书或已删除的章节返回 null', () => {
    expect(resolveAnchor(original, { ...anchor, bookId: 'other' })).toBeNull();
    expect(resolveAnchor(original, { ...anchor, chapterId: 'gone' })).toBeNull();
  });

  it('offset 以 UTF-16 码元计，且不落在代理对中间', () => {
    expect(snapToCodePoint('a𠮷b', 2)).toBe(1);
    expect(snapToCodePoint('a𠮷b', 3)).toBe(3);
    expect(snapToCodePoint('abc', 99)).toBe(3);
    expect(snapToCodePoint('abc', -1)).toBe(0);
  });

  it('拒绝结构错误的存储数据', () => {
    expect(parseAnchor(null)).toBeNull();
    expect(parseAnchor({ bookId: 'b' })).toBeNull();
    expect(parseAnchor({ ...anchor, offset: Number.NaN })).toBeNull();
    expect(parseAnchor(JSON.parse(JSON.stringify(anchor)))).toEqual(anchor);
  });

  it('进度随位置单调增加，范围 0–1', () => {
    const progress = createProgressMeter(original);
    const values = [progress(0, 0, 0), progress(0, 1, 0), progress(0, 2, 5), progress(0, 3, 4)];
    expect(values[0]).toBe(0);
    expect(values[3]).toBe(1);
    expect([...values].sort((a, b) => a - b)).toEqual(values);
  });
});
