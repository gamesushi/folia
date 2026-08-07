import { describe, it, expect } from 'vitest';
import { parseSushiML } from './parser';
import {
  exportContentLayer,
  toSSML,
  toTerminalScript,
  toPlainText,
  toJSON,
  exportSSML,
  type ContentScript,
} from './export';

const SRC = `## start
---
mood: tense
---
你好，[[侦探]]{color:#f00}。这是第一句。{pause: 800}
第二句没有标记。
+ 选项A -> a
+ 选项B -> b
## a
@if { x > 1 }
> 条件成立的分支内容。
@else
> 否则分支内容。
-> end
## b
普通结局。
-> END
## end
终章。
`;

function firstScene(script: ContentScript) {
  return script.scenes[0];
}

describe('exportContentLayer — 零渲染内容层', () => {
  it('不触碰 DOM，纯函数导出所有场景', () => {
    const doc = parseSushiML(SRC);
    const script = exportContentLayer(doc);
    expect(script.scenes.map((s) => s.id)).toEqual(['start', 'a', 'b', 'end']);
  });

  it('句子被扁平化为 line 段，并携带标记词区间', () => {
    const doc = parseSushiML(SRC);
    const scene = firstScene(exportContentLayer(doc));
    const line = scene.segments.find((s) => s.type === 'line') as Extract<
      (typeof scene.segments)[number],
      { type: 'line' }
    >;
    expect(line.text).toContain('你好，侦探。');
    expect(line.marks).toHaveLength(1);
    expect(line.marks[0]).toMatchObject({ text: '侦探', start: 3, end: 5 });
  });

  it('选项被导出为 choices 段并保留跳转目标', () => {
    const doc = parseSushiML(SRC);
    const scene = firstScene(exportContentLayer(doc));
    const choices = scene.segments.find((s) => s.type === 'choices') as Extract<
      (typeof scene.segments)[number],
      { type: 'choices' }
    >;
    expect(choices.choices.map((c) => c.text)).toEqual(['选项A', '选项B']);
    expect(choices.choices[0].target).toBe('a');
  });

  it('@if 分支被递归内联为 branch 段（含条件与 else）', () => {
    const doc = parseSushiML(SRC);
    const sceneA = exportContentLayer(doc).scenes.find((s) => s.id === 'a')!;
    const branches = sceneA.segments.filter((s) => s.type === 'branch') as Array<
      Extract<(typeof sceneA.segments)[number], { type: 'branch' }>
    >;
    expect(branches).toHaveLength(2);
    expect(branches[0].condition).toBe('x > 1');
    expect(branches[1].condition).toBeNull();
    const ifText = (branches[0].body[0] as { type: 'line'; text: string }).text;
    expect(ifText).toContain('条件成立');
  });

  it('变体 token 在缺省 resolver 下取首项', () => {
    const doc = parseSushiML('## s\n{seq:甲|乙|丙}是答案。');
    const script = exportContentLayer(doc);
    const line = (script.scenes[0].segments[0] as { type: 'line'; text: string }).text;
    expect(line).toBe('甲是答案。');
  });

  it('可用 resolver 求值插值', () => {
    const doc = parseSushiML('## s\n你是{role}。');
    const script = exportContentLayer(doc, {
      resolver: (t) => (t.type === 'expr' ? '侦探' : ''),
    });
    const line = (script.scenes[0].segments[0] as { type: 'line'; text: string }).text;
    expect(line).toBe('你是侦探。');
  });
});

describe('toSSML — TTS 消费', () => {
  it('生成合法 SSML 根节点', () => {
    const doc = parseSushiML(SRC);
    const ssml = exportSSML(doc, { title: '测试剧' });
    expect(ssml.startsWith('<speak version="1.1"')).toBe(true);
    expect(ssml.trimEnd().endsWith('</speak>')).toBe(true);
    expect(ssml).toContain('<!-- 测试剧 -->');
  });

  it('标记词 → <emphasis>，停顿 → <break>', () => {
    const doc = parseSushiML(SRC);
    const ssml = toSSML(exportContentLayer(doc));
    expect(ssml).toContain('<emphasis level="strong">侦探</emphasis>');
    expect(ssml).toContain('<break time="800ms"/>');
  });

  it('mood 映射为 <prosody>（tense 加速）', () => {
    const doc = parseSushiML(SRC);
    const ssml = toSSML(exportContentLayer(doc));
    expect(ssml).toContain('<prosody rate="1.15" pitch="+5%">');
  });

  it('选项 / 跳转 以注释形式存在（TTS 安全）', () => {
    const doc = parseSushiML(SRC);
    const ssml = toSSML(exportContentLayer(doc));
    expect(ssml).toContain('<!-- 选项:');
    expect(ssml).toContain('<!-- 跳转: end -->');
  });

  it('转义 XML 特殊字符', () => {
    const doc = parseSushiML('## s\n5 < 3 & 4 > 2。');
    const ssml = toSSML(exportContentLayer(doc));
    expect(ssml).toContain('5 &lt; 3 &amp; 4 &gt; 2。');
  });
});

describe('toTerminalScript — 终端消费', () => {
  it('场景标题 + 标记词加粗 + 分支标注', () => {
    const doc = parseSushiML(SRC);
    const out = toTerminalScript(exportContentLayer(doc), { title: '测试剧' });
    expect(out).toContain('# 测试剧');
    expect(out).toContain('=== 场景 start · mood:tense ===');
    expect(out).toContain('**侦探**');
    expect(out).toContain('◇ 若 x > 1:');
    expect(out).toContain('◇ 否则:');
    expect(out).toContain('▸ 选项: 选项A → a');
  });

  it('支持 ANSI 加粗', () => {
    const doc = parseSushiML(SRC);
    const out = toTerminalScript(exportContentLayer(doc), { markStyle: 'ansi' });
    expect(out).toContain('\x1b[1m侦探\x1b[0m');
  });
});

describe('toPlainText / toJSON', () => {
  it('toPlainText 扁平化并包含分支体', () => {
    const doc = parseSushiML(SRC);
    const text = toPlainText(exportContentLayer(doc));
    expect(text).toContain('【start】');
    expect(text).toContain('条件成立的分支内容。');
    expect(text).toContain('否则分支内容。');
  });

  it('toJSON 可往返解析', () => {
    const doc = parseSushiML(SRC);
    const json = toJSON(exportContentLayer(doc));
    const parsed = JSON.parse(json);
    expect(parsed.scenes).toHaveLength(4);
  });
});
