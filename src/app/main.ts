import { BOOK_MODEL_VERSION, type Book } from '../core/model/book';
import { h } from '../reader/dom';
import { Reader } from '../reader/reader';
import { createBrowserStore } from '../reader/storage';

/** 地址参数 ?book=目录名 可以打开同一站点中的其他书 */
function selectedBook(): string {
  const requested = new URLSearchParams(location.search).get('book');
  if (requested && /^[\w-]+$/.test(requested)) return requested;
  return document.querySelector<HTMLMetaElement>('meta[name="reader-book"]')!.content;
}

async function loadBook(baseUrl: string): Promise<Book> {
  const response = await fetch(new URL('book.json', baseUrl));
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const book = (await response.json()) as Book;
  if (book.modelVersion !== BOOK_MODEL_VERSION) {
    throw new Error(`书籍数据版本 ${book.modelVersion} 与阅读器版本 ${BOOK_MODEL_VERSION} 不一致`);
  }
  return book;
}

async function start(host: HTMLElement): Promise<void> {
  const baseUrl = new URL(`books/${selectedBook()}/`, document.baseURI).href;
  try {
    const book = await loadBook(baseUrl);
    new Reader({ book, baseUrl, host, store: createBrowserStore() });
  } catch (error) {
    console.error('书籍加载失败', error);
    host.replaceChildren(
      h(
        'div',
        { class: 'notice', role: 'alert' },
        h('p', {}, '这本书没有打开。请检查网络连接后重试。'),
        h('button', { type: 'button', class: 'text-button', onclick: () => void start(host) }, '重试')
      )
    );
  }
}

void start(document.getElementById('app')!);
