import type { ContentNode, TextNode } from '../core/model/book';

/**
 * Markdown 源文件里的软换行在浏览器中会变成空格，
 * 对不使用词间空格的中文、日文来说是多余的缝隙。
 * 这里在两侧都是中日文字（或全角标点）时删去换行，否则归一为一个空格。
 */
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u3000-\u303f\uff00-\uffef]/u;
/** 中西文共用码位的标点：只有另一侧是中日文字时才按全角处理 */
const SHARED_PUNCTUATION = /[‘’“”…—·]/;

export function normalizeSoftBreaks(nodes: ContentNode[]): void {
  const leaves: TextNode[] = [];
  collectText(nodes, leaves);
  const full = leaves.map((leaf) => leaf.value).join('');
  if (!full.includes('\n')) return;

  let start = 0;
  for (const leaf of leaves) {
    const leafStart = start;
    start += leaf.value.length;
    leaf.value = leaf.value.replace(/[ \t]*\n[ \t]*/g, (match, at: number) => {
      const before = lastCodePoint(full.slice(0, leafStart + at).trimEnd());
      const after = firstCodePoint(full.slice(leafStart + at + match.length).trimStart());
      return joinsWithoutSpace(before, after) ? '' : ' ';
    });
  }
}

function joinsWithoutSpace(before: string, after: string): boolean {
  const beforeCjk = CJK.test(before);
  const afterCjk = CJK.test(after);
  return (
    (beforeCjk && afterCjk) ||
    (beforeCjk && SHARED_PUNCTUATION.test(after)) ||
    (afterCjk && SHARED_PUNCTUATION.test(before))
  );
}

function collectText(nodes: readonly ContentNode[], out: TextNode[]): void {
  for (const node of nodes) {
    if (node.type === 'text') out.push(node);
    else if ('children' in node) collectText(node.children, out);
  }
}

const firstCodePoint = (text: string): string => Array.from(text.slice(0, 2))[0] ?? '';
const lastCodePoint = (text: string): string => Array.from(text.slice(-2)).pop() ?? '';
