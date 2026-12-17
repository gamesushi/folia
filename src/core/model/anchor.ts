import type { Book } from './book';
import { flowText } from './text';

/**
 * 阅读位置锚点。
 *
 * offset 单位：块的规范纯文本（见 text.ts）中的 UTF-16 码元下标，与 DOM Range 一致，
 * 且总是落在码点边界上。
 *
 * blockId 由块的纯文本派生，因此增删其他段落、添加注音或知识引用都不会使它失效；
 * 只有该段文字本身被改动时才会变化，此时依次用 quote、blockIndex 恢复。
 */
export interface ReadingAnchor {
  bookId: string;
  chapterId: string;
  blockId: string;
  offset: number;
  /** offset 起的一小段原文，用于段落被编辑后的重新定位 */
  quote: string;
  /** 块在章内的序号，最后的兜底 */
  blockIndex: number;
}

export type AnchorMatch = 'exact' | 'quote' | 'index' | 'chapter';

export interface ResolvedAnchor {
  chapterIndex: number;
  blockIndex: number;
  offset: number;
  match: AnchorMatch;
}

const QUOTE_LENGTH = 24;
const MIN_QUOTE_LENGTH = 4;

export function createAnchor(
  book: Book,
  chapterIndex: number,
  blockIndex: number,
  offset: number
): ReadingAnchor {
  const chapter = book.chapters[chapterIndex];
  const block = chapter.blocks[blockIndex];
  const text = flowText(block);
  const safe = snapToCodePoint(text, offset);
  return {
    bookId: book.id,
    chapterId: chapter.id,
    blockId: block.id,
    offset: safe,
    quote: text.slice(safe, snapToCodePoint(text, safe + QUOTE_LENGTH)),
    blockIndex,
  };
}

/** 把持久化的锚点解析到当前版本的书上；章节已不存在时返回 null。 */
export function resolveAnchor(book: Book, anchor: ReadingAnchor): ResolvedAnchor | null {
  if (anchor.bookId !== book.id) return null;
  const chapterIndex = book.chapters.findIndex((c) => c.id === anchor.chapterId);
  if (chapterIndex < 0) return null;
  const { blocks } = book.chapters[chapterIndex];

  const exact = blocks.findIndex((b) => b.id === anchor.blockId);
  if (exact >= 0) {
    const text = flowText(blocks[exact]);
    return {
      chapterIndex,
      blockIndex: exact,
      offset: snapToCodePoint(text, anchor.offset),
      match: 'exact',
    };
  }

  if (anchor.quote.length >= MIN_QUOTE_LENGTH) {
    // 同一句话可能出现多次：取离原序号最近的一处
    let best: ResolvedAnchor | null = null;
    blocks.forEach((block, blockIndex) => {
      const offset = flowText(block).indexOf(anchor.quote);
      if (offset < 0) return;
      const closer =
        !best ||
        Math.abs(blockIndex - anchor.blockIndex) < Math.abs(best.blockIndex - anchor.blockIndex);
      if (closer) best = { chapterIndex, blockIndex, offset, match: 'quote' };
    });
    if (best) return best;
  }

  if (anchor.blockIndex >= 0 && anchor.blockIndex < blocks.length) {
    return { chapterIndex, blockIndex: anchor.blockIndex, offset: 0, match: 'index' };
  }
  return { chapterIndex, blockIndex: 0, offset: 0, match: 'chapter' };
}

/** 按正文字数折算的全书进度，0–1。仅用于显示，不用于定位。 */
export function createProgressMeter(
  book: Book
): (chapterIndex: number, blockIndex: number, offset: number) => number {
  const starts: number[][] = [];
  let total = 0;
  for (const chapter of book.chapters) {
    starts.push(
      chapter.blocks.map((block) => {
        const start = total;
        total += flowText(block).length;
        return start;
      })
    );
  }
  return (chapterIndex, blockIndex, offset) =>
    total === 0 ? 0 : Math.min(1, (starts[chapterIndex][blockIndex] + offset) / total);
}

/** 校验来自存储的未知数据 */
export function parseAnchor(value: unknown): ReadingAnchor | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  if (
    typeof v.bookId !== 'string' ||
    typeof v.chapterId !== 'string' ||
    typeof v.blockId !== 'string' ||
    typeof v.offset !== 'number' ||
    !Number.isFinite(v.offset)
  ) {
    return null;
  }
  return {
    bookId: v.bookId,
    chapterId: v.chapterId,
    blockId: v.blockId,
    offset: Math.max(0, Math.floor(v.offset)),
    quote: typeof v.quote === 'string' ? v.quote : '',
    blockIndex: typeof v.blockIndex === 'number' && Number.isInteger(v.blockIndex) ? v.blockIndex : 0,
  };
}

/** 夹到合法范围，并避免落在代理对中间 */
export function snapToCodePoint(text: string, offset: number): number {
  const clamped = Math.max(0, Math.min(text.length, Math.floor(offset)));
  const code = text.charCodeAt(clamped);
  const insidePair = clamped > 0 && code >= 0xdc00 && code <= 0xdfff;
  return insidePair ? clamped - 1 : clamped;
}
