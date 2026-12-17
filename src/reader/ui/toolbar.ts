import { h } from '../dom';

interface ToolbarActions {
  openContents(trigger: HTMLElement): void;
  toggleBookmark(): void;
  openSettings(trigger: HTMLElement): void;
}

/** 顶部工具栏：向下读时收起，向上滚动、聚焦或回到开头时出现 */
export class Toolbar {
  readonly element: HTMLElement;
  private readonly chapter = h('span', { class: 'toolbar-chapter' });
  private readonly percent = h('span', { class: 'toolbar-percent' });
  private readonly bookmark: HTMLButtonElement;
  private lastScrollY = 0;

  constructor(actions: ToolbarActions) {
    const button = (label: string, onclick: (event: Event) => void, props = {}): HTMLButtonElement =>
      h('button', { type: 'button', class: 'text-button', onclick, ...props }, label);

    this.bookmark = button('书签', () => actions.toggleBookmark(), { 'aria-pressed': 'false' });
    this.element = h(
      'header',
      { class: 'toolbar' },
      button('目录', (e) => actions.openContents(e.currentTarget as HTMLElement), { 'aria-haspopup': 'dialog' }),
      h('p', { class: 'toolbar-status' }, this.chapter, this.percent),
      h(
        'div',
        { class: 'toolbar-end' },
        this.bookmark,
        button('设置', (e) => actions.openSettings(e.currentTarget as HTMLElement), { 'aria-haspopup': 'dialog' })
      )
    );
  }

  update(status: { chapter: string; progress: number; bookmarked: boolean; canBookmark: boolean }): void {
    this.chapter.textContent = status.chapter;
    this.percent.textContent = `${Math.round(status.progress * 100)}%`;
    this.bookmark.disabled = !status.canBookmark;
    this.bookmark.setAttribute('aria-pressed', String(status.bookmarked));
    this.bookmark.title = status.bookmarked ? '移除此处书签' : '在此处添加书签';
  }

  /** 由读者滚动引起的变化；程序跳转后调用 reveal() */
  followScroll(scrollY: number): void {
    const delta = scrollY - this.lastScrollY;
    if (scrollY < 80 || delta < -6) this.element.classList.remove('is-hidden');
    else if (delta > 6) this.element.classList.add('is-hidden');
    if (Math.abs(delta) > 6 || scrollY < 80) this.lastScrollY = scrollY;
  }

  reveal(scrollY: number): void {
    this.lastScrollY = scrollY;
    this.element.classList.remove('is-hidden');
  }
}
