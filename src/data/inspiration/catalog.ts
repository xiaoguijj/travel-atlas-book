import type { BookMode, BusinessCityId } from '../contracts';
import { getCityById } from '../cities';

/**
 * 灵感发现静态作品目录（V1-13）。
 *
 * 十二份作品全部是项目团队的创作示例，不代表真实社区用户发布的内容；
 * 页面因此不显示作者、发布时间、点赞/浏览数或用户评论。
 *
 * 作品 ID 取 `<cityId>-<mode>` 形状，发布后保持稳定：换图、改标题、改文案都不动 ID，
 * 用户收藏只存 ID，目录调整不会让已收藏的作品失效。
 */

export interface InspirationWork {
  /** 稳定作品 ID，例如 `beijing-journal`。 */
  id: string;
  cityId: BusinessCityId;
  mode: BookMode;
  title: string;
  /** 简短的创作介绍。 */
  description: string;
  /** 正式素材文件名（位于 src/assets/inspiration/），缺失时展示明确标注的占位内容。 */
  image: string;
  /** 图片替代文本。 */
  alt: string;
  /** 推荐使用的城市文化元素。 */
  tags: string[];
}

/** 城市筛选的展示顺序：全部 → 北京、上海、南京、杭州、成都、西安。 */
export const INSPIRATION_CITY_FILTER_ORDER: readonly BusinessCityId[] = [
  'beijing',
  'shanghai',
  'nanjing',
  'hangzhou',
  'chengdu',
  'xian',
];

export const INSPIRATION_MODE_LABELS: Record<BookMode, string> = {
  journal: 'Journal',
  collage: 'Collage',
};

interface WorkSpec {
  id: string;
  cityId: BusinessCityId;
  mode: BookMode;
  title: string;
  description: string;
  tags: string[];
}

const workSpecs: WorkSpec[] = [
  {
    id: 'beijing-journal',
    cityId: 'beijing',
    mode: 'journal',
    title: '胡同里的慢时光',
    description:
      '从钟鼓楼一路溜达到南锣，鸽哨在头顶打着转。槐树影落在门墩上，一碗豆汁配焦圈下肚，把胡同的一天慢慢写进横线本里。',
    tags: ['京剧', '地坛', '北京烤鸭', '胡同'],
  },
  {
    id: 'beijing-collage',
    cityId: 'beijing',
    mode: 'collage',
    title: '京韵印象',
    description:
      '脸谱的红撞上宫墙的朱，烤鸭的油亮和地坛的银杏叠在同一页。京戏锣鼓点里，拼出一幅只属于北京的印象。',
    tags: ['京剧', '地坛', '北京烤鸭', '胡同'],
  },
  {
    id: 'shanghai-journal',
    cityId: 'shanghai',
    mode: 'journal',
    title: '漫步海派街头',
    description:
      '从武康大楼走到外滩，梧桐影里掠过旗袍的一角。记下生煎出锅的香气和白玉兰的花期，海派的下午就留在这一页。',
    tags: ['海派旗袍', '白玉兰', '生煎包', '城市建筑'],
  },
  {
    id: 'shanghai-collage',
    cityId: 'shanghai',
    mode: 'collage',
    title: '摩登上海',
    description:
      '旗袍纹样铺底，白玉兰剪影浮起，高楼轮廓层层相叠——新旧交织的上海，在纸上站成一条天际线。',
    tags: ['海派旗袍', '白玉兰', '生煎包', '城市建筑'],
  },
  {
    id: 'nanjing-journal',
    cityId: 'nanjing',
    mode: 'journal',
    title: '梧桐树下的秋日',
    description:
      '鸡鸣寺的钟声穿过梧桐叶落下来，一碗鸭血粉丝汤暖到傍晚。把金陵的秋写进本子，梅花就开在句号旁边。',
    tags: ['鸡鸣寺', '鸭血粉丝汤', '梅花', '南京云锦'],
  },
  {
    id: 'nanjing-collage',
    cityId: 'nanjing',
    mode: 'collage',
    title: '金陵旧梦',
    description:
      '云锦的纹样做底，梅枝与寺塔错落其间，旧金陵的梦在纸上一层层显影。',
    tags: ['鸡鸣寺', '鸭血粉丝汤', '梅花', '南京云锦'],
  },
  {
    id: 'hangzhou-journal',
    cityId: 'hangzhou',
    mode: 'journal',
    title: '西湖烟雨',
    description:
      '断桥边的雨说下就下。雷峰塔站在雾里，东坡肉煨在灶上，桂花香了一路——西湖的一天，可以写满三页。',
    tags: ['雷峰塔', '东坡肉', '桂花', '西湖绸伞'],
  },
  {
    id: 'hangzhou-collage',
    cityId: 'hangzhou',
    mode: 'collage',
    title: '江南记忆',
    description:
      '绸伞撑开一角江南，雷峰塔的剪影和几粒金桂落进来，再摆上一碗东坡肉，就是最温柔的几笔。',
    tags: ['雷峰塔', '东坡肉', '桂花', '西湖绸伞'],
  },
  {
    id: 'chengdu-journal',
    cityId: 'chengdu',
    mode: 'journal',
    title: '巴蜀慢生活',
    description:
      '竹椅摆到天黑，盖碗茶续了又续。把武侯祠的绿、担担面的麻和巷口的川剧锣鼓写进本子，成都的一天就慢下来了。',
    tags: ['武侯祠', '担担面', '川剧', '蜀绣'],
  },
  {
    id: 'chengdu-collage',
    cityId: 'chengdu',
    mode: 'collage',
    title: '蓉城烟火',
    description:
      '川剧脸谱的红撞上蜀绣的针脚，担担面的热气里浮起武侯祠的檐角——拼一页滚烫的蓉城烟火。',
    tags: ['武侯祠', '担担面', '川剧', '蜀绣'],
  },
  {
    id: 'xian-journal',
    cityId: 'xian',
    mode: 'journal',
    title: '穿越千年的古城',
    description:
      '从大雁塔走到回民街，钟声和辣子香一路相随。记下兵马俑的肃穆、羊肉泡馍的热乎，长安就还活着。',
    tags: ['兵马俑', '羊肉泡馍', '大雁塔', '石榴花'],
  },
  {
    id: 'xian-collage',
    cityId: 'xian',
    mode: 'collage',
    title: '长安拾遗',
    description:
      '兵马俑的土黄、石榴花的红、大雁塔的檐影散落纸上，拼着拼着，就拾起了城墙内外的长安碎片。',
    tags: ['兵马俑', '羊肉泡馍', '大雁塔', '石榴花'],
  },
];

function buildWork(spec: WorkSpec): InspirationWork {
  const city = getCityById(spec.cityId);
  if (!city) throw new Error(`灵感目录引用了城市目录里没有的城市：${spec.cityId}`);
  return {
    ...spec,
    image: `${spec.id}.webp`,
    alt: `${spec.title}（${city.name} ${INSPIRATION_MODE_LABELS[spec.mode]} 创作示例）`,
  };
}

/** 展示顺序：按城市筛选顺序，每城先 Journal 后 Collage。 */
export const inspirationWorks: readonly InspirationWork[] = [...INSPIRATION_CITY_FILTER_ORDER]
  .map((cityId) => workSpecs.filter((spec) => spec.cityId === cityId))
  .flat()
  .map(buildWork);

export function listInspirationWorks(): InspirationWork[] {
  return [...inspirationWorks];
}

export function getInspirationWork(workId: string): InspirationWork | undefined {
  return inspirationWorks.find((work) => work.id === workId);
}
