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

function sanitizeRawFavoriteIds(raw: string | null): string[] {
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

type ReadFavoriteResult = { ok: boolean; ids: string[] };

/**
 * 读取异常单独标记（ok: false）：toggle 必须停手并报错，
 * 绝不能拿内存快照覆盖读不到的既有收藏。
 */
function readFavoriteIds(storage: FavoritesStorageLike | null): ReadFavoriteResult {
  if (!storage) return { ok: true, ids: [] };
  let raw: string | null;
  try {
    raw = storage.getItem(INSPIRATION_FAVORITES_STORAGE_KEY);
  } catch {
    return { ok: false, ids: [] };
  }
  return { ok: true, ids: sanitizeRawFavoriteIds(raw) };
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

function sameIds(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  if (a.size !== b.size) return false;
  for (const entry of a) {
    if (!b.has(entry)) return false;
  }
  return true;
}

/**
 * sync（可选）：注册跨标签页的存储写入通知。浏览器不会给发起写入的
 * 标签页发 storage 事件，所以本仓储的每个标签页都只靠 sync 接收别人的
 * 写入，并在自己每次写入前重新读一遍存储再合并，避免拿旧快照覆盖
 * 其他标签页刚写入的收藏。
 */
export function createInspirationFavoritesStore(
  storage: FavoritesStorageLike | null,
  sync?: (onExternalWrite: (raw: string | null) => void) => () => void,
): InspirationFavoritesStore {
  let ids = new Set(readFavoriteIds(storage).ids);
  const listeners = new Set<() => void>();

  sync?.((raw) => {
    const next = new Set(sanitizeRawFavoriteIds(raw));
    if (sameIds(ids, next)) return;
    ids = next;
    for (const listener of listeners) listener();
  });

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
      const fresh = readFavoriteIds(storage);
      if (!fresh.ok) {
        return { ok: false, error: '读不到这台设备的收藏记录，为避免覆盖已有收藏，本次操作没有写入' };
      }
      const next = new Set(fresh.ids);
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

export const inspirationFavorites = createInspirationFavoritesStore(
  defaultFavoritesStorage(),
  (onExternalWrite) => {
    if (typeof window === 'undefined') return () => {};
    const onStorage = (event: StorageEvent) => {
      if (event.key !== INSPIRATION_FAVORITES_STORAGE_KEY) return;
      onExternalWrite(event.newValue);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  },
);
