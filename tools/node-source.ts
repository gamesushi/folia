import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { imageSize } from 'image-size';
import type { BookSource } from '../src/compiler/source';

/** 从磁盘目录读取书籍。不跟随符号链接，避免把目录外的文件带进构建产物。 */
export function createNodeSource(root: string): BookSource {
  const files = new Set<string>();
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) files.add(relative(root, full).split(sep).join('/'));
    }
  };
  walk(root);

  return {
    files: () => files,
    readText: (path) => readFileSync(join(root, path), 'utf8').replace(/^\uFEFF/, ''),
    imageSize: (path) => {
      try {
        const { width, height } = imageSize(readFileSync(join(root, path)));
        return width && height ? { width, height } : null;
      } catch {
        return null;
      }
    },
  };
}
