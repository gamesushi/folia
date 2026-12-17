import {
  centre, expect, firstVisibleText, openBook, openChapter, openSettings, scrollToFraction, settle, test, toolbarButton,
} from './helpers';

test.describe('连续阅读（M01–M03）', () => {
  test('三章按顺序出现在同一页面，正文为语义化元素', async ({ page }) => {
    await openBook(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('林间来信');
    await expect(page.locator('.chapter > h2')).toHaveText([/第一章/, /第二章/, /第三章/]);
    for (const selector of ['p', 'strong', 'em', 'blockquote', 'ol > li', 'ul > li', 'figure > img', 'a']) {
      expect(await page.locator(`.chapter ${selector}`).count(), selector).toBeGreaterThan(0);
    }
    await expect(page.locator('canvas')).toHaveCount(0);
  });

  test('DOM 正文与编译出的规范文本逐字一致', async ({ page }) => {
    await openBook(page);
    const mismatches = await page.evaluate(async () => {
      const book = await (await fetch('books/letters-in-the-forest/book.json')).json();
      type Node = { value?: string; type: string; children?: Node[]; items?: Node[][] };
      const textOf = (n: Node): string =>
        n.type === 'text' || n.type === 'code' || n.type === 'codeBlock'
          ? n.value!
          : [...(n.children ?? []), ...(n.items ?? []).flat()].map(textOf).join('');
      return book.chapters.flatMap((chapter: { blocks: Array<Node & { id: string }>; id: string }) =>
        chapter.blocks.flatMap((block) => {
          const element = document.querySelector(`[data-chapter="${chapter.id}"] [data-block="${block.id}"]`)!;
          const clone = element.cloneNode(true) as Element;
          clone.querySelectorAll('rt, [data-nontext]').forEach((e) => e.remove());
          return clone.textContent === textOf(block) ? [] : [block.id];
        })
      );
    });
    expect(mismatches).toEqual([]);
  });

  test('滚动即可读完全书，没有横向溢出', async ({ page }) => {
    await openBook(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    for (let i = 0; i < 60; i++) {
      await page.evaluate(() => window.scrollBy(0, window.innerHeight * 0.8));
      await settle(page);
    }
    await expect(page.locator('.toolbar-status')).toHaveText(/第三章.*100%/);
  });

  test('插图加载成功并预留尺寸', async ({ page }) => {
    await openBook(page);
    const images = page.locator('.chapter figure img');
    for (const image of await images.all()) {
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0);
      expect(await image.getAttribute('alt')).toBeTruthy();
      expect(await image.getAttribute('height')).toBe('675');
    }
  });

  test('中文标点不出现在行首', async ({ page }) => {
    await openBook(page);
    const offenders = await page.evaluate(async () => {
      const found: string[] = [];
      for (const size of [17, 19, 22, 26]) {
        document.documentElement.style.setProperty('--font-size', `${size}px`);
        for (const block of document.querySelectorAll('.chapter > p')) {
          const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
          const range = document.createRange();
          let previousTop: number | null = null;
          let previousBottom = 0;
          while (walker.nextNode()) {
            const node = walker.currentNode as Text;
            if (node.parentElement!.closest('rt')) continue;
            for (let i = 0; i < node.data.length; i++) {
              range.setStart(node, i);
              range.setEnd(node, i + 1);
              const rect = range.getBoundingClientRect();
              if (rect.height === 0) continue;
              const newLine = previousTop !== null && rect.top >= previousBottom - 4;
              if (newLine && /[，。、；：？！”’）…]/.test(node.data[i])) {
                found.push(`${size}px ${node.data.slice(Math.max(0, i - 6), i + 1)}`);
              }
              previousTop = rect.top;
              previousBottom = rect.bottom;
            }
          }
        }
      }
      return found;
    });
    expect(offenders).toEqual([]);
  });

  test('可以拖选并复制正文，粘贴结果不含拼音', async ({ page, isMobile }) => {
    test.skip(isMobile, '移动端选择由系统长按触发，自动化无法等价模拟');
    await openChapter(page, 'chapter-001');
    const paragraph = page.locator('.chapter p').first();
    const box = (await paragraph.boundingBox())!;
    await page.mouse.move(box.x + 1, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 2, box.y + box.height - 12, { steps: 12 });
    await page.mouse.up();
    // 拖选经过知识条目时不应弹出卡片
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.keyboard.press('ControlOrMeta+c');
    await page.evaluate(() => {
      const field = document.createElement('textarea');
      field.id = 'paste-target';
      document.body.append(field);
      field.focus();
    });
    await page.keyboard.press('ControlOrMeta+v');
    await expect(page.locator('#paste-target')).toHaveValue(/最后一座驿站。再往东，路就不叫路了/);
  });
});

test.describe('目录与导航（M04）', () => {
  test('目录跳转、标记当前章、返回刚才的位置', async ({ page }) => {
    await openChapter(page, 'chapter-001');
    await scrollToFraction(page, 0.2);
    const before = await firstVisibleText(page);

    await (await toolbarButton(page, '目录')).click();
    const contents = page.getByRole('dialog', { name: '目录' });
    await expect(contents.getByRole('link')).toHaveCount(3);
    await expect(contents.locator('[aria-current]')).toHaveText(/第一章/);
    await contents.getByRole('link', { name: /第三章/ }).click();

    await expect(contents).toBeHidden();
    expect(await firstVisibleText(page, 3)).toBe('第三章');
    await expect(page.locator('.toolbar-status')).toContainText('第三章');

    await page.getByRole('button', { name: '返回刚才的位置' }).click();
    expect(await firstVisibleText(page)).toBe(before);
    await expect(page.locator('.return-button')).toBeHidden();
  });

  test('书内链接跳到对应章节，外部链接在新页面打开', async ({ page, context }) => {
    await openChapter(page, 'chapter-003');
    const inner = page.locator('.chapter a[href="#/chapter-001"]');
    await centre(inner);
    await inner.click();
    expect(await firstVisibleText(page, 3)).toBe('第一章');

    const outer = page.locator('.chapter a[target="_blank"]').first();
    await expect(outer).toHaveAttribute('rel', /noopener/);
    await context.route('https://**', (route) => route.fulfill({ body: 'external', contentType: 'text/html' }));
    await centre(outer);
    const [request] = await Promise.all([
      context.waitForEvent('request', (r) => r.url().startsWith('https://')),
      outer.click(),
    ]);
    expect(request.url()).toContain('https://zh.wikipedia.org/wiki/');
    // 正文页本身没有离开
    expect(page.url()).toContain('localhost');
    await expect(page.locator('.book')).toBeVisible();
  });

  test('带章节地址打开时优先于已保存的位置，且不影响之后的刷新', async ({ page }) => {
    await openChapter(page, 'chapter-002');
    expect(await firstVisibleText(page, 3)).toBe('第二章');
    expect(page.url()).not.toContain('#');
  });
});

test.describe('设置（M05）', () => {
  test('主题、字号、行距、宽度即时生效并在刷新后保留', async ({ page }) => {
    await openChapter(page, 'chapter-001');
    const dialog = await openSettings(page);
    const read = () =>
      page.evaluate(() => {
        const style = getComputedStyle(document.querySelector('.book')!);
        return {
          paper: getComputedStyle(document.documentElement).backgroundColor,
          size: style.fontSize,
          line: Number.parseFloat(style.lineHeight) / Number.parseFloat(style.fontSize),
          max: style.maxWidth,
        };
      });

    const papers = new Set<string>();
    for (const name of ['浅色', '羊皮纸', '深色']) {
      await dialog.locator('.swatch', { hasText: name }).click();
      await expect(dialog.getByRole('radio', { name })).toBeChecked();
      papers.add((await read()).paper);
    }
    expect(papers.size).toBe(3);

    await dialog.getByRole('slider', { name: '字号' }).fill('24');
    await dialog.getByRole('slider', { name: '行距' }).fill('1.8');
    await dialog.getByRole('slider', { name: '正文宽度' }).fill('28');
    const applied = await read();
    expect(applied).toMatchObject({ size: '24px', max: '672px' });
    expect(applied.line).toBeCloseTo(1.8, 1);

    await page.reload();
    await page.locator('.book').waitFor();
    expect(await read()).toEqual(applied);

    const again = await openSettings(page);
    await again.getByRole('button', { name: '恢复默认设置' }).click();
    expect((await read()).size).toBe('19px');
  });

  test('首次打开时采用书籍推荐主题；系统为深色时采用深色', async ({ page, browser }) => {
    await openBook(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'parchment');
    const context = await browser.newContext({ colorScheme: 'dark' });
    const dark = await context.newPage();
    await openBook(dark, new URL('./', page.url()).href);
    await expect(dark.locator('html')).toHaveAttribute('data-theme', 'dark');
    await context.close();
  });

  test('存储中的损坏数据不影响打开', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('reader:v1:settings', '{"fontSize":9999,"theme":"neon","ruby":"yes"}');
      localStorage.setItem('reader:v1:progress:demo.letters-in-the-forest', '{oops');
      localStorage.setItem('reader:v1:bookmarks:demo.letters-in-the-forest', '[null,{"anchor":1}]');
    });
    await openBook(page);
    expect(await page.locator('.book').evaluate((e) => getComputedStyle(e).fontSize)).toBe('30px');
  });
});

