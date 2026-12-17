/**
 * 最小静态服务器：把构建产物挂在一个非根路径下，模拟 GitHub Pages 项目站点。
 * 用法：node tests/e2e/static-server.mjs <目录> <端口> <路径前缀>
 * 前缀以外的请求一律 404，任何误用的绝对路径资源都会暴露出来。
 */
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';

const [dir = 'dist', port = '4173', prefix = '/'] = process.argv.slice(2);
const root = resolve(dir);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.wav': 'audio/wav',
};
// 阅读器不依赖内联脚本、外部域名或 eval，用严格策略持续验证这一点。
// style-src 放行 unsafe-inline 仅因特效画布与设置通过 CSSOM 写入样式时，个别浏览器会计入内联样式。
const CSP =
  "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; media-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'";

createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const fail = (status) => response.writeHead(status).end();
  if (!path.startsWith(prefix)) return fail(404);
  const file = normalize(join(root, path.slice(prefix.length) || 'index.html'));
  if (file !== root && !file.startsWith(root + sep)) return fail(403);
  try {
    if (!statSync(file).isFile()) return fail(404);
  } catch {
    return fail(404);
  }
  const { size } = statSync(file);
  const headers = {
    'Content-Type': MIME[extname(file)] ?? 'application/octet-stream',
    'Content-Security-Policy': CSP,
    'X-Content-Type-Options': 'nosniff',
    'Accept-Ranges': 'bytes',
  };
  // WebKit 播放音频要求服务器支持区间请求
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? '');
  if (range) {
    const start = Number(range[1]);
    const end = Math.min(size - 1, range[2] ? Number(range[2]) : size - 1);
    response.writeHead(206, {
      ...headers,
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': end - start + 1,
    });
    createReadStream(file, { start, end }).pipe(response);
    return;
  }
  response.writeHead(200, { ...headers, 'Content-Length': size });
  createReadStream(file).pipe(response);
}).listen(Number(port), () => console.log(`http://localhost:${port}${prefix}`));
