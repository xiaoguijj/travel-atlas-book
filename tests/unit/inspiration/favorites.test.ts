import { describe, expect, it, vi } from 'vitest';
import {
  createInspirationFavoritesStore,
  INSPIRATION_FAVORITES_STORAGE_KEY,
  type FavoritesStorageLike,
} from '../../../src/data/inspiration/favorites';

function fakeStorage(initial: Record<string, string> = {}): FavoritesStorageLike & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem(key) {
      return data.get(key) ?? null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
  };
}

describe('灵感收藏仓储', () => {
  it('收藏与取消收藏切换状态，并写入版本化存储键', () => {
    const storage = fakeStorage();
    const store = createInspirationFavoritesStore(storage);

    const added = store.toggle('beijing-journal');
    expect(added).toEqual({ ok: true, favorite: true });
    expect(store.isFavorite('beijing-journal')).toBe(true);
    expect(JSON.parse(storage.data.get(INSPIRATION_FAVORITES_STORAGE_KEY) ?? '[]')).toEqual(['beijing-journal']);

    const removed = store.toggle('beijing-journal');
    expect(removed).toEqual({ ok: true, favorite: false });
    expect(store.isFavorite('beijing-journal')).toBe(false);
    expect(JSON.parse(storage.data.get(INSPIRATION_FAVORITES_STORAGE_KEY) ?? '[]')).toEqual([]);
  });

  it('多个作品可以同时收藏，顺序稳定', () => {
    const store = createInspirationFavoritesStore(fakeStorage());
    store.toggle('xian-collage');
    store.toggle('nanjing-journal');
    expect(store.isFavorite('xian-collage')).toBe(true);
    expect(store.isFavorite('nanjing-journal')).toBe(true);
    expect([...store.getSnapshot()]).toEqual(['xian-collage', 'nanjing-journal']);
  });

  it('刷新后从 localStorage 恢复收藏状态', () => {
    const storage = fakeStorage({
      [INSPIRATION_FAVORITES_STORAGE_KEY]: JSON.stringify(['beijing-journal', 'hangzhou-collage']),
    });
    const store = createInspirationFavoritesStore(storage);
    expect(store.isFavorite('beijing-journal')).toBe(true);
    expect(store.isFavorite('hangzhou-collage')).toBe(true);
  });

  it('损坏的 JSON、非数组、非字符串条目都不影响读取', () => {
    for (const raw of ['{broken', '"just-a-string"', '42', '[1, 2, {"a": 1}]']) {
      const store = createInspirationFavoritesStore(
        fakeStorage({ [INSPIRATION_FAVORITES_STORAGE_KEY]: raw }),
      );
      expect(store.getSnapshot().size).toBe(0);
      expect(store.isFavorite('beijing-journal')).toBe(false);
    }
  });

  it('重复 ID 与目录外的 ID 在读取时被清洗', () => {
    const store = createInspirationFavoritesStore(
      fakeStorage({
        [INSPIRATION_FAVORITES_STORAGE_KEY]: JSON.stringify([
          'beijing-journal',
          'beijing-journal',
          'renamed-work',
          'london-collage',
          'beijing-journal',
        ]),
      }),
    );
    expect([...store.getSnapshot()]).toEqual(['beijing-journal']);
  });

  it('目录外的作品 ID 不允许收藏', () => {
    const store = createInspirationFavoritesStore(fakeStorage());
    expect(store.toggle('not-a-work')).toEqual({ ok: false, error: expect.any(String) });
    expect(store.getSnapshot().size).toBe(0);
  });

  it('写入失败时返回明确错误，内存状态不变', () => {
    const storage = fakeStorage();
    const store = createInspirationFavoritesStore(storage);
    store.toggle('nanjing-collage');
    storage.setItem = () => {
      throw new Error('quota');
    };
    const result = store.toggle('beijing-journal');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.length).toBeGreaterThan(0);
    expect(store.isFavorite('beijing-journal')).toBe(false);
    expect(store.isFavorite('nanjing-collage')).toBe(true);
  });

  it('读取异常时按空收藏处理，不抛出', () => {
    const storage = fakeStorage();
    storage.getItem = () => {
      throw new Error('blocked');
    };
    const store = createInspirationFavoritesStore(storage);
    expect(store.getSnapshot().size).toBe(0);
  });

  it('没有可用存储时收藏返回失败，而不是假装成功', () => {
    const store = createInspirationFavoritesStore(null);
    const result = store.toggle('beijing-journal');
    expect(result.ok).toBe(false);
    expect(store.isFavorite('beijing-journal')).toBe(false);
  });

  it('状态变化会通知订阅者，取消订阅后不再通知', () => {
    const store = createInspirationFavoritesStore(fakeStorage());
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.toggle('beijing-collage');
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    store.toggle('beijing-collage');
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
