/**
 * 阅读器控制器：把书籍、设置、位置、面板与增强组装在一起。
 * 依赖方向：模型 ← 渲染 / 视口 ← 本模块；增强模块只通过这里的回调参与，不接触正文排版。
 */
import { createStore, type StoreApi } from 'zustand/vanilla';
import { createAnchor, createProgressMeter, resolveAnchor, type ReadingAnchor } from '../core/model/anchor';
import type { Book } from '../core/model/book';
import { DEFAULT_SETTINGS, normalizeSettings, type ReadingSettings } from '../core/model/settings';
import { flowText } from '../core/model/text';
import { CueController } from '../immersion/cueController';
import { EntityCard } from '../knowledge/entityCard';
import { h, isActivationKey, opensElsewhere } from './dom';
import { assetUrl, renderBook, type RenderedBook } from './renderBook';
import { ReaderStorage, type Bookmark, type KeyValueStore } from './storage';
import { ContentsPanel } from './ui/contentsPanel';
import { SettingsPanel } from './ui/settingsPanel';
import { Toast } from './ui/toast';
import { Toolbar } from './ui/toolbar';
import { ReadingViewport, type ViewPosition } from './viewport';

const SAVE_DELAY = 300;
const EXCERPT_LENGTH = 32;

export interface ReaderOptions {
  book: Book;
  baseUrl: string;
  host: HTMLElement;
  store: KeyValueStore;
}

export class Reader {
  private readonly book: Book;
  private readonly baseUrl: string;
  private readonly storage: ReaderStorage;
  private readonly defaults: ReadingSettings;
  private readonly settings: StoreApi<ReadingSettings>;
  private readonly progressOf: ReturnType<typeof createProgressMeter>;

  private readonly viewport = new ReadingViewport();
  private readonly main = h('main', { class: 'page' });
  private readonly toast = new Toast();
  private readonly returnButton: HTMLButtonElement;
  private readonly toolbar: Toolbar;
  private readonly contents: ContentsPanel;
  private readonly settingsPanel: SettingsPanel;
  private readonly card: EntityCard;
  private readonly cues: CueController;

  private readonly abort = new AbortController();
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  private rendered!: RenderedBook;
  private bookmarks: Bookmark[];
  /** 最近一次确认的阅读位置；null 表示停在封面 */
  private position: ViewPosition | null = null;
  /** 跳转之前的位置，供“返回刚才的位置”使用 */
  private returnPosition: ViewPosition | null = null;
  private jumpedTo = 0;
  private saveTimer = 0;
  private scrollFrame = 0;
  private viewportWidth = window.innerWidth;

  constructor({ book, baseUrl, host, store }: ReaderOptions) {
    this.book = book;
    this.baseUrl = baseUrl;
    this.storage = new ReaderStorage(store, book.id);
    this.progressOf = createProgressMeter(book);
    this.bookmarks = this.storage.loadBookmarks();

    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    this.defaults = {
      ...DEFAULT_SETTINGS,
      theme: prefersDark ? 'dark' : (book.defaultTheme ?? DEFAULT_SETTINGS.theme),
    };
    this.settings = createStore<ReadingSettings>(() => this.storage.loadSettings(this.defaults));

    this.toolbar = new Toolbar({
      openContents: (trigger) => this.contents.open(trigger, this.bookmarks),
      toggleBookmark: () => this.toggleBookmark(),
      openSettings: (trigger) => this.settingsPanel.open(trigger),
    });
    this.contents = new ContentsPanel(book, {
      goToChapter: (id) => this.goToChapter(id),
      goToBookmark: (bookmark) => this.goToAnchor(bookmark.anchor),
      removeBookmark: (bookmark) => this.removeBookmark(bookmark),
    });
    this.settingsPanel = new SettingsPanel({
      change: (patch) => this.changeSettings(patch),
      reset: () => this.changeSettings(this.defaults),
    });
    this.card = new EntityCard(book.entities, baseUrl);
    this.returnButton = h(
      'button',
      { type: 'button', class: 'return-button', hidden: true, onclick: () => this.goBack() },
      '返回刚才的位置'
    );

    const layer = h('div', { class: 'effect-layer', 'aria-hidden': 'true' });
    this.main.append(layer);
    this.cues = new CueController(layer, this.settings.getState(), (id) => {
      const sound = book.sounds[id];
      return sound ? assetUrl(baseUrl, sound.src, 'audio') : null;
    });

    document.documentElement.lang = book.language;
    document.title = book.title;
    this.applySettings(this.settings.getState());
    this.renderContent();
    host.replaceChildren(
      this.toolbar.element,
      this.main,
      this.returnButton,
      this.contents.element,
      this.settingsPanel.element,
      this.card.element,
      this.toast.element
    );
    this.listen();
    this.restoreInitialPosition();
  }