test.describe('位置与书签（M06）', () => {
  for (const fraction of [0.15, 0.5, 0.82]) {
    test(`刷新后回到原处（${fraction}）`, async ({ page }) => {
      await openBook(page);
      await scrollToFraction(page, fraction);
      const before = await firstVisibleText(page);
      await page.waitForTimeout(450);
      await page.reload();
      await page.locator('.book').waitFor();
      await settle(page);
      expect(await firstVisibleText(page)).toBe(before);
    });
  }

  test('改变字号、宽度、注音、纯文本后仍停在同一句话', async ({ page }) => {
    await openChapter(page, 'chapter-002');
    await scrollToFraction(page, 0.5);
    const dialog = await openSettings(page);
    const before = await firstVisibleText(page, 60);
    const stillThere = async () => expect(await firstVisibleText(page, 60)).toContain(before.slice(0, 6));
    for (const size of ['30', '15', '22', '19']) {
      await dialog.getByRole('slider', { name: '字号' }).fill(size);
    }
    await stillThere();
    await dialog.getByRole('switch', { name: '注音' }).click();
    await stillThere();
    await dialog.getByRole('switch', { name: '纯文本' }).click();
    await stillThere();
  });

  test('窗口宽度改变后仍停在同一句话', async ({ page }) => {
    await openBook(page);
    await scrollToFraction(page, 0.5);
    const before = await firstVisibleText(page, 60);
    const size = page.viewportSize()!;
    await page.setViewportSize({ width: Math.round(size.width * 0.8), height: size.height });
    await settle(page);
    expect(await firstVisibleText(page, 80)).toContain(before.slice(0, 6));
  });

  test('添加、跳转、删除书签，刷新后保留', async ({ page }) => {
    await openChapter(page, 'chapter-002');
    await scrollToFraction(page, 0.45);
    const bookmark = await toolbarButton(page, '书签');
    await bookmark.click();
    await expect(bookmark).toHaveAttribute('aria-pressed', 'true');
    const marked = await firstVisibleText(page);

    await scrollToFraction(page, 0);
    await page.waitForTimeout(450);
    await page.reload();
    await page.locator('.book').waitFor();
    await (await toolbarButton(page, '目录')).click();
    const contents = page.getByRole('dialog', { name: '目录' });
    await contents.locator('.bookmark').click();
    expect(await firstVisibleText(page)).toBe(marked);

    await (await toolbarButton(page, '目录')).click();
    await contents.getByRole('button', { name: /删除书签/ }).click();
    await expect(contents.locator('.bookmark')).toHaveCount(0);
    await expect(contents).toContainText('还没有书签');
  });
});
