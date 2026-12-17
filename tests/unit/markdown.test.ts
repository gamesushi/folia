import { describe, expect, it } from 'vitest';
import { compileBook } from '../../src/compiler/compileBook';
import type { ContentBlock, ContentNode, EnhancementNode, FlowNode } from '../../src/core/model/book';
import { flowText } from '../../src/core/model/text';
import { singleChapter } from './memory-source';

/** 编译一段正文，返回除章标题外的块、诊断代码 */
function parse(markdown: string): { blocks: ContentBlock[]; codes: string[]; text: string } {
  const { book, diagnostics } = compileBook(singleChapter(`# 章\n\n${markdown}`));
  const blocks = book!.chapters[0].blocks.slice(1);
  return { blocks, codes: diagnostics.map((d) => d.code), text: blocks.map(flowText).join('|') };
}
const inline = (block: FlowNode): ContentNode[] => (block as { children: ContentNode[] }).children;
const enhancements = (markdown: string): EnhancementNode[] =>
  inline(parse(markdown).blocks[0]).filter((n) => n.type === 'enhancement');

describe('Markdown 基础', () => {
  it('转换标题、段落、引用、列表、分隔线与代码块', () => {
    const { blocks } = parse('## 小节\n\n正文\n\n> 引用\n\n1. 一\n2. 二\n\n---\n\n```\n代码\n```');
    expect(blocks.map((b) => b.type)).toEqual([
      'heading', 'paragraph', 'quote', 'list', 'divider', 'codeBlock',
    ]);
  });

  it('中文标点紧邻强调标记时仍能正确加粗', () => {
    const { blocks } = parse('他说**“明火。”**然后走了。');
    expect(inline(blocks[0]).map((n) => n.type)).toEqual(['text', 'strong', 'text']);
  });

  it('中日文之间的软换行不产生空格，西文之间保留空格', () => {
    expect(parse('第一行\n第二行').text).toBe('第一行第二行');
    expect(parse('他说：\n“你好。”').text).toBe('他说：“你好。”');
    expect(parse('one\ntwo').text).toBe('one two');
    expect(parse('中文\nEnglish').text).toBe('中文 English');
    expect(parse('한국어\n문장').text).toBe('한국어 문장');
    expect(parse('前半**强调**\n后半').text).toBe('前半强调后半');
  });

  it('单独成段的图片成为插图，资源缺失时保留替代文字', () => {
    const ok = parse('![描述](../assets/pic.png "说明")').blocks[0];
    expect(ok).toMatchObject({
      type: 'figure',
      image: { src: 'assets/pic.png', alt: '描述', caption: '说明', width: 100, height: 50 },
    });
    const missing = parse('![描述](../assets/none.png)');
    expect(missing.blocks[0]).toMatchObject({ type: 'figure', image: { src: null, alt: '描述' } });
    expect(missing.codes).toContain('missing-asset');
  });
});

describe('增强语法', () => {
  it('解析知识引用、注音、特效与音效', () => {
    expect(enhancements('[甲]{ref="character/a"}')[0].enhancement).toEqual({ entityId: 'character/a' });
    expect(enhancements('[凤凰]{ruby="fèng huáng"}')[0].enhancement.ruby).toEqual([
      { base: '凤', annotation: 'fèng' },
      { base: '凰', annotation: 'huáng' },
    ]);
    expect(enhancements('[燃]{fx="fire" sound="bell" trigger="click"}')[0].enhancement).toEqual({
      cue: { effect: 'fire', soundId: 'bell' },
    });
    expect(enhancements("[甲]{ ref='character/a' ruby='jiǎ' }")[0].enhancement).toEqual({
      entityId: 'character/a',
      ruby: [{ base: '甲', annotation: 'jiǎ' }],
    });
  });

  it('不影响普通链接、参考式链接与图片', () => {
    const { blocks, codes } = parse('[站点](https://example.org) [参考][r]\n\n[r]: https://example.com');
    const links = inline(blocks[0]).filter((n) => n.type === 'link');
    expect(links.map((l) => l.target)).toEqual([
      { kind: 'external', href: 'https://example.org/' },
      { kind: 'external', href: 'https://example.com/' },
    ]);
    expect(codes).toEqual([]);
  });

  it.each([
    ['转义的方括号', '\\[甲]{ref="character/a"}', '[甲]{ref="character/a"}'],
    ['转义的右括号', '[甲\\]{ref="character/a"}', '[甲]{ref="character/a"}'],
    ['行内代码', '`[甲]{ref="character/a"}`', '[甲]{ref="character/a"}'],
    ['中间有空格', '[甲] {ref="character/a"}', '[甲] {ref="character/a"}'],
    ['花括号内不是属性', '[注]{一}', '[注]{一}'],
    ['没有方括号', '{ref="character/a"}', '{ref="character/a"}'],
  ])('%s：按普通文字处理', (_name, source, expected) => {
    expect(parse(source).text).toBe(expected);
    expect(enhancements(source)).toEqual([]);
  });

  it('允许标签内含有强调、成对方括号，属性值内含有花括号与星号', () => {
    const [node] = enhancements('[**甲**[一]]{ref="character/a"}');
    expect(node.children.map((c) => c.type)).toEqual(['strong', 'text']);
    expect(parse('[甲]{note="}*_" ref="character/a"}*后*').text).toBe('甲后');
  });

  it('可以放在强调与链接之内', () => {
    const { blocks, codes } = parse('**[凤凰]{ruby="fèng huáng"}**与[看[凤]{ruby="fèng"}](https://example.org)');
    expect(flowText(blocks[0])).toBe('凤凰与看凤');
    expect(inline(blocks[0]).map((n) => n.type)).toEqual(['strong', 'text', 'link']);
    expect(codes).toEqual([]);
  });

  it.each([
    ['未知实体', '见[乙]{ref="character/none"}。', '见乙。', 'missing-entity'],
    ['未知特效', '[燃]{fx="storm"}', '燃', 'unknown-effect'],
    ['缺失音效', '[响]{sound="none"}', '响', 'missing-sound'],
    ['未知属性', '[燃]{colour="red"}', '燃', 'unknown-attribute'],
    ['缺少引号', '[甲]{ref=character/a}', '甲', 'malformed-enhancement'],
    ['中文引号', '[甲]{ref=“character/a”}', '甲', 'malformed-enhancement'],
    ['重复属性', '[甲]{ref="character/a" ref="character/a"}', '甲', 'malformed-enhancement'],
    ['链接内的引用', '[见[甲]{ref="character/a"}](https://example.org)', '见甲', 'nested-interaction'],
    ['嵌套的可点击增强', '[[甲]{ref="character/a"}燃]{fx="fire"}', '甲燃', 'nested-interaction'],
    ['特效内的链接', '[[站](https://example.org)]{fx="fire"}', '站', 'nested-interaction'],
    ['引用与特效并用', '[甲]{ref="character/a" fx="fire"}', '甲', 'conflicting-enhancement'],
    ['未闭合', '[甲]{ref="character/a"', '[甲]{ref="character/a"', 'unparsed-enhancement'],
    ['不支持的触发方式', '[燃]{fx="fire" trigger="scroll"}', '燃', 'unsupported-trigger'],
    ['注音内含格式', '[**凤**凰]{ruby="fèng huáng"}', '凤凰', 'ruby-nested-markup'],
  ])('%s：保留全部文字并给出诊断', (_name, source, expected, code) => {
    const { text, codes } = parse(source);
    expect(text).toBe(expected);
    expect(codes).toContain(code);
  });

  it('诊断带有准确的文件与行列', () => {
    const { diagnostics } = compileBook(singleChapter('# 章\n\n第一段\n\n见[乙]{ref="x"}。'));
    expect(diagnostics[0]).toMatchObject({ file: 'chapters/1.md', line: 5, column: 2 });
  });
});