  destroy(): void {
    this.flushProgress();
    this.abort.abort();
    cancelAnimationFrame(this.scrollFrame);
    this.cues.destroy();
    this.toast.hide();
  }

  // -------------------------------------------------------------- 正文

  private renderContent(): void {
    this.cues.stop();
    const previous = this.rendered?.root;
    this.rendered = renderBook(this.book, {
      baseUrl: this.baseUrl,
      enhancements: !this.settings.getState().plain,
    });
    if (previous) previous.replaceWith(this.rendered.root);
    else this.main.append(this.rendered.root);
    this.viewport.setBlocks(this.rendered.blocks);
    this.syncCues();
  }

  /** 当前设置下没有反应的文字不显示为可点击，也不进入焦点顺序 */
  private syncCues(): void {
    for (const [element, { cue }] of this.rendered.triggers) {
      if (!cue) continue;
      const active = this.cues.isActive(cue);
      element.classList.toggle('is-active', active);
      if (active) {
        element.setAttribute('role', 'button');
        element.tabIndex = 0;
      } else {
        element.removeAttribute('role');
        element.removeAttribute('tabindex');
      }
    }
  }

  private activate(element: HTMLElement): void {
    const enhancement = this.rendered.triggers.get(element);
    if (!enhancement) return;
    if (enhancement.entityId) {
      this.card.open(enhancement.entityId, element, this.rendered.root.getBoundingClientRect());
      return;
    }
    const { cue } = enhancement;
    if (!cue || !this.cues.isActive(cue)) return;
    this.cues.trigger(element, cue);

    if (cue.soundId && !this.settings.getState().sound && this.storage.claimHint('sound')) {
      this.toast.show('这里还配有音效', {
        duration: 8000,
        action: {
          label: '开启音效',
          run: () => {
            this.changeSettings({ sound: true });
            this.cues.trigger(element, { soundId: cue.soundId });
          },
        },
      });
    }
  }

  // -------------------------------------------------------------- 设置

  private changeSettings(patch: Partial<ReadingSettings>): void {
    const previous = this.settings.getState();
    const next = normalizeSettings({ ...previous, ...patch }, this.defaults);
    this.settings.setState(next);
    this.storage.saveSettings(next);

    this.viewport.keepPosition(() => {
      this.applySettings(next);
      if (next.plain !== previous.plain) {
        this.card.close();
        this.renderContent();
      }
    });
    this.refreshStatus();
  }

  private applySettings(settings: ReadingSettings): void {
    const root = document.documentElement;
    const layoutChanged =
      root.style.getPropertyValue('--font-size') !== `${settings.fontSize}px` ||
      root.style.getPropertyValue('--line-height') !== `${settings.lineHeight}` ||
      root.style.getPropertyValue('--measure') !== `${settings.measure}em`;
    if (layoutChanged) this.cues.stop();

    root.dataset.theme = settings.theme;
    root.style.setProperty('--font-size', `${settings.fontSize}px`);
    root.style.setProperty('--line-height', `${settings.lineHeight}`);
    root.style.setProperty('--measure', `${settings.measure}em`);
    root.classList.toggle('hide-ruby', !settings.ruby);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', getComputedStyle(root).getPropertyValue('--paper').trim());

    this.cues.update(settings);
    if (this.rendered) this.syncCues();
    this.settingsPanel.update(settings, this.reducedMotion.matches);
  }

