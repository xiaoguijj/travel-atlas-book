import { describe, expect, it } from 'vitest';
import { CITY_IDS } from '../../../src/data/contracts';
import { getCityById } from '../../../src/data/cities';
import {
  getInspirationWork,
  INSPIRATION_CITY_FILTER_ORDER,
  inspirationWorks,
  listInspirationWorks,
} from '../../../src/data/inspiration/catalog';

describe('灵感作品静态目录', () => {
  it('恰好收录 12 份作品，每座城市两份（Journal + Collage）', () => {
    expect(inspirationWorks).toHaveLength(12);
    for (const cityId of CITY_IDS) {
      const cityWorks = inspirationWorks.filter((work) => work.cityId === cityId);
      expect(cityWorks.map((work) => work.mode).sort()).toEqual(['collage', 'journal']);
    }
  });

  it('作品 ID 稳定唯一，且符合 <cityId>-<mode> 形状', () => {
    const ids = inspirationWorks.map((work) => work.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const work of inspirationWorks) {
      expect(work.id).toBe(`${work.cityId}-${work.mode}`);
    }
  });

  it('城市筛选顺序为全部之外的六城固定顺序', () => {
    expect(INSPIRATION_CITY_FILTER_ORDER).toEqual(['beijing', 'shanghai', 'nanjing', 'hangzhou', 'chengdu', 'xian']);
  });

  it('展示顺序按城市筛选顺序排列，每城先 Journal 后 Collage', () => {
    const ordered = INSPIRATION_CITY_FILTER_ORDER.flatMap((cityId) => [
      `${cityId}-journal`,
      `${cityId}-collage`,
    ]);
    expect(inspirationWorks.map((work) => work.id)).toEqual(ordered);
  });

  it('每份作品都有城市、标题、介绍、图片文件名、替代文本和文化元素', () => {
    for (const work of inspirationWorks) {
      expect(getCityById(work.cityId)).toBeDefined();
      expect(work.title.trim().length).toBeGreaterThan(0);
      expect(work.description.trim().length).toBeGreaterThan(10);
      expect(work.image).toBe(`${work.id}.webp`);
      expect(work.alt).toContain(work.title);
      expect(work.tags.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('按 ID 查询作品，未知 ID 返回 undefined', () => {
    expect(getInspirationWork('beijing-journal')?.title).toBe('胡同里的慢时光');
    expect(getInspirationWork('london-collage')).toBeUndefined();
    expect(getInspirationWork('')).toBeUndefined();
  });

  it('listInspirationWorks 返回副本，改动不影响目录', () => {
    const copy = listInspirationWorks();
    copy.pop();
    expect(inspirationWorks).toHaveLength(12);
  });
});