describe('注音分配', () => {
  const runs = (source: string) => enhancements(source)[0].enhancement.ruby;

  it('标点不占音节', () => {
    expect(runs('[明火，起]{ruby="míng huǒ qǐ"}')).toEqual([
      { base: '明', annotation: 'míng' },
      { base: '火', annotation: 'huǒ' },
      { base: '，', annotation: null },
      { base: '起', annotation: 'qǐ' },
    ]);
  });

  it('单个音节串整词标注，不视为错误', () => {
    expect(runs('[今日]{ruby="きょう"}')).toEqual([{ base: '今日', annotation: 'きょう' }]);
    expect(parse('[今日]{ruby="きょう"}').codes).toEqual([]);
  });

  it('音节数不符时整词标注并告警', () => {
    expect(runs('[凤凰鸟]{ruby="fèng huáng"}')).toEqual([{ base: '凤凰鸟', annotation: 'fèng huáng' }]);
    expect(parse('[凤凰鸟]{ruby="fèng huáng"}').codes).toEqual(['ruby-mismatch']);
  });
});

describe('安全', () => {
  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    '&#106;avascript:alert(1)',
    'data:text/html;base64,PHNjcmlwdD4=',
    'vbscript:x',
    'file:///etc/passwd',
    '//example.org/x',
    'missing.md',
  ])('拒绝链接 %s，保留文字', (url) => {
    const { blocks, codes } = parse(`[点我](<${url}>)`);
    expect(inline(blocks[0])).toEqual([{ type: 'text', value: '点我' }]);
    expect(codes).toEqual(['unsafe-url']);
  });

  it('原始 HTML 只作为文字出现，注释被忽略', () => {
    const { text, codes } = parse('前<img src=x onerror=alert(1)>后<!-- 作者备注 -->\n\n<script>alert(1)</script>');
    expect(text).toBe('前<img src=x onerror=alert(1)>后|<script>alert(1)</script>');
    expect(codes).toEqual(['raw-html', 'raw-html']);
  });

  it.each(['https://example.org/a.png', '../../secret.png', '../book.yaml', '/etc/a.png', '../chapters/1.md'])(
    '拒绝图片地址 %s',
    (url) => {
      const { blocks, codes } = parse(`![图](${url})`);
      expect(blocks[0]).toMatchObject({ type: 'figure', image: { src: null, alt: '图' } });
      expect(codes).toContain('missing-asset');
    }
  );
});

describe('块 ID', () => {
  const ids = (markdown: string) => parse(markdown).blocks.map((b) => b.id);

  it('增删其他段落或添加增强不改变已有 ID', () => {
    const [first, second] = ids('凤凰飞走了。\n\n第二段。');
    expect(ids('新的开头。\n\n凤凰飞走了。\n\n第二段。').slice(1)).toEqual([first, second]);
    expect(ids('[凤凰]{ruby="fèng huáng"}飞走了。\n\n第二段。')).toEqual([first, second]);
  });

  it('重复段落的 ID 互不相同', () => {
    expect(new Set(ids('……\n\n……\n\n---\n\n---')).size).toBe(4);
  });
});
