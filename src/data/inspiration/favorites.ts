import { getInspirationWork } from './catalog';

/**
 * 灵感收藏仓储（V1-13）：只存稳定作品 ID 的版本化 localStorage 方案。
 *
 * - 键名 `travel-atlas-book.inspiration.favorites.v1`，未来换结构时升版本号并迁移，不覆盖旧键。
 * - 不复制作品图片或完整作品数据；目录调整（改标题/换图）不影响已收藏 ID。
 * - 读取对脏数据宽容：损坏 JSON、非数组、非字符串条目、重复 ID、目录外 ID 一律清洗成空集合或忽略。
 * - 写入失败（配额、隐私模式、存储被禁用）返回明确失败结果，页面必须提示，不得假装收藏成功。
 * - 不修改现有 IndexedDB 数据库结构。
 */

export const INSPIRATION_FAVORITES_STORAGE_KEY = 'travel-atlas-book.inspiration.favorites.v1';

export interface FavoritesStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export type ToggleFavoriteResult = { ok: true; favorite: boolean } | { ok: false; error: string };

export interface InspirationFavoritesStore {
  /** 当前收藏的作品 ID 集合；引用只在变化时替换，可安全交给 useSyncExternalStore。 */
  getSnapshot(): ReadonlySet<string>;
  subscribe(listener: () => void): () => void;
  isFavorite(workId: string): boolean;
  /** 收藏/取消收藏；失败时不改变内存状态，由页面展示返回的错误。 */
  toggle(workId: string): ToggleFavoriteResult;
}

function readFavoriteIds(storage: FavoritesStorageLike | null): string[] {
  if (!storage) return [];
  let raw: string | null;
  try {
    raw = storage.getItem(INSPIRATION_FAVORITES_STORAGE_KEY);
  } catch {
    return [];
  }
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const unique = new Set(parsed.filter((entry): entry is string => typeof entry === 'string'));
  return [...unique].filter((workId) => getInspirationWork(workId) !== undefined);
}

function writeFavoriteIds(
  storage: FavoritesStorageLike | null,
  ids: ReadonlySet<string>,
): { ok: true } | { ok: false; error: string } {
  if (!storage) {
    return { ok: false, error: '这台设备当前不支持本地收藏' };
  }
  try {
    storage.setItem(INSPIRATION_FAVORITES_STORAGE_KEY, JSON.stringify([...ids]));
    return { ok: true };
  } catch {
    return { ok: false, error: '收藏没能写进这台设备，请检查浏览器存储设置后重试' };
  }
}

export function createInspirationFavoritesStore(
  storage: FavoritesStorageLike | null,
): InspirationFavoritesStore {
  let ids = new Set(readFavoriteIds(storage));
  const listeners = new Set<() => void>();

  return {
    getSnapshot() {
      return ids;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    isFavorite(workId) {
      return ids.has(workId);
    },
    toggle(workId) {
      if (!getInspirationWork(workId)) {
        return { ok: false, error: '这份作品已不在灵感目录中' };
      }
      const next = new Set(ids);
      const favorite = !next.has(workId);
      if (favorite) next.add(workId);
      else next.delete(workId);
      const written = writeFavoriteIds(storage, next);
      if (!written.ok) return written;
      ids = next;
      for (const listener of listeners) listener();
      return { ok: true, favorite };
    },
  };
}

function defaultFavoritesStorage(): FavoritesStorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export const inspirationFavorites = createInspirationFavoritesStore(defaultFavoritesStorage());
