import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

/**
 * 旧版 SushiBook Studio（场景 / 粒子引擎），保留以便查阅与迁移，不进入阅读器产物。
 * 开发：npm run dev:studio，然后打开 /studio.html
 */
export default defineConfig({
  plugins: [tailwindcss()],
  assetsInclude: ['**/*.sushi'],
  build: {
    outDir: 'dist-studio',
    // B14：生产包默认 1.5MB 无分割，拆分大依赖并放宽告警阈值。
    // 注意 Vite 8 (Rolldown) 的 manualChunks 仅支持函数形式。
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      input: 'studio.html',
      output: {
        manualChunks(id: string): string | void {
          if (id.includes('node_modules/p5')) return 'p5';
          if (id.includes('node_modules/@codemirror') || id.includes('node_modules/@lezer')) {
            return 'codemirror';
          }
          if (
            id.includes('node_modules/zustand') ||
            id.includes('node_modules/mitt') ||
            id.includes('node_modules/@chenglou')
          ) {
            return 'vendor';
          }
        },
      },
    },
  },
});
