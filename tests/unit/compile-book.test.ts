import { describe, expect, it } from 'vitest';
import { compileBook } from '../../src/compiler/compileBook';
import { createNodeSource } from '../../tools/node-source';
import { MANIFEST, memorySource, singleChapter } from './memory-source';

const codes = (files: Record<string, string>) => compileBook(memorySource(files)).diagnostics.map((d) => d.code);

describe('manifest', () => {
  it('缺失、损坏或版本不符时给出 error 且不产出书籍', () => {
    expect(compileBook(memorySource({}))).toMatchObject({
      book: null,
      diagnostics: [{ severity: 'error', code: 'missing-file' }],
    });
    expect(codes({ 'book.yaml': 'book: [' })).toEqual(['invalid-yaml']);
    const future = MANIFEST.replace('"0.1"', '"9.0"');
    const result = compileBook(memorySource({ 'book.yaml': future, 'chapters/1.md': '# 一' }));
    expect(result.book).toBeNull();
    expect(result.diagnostics.map((d) => d.code)).toContain('manifest-version');
  });

  it('章节文件缺失、ID 重复或越出目录都是 error', () => {
    expect(codes({ 'book.yaml': MANIFEST })).toContain('missing-chapter');
    const duplicated = MANIFEST.replace('sounds:', '  - { id: c1, source: chapters/1.md }\nsounds:');
    expect(codes({ 'book.yaml': duplicated, 'chapters/1.md': '# 一' })).toContain('chapter-id');
    const escaping = MANIFEST.replace('chapters/1.md', '../1.md');
    expect(codes({ 'book.yaml': escaping, '../1.md': '# 一' })).toContain('missing-chapter');
  });

  it('章节保持 manifest 顺序；标题取自 manifest 或一级标题', () => {
    const manifest = MANIFEST.replace(
      '  - { id: c1, source: chapters/1.md }',
      '  - { id: z, source: z.md, title: 目录标题 }\n  - { id: a, source: a.md }'
    );
    const { book } = compileBook(
      memorySource({ 'book.yaml': manifest, 'z.md': '没有标题的正文', 'a.md': '# 自带标题\n\n正文' })
    );
    expect(book!.chapters.map((c) => [c.id, c.title])).toEqual([['z', '目录标题'], ['a', '自带标题']]);
    expect(book!.chapters.map((c) => c.blocks.map((b) => b.type))).toEqual([
      ['heading', 'paragraph'],
      ['heading', 'paragraph'],
    ]);
  });

  it('章节间链接解析为书内跳转', () => {
    const { book } = compileBook(singleChapter('# 一\n\n[回](1.md) [回](#/c1) [无](#/none)'));
    const paragraph = book!.chapters[0].blocks[1] as { children: unknown[] };
    expect(paragraph.children.filter((n) => (n as { type: string }).type === 'link')).toHaveLength(2);
  });
});

describe('知识条目', () => {
  it('校验必填字段、重复 ID、悬空关联与重名', () => {
    const { book, diagnostics } = compileBook(
      singleChapter('# 一', {
        'entities/b.yaml': 'id: item/b\ntype: item\nname: 甲\nsummary: 重名\nrelations: [{ target: item/none, label: 无 }]',
        'entities/c.yaml': 'id: character/a\ntype: character\nname: 重复\nsummary: x',
        'entities/d.yaml': 'id: x\ntype: dragon\nname: 未知类型',
        'entities/e.yaml': 'id: [',
      })
    );
    expect(Object.keys(book!.entities)).toEqual(['character/a', 'item/b']);
    expect(book!.entities['item/b'].relations).toEqual([]);
    expect(diagnostics.map((d) => d.code).sort()).toEqual(
      ['ambiguous-alias', 'duplicate-entity', 'entity-field', 'invalid-yaml', 'missing-entity'].sort()
    );
    expect(diagnostics.every((d) => d.severity === 'warning')).toBe(true);
  });

  it('不把原型链上的名字当作条目或音效', () => {
    const { diagnostics } = compileBook(singleChapter('# 一\n\n[甲]{ref="constructor"}[乙]{sound="toString"}'));
    expect(diagnostics.map((d) => d.code)).toEqual(['missing-entity', 'missing-sound']);
  });
});

describe('示范书', () => {
  const { book, diagnostics, assets } = compileBook(createNodeSource('books/letters-in-the-forest'));

  it('满足 MVP 样书要求且没有诊断', () => {
    expect(diagnostics).toEqual([]);
    expect(book!.chapters.length).toBeGreaterThanOrEqual(3);
    expect(new Set(Object.values(book!.entities).map((e) => e.type)).size).toBe(3);
    expect(assets).toContain('assets/audio/spell-cast.wav');
    expect(assets.some((a) => a.startsWith('assets/images/'))).toBe(true);
    const source = JSON.stringify(book);
    expect(source.match(/"ruby":/g)!.length).toBeGreaterThanOrEqual(2);
    expect(source).toContain('"effect":"fire"');
  });

  it('模型可无损 JSON 往返', () => {
    expect(JSON.parse(JSON.stringify(book))).toEqual(book);
  });
});
