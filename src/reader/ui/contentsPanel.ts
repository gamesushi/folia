import type { Book } from '../../core/model/book';
import type { Bookmark } from '../storage';
import { h, opensElsewhere } from '../dom';
import { chapterHref } from '../renderBook';
import { Panel } from './panel';

interface ContentsActions {
  goToChapter(chapterId: string): void;
  goToBookmark(bookmark: Bookmark): void;
  removeBookmark(bookmark: Bookmark): void;
}

/** 目录与书签 */
export class ContentsPanel {
  readonly element: HTMLDialogElement;
  private readonly panel: Panel;
  private readonly book: Book;
  private readonly actions: ContentsActions;
  private readonly links: HTMLAnchorElement[];
  private readonly bookmarks = h('section', { class: 'bookmarks', 'aria-labelledby': 'bookmarks-title' });

  constructor(book: Book, actions: ContentsActions) {
    this.book = book;
    this.actions = actions;
    this.links = book.chapters.map((chapter) =>
      h(
        'a',
        {
          href: chapterHref(chapter.id),
          onclick: (event: Event) => {
            if (opensElsewhere(event)) return;
            event.preventDefault();
            this.panel.close();
            actions.goToChapter(chapter.id);
          },
        },
        chapter.title
      )
    );
    this.element = h(
      'dialog',
      { class: 'panel panel-start', 'aria-labelledby': 'contents-title' },
      h(
        'div',
        { class: 'panel-header' },
        h('h2', { id: 'contents-title' }, '目录'),
        h('button', { type: 'button', class: 'text-button', onclick: () => this.panel.close() }, '关闭')
      ),
      h('nav', { 'aria-label': '章节' }, h('ol', { class: 'contents' }, ...this.links.map((link) => h('li', {}, link)))),
      this.bookmarks
    );
    this.panel = new Panel(this.element);
  }

  open(trigger: HTMLElement, bookmarks: readonly Bookmark[]): void {
    this.setBookmarks(bookmarks);
    this.panel.open(trigger);
  }

  setCurrentChapter(index: number | null): void {
    this.links.forEach((link, i) => {
      if (i === index) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  }

  setBookmarks(bookmarks: readonly Bookmark[]): void {
    const items = bookmarks.map((bookmark) => {
      const chapter = this.book.chapters.find((c) => c.id === bookmark.anchor.chapterId);
      const go = (): void => {
        this.panel.close();
        this.actions.goToBookmark(bookmark);
      };
      return h(
        'li',
        {},
        h(
          'button',
          { type: 'button', class: 'bookmark', onclick: go },
          h('span', {}, bookmark.excerpt || '（插图）'),
          h('small', {}, chapter?.title ?? '章节已移除')
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'text-button',
            'aria-label': `删除书签：${bookmark.excerpt || '插图'}`,
            onclick: () => this.actions.removeBookmark(bookmark),
          },
          '删除'
        )
      );
    });
    this.bookmarks.replaceChildren(
      h('h3', { id: 'bookmarks-title' }, '书签'),
      items.length > 0
        ? h('ul', {}, ...items)
        : h('p', { class: 'hint' }, '还没有书签。读到想记住的地方，点右上角的“书签”。')
    );
  }
}
