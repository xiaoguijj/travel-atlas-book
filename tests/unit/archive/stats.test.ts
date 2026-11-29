import { describe, expect, it } from 'vitest';
import {
  computeAchievements,
  computeArchiveStats,
  isCollageBlank,
  isJournalContentBlank,
  type ArchiveStatsInput,
} from '../../../src/data/archive';
import { stampDefinitions } from '../../../src/data/catalog';
import type { StampCollection, TravelBook, TravelPlan } from '../../../src/data/contracts';
import { createCollage, createJournal, createPlan } from '../helpers';

const emptyInput: ArchiveStatsInput = { books: [], stampCollections: [], wishes: [], plans: [] };

function book(overrides: Partial<TravelBook> = {}): TravelBook {
  return {
    id: 'book-1',
    cityId: 'nanjing',
    title: '南京手账',
    createdAt: '2026-11-22T00:00:00.000Z',
    updatedAt: '2026-11-22T00:00:00.000Z',
    ...overrides,
  };
}

describe('archive stats', () => {
  it('reports all zeros for a brand-new archive', () => {
    const stats = computeArchiveStats(emptyInput);
    expect(stats).toMatchObject({
      bookCount: 0,
      journalCount: 0,
      collageCount: 0,
      collectedCityCount: 0,
      wishCount: 0,
      planCount: 0,
      totalStampCities: stampDefinitions.length,
    });
  });

  it('counts a book with both modes only once in the book total', () => {
    const stats = computeArchiveStats({
      ...emptyInput,
      books: [book({ journal: createJournal(), collage: createCollage() })],
    });
    expect(stats.bookCount).toBe(1);
    expect(stats.journalCount).toBe(1);
    expect(stats.collageCount).toBe(1);
  });

  it('ignores blank journals and empty collages when counting creations', () => {
    const stats = computeArchiveStats({
      ...emptyInput,
      books: [
        book({ id: 'a' }),
        book({ id: 'b', journal: { doc: { type: 'doc', content: [{ type: 'paragraph' }] } } }),
        book({ id: 'c', collage: { width: 2133, height: 1600, items: [] } }),
      ],
    });
    expect(stats.bookCount).toBe(3);
    expect(stats.journalCount).toBe(0);
    expect(stats.collageCount).toBe(0);
  });

  it('counts legacy-width collages with items as creations', () => {
    const legacy = { ...createCollage(), width: 1200 as const };
    expect(isCollageBlank(legacy)).toBe(false);
  });

  it('counts collected cities from the stamp catalogue only, deduped', () => {
    const collections: StampCollection[] = [
      { stampId: 'nanjing-postmark', collectedAt: '2026-11-22T00:00:00.000Z' },
      { stampId: 'hangzhou-postmark', collectedAt: '2026-11-22T01:00:00.000Z' },
      { stampId: 'hangzhou-postmark', collectedAt: '2026-11-22T02:00:00.000Z' },
      { stampId: 'unknown-postmark', collectedAt: '2026-11-22T03:00:00.000Z' },
    ];
    const stats = computeArchiveStats({ ...emptyInput, stampCollections: collections });
    expect(stats.collectedCityCount).toBe(2);
    expect(stats.collectedCityIds.sort()).toEqual(['hangzhou', 'nanjing']);
  });

  it('counts wishes and plans as stored rows', () => {
    const plans: TravelPlan[] = [createPlan(), createPlan({ id: 'plan-2', title: '杭州一日' })];
    const stats = computeArchiveStats({
      ...emptyInput,
      wishes: [
        { cityId: 'nanjing', note: '', createdAt: '2026-11-22T00:00:00.000Z', updatedAt: '2026-11-22T00:00:00.000Z' },
      ],
      plans,
    });
    expect(stats.wishCount).toBe(1);
    expect(stats.planCount).toBe(2);
  });
});

