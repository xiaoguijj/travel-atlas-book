import { describe, expect, it } from 'vitest';
import { getInspirationWork } from '../../../src/data/inspiration/catalog';
import { placeholderAssetUrls, workImageSource, workPlaceholderVisual } from '../../../src/data/inspiration/images';

describe('灵感素材映射', () => {
  it('正式素材未放入目录时返回占位来源，不引用不存在的文件', () => {
    const work = getInspirationWork('beijing-journal')!;
    expect(workImageSource(work, new Map()).kind).toBe('placeholder');
  });

  it('正式素材在目录中时返回官方来源', () => {
    const work = getInspirationWork('beijing-journal')!;
    const source = workImageSource(work, new Map([['beijing-journal.webp', '/assets/inspiration/beijing-journal.webp']]));
    expect(source).toEqual({ kind: 'official', src: '/assets/inspiration/beijing-journal.webp' });
  });

  it('每份作品都有可用的占位视觉（剪影、贴纸、邮票）', () => {
    for (const work of [getInspirationWork('beijing-journal')!, getInspirationWork('xian-collage')!]) {
      const visual = workPlaceholderVisual(work);
      expect(visual.motif.length).toBeGreaterThan(0);
      expect(visual.stickers.length).toBeGreaterThanOrEqual(2);
      expect(visual.stamp).toBe(`stamp-${work.cityId}`);
      expect(visual.ruled).toBe(work.mode === 'journal');
    }
  });

  it('Journal 占位画横线纸，Collage 占位画拼贴纸面', () => {
    expect(workPlaceholderVisual(getInspirationWork('nanjing-journal')!).ruled).toBe(true);
    expect(workPlaceholderVisual(getInspirationWork('nanjing-collage')!).ruled).toBe(false);
  });

  it('占位使用的贴纸与邮票地址全部来自现有素材目录', () => {
    const cases = [
      { work: getInspirationWork('shanghai-collage')!, stickerNames: ['shanghai-wukang-mansion', 'shanghai-qipao-girl', 'shanghai-magnolia'] },
      { work: getInspirationWork('hangzhou-journal')!, stickerNames: ['hangzhou-leifeng-pagoda', 'hangzhou-dongpo-pork'] },
      { work: getInspirationWork('chengdu-collage')!, stickerNames: ['chengdu-wuhou-shrine', 'chengdu-sichuan-opera', 'chengdu-shu-embroidery'] },
    ];
    for (const { work, stickerNames } of cases) {
      const { stickerUrls, stampUrl } = placeholderAssetUrls(workPlaceholderVisual(work));
      expect(stickerUrls.length).toBe(stickerNames.length);
      for (const [index, name] of stickerNames.entries()) {
        expect(stickerUrls[index]).toContain(name);
      }
      expect(stampUrl).toContain(`stamp-${work.cityId}`);
    }
  });
});
