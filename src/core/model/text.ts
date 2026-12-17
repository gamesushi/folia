import type { ContentNode, FlowNode } from './book';

/**
 * 规范纯文本。
 *
 * 必须与阅读器 DOM 中「去掉注音与 data-nontext 节点」后的文字逐字相同——
 * ReadingAnchor.offset 依赖这一不变量（由单元测试与浏览器测试共同校验）。
 * 因此换行、图片替代文字等没有对应 DOM 文本节点的内容一律记为空串。
 */
export function inlineText(nodes: readonly ContentNode[]): string {
  let out = '';
  for (const node of nodes) {
    switch (node.type) {
      case 'text':
      case 'code':
        out += node.value;
        break;
      case 'break':
      case 'image':
        break;
      default:
        out += inlineText(node.children);
    }
  }
  return out;
}

export function flowText(node: FlowNode): string {
  switch (node.type) {
    case 'heading':
    case 'paragraph':
      return inlineText(node.children);
    case 'quote':
      return node.children.map(flowText).join('');
    case 'list':
      return node.items.map((item) => item.map(flowText).join('')).join('');
    case 'codeBlock':
      return node.value;
    case 'figure':
    case 'divider':
      return '';
  }
}
