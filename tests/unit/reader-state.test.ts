import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, normalizeSettings } from '../../src/core/model/settings';
import { createBrowserStore, ReaderStorage, type KeyValueStore } from '../../src/reader/storage';

const memory = (initial: Record<string, string> = {}): KeyValueStore & { data: Map<string, string> } => {
  const data = new Map(Object.entries(initial));
  return {
    data,
    get: (key) => data.get(key) ?? null,
    set: (key, value) => void data.set(key, value),
    remove: (key) => void data.delete(key),
  };
};
const anchor = { bookId: 'b', chapterId: 'c', blockId: 'x', offset: 3, quote: '原文片段', blockIndex: 1 };

describe('阅读设置', () => {
  it('默认不开启音效', () => {
    expect(DEFAULT_SETTINGS.sound).toBe(false);
  });

  it('逐字段校验：越界值夹取，类型错误回退，其余保留', () => {
    expect(
      normalizeSettings({ theme: 'dark', fontSize: 999, lineHeight: '2', measure: Number.NaN, sound: 1, ruby: false, extra: 1 })
    ).toEqual({ ...DEFAULT_SETTINGS, theme: 'dark', fontSize: 30, ruby: false });
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
  });
});

describe('读者数据', () => {
  it('进度与书签按书籍隔离，设置共用', () => {
    const store = memory();
    const first = new ReaderStorage(store, 'one');
    const second = new ReaderStorage(store, 'two');
    first.saveProgress({ ...anchor, bookId: 'one' });
    first.saveBookmarks([{ anchor, excerpt: '原文', createdAt: '2026-01-01T00:00:00Z' }]);
    first.saveSettings({ ...DEFAULT_SETTINGS, fontSize: 22 });
    expect(second.loadProgress()).toBeNull();
    expect(second.loadBookmarks()).toEqual([]);
    expect(second.loadSettings(DEFAULT_SETTINGS).fontSize).toBe(22);
    expect(first.loadProgress()).toEqual({ ...anchor, bookId: 'one' });
    expect(first.loadBookmarks()).toHaveLength(1);
    first.saveProgress(null);
    expect(first.loadProgress()).toBeNull();
  });

  it('键名不含品牌名', () => {
    const store = memory();
    const storage = new ReaderStorage(store, 'demo');
    storage.saveSettings(DEFAULT_SETTINGS);
    storage.saveProgress(anchor);
    storage.claimHint('sound');
    expect([...store.data.keys()].join()).not.toMatch(/folia|sushi/i);
  });

  it('跳过损坏的书签', () => {
    const storage = new ReaderStorage(memory({ 'reader:v1:bookmarks:b': JSON.stringify([null, 1, { anchor }, {}]) }), 'b');
    expect(storage.loadBookmarks()).toEqual([{ anchor, excerpt: '', createdAt: '' }]);
  });
});

describe('存储不可用', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('写满或被禁用时退回内存', () => {
    const denied = () => {
      throw new Error('QuotaExceededError');
    };
    vi.stubGlobal('localStorage', { getItem: denied, setItem: denied, removeItem: denied });
    const store = createBrowserStore();
    store.set('k', 'v');
    expect(store.get('k')).toBe('v');
    store.remove('k');
    expect(store.get('k')).toBeNull();
  });
});
