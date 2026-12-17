import { expect, test as base, type Locator, type Page } from '@playwright/test';

/** 任何控制台错误、未捕获异常或失败的请求都会使测试失败；故障样书的用例可显式豁免 */
export const test = base.extend<{ allowErrors: boolean; watch: void }>({
  allowErrors: [false, { option: true }],
  watch: [
    async ({ page, allowErrors }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (error) => problems.push(`异常 ${error.message}`));
      page.on('console', (m) => m.type() === 'error' && problems.push(`控制台 ${m.text()}`));
      page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
      page.on('request', (r) => {
        if (new URL(r.url()).hostname !== 'localhost') problems.push(`外部请求 ${r.url()}`);
      });
      await use();
      if (!allowErrors) expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export async function openBook(page: Page, path = './'): Promise<void> {
  await page.goto(path);
  await page.locator('.book').waitFor();
}

/** 打开指定章节。章节地址会被阅读器读取后清除，因此每次都是完整加载。 */
export async function openChapter(page: Page, chapterId: string): Promise<void> {
  await page.goto('about:blank');
  await openBook(page, `./#/${chapterId}`);
}

/** 让元素出现在视口中部，避开工具栏与底部提示 */
export async function centre(locator: Locator): Promise<void> {
  await locator.evaluate((element) => {
    const box = element.getBoundingClientRect();
    window.scrollTo(0, window.scrollY + box.top - window.innerHeight * 0.45);
  });
  await settle(locator.page());
}

/** 等待两帧，让滚动处理与重排完成 */
export async function settle(page: Page): Promise<void> {
  await page.evaluate(
    () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
  );
}

/** 工具栏下方第一行的文字——读者眼中的“读到哪里了” */
export async function firstVisibleText(page: Page, length = 12): Promise<string> {
  return page.evaluate((count) => {
    const range = document.createRange();
    let text = '';
    for (const block of document.querySelectorAll('[data-block]')) {
      if (block.getBoundingClientRect().bottom <= 72) continue;
      const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode as Text;
        if (node.parentElement!.closest('rt, [data-nontext]')) continue;
        for (let i = 0; i < node.data.length; i++) {
          range.setStart(node, i);
          range.setEnd(node, i + 1);
          if (range.getBoundingClientRect().bottom > 72) text += node.data[i];
          if (text.length >= count) return text;
        }
      }
    }
    return text;
  }, length);
}

export async function scrollToFraction(page: Page, fraction: number): Promise<void> {
  await page.evaluate(
    (f) => window.scrollTo(0, (document.documentElement.scrollHeight - window.innerHeight) * f),
    fraction
  );
  await settle(page);
}

/** 工具栏在向下滚动后会收起；向上滚一点让它出现，与读者的操作一致 */
export async function toolbarButton(page: Page, name: string): Promise<Locator> {
  const button = page.locator('.toolbar').getByRole('button', { name });
  if (await page.locator('.toolbar.is-hidden').count()) {
    await page.evaluate(() => window.scrollBy(0, -12));
    await expect(page.locator('.toolbar.is-hidden')).toHaveCount(0);
    await page.waitForTimeout(250);
  }
  return button;
}

export async function openSettings(page: Page): Promise<Locator> {
  await (await toolbarButton(page, '设置')).click();
  const dialog = page.getByRole('dialog', { name: '设置' });
  await expect(dialog).toBeVisible();
  return dialog;
}
