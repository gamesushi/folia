import { expect, openBook, settle, test } from './helpers';

test.describe('故障样书（M07、M13）', () => {
  // 损坏的图片与音频会产生加载错误，这正是本组要验证的情形
  test.use({ allowErrors: true });

  test('所有失效的增强都保留文字，页面其余部分正常', async ({ page }) => {
    await openBook(page, './?book=broken-book');
    const paragraphs = await page.locator('.chapter p').allTextContents();
    expect(paragraphs).toEqual([
      '缺失条目：无名氏还在。',
      '未知特效：雷电还在。',
      '缺失音效：钟声还在。',
      '损坏音效：号角还在。',
      '语法错误：少引号还在。',
      '危险链接：点我还在。',
      `原始标签：<img src=x onerror="document.title='pwned'">还在。`,
      `<script>document.title='pwned'</script>`,
      '正常条目：唯一条目可以点开。',
      '没有标题的章节。',
    ]);
    await expect(page).toHaveTitle('故障样书');
    await expect(page.locator('.book script, .book a[href^="javascript"]')).toHaveCount(0);
  });

  test('缺失与损坏的图片都显示替代文字', async ({ page }) => {
    await openBook(page, './?book=broken-book');
    await expect(page.locator('.image-missing')).toHaveText([/缺失的图片/, /损坏的图片/]);
    await expect(page.locator('figcaption')).toHaveText('图注');
  });

  test('音频损坏时特效照常，且不抛出异常', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('reader:v1:settings', '{"sound":true}'));
    await openBook(page, './?book=broken-book');
    await page.locator('.cue').first().click();
    await expect(page.locator('canvas')).toHaveCount(1);
    await page.waitForTimeout(300);
    expect(errors).toEqual([]);
  });

  test('缺少头像的条目仍能打开', async ({ page }) => {
    await openBook(page, './?book=broken-book');
    await page.locator('.entity-ref').click();
    await expect(page.getByRole('dialog', { name: '唯一条目' })).toContainText('唯一存在的条目');
  });

  test('书籍不存在时给出说明，可以重试', async ({ page }) => {
    await page.goto('./?book=no-such-book');
    await expect(page.getByRole('alert')).toContainText('没有打开');
    await page.route('**/no-such-book/book.json', async (route) =>
      route.fulfill({ response: await route.fetch({ url: route.request().url().replace('no-such-book', 'broken-book') }) })
    );
    await page.getByRole('button', { name: '重试' }).click();
    await expect(page.locator('.book')).toBeVisible();
  });
});

test.describe('存储与离线', () => {
  test('localStorage 被禁用时仍可阅读与调整设置', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('denied', 'SecurityError');
        },
      });
    });
    await openBook(page);
    await page.locator('.toolbar').getByRole('button', { name: '设置' }).click();
    await page.getByRole('slider', { name: '字号' }).fill('25');
    expect(await page.locator('.book').evaluate((e) => getComputedStyle(e).fontSize)).toBe('25px');
  });

  test('载入后断网仍可继续阅读与互动', async ({ page, context }) => {
    await openBook(page);
    await context.setOffline(true);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight * 0.6));
    await settle(page);
    await page.locator('.entity-ref').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await context.setOffline(false);
  });
});
