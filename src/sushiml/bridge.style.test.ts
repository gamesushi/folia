import { describe, it, expect } from 'vitest';
import { SushiMLStoryManager } from './bridge';
import { parseYamlStyle } from './styleParser';
import type { SushiStyle } from './types';

const SRC = `## s
---
mood: tense
---
你是[[侦探]]。{pause: 500}
第二句没有标记。
`;

const STYLE: SushiStyle = parseYamlStyle(`
words:
  侦探: { color: "#ff0000" }
moods:
  tense: { typewriter: 40ms }
`);

describe('Phase 5 样式被渲染层实际消费', () => {
  it('未注入样式时：标记词无外部颜色，句指令不含 typewriter', () => {
    const mgr = new SushiMLStoryManager(SRC);
    mgr.advance();
    const data = mgr.getCurrentRenderData()!;
    const marked = data.charMeta.find((c) => c.isMarked);
    expect(marked?.wordColor).toBeUndefined();
    expect(data.sentenceDirectives[0].typewriter).toBeUndefined();
    expect(data.sentenceDirectives[1].typewriter).toBeUndefined();
  });

  it('注入样式后：词级颜色生效', () => {
    const mgr = new SushiMLStoryManager(SRC);
    mgr.setStyle(STYLE);
    mgr.advance();
    const data = mgr.getCurrentRenderData()!;
    const marked = data.charMeta.find((c) => c.isMarked);
    expect(marked?.wordColor).toBe('#ff0000');
  });

  it('注入样式后：mood/global typewriter 合并进句指令（不覆盖已有 pause）', () => {
    const mgr = new SushiMLStoryManager(SRC);
    mgr.setStyle(STYLE);
    mgr.advance();
    const data = mgr.getCurrentRenderData()!;
    // 第一句原本有 pause:500，新增 typewriter:40ms，pause 保留
    expect(data.sentenceDirectives[0].typewriter).toBe('40ms');
    expect(data.sentenceDirectives[0].pause).toBe('500');
    // 第二句无条件指令，被 mood 注入 typewriter:40ms
    expect(data.sentenceDirectives[1].typewriter).toBe('40ms');
  });

  it('内联指令优先级高于外部样式表', () => {
    const src = `---
mood: default
---
## s
[[凶手]]{color:#00ff00}现身。`;
    const style = parseYamlStyle(`words:\n  凶手: { color: "#ff0000" }`);
    const mgr = new SushiMLStoryManager(src);
    mgr.setStyle(style);
    mgr.advance();
    const data = mgr.getCurrentRenderData()!;
    const marked = data.charMeta.find((c) => c.isMarked);
    // 内联 #00ff00 应覆盖外部 #ff0000
    expect(marked?.wordColor).toBe('#00ff00');
  });

  it('setStyle 跨热重载持久保留（编辑源码不丢样式）', () => {
    const mgr = new SushiMLStoryManager(SRC);
    mgr.setStyle(STYLE);
    mgr.advance();
    // 热重载（编辑源码）后样式仍应生效
    mgr.reload(SRC.replace('你是', '我们是'));
    mgr.advance();
    const data = mgr.getCurrentRenderData()!;
    expect(data.charMeta.find((c) => c.isMarked)?.wordColor).toBe('#ff0000');
  });
});
