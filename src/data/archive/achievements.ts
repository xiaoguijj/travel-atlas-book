import type { ArchiveStats } from './stats';

/**
 * 旅行成就（V1-12）：六枚复古勋章，全部由档案统计派生。
 * 不新增数据表、不记录历史解锁——内容被删除后按当前数据重新计算，
 * 勋章定义与解锁条件固定写在这里，保证口径一致。
 */

export interface AchievementDefinition {
  id: string;
  title: string;
  /** 未解锁时展示的解锁条件。 */
  condition: string;
}

export interface AchievementState extends AchievementDefinition {
  unlocked: boolean;
}

export const achievementDefinitions: readonly AchievementDefinition[] = [
  { id: 'first-city', title: '初次启程', condition: '收藏第一座城市的邮票' },
  { id: 'first-book', title: '旅途执笔', condition: '创建第一本旅行手账' },
  { id: 'first-journal', title: '纸上旅人', condition: '完成第一篇非空 Journal' },
  { id: 'first-collage', title: '拼贴艺术家', condition: '完成第一份非空 Collage' },
  { id: 'first-plan', title: '行程规划师', condition: '创建第一份旅行计划' },
  { id: 'all-cities', title: '六城探索者', condition: '收藏全部六座核心城市的邮票' },
];

/** 按当前数据计算每枚勋章是否达成；定义顺序即展示顺序。 */
export function computeAchievements(stats: ArchiveStats): AchievementState[] {
  const unlockedById: Record<string, boolean> = {
    'first-city': stats.collectedCityCount >= 1,
    'first-book': stats.bookCount >= 1,
    'first-journal': stats.journalCount >= 1,
    'first-collage': stats.collageCount >= 1,
    'first-plan': stats.planCount >= 1,
    'all-cities': stats.collectedCityCount >= stats.totalStampCities && stats.totalStampCities > 0,
  };
  return achievementDefinitions.map((definition) => ({
    ...definition,
    unlocked: unlockedById[definition.id] ?? false,
  }));
}