  // -------------------------------------------------------------- 位置与导航

  private restoreInitialPosition(): void {
    history.scrollRestoration = 'manual';
    const linked = this.chapterFromHash();
    const saved = this.storage.loadProgress();
    const resolved = saved && resolveAnchor(this.book, saved);

    if (linked !== null) {
      this.viewport.show({ chapterIndex: linked, blockIndex: 0, offset: 0, delta: 0 });
    } else if (resolved) {
      this.viewport.show({ ...resolved, delta: 0 });
      this.toast.show(`已回到上次读到的地方：${this.book.chapters[resolved.chapterIndex].title}`);
    }
    this.toolbar.reveal(window.scrollY);
    this.refreshStatus();
  }

  /** 读取并清除地址中的章节，避免刷新时盖过已保存的阅读位置 */
  private chapterFromHash(): number | null {
    const match = /^#\/([\w.-]+)$/.exec(location.hash);
    if (!match) return null;
    history.replaceState(null, '', location.pathname + location.search);
    const index = this.book.chapters.findIndex((c) => c.id === match[1]);
    return index < 0 ? null : index;
  }

  private goToChapter(chapterId: string): void {
    const chapterIndex = this.book.chapters.findIndex((c) => c.id === chapterId);
    if (chapterIndex >= 0) this.jump({ chapterIndex, blockIndex: 0, offset: 0, delta: 0 });
  }

  private goToAnchor(anchor: ReadingAnchor): void {
    const resolved = resolveAnchor(this.book, anchor);
    if (resolved) this.jump({ ...resolved, delta: 0 });
    else this.toast.show('书签所在的章节已经不在这本书里');
  }

  private jump(target: ViewPosition): void {
    this.returnPosition = this.viewport.capture();
    this.viewport.show(target);
    this.returnButton.hidden = this.returnPosition === null;
    this.jumpedTo = window.scrollY;
    this.toolbar.reveal(window.scrollY);
    this.positionChanged();
  }

  private goBack(): void {
    this.viewport.show(this.returnPosition);
    this.forgetReturnPosition();
    this.toolbar.reveal(window.scrollY);
    this.positionChanged();
  }

  private forgetReturnPosition(): void {
    this.returnPosition = null;
    this.returnButton.hidden = true;
  }

