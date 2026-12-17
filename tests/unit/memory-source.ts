import type { BookSource } from '../../src/compiler/source';

/** 内存中的书籍项目，供编译器测试使用 */
export function memorySource(files: Record<string, string>): BookSource {
  return {
    files: () => new Set(Object.keys(files)),
    readText: (path) => {
      if (!(path in files)) throw new Error(`读取了未列出的文件：${path}`);
      return files[path];
    },
    imageSize: () => ({ width: 100, height: 50 }),
  };
}

export const MANIFEST = `
format: enhanced-book
formatVersion: "0.1"
book: { id: test.book, title: 测试书, language: zh-CN }
chapters:
  - { id: c1, source: chapters/1.md }
sounds:
  bell: { source: assets/bell.wav }
`;

/** 单章测试书；自带一个实体、一个音效和一张图片 */
export function singleChapter(markdown: string, extra: Record<string, string> = {}): BookSource {
  return memorySource({
    'book.yaml': MANIFEST,
    'chapters/1.md': markdown,
    'entities/a.yaml': 'id: character/a\ntype: character\nname: 甲\nsummary: 某人\n',
    'assets/bell.wav': '',
    'assets/pic.png': '',
    ...extra,
  });
}
