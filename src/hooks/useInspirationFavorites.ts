import { useCallback, useSyncExternalStore } from 'react';
import { inspirationFavorites, type InspirationFavoritesStore, type ToggleFavoriteResult } from '../data/inspiration';

/**
 * 灵感收藏的页面钩子：卡片、详情弹窗、收藏筛选共用同一个 store，
 * 因此收藏状态在任何位置切换后都立即保持一致。
 */
export function useInspirationFavorites(store: InspirationFavoritesStore = inspirationFavorites) {
  const favoriteIds = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);

  const isFavorite = useCallback((workId: string) => favoriteIds.has(workId), [favoriteIds]);

  const toggle = useCallback(
    (workId: string): ToggleFavoriteResult => store.toggle(workId),
    [store],
  );

  return { favoriteIds, isFavorite, toggle };
}
