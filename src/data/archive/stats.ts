import { getStampDefinition, stampDefinitions } from '../catalog/stamps';
import {
  CITY_IDS,
  type CityWish,
  type CollageCanvas,
  type JournalContent,
  type StampCollection,
  type TravelBook,
  type TravelPlan,
} from '../contracts';

/**
 * 个人档案统计（V1-12）。全部数字由业务仓储的原始记录派生：
 * 手账、邮票、愿望、计划各自只有一份存储，这里绝不复制第二份数据。
 *
 * 统计口径（与任务卡一致）：
 * - 手账总数 = books 表记录数；同一本手账同时有 Journal 和 Collage 也只算一本。
 * - Journal / Collage 创作数 = 对应内容非空的手账数（只影响创作数，不影响手账数）。
 * - 已收藏城市 = 静态邮票目录里能在收藏表中找到记录的六城数量。
 */

/** 只有空段落、没有文字也没有媒体块，才算「还没动笔」。与 journalDoc.isJournalBlank 同口径。 */
export function isJournalContentBlank(content: JournalContent | undefined): boolean {
  if (!content) return true;
  const doc = content.doc;
  if (!doc || doc.type !== 'doc' || !Array.isArray(doc.content)) return false;
  return countText(doc) === 0 && !hasMedia(doc);
}

function countText(node: { text?: string; content?: unknown[] }): number {
  if (typeof node.text === 'string') return node.text.trim().length;
  const children = Array.isArray(node.content) ? node.content : [];
  return children.reduce((sum: number, child) => sum + countText(child as typeof node), 0);
}

function hasMedia(node: { type?: string; content?: unknown[] }): boolean {
  if (node.type === 'atlasMedia') return true;
  const children = Array.isArray(node.content) ? node.content : [];
  return children.some((child) => hasMedia(child as typeof node));
}

/** 拼贴画布没有任何元素就算空；历史宽度（1200/1800）的旧档只要贴了东西就算创作。 */
export function isCollageBlank(canvas: CollageCanvas | undefined): boolean {
  if (!canvas) return true;
  return !Array.isArray(canvas.items) || canvas.items.length === 0;
}

export interface ArchiveStatsInput {
  books: TravelBook[];
  stampCollections: StampCollection[];
  wishes: CityWish[];
  plans: TravelPlan[];
}

export interface ArchiveStats {
  /** 手账总数（一本手账两种模式不重复计数）。 */
  bookCount: number;
  /** 已有非空 Journal 内容的手账数。 */
  journalCount: number;
  /** 已有非空 Collage 内容的手账数。 */
  collageCount: number;
  /** 邮票目录里的城市总数（六城）。 */
  totalStampCities: number;
  /** 已收藏邮票的城市数，只统计目录内、六城范围内的邮票。 */
  collectedCityCount: number;
  collectedCityIds: string[];
  wishCount: number;
  planCount: number;
}

export function computeArchiveStats(input: ArchiveStatsInput): ArchiveStats {
  const collectedCityIds = input.stampCollections
    .map((collection) => getStampDefinition(collection.stampId))
    .filter((stamp) => stamp !== undefined)
    .map((stamp) => stamp.cityId)
    .filter((cityId) => (CITY_IDS as readonly string[]).includes(cityId));

  return {
    bookCount: input.books.length,
    journalCount: input.books.filter((book) => !isJournalContentBlank(book.journal)).length,
    collageCount: input.books.filter((book) => !isCollageBlank(book.collage)).length,
    totalStampCities: stampDefinitions.length,
    collectedCityCount: new Set(collectedCityIds).size,
    collectedCityIds: [...new Set(collectedCityIds)],
    wishCount: input.wishes.length,
    planCount: input.plans.length,
  };
}
