// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { compileBook } from '../../src/compiler/compileBook';
import type { Book, ContentNode } from '../../src/core/model/book';
import { flowText } from '../../src/core/model/text';
import { assetUrl, renderBook } from '../../src/reader/renderBook';
import { textNodesOf } from '../../src/reader/textPosition';
import { createNodeSource } from '../../tools/node-source';
import { singleChapter } from './memory-source';

const BASE = 'https://host.example/sub/books/demo/';
const render = (book: Book, enhancements = true) => renderBook(book, { baseUrl: BASE, enhancements });
const demo = compileBook(createNodeSource('books/letters-in-the-forest')).book!;

describe('渲染', () => {
  it.each([true, false])('正文文本节点与规范纯文本一致（增强：%s）', (enhancements) => {
    const { blocks } = render(demo, enhancements);
    demo.chapters.forEach((chapter, c) =>
      chapter.blocks.forEach((block, b) => {
        const text = textNodesOf(blocks[c][b]).map((n) => n.data).join('');
        expect(text).toBe(flowText(block));
      })
    );
  });

  it('关闭增强时不生成任何增强元素', () => {
    const { root, triggers } = render(demo, false);
    expect(root.querySelectorAll('ruby, rt, .entity-ref, .cue, [role], [tabindex]')).toHaveLength(0);
    expect(triggers.size).toBe(0);
  });

  it('章标题从二级开始，不产生跳级', () => {
    const { root } = render(demo);
    const levels = [...root.querySelectorAll('h1, h2, h3, h4, h5, h6')].map((e) => Number(e.tagName[1]));
    expect(levels[0]).toBe(1);
    levels.forEach((level, i) => i > 0 && expect(level - levels[i - 1]).toBeLessThanOrEqual(1));
  });
});

describe('不信任 book.json', () => {
  /** 用任意节点替换首段内容，模拟被篡改的编译产物 */
  const tampered = (...children: ContentNode[]): HTMLElement => {
    const book = compileBook(singleChapter('# 章\n\n段落')).book!;
    Object.assign(book.chapters[0].blocks[1], { children });
    return render(book).root;
  };

  it('渲染时再次拒绝危险链接与越界资源', () => {
    const root = tampered(
      {
        type: 'link',
        target: { kind: 'external', href: 'javascript:alert(1)' },
        title: null,
        children: [{ type: 'text', value: '链接' }],
      },
      { type: 'image', src: '../../../secret.png', alt: '越界', caption: null, width: null, height: null },
      { type: 'image', src: 'https://evil.example/a.png', alt: '外链', caption: null, width: null, height: null }
    );
    expect(root.querySelectorAll('a, img')).toHaveLength(0);
    expect(root.textContent).toContain('链接');
    expect(root.textContent).toContain('越界');
  });

  it('文字中的标签不会成为元素', () => {
    const root = tampered({ type: 'text', value: '<img src=x onerror=alert(1)>' });
    expect(root.querySelector('img')).toBeNull();
    expect(root.textContent).toContain('<img src=x onerror=alert(1)>');
  });

  it('资源地址限制在书籍 assets 目录内，并正确编码', () => {
    expect(assetUrl(BASE, 'assets/图 一.png', 'image')).toBe(
      'https://host.example/sub/books/demo/assets/%E5%9B%BE%20%E4%B8%80.png'
    );
    for (const path of ['assets/../book.json', '/assets/a.png', 'assets/a.js', 'assets//a.png', 'assets\\a.png', 'assets/a.png?x']) {
      expect(assetUrl(BASE, path, 'image'), path).toBeNull();
    }
    expect(assetUrl(BASE, 'assets/a.png', 'audio')).toBeNull();
  });
});
