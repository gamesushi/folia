/**
 * 块 ID：由块类型与规范化纯文本派生。
 *
 * 相比序号：插入、删除、移动其他段落不会使书签失效。
 * 相比「整段哈希 + 无恢复」：段落自身被修改后，由 ReadingAnchor 的 quote / blockIndex 恢复。
 * 注音、知识引用与特效不参与计算，给旧文本补标注不会让读者丢失位置。
 */
export function createBlockIdFactory(): (kind: string, text: string) => string {
  const used = new Map<string, number>();
  return (kind, text) => {
    const base = `b${hash(`${kind}\n${text.replace(/\s+/g, ' ').trim()}`)}`;
    const count = (used.get(base) ?? 0) + 1;
    used.set(base, count);
    return count === 1 ? base : `${base}-${count}`;
  };
}

/** cyrb53：53 位非加密哈希，对单章规模足够 */
function hash(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36).padStart(11, '0');
}
