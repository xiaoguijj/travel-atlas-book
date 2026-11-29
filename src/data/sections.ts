/**
 * 首页缎带导航的四个栏目（「首页」本身不算栏目，它回到地球）。
 *
 * 手账和计划由各自的页面承接，灵感发现和我的保留栏目说明。
 */

export type SectionId = 'journals' | 'inspiration' | 'plans' | 'account';

export interface SectionMeta {
  id: SectionId;
  /** 缎带上的文案，也是页面主标题 */
  label: string;
  /** 页眉下面那行小字 */
  lede: string;
  /** 栏目的功能是否开放 */
  ready: boolean;
  /** 栏目说明条目；ready 的栏目由页面自己换成真实内容 */
  items: { title: string; note: string }[];
}

export const sections: SectionMeta[] = [
  {
    id: 'journals',
    label: '旅行手账',
    lede: '从邮票册打开一座城市的手账书架。',
    ready: true,
    items: [],
  },
  {
    id: 'inspiration',
    label: '灵感发现',
    lede: '每一段旅程，都始于一个灵感。看看六座城市的创作示例。',
    ready: true,
    items: [],
  },
  {
    id: 'plans',
    label: '旅行计划',
    lede: '在中国愿望地图里记录想去的城市，安排每天的行程。',
    ready: true,
    items: [],
  },
  {
    id: 'account',
    label: '我的',
    lede: '你的旅行护照：档案、邮票、手账、计划与成就，都收在这一页。',
    ready: true,
    items: [],
  },
];

export function getSection(id: string | undefined): SectionMeta | undefined {
  return sections.find((section) => section.id === id);
}
