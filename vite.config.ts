/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { booksPlugin } from './tools/book-plugin';

/**
 * 阅读器（产品主入口）。旧版 Studio 使用 vite.studio.config.ts。
 *
 * READER_EXTRA_BOOKS：额外编译的书籍目录，逗号分隔。仅供浏览器测试加载故障样书。
 */
const extraBooks = (process.env.READER_EXTRA_BOOKS ?? '').split(',').filter(Boolean);

export default defineConfig({
  // 相对路径：同一份产物可部署在任意子路径下
  base: './',
  // public/ 属于旧版 Studio，不进入阅读器产物
  publicDir: false,
  plugins: [booksPlugin(['books/letters-in-the-forest', ...extraBooks])],
  build: {
    // 不把 SVG 等资源内联成 data: URI，便于部署方启用严格的内容安全策略
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
  },
  test: {
    exclude: ['**/node_modules/**', '**/dist*/**', 'tests/e2e/**'],
  },
});
