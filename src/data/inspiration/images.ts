import type { BusinessCityId } from '../contracts';
import { getCityById } from '../cities';
import { stickerArtworkUrl } from '../catalog/stickerArtwork';
import type { CoverMotif } from '../types';
import type { InspirationWork } from './catalog';

/**
 * 灵感作品的素材映射（V1-13）。
 *
 * 正式素材接入方式：把 12 张 webp 放进 `src/assets/inspiration/`，文件名与
 * `catalog.ts` 里每份作品的 `image` 字段一致（即 `<作品ID>.webp`，如
 * `beijing-journal.webp`）。下方的 import.meta.glob 会在构建时自动收录目录里
 * 实际存在的文件——文件放进去后无需改任何组件、筛选、详情或收藏代码。
 *
 * 目录里没有的文件不会导致构建失败：`workImageSource` 会退回占位视觉，
 * 占位由城市地标剪影、城市文化贴纸与邮票组成，并明确标注为创作示例配图。
 *
 * 推荐规格：4:3 横版，最短边 ≥ 1200px（建议 1600×1200），WebP，
 * 单张 ≤ 400KB。卡片按 4:3 cover 裁切展示，详情弹窗完整展示不裁切。
 */

const officialUrlByName = new Map<string, string>(
  Object.entries(
    import.meta.glob('../../assets/inspiration/*.+(webp|jpg|jpeg|png)', {
      eager: true,
      query: '?url',
      import: 'default',
    }) as Record<string, string>,
  ).map(([path, url]) => [path.split('/').pop() ?? '', url]),
);

export type WorkImageSource =
  | { kind: 'official'; src: string }
  | { kind: 'placeholder' };

/** 官方素材存在时返回其构建后地址，否则退回占位展示。 */
export function workImageSource(
  work: InspirationWork,
  urlByName: ReadonlyMap<string, string> = officialUrlByName,
): WorkImageSource {
  const src = urlByName.get(work.image);
  return src ? { kind: 'official', src } : { kind: 'placeholder' };
}

export interface WorkPlaceholderVisual {
  /** 城市地标剪影（CityMotif 的 motif 值）。 */
  motif: CoverMotif;
  /** 城市文化贴纸（stickerArtwork 原始 ID），占位按索引摆位。 */
  stickers: string[];
  /** 城市邮票贴纸（stickerArtwork 原始 ID），Collage 占位使用。 */
  stamp: string;
  /** Journal 占位画横线纸，Collage 占位画拼贴纸面。 */
  ruled: boolean;
}

/** 每城四枚文化贴纸，顺序：地标、吃食、戏曲/手艺、风物。 */
const placeholderStickerSets: Record<BusinessCityId, string[]> = {
  beijing: ['beijing-ditan-park', 'beijing-peking-duck', 'beijing-jingju-opera', 'beijing-chrysanthemum'],
  shanghai: ['shanghai-wukang-mansion', 'shanghai-shengjian', 'shanghai-qipao-girl', 'shanghai-magnolia'],
  nanjing: ['nanjing-jimingsi-temple', 'nanjing-duck-vermicelli', 'nanjing-plum-blossom', 'nanjing-yunjin-silk'],
  hangzhou: ['hangzhou-leifeng-pagoda', 'hangzhou-dongpo-pork', 'hangzhou-osmanthus', 'hangzhou-silk-umbrella'],
  chengdu: ['chengdu-wuhou-shrine', 'chengdu-dandan-noodles', 'chengdu-sichuan-opera', 'chengdu-shu-embroidery'],
  xian: ['xian-terracotta-warrior', 'xian-lamb-stew', 'xian-wild-goose-pagoda', 'xian-pomegranate-flower'],
};

function placeholderStickers(work: InspirationWork): string[] {
  const set = placeholderStickerSets[work.cityId];
  return work.mode === 'journal' ? set.slice(0, 2) : [set[0], set[2], set[3]];
}

export function workPlaceholderVisual(work: InspirationWork): WorkPlaceholderVisual {
  const city = getCityById(work.cityId);
  if (!city) throw new Error(`占位视觉引用了城市目录里没有的城市：${work.cityId}`);
  return {
    motif: city.motif,
    stickers: placeholderStickers(work),
    stamp: `stamp-${work.cityId}`,
    ruled: work.mode === 'journal',
  };
}

/** 占位视觉使用的全部素材地址；缺失素材会在这里抛出，而不是渲染到一半才报错。 */
export function placeholderAssetUrls(visual: WorkPlaceholderVisual): { stickerUrls: string[]; stampUrl: string } {
  return {
    stickerUrls: visual.stickers.map((stickerId) => stickerArtworkUrl(stickerId)),
    stampUrl: stickerArtworkUrl(visual.stamp),
  };
}
