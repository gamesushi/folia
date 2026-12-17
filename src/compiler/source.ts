/**
 * 编译器读取书籍项目的唯一入口。
 * 实现方负责保证 files() 只列出书籍根目录内的真实文件；
 * 编译器只会读取列表中出现过的路径，因此路径穿越在结构上不可能发生。
 */
export interface BookSource {
  /** 全部文件，相对根目录的 POSIX 路径 */
  files(): ReadonlySet<string>;
  readText(path: string): string;
  /** 图片固有尺寸；无法判断时返回 null */
  imageSize(path: string): { width: number; height: number } | null;
}

/** 规范化 `a/../b`、`./a`；越出根目录时返回 null。 */
export function joinPath(baseDir: string, relative: string): string | null {
  const parts = baseDir ? baseDir.split('/') : [];
  for (const part of relative.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') {
      if (parts.length === 0) return null;
      parts.pop();
    } else {
      parts.push(part);
    }
  }
  return parts.join('/');
}

export function dirName(path: string): string {
  const slash = path.lastIndexOf('/');
  return slash < 0 ? '' : path.slice(0, slash);
}