describe('journal / collage blank checks', () => {
  it('treats undefined and empty-paragraph journals as blank', () => {
    expect(isJournalContentBlank(undefined)).toBe(true);
    expect(isJournalContentBlank({ doc: { type: 'doc', content: [{ type: 'paragraph' }] } })).toBe(true);
    expect(isJournalContentBlank(createJournal())).toBe(false);
  });

  it('treats a damaged journal with null nodes as content instead of crashing', () => {
    // journal-safety 同款损坏样本：doc.content 里混入 null，统计必须不抛异常。
    const damaged = { doc: { type: 'doc', content: [null] } } as unknown as Parameters<typeof isJournalContentBlank>[0];
    expect(isJournalContentBlank(damaged)).toBe(false);
    const stats = computeArchiveStats({ ...emptyInput, books: [book({ journal: damaged })] });
    expect(stats.bookCount).toBe(1);
    expect(stats.journalCount).toBe(1);
  });

  it('skips damaged children deep inside paragraphs without throwing', () => {
    const damaged = {
      doc: {
        type: 'doc',
        content: [
          { type: 'paragraph', content: [null, '不是节点的字符串', { type: 'text', text: '仍然可读' }] },
        ],
      },
    } as unknown as Parameters<typeof isJournalContentBlank>[0];
    expect(isJournalContentBlank(damaged)).toBe(false);
  });

  it('keeps a paragraph with only damaged children from crashing the count', () => {
    const damaged = {
      doc: { type: 'doc', content: [{ type: 'paragraph', content: [null] }] },
    } as unknown as Parameters<typeof isJournalContentBlank>[0];
    expect(isJournalContentBlank(damaged)).toBe(true);
  });

  it('ignores media-free malformed wrappers without throwing', () => {
    const damaged = {
      doc: { type: 'doc', content: [{ type: 'unknownBlock', content: 42 }] },
    } as unknown as Parameters<typeof isJournalContentBlank>[0];
    expect(isJournalContentBlank(damaged)).toBe(true);
  });
});

describe('achievements', () => {
  it('keeps every medal locked on an empty archive', () => {
    const achievements = computeAchievements(computeArchiveStats(emptyInput));
    expect(achievements).toHaveLength(6);
    expect(achievements.every((item) => !item.unlocked)).toBe(true);
  });

  it('unlocks 初次启程 with the first collected city', () => {
    const stats = computeArchiveStats({
      ...emptyInput,
      stampCollections: [{ stampId: 'nanjing-postmark', collectedAt: '2026-11-22T00:00:00.000Z' }],
    });
    const byId = new Map(computeAchievements(stats).map((item) => [item.id, item]));
    expect(byId.get('first-city')?.unlocked).toBe(true);
    expect(byId.get('first-book')?.unlocked).toBe(false);
    expect(byId.get('all-cities')?.unlocked).toBe(false);
  });

  it('unlocks 旅途执笔 / 纸上旅人 / 拼贴艺术家 from real book content', () => {
    const stats = computeArchiveStats({
      ...emptyInput,
      books: [book({ journal: createJournal(), collage: createCollage() })],
    });
    const byId = new Map(computeAchievements(stats).map((item) => [item.id, item]));
    expect(byId.get('first-book')?.unlocked).toBe(true);
    expect(byId.get('first-journal')?.unlocked).toBe(true);
    expect(byId.get('first-collage')?.unlocked).toBe(true);
    expect(byId.get('first-plan')?.unlocked).toBe(false);
  });

  it('does not unlock 纸上旅人 for a blank journal or 拼贴艺术家 for an empty collage', () => {
    const stats = computeArchiveStats({ ...emptyInput, books: [book()] });
    const byId = new Map(computeAchievements(stats).map((item) => [item.id, item]));
    expect(byId.get('first-book')?.unlocked).toBe(true);
    expect(byId.get('first-journal')?.unlocked).toBe(false);
    expect(byId.get('first-collage')?.unlocked).toBe(false);
  });

  it('unlocks 行程规划师 with the first plan', () => {
    const stats = computeArchiveStats({ ...emptyInput, plans: [createPlan()] });
    const byId = new Map(computeAchievements(stats).map((item) => [item.id, item]));
    expect(byId.get('first-plan')?.unlocked).toBe(true);
  });

  it('unlocks 六城探索者 only when every core city stamp is collected', () => {
    const fiveCities = ['nanjing', 'shanghai', 'xian', 'beijing', 'hangzhou'];
    const five = computeArchiveStats({
      ...emptyInput,
      stampCollections: fiveCities.map((cityId, index) => ({
        stampId: `${cityId}-postmark`,
        collectedAt: `2026-11-2${index}T00:00:00.000Z`,
      })),
    });
    expect(new Map(computeAchievements(five).map((item) => [item.id, item])).get('all-cities')?.unlocked).toBe(false);

    const all = computeArchiveStats({
      ...emptyInput,
      stampCollections: [...fiveCities, 'chengdu'].map((cityId, index) => ({
        stampId: `${cityId}-postmark`,
        collectedAt: `2026-11-2${index}T00:00:00.000Z`,
      })),
    });
    expect(new Map(computeAchievements(all).map((item) => [item.id, item])).get('all-cities')?.unlocked).toBe(true);
  });

  it('recomputes honestly when content is deleted', () => {
    const withBook = computeArchiveStats({ ...emptyInput, books: [book({ journal: createJournal() })] });
    expect(computeAchievements(withBook).find((item) => item.id === 'first-journal')?.unlocked).toBe(true);

    const withoutBook = computeArchiveStats(emptyInput);
    expect(computeAchievements(withoutBook).find((item) => item.id === 'first-journal')?.unlocked).toBe(false);
  });
});
