import { defineConfig, devices } from '@playwright/test';

/**
 * 浏览器测试：先构建，再以非根路径提供静态文件，测试的就是部署产物本身。
 *
 * 首次运行前：npx playwright install
 * 只跑一种浏览器：npx playwright test --project=desktop-chromium
 * 使用系统 Chrome：设置 PLAYWRIGHT_CHROMIUM_PATH
 */
const PORT = 4173;
const PREFIX = '/some/sub/path/';
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH;
const chromium = executablePath ? { launchOptions: { executablePath } } : {};

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}${PREFIX}`,
    locale: 'zh-CN',
    colorScheme: 'light',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], ...chromium } },
    { name: 'desktop-firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'desktop-webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'], ...chromium } },
    { name: 'mobile-webkit', use: { ...devices['iPhone 14'] } },
  ],
  webServer: {
    command: `npx vite build --outDir dist-e2e --emptyOutDir && node tests/e2e/static-server.mjs dist-e2e ${PORT} ${PREFIX}`,
    url: `http://localhost:${PORT}${PREFIX}`,
    env: { READER_EXTRA_BOOKS: 'tests/fixtures/broken-book' },
    reuseExistingServer: false,
  },
});
