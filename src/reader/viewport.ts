/**
 * 视口与阅读位置之间的换算。
 *
 * 阅读线：工具栏下方的一条固定水平线，线上（或线下最近）的那个字就是“当前位置”。
 */
import { offsetAtLine, rectAtOffset } from './textPosition';

export interface ViewPosition {
  chapterIndex: number;
  blockIndex: number;
  offset: number;
  /** 该字顶边到阅读线的像素距离；用于重新排版时让画面保持不动 */
  delta: number;
}

interface FlatBlock {
  chapterIndex: number;
  blockIndex: number;
  element: HTMLElement;
}

const READING_LINE = 72;

export class ReadingViewport {
  private flat: FlatBlock[] = [];
  /** 程序滚动后的目标位置。用户真正滚动之前一直以它为准，避免反复换算造成漂移。 */
  private held: { position: ViewPosition | null; scrollY: number } | null = null;

  setBlocks(blocks: HTMLElement[][]): void {
    this.held = null;
    this.flat = blocks.flatMap((elements, chapterIndex) =>
      elements.map((element, blockIndex) => ({ chapterIndex, blockIndex, element }))
    );
  }

  /** 当前阅读位置；仍停留在封面时返回 null */
  capture(): ViewPosition | null {
    if (this.held && Math.abs(window.scrollY - this.held.scrollY) < 2) return this.held.position;
    this.held = null;

    if (this.flat.length === 0 || this.flat[0].element.getBoundingClientRect().top > READING_LINE) {
      return null;
    }
    let low = 0;
    let high = this.flat.length - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (this.flat[middle].element.getBoundingClientRect().bottom > READING_LINE) high = middle;
      else low = middle + 1;
    }
    // 阅读线可能落在段末的行间空白里：该段文字已全部读过，位置应算作下一段开头
    let block = this.flat[low];
    let offset = offsetAtLine(block.element, READING_LINE);
    let rect = rectAtOffset(block.element, offset);
    if (rect.bottom <= READING_LINE && low + 1 < this.flat.length) {
      block = this.flat[low + 1];
      offset = 0;
      rect = rectAtOffset(block.element, 0);
    }
    const { chapterIndex, blockIndex } = block;
    return { chapterIndex, blockIndex, offset, delta: rect.top - READING_LINE };
  }

  /** 立即滚动到指定位置；null 表示回到封面 */
  show(position: ViewPosition | null): void {
    if (position) {
      const { element } = this.flat.find(
        (b) => b.chapterIndex === position.chapterIndex && b.blockIndex === position.blockIndex
      )!;
      const top = rectAtOffset(element, position.offset).top;
      window.scrollTo({ top: window.scrollY + top - READING_LINE - position.delta, behavior: 'instant' });
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    this.held = { position, scrollY: window.scrollY };
  }

  /** 执行会改变排版的操作，并让正在读的那一行留在原处 */
  keepPosition(change: () => void): void {
    const position = this.capture();
    change();
    this.show(position);
  }

  atEnd(): boolean {
    return window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  }
}
