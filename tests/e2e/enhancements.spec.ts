import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { centre, expect, openBook, openChapter, openSettings, settle, test, toolbarButton } from './helpers';

const entity = (page: Page, name: string): Locator => page.locator('.entity-ref', { hasText: name }).first();
const fireCue = (page: Page): Locator => page.locator('.cue').first();

/** 正文所有块的位置与尺寸；任何排版变化都会反映出来 */
const layoutOf = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-block]')].map((e) => {
      const r = e.getBoundingClientRect();
      return [r.left, r.top + window.scrollY, r.width, r.height].map((n) => Math.round(n * 10) / 10).join(',');
    })
  );

/** 记录页面中创建并播放的音频，不依赖测试机是否有声卡 */
async function recordAudio(page: Page): Promise<() => Promise<Array<{ src: string; volume: number }>>> {
  await page.addInitScript(() => {
    const played: Array<{ src: string; volume: number }> = [];
    Object.assign(window, { played });
    const original = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      played.push({ src: this.src, volume: this.volume });
      return original.call(this);
    };
  });
  return () => page.evaluate(() => (window as unknown as { played: Array<{ src: string; volume: number }> }).played);
}

test.describe('知识卡片（M08）', () => {
  test('打开、查看关联条目、关闭，阅读位置与焦点不变', async ({ page }) => {
    await openChapter(page, 'chapter-001');
    const trigger = entity(page, '老槐');
    await centre(trigger);
    const scroll = await page.evaluate(() => window.scrollY);
    const layout = await layoutOf(page);

    await trigger.click();
    const card = page.getByRole('dialog', { name: '老槐' });
    await expect(card).toBeVisible();
    await expect(card).toContainText('人物');
    await expect(card).toContainText('灰雀驿的老驿长');
    await card.getByRole('button', { name: /林遥/ }).click();
    await expect(page.getByRole('dialog', { name: '林遥' })).toContainText('见习信使');
    await page.getByRole('dialog').getByRole('button', { name: '关闭' }).click();

    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(trigger).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
    expect(await layoutOf(page)).toEqual(layout);
  });

  test('键盘可以打开，Esc 可以关闭', async ({ page }) => {
    await openChapter(page, 'chapter-001');
    const trigger = entity(page, '灰雀驿');
    for (const key of ['Enter', ' ']) {
      await trigger.focus();
      await page.keyboard.press(key);
      await expect(page.getByRole('dialog', { name: '灰雀驿' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(trigger).toBeFocused();
    }
  });

  test('空间足够时为侧栏且不遮挡正文；否则为模态底部卡片，点空白处关闭', async ({ page, isMobile }) => {
    await openChapter(page, 'chapter-001');
    await entity(page, '林遥').click();
    const card = page.getByRole('dialog');
    const box = (await card.boundingBox())!;
    const text = (await page.locator('.chapter p').first().boundingBox())!;
    if (isMobile) {
      expect(await card.evaluate((e) => e.matches(':modal'))).toBe(true);
      expect(box.width).toBe(page.viewportSize()!.width);
      for (const button of await card.getByRole('button').all()) {
        expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      await page.touchscreen.tap(20, box.y - 60);
      await expect(card).toHaveCount(0);
    } else {
      expect(await card.evaluate((e) => e.matches(':modal'))).toBe(false);
      expect(box.x).toBeGreaterThanOrEqual(text.x + text.width);
      // 侧栏打开时可以直接切换到另一个条目
      await entity(page, '老槐').click();
      await expect(page.getByRole('dialog', { name: '老槐' })).toBeVisible();
    }
  });
});

test.describe('注音（M09）', () => {
  test('使用原生 ruby；开关只改变显示，不改变正文', async ({ page }) => {
    await openChapter(page, 'chapter-001');
    const ruby = page.locator('ruby', { hasText: '驿' }).first();
    await expect(ruby.locator('rt')).toHaveText('yì');
    const above = await ruby.evaluate((e) => {
      const rt = e.querySelector('rt')!.getBoundingClientRect();
      const range = document.createRange();
      range.selectNode(e.firstChild!);
      return rt.bottom <= range.getBoundingClientRect().top + rt.height;
    });
    expect(above).toBe(true);

    const dialog = await openSettings(page);
    await dialog.getByRole('switch', { name: '注音' }).click();
    await expect(page.locator('rt').first()).toBeHidden();
    await expect(page.locator('ruby').first()).toBeVisible();
    await page.reload();
    await page.locator('.book').waitFor();
    await expect(page.locator('rt').first()).toBeHidden();
  });

  test('注音行不与上一行文字重叠，最小行距下也是如此', async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem('reader:v1:settings', JSON.stringify({ lineHeight: 1.6, fontSize: 24 }))
    );
    await openBook(page);
    const overlaps = await page.evaluate(() => {
      const found: string[] = [];
      for (const rt of document.querySelectorAll('rt')) {
        const box = rt.getBoundingClientRect();
        const walker = document.createTreeWalker(rt.closest('[data-block]')!, NodeFilter.SHOW_TEXT);
        const range = document.createRange();
        while (walker.nextNode()) {
          const node = walker.currentNode as Text;
          if (node.parentElement!.closest('rt')) continue;
          range.selectNodeContents(node);
          for (const line of range.getClientRects()) {
            // 取字身框中部 1em 作为墨迹范围，字体自带的上下留白不算重叠
            const em = Number.parseFloat(getComputedStyle(node.parentElement!).fontSize);
            const inkBottom = (line.top + line.bottom) / 2 + em / 2;
            const above = inkBottom < box.bottom && inkBottom > box.top + 2;
            if (above && line.left < box.right && line.right > box.left) found.push(rt.textContent!);
          }
        }
      }
      return found;
    });
    expect(overlaps).toEqual([]);
  });
});

test.describe('火焰特效（M10）', () => {
  test('点击后短暂出现，不改变排版、不拦截指针，结束后释放画布', async ({ page }) => {
    await openChapter(page, 'chapter-002');
    const cue = fireCue(page);
    await centre(cue);
    const layout = await layoutOf(page);
    await expect(page.locator('canvas')).toHaveCount(0);

    await cue.click();
    const canvas = page.locator('canvas');
    await expect(canvas).toHaveCount(1);
    expect(await canvas.evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
    // 火焰范围内的文字仍然是指针命中的目标
    const hit = await cue.evaluate((e) => {
      const r = e.getBoundingClientRect();
      return e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    });
    expect(hit).toBe(true);
    await page.waitForTimeout(300);
    const painted = await canvas.evaluate((e: HTMLCanvasElement) =>
      e.getContext('2d')!.getImageData(0, 0, e.width, e.height).data.some((v) => v > 0)
    );
    expect(painted).toBe(true);
    expect(await layoutOf(page)).toEqual(layout);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

    await expect(canvas).toHaveCount(0, { timeout: 4000 });
    await expect(cue).not.toHaveAttribute('data-playing');
  });

  test('键盘可触发；关闭特效后文字不再可点击', async ({ page }) => {
    await openChapter(page, 'chapter-002');
    const cue = fireCue(page);
    await cue.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('canvas')).toHaveCount(1);

    const dialog = await openSettings(page);
    await dialog.getByRole('switch', { name: '特效' }).click();
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(cue).not.toHaveAttribute('role');
    await expect(cue).not.toHaveAttribute('tabindex');
    await page.keyboard.press('Escape');
    await centre(cue);
    await cue.click();
    await settle(page);
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(cue).toHaveText('明火');
  });

  test('系统减少动态效果时以静态变色代替', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openChapter(page, 'chapter-002');
    const cue = fireCue(page);
    await centre(cue);
    await cue.click();
    await expect(cue).toHaveAttribute('data-playing', 'static');
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(cue).not.toHaveAttribute('data-playing', { timeout: 3000 });
    const dialog = await openSettings(page);
    await expect(dialog).toContainText('系统已开启“减少动态效果”');
  });

  test('切到后台时停止', async ({ page }) => {
    await openChapter(page, 'chapter-002');
    await fireCue(page).click();
    await expect(page.locator('canvas')).toHaveCount(1);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(page.locator('canvas')).toHaveCount(0, { timeout: 200 });
  });
});

test.describe('音效（M11）', () => {
  test('默认不出声；由提示开启后播放，音量适中；关闭并刷新后保持安静', async ({ page }) => {
    const played = await recordAudio(page);
    const audioRequests: string[] = [];
    page.on('request', (r) => r.url().endsWith('.wav') && audioRequests.push(r.url()));

    await openChapter(page, 'chapter-002');
    const cue = fireCue(page);
    await centre(cue);
    await cue.click();
    expect(await played()).toEqual([]);
    expect(audioRequests).toEqual([]);

    await page.getByRole('button', { name: '开启音效' }).click();
    await expect.poll(played).toHaveLength(1);
    expect((await played())[0].src).toContain('/some/sub/path/books/letters-in-the-forest/assets/audio/spell-cast.wav');
    expect((await played())[0].volume).toBeCloseTo(0.4);

    await page.reload();
    await page.locator('.book').waitFor();
    await settle(page);
    expect(await played()).toEqual([]);

    const dialog = await openSettings(page);
    await expect(dialog.getByRole('switch', { name: '音效' })).toBeChecked();
    await dialog.getByRole('switch', { name: '音效' }).click();
    await page.keyboard.press('Escape');
    await centre(cue);
    await cue.click();
    await settle(page);
    expect(await played()).toEqual([]);
    // 提示只出现一次
    await expect(page.getByRole('button', { name: '开启音效' })).toHaveCount(0);
  });

  test('音频文件真实可解码', async ({ page }) => {
    await openBook(page);
    const duration = await page.evaluate(
      () =>
        new Promise<number>((resolve, reject) => {
          const audio = new Audio('books/letters-in-the-forest/assets/audio/spell-cast.wav');
          audio.addEventListener('loadedmetadata', () => resolve(audio.duration));
          audio.addEventListener('error', () => reject(new Error('解码失败')));
          audio.load();
        })
    );
    expect(duration).toBeCloseTo(1.3, 1);
  });
});

test.describe('纯文本模式', () => {
  test('移除全部增强，正文与链接完整，刷新后保持', async ({ page }) => {
    await openBook(page);
    const textOf = () =>
      page.evaluate(() => {
        const clone = document.querySelector('.book')!.cloneNode(true) as Element;
        clone.querySelectorAll('rt').forEach((e) => e.remove());
        return clone.textContent;
      });
    const before = await textOf();
    const dialog = await openSettings(page);
    await dialog.getByRole('switch', { name: '纯文本' }).click();
    await page.reload();
    await page.locator('.book').waitFor();

    expect(await textOf()).toBe(before);
    await expect(page.locator('.book :is(ruby, rt, .entity-ref, .cue, [role="button"])')).toHaveCount(0);
    expect(await page.locator('.chapter a').count()).toBeGreaterThan(0);
    const again = await openSettings(page);
    for (const name of ['注音', '特效', '音效']) {
      await expect(again.getByRole('switch', { name })).toBeDisabled();
    }
  });
});

test.describe('无障碍', () => {
  for (const theme of ['light', 'parchment', 'dark']) {
    test(`${theme}：正文与各面板没有 axe 违规`, async ({ page }) => {
      await openChapter(page, 'chapter-002');
      await page.evaluate((t) => localStorage.setItem('reader:v1:settings', JSON.stringify({ theme: t })), theme);
      await page.reload();
      await page.locator('.book').waitFor();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await page.locator('.toast').evaluate((e) => e.classList.remove('is-visible'));
      const scan = async (where: string) => {
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`), where).toEqual([]);
      };
      await scan('正文');
      await entity(page, '林遥').click();
      await scan('卡片');
      await page.keyboard.press('Escape');
      await (await toolbarButton(page, '目录')).click();
      await scan('目录');
      await page.keyboard.press('Escape');
      await openSettings(page);
      await scan('设置');
    });
  }
});
