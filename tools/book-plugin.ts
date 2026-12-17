import { existsSync, readFileSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import type { Plugin, ViteDevServer } from 'vite';
import { compileBook, MANIFEST_FILE, type CompileResult } from '../src/compiler/compileBook';
import { formatDiagnostic } from '../src/compiler/diagnostics';
import { createNodeSource } from './node-source';

/**
 * 把书籍目录编译为静态文件：
 *   books/<目录名>/book.json
 *   books/<目录名>/assets/…   （仅包含书中实际引用的资源）
 *
 * 开发时按请求即时编译，并在源文件变化时刷新页面；
 * 构建时 error 级诊断会使构建失败，warning 打印后继续。
 */
export function booksPlugin(directories: string[]): Plugin {
  const books = new Map(directories.map((dir) => [basename(dir), resolve(dir)]));
  const compile = (dir: string): CompileResult => compileBook(createNodeSource(dir));

  return {
    name: 'enhanced-books',

    buildStart() {
      for (const dir of books.values()) {
        if (!existsSync(join(dir, MANIFEST_FILE))) this.error(`找不到 ${join(dir, MANIFEST_FILE)}`);
      }
    },

    generateBundle() {
      for (const [slug, dir] of books) {
        const { book, diagnostics, assets } = compile(dir);
        for (const d of diagnostics) this.warn(`${slug}: ${formatDiagnostic(d)}`);
        if (!book) this.error(`书籍 ${slug} 编译失败`);
        this.emitFile({ type: 'asset', fileName: `books/${slug}/book.json`, source: JSON.stringify(book) });
        for (const path of assets) {
          this.emitFile({
            type: 'asset',
            fileName: `books/${slug}/${path}`,
            source: readFileSync(join(dir, path)),
          });
        }
      }
    },

    configureServer(server) {
      serveBooks(server, books, compile);
    },
  };
}

const MIME: Record<string, string> = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
};

function serveBooks(
  server: ViteDevServer,
  books: Map<string, string>,
  compile: (dir: string) => CompileResult
): void {
  const dirs = [...books.values()];
  server.watcher.add(dirs);
  server.watcher.on('all', (_event, file) => {
    if (dirs.some((dir) => resolve(file).startsWith(dir))) server.ws.send({ type: 'full-reload' });
  });

  server.middlewares.use((req, res, next) => {
    const path = decodeURIComponent((req.url ?? '').split('?')[0]);
    const match = /\/books\/([^/]+)\/(.+)$/.exec(path);
    const dir = match && books.get(match[1]);
    if (!match || !dir) return next();

    const { book, diagnostics, assets } = compile(dir);
    if (match[2] === 'book.json') {
      diagnostics.forEach((d) => server.config.logger.warn(formatDiagnostic(d)));
      res.statusCode = book ? 200 : 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(book ?? { diagnostics }));
      return;
    }
    if (!assets.includes(match[2])) {
      res.statusCode = 404;
      res.end();
      return;
    }
    res.setHeader('Content-Type', MIME[extname(match[2]).toLowerCase()] ?? 'application/octet-stream');
    res.end(readFileSync(join(dir, match[2])));
  });
}