  private positionChanged(): void {
    this.refreshStatus();
    window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => this.flushProgress(), SAVE_DELAY);
  }

  private flushProgress(): void {
    window.clearTimeout(this.saveTimer);
    this.position = this.viewport.capture();
    this.storage.saveProgress(this.anchorAt(this.position));
  }

  private anchorAt(position: ViewPosition | null): ReadingAnchor | null {
    return position && createAnchor(this.book, position.chapterIndex, position.blockIndex, position.offset);
  }

  private refreshStatus(): void {
    const position = (this.position = this.viewport.capture());
    const bookmarked = position !== null && this.bookmarkAt(position) !== undefined;
    this.contents.setCurrentChapter(position?.chapterIndex ?? null);
    this.toolbar.update({
      chapter: position ? this.book.chapters[position.chapterIndex].title : this.book.title,
      progress: !position
        ? 0
        : this.viewport.atEnd()
          ? 1
          : this.progressOf(position.chapterIndex, position.blockIndex, position.offset),
      bookmarked,
      canBookmark: position !== null,
    });
  }

  // -------------------------------------------------------------- 书签

  /** 同一段落只保留一个书签 */
  private bookmarkAt({ chapterIndex, blockIndex }: ViewPosition): Bookmark | undefined {
    return this.bookmarks.find(({ anchor }) => {
      const resolved = resolveAnchor(this.book, anchor);
      return resolved?.chapterIndex === chapterIndex && resolved.blockIndex === blockIndex;
    });
  }

  private toggleBookmark(): void {
    const position = this.viewport.capture();
    const anchor = this.anchorAt(position);
    if (!position || !anchor) return;
    const existing = this.bookmarkAt(position);
    if (existing) {
      this.removeBookmark(existing);
      this.toast.show('已移除书签');
      return;
    }
    const text = flowText(this.book.chapters[position.chapterIndex].blocks[position.blockIndex]);
    const rest = text.slice(anchor.offset);
    const excerpt = Array.from(rest).slice(0, EXCERPT_LENGTH).join('');
    this.setBookmarks([
      ...this.bookmarks,
      { anchor, excerpt: excerpt.length < rest.length ? `${excerpt}…` : excerpt, createdAt: new Date().toISOString() },
    ]);
    this.toast.show('已添加书签，可在目录中找到');
  }

  private removeBookmark(bookmark: Bookmark): void {
    this.setBookmarks(this.bookmarks.filter((b) => b !== bookmark));
  }

  private setBookmarks(bookmarks: Bookmark[]): void {
    const order = (b: Bookmark): number => {
      const at = resolveAnchor(this.book, b.anchor);
      return at ? this.progressOf(at.chapterIndex, at.blockIndex, at.offset) : Infinity;
    };
    this.bookmarks = [...bookmarks].sort((a, b) => order(a) - order(b));
    this.storage.saveBookmarks(this.bookmarks);
    this.contents.setBookmarks(this.bookmarks);
    this.refreshStatus();
  }

  // -------------------------------------------------------------- 事件

  private listen(): void {
    const { signal } = this.abort;

    this.main.addEventListener('click', (event) => this.onClick(event), { signal });
    this.main.addEventListener(
      'keydown',
      (event) => {
        const trigger = this.triggerOf(event);
        if (!trigger || !isActivationKey(event)) return;
        event.preventDefault();
        this.activate(trigger);
      },
      { signal }
    );

    window.addEventListener(
      'scroll',
      () => {
        if (this.scrollFrame) return;
        this.scrollFrame = requestAnimationFrame(() => {
          this.scrollFrame = 0;
          this.toolbar.followScroll(window.scrollY);
          // 从跳转处继续读下去，说明不打算返回了
          if (Math.abs(window.scrollY - this.jumpedTo) > window.innerHeight * 1.5) this.forgetReturnPosition();
          this.positionChanged();
        });
      },
      { signal, passive: true }
    );

    // 事件触发时浏览器已经按新宽度重排，因此以重排前记录的位置为准。
    // 移动端地址栏收放只改变高度，不影响排版。
    window.addEventListener(
      'resize',
      () => {
        if (window.innerWidth === this.viewportWidth) return;
        this.viewportWidth = window.innerWidth;
        this.cues.stop();
        this.card.close();
        this.viewport.show(this.position);
        this.refreshStatus();
      },
      { signal }
    );

    window.addEventListener('pagehide', () => this.flushProgress(), { signal });
    document.addEventListener('visibilitychange', () => document.hidden && this.flushProgress(), { signal });
    window.addEventListener(
      'hashchange',
      () => {
        const index = this.chapterFromHash();
        if (index !== null) this.goToChapter(this.book.chapters[index].id);
      },
      { signal }
    );
    this.reducedMotion.addEventListener(
      'change',
      () => this.settingsPanel.update(this.settings.getState(), this.reducedMotion.matches),
      { signal }
    );
  }

  private onClick(event: MouseEvent): void {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#/"]');
    if (link) {
      if (opensElsewhere(event)) return;
      event.preventDefault();
      this.goToChapter(link.getAttribute('href')!.slice(2));
      return;
    }
    const trigger = this.triggerOf(event);
    // 拖选文字时松开鼠标也会产生 click，不应被当成点击
    if (trigger && window.getSelection()?.isCollapsed !== false) this.activate(trigger);
  }

  private triggerOf(event: Event): HTMLElement | null {
    const element = (event.target as Element).closest<HTMLElement>('[role="button"]');
    return element && this.rendered.triggers.has(element) ? element : null;
  }
}
