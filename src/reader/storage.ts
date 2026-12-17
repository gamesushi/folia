import { parseAnchor, type ReadingAnchor } from '../core/model/anchor';
import { normalizeSettings, type ReadingSettings } from '../core/model/settings';

/** 读者数据的持久化接口；将来可替换为 IndexedDB 或同步后端 */
export interface KeyValueStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

/** localStorage；被禁用或写满时退回内存，阅读不受影响，只是不跨会话保存 */
export function createBrowserStore(): KeyValueStore {
  const memory = new Map<string, string>();
  return {
    get(key) {
      if (memory.has(key)) return memory.get(key)!;
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, value);
        memory.delete(key);
      } catch {
        memory.set(key, value);
      }
    },
    remove(key) {
      memory.delete(key);
      try {
        localStorage.removeItem(key);
      } catch {
        /* 存储不可用时无需清理 */
      }
    },
  };
}

export interface Bookmark {
  anchor: ReadingAnchor;
  excerpt: string;
  createdAt: string;
}

/** 键名与品牌无关，带结构版本号；书籍数据按 book.id 隔离 */
const PREFIX = 'reader:v1';

export class ReaderStorage {
  private readonly store: KeyValueStore;
  private readonly bookId: string;

  constructor(store: KeyValueStore, bookId: string) {
    this.store = store;
    this.bookId = bookId;
  }

  loadSettings(fallback: Readonly<ReadingSettings>): ReadingSettings {
    return normalizeSettings(this.read(`${PREFIX}:settings`), fallback);
  }
  saveSettings(settings: ReadingSettings): void {
    this.store.set(`${PREFIX}:settings`, JSON.stringify(settings));
  }

  loadProgress(): ReadingAnchor | null {
    return parseAnchor(this.read(`${PREFIX}:progress:${this.bookId}`));
  }
  saveProgress(anchor: ReadingAnchor | null): void {
    const key = `${PREFIX}:progress:${this.bookId}`;
    if (anchor) this.store.set(key, JSON.stringify(anchor));
    else this.store.remove(key);
  }

  loadBookmarks(): Bookmark[] {
    const value = this.read(`${PREFIX}:bookmarks:${this.bookId}`);
    if (!Array.isArray(value)) return [];
    return value.flatMap((item: Record<string, unknown> | null) => {
      const anchor = parseAnchor(item?.anchor);
      if (!anchor) return [];
      return [
        {
          anchor,
          excerpt: typeof item?.excerpt === 'string' ? item.excerpt : '',
          createdAt: typeof item?.createdAt === 'string' ? item.createdAt : '',
        },
      ];
    });
  }
  saveBookmarks(bookmarks: readonly Bookmark[]): void {
    this.store.set(`${PREFIX}:bookmarks:${this.bookId}`, JSON.stringify(bookmarks));
  }

  /** 一次性提示是否已经出现过；调用即标记 */
  claimHint(name: string): boolean {
    const key = `${PREFIX}:hint:${name}`;
    if (this.store.get(key)) return false;
    this.store.set(key, '1');
    return true;
  }

  private read(key: string): unknown {
    const raw = this.store.get(key);
    if (raw === null) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
}
