/**
 * 规范文本偏移 ↔ DOM 位置。
 * 只读取布局，不修改文档，也不依赖命中测试（工具栏遮挡不影响结果）。
 */

/** 按文档顺序列出块内的正文文本节点，跳过注音与非正文文字 */
export function textNodesOf(block: Element): Text[] {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, (node) => {
    if (node instanceof Element) {
      return node.matches('rt, [data-nontext]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
    }
    return NodeFilter.FILTER_ACCEPT;
  });
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  return nodes;
}

/** offset 处字符的矩形；块内没有文字时返回整个块的矩形 */
export function rectAtOffset(block: Element, offset: number): DOMRect {
  return new BlockText(block).rect(offset) ?? block.getBoundingClientRect();
}

/** 块内第一个底边低于 y 的字符下标 */
export function offsetAtLine(block: Element, y: number): number {
  const text = new BlockText(block);
  let low = 0;
  let high = text.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    const rect = text.rect(middle);
    if (rect && rect.bottom > y) high = middle;
    else low = middle + 1;
  }
  return Math.min(low, Math.max(0, text.length - 1));
}

class BlockText {
  readonly length: number;
  private readonly nodes: Text[];
  private readonly starts: number[] = [];
  private readonly range = document.createRange();

  constructor(block: Element) {
    this.nodes = textNodesOf(block);
    let total = 0;
    for (const node of this.nodes) {
      this.starts.push(total);
      total += node.data.length;
    }
    this.length = total;
  }

  /** 折叠的空白没有矩形，此时取其后第一个可见字符 */
  rect(offset: number): DOMRect | null {
    for (let at = Math.max(0, offset); at < this.length; at++) {
      let index = this.starts.length - 1;
      while (this.starts[index] > at) index--;
      const node = this.nodes[index];
      const local = at - this.starts[index];
      this.range.setStart(node, local);
      this.range.setEnd(node, local + 1);
      const rect = this.range.getBoundingClientRect();
      if (rect.height > 0) return rect;
    }
    return null;
  }
}
