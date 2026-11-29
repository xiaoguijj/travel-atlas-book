# 灵感发现 · 正式素材接入说明（V1-13）

**当前状态（2026-11-29）**：12 张正式素材已全部放入本目录（从用户提供的 PNG 原图
裁剪为 4:3 并编码为 1600×1200 WebP，单张 264–392KB，合计约 3.8MB），构建后自动生效。
后续如需替换单张，直接覆盖同名文件即可。

把正式作品图放进本目录后，重新构建即可完成替换。**不需要修改任何组件、筛选逻辑、
详情弹窗或收藏代码**，作品 ID 保持不变，已收藏的作品不会失效。

## 文件名（12 张，必须与作品 ID 一致）

| 文件名 | 对应作品 |
| --- | --- |
| `beijing-journal.webp` | 胡同里的慢时光（北京 · Journal） |
| `beijing-collage.webp` | 京韵印象（北京 · Collage） |
| `shanghai-journal.webp` | 漫步海派街头（上海 · Journal） |
| `shanghai-collage.webp` | 摩登上海（上海 · Collage） |
| `nanjing-journal.webp` | 梧桐树下的秋日（南京 · Journal） |
| `nanjing-collage.webp` | 金陵旧梦（南京 · Collage） |
| `hangzhou-journal.webp` | 西湖烟雨（杭州 · Journal） |
| `hangzhou-collage.webp` | 江南记忆（杭州 · Collage） |
| `chengdu-journal.webp` | 巴蜀慢生活（成都 · Journal） |
| `chengdu-collage.webp` | 蓉城烟火（成都 · Collage） |
| `xian-journal.webp` | 穿越千年的古城（西安 · Journal） |
| `xian-collage.webp` | 长安拾遗（西安 · Collage） |

映射关系维护在 `src/data/inspiration/catalog.ts`（`image` 字段）与
`src/data/inspiration/images.ts`（构建期自动收录目录内文件）。

## 推荐规格

- 格式：WebP（也兼容 jpg / jpeg / png）
- 比例：4:3 横版（与卡片、详情画框一致）
- 尺寸：最短边 ≥ 1200px，建议 1600×1200
- 大小：单张 ≤ 400KB，12 张合计控制在 5MB 内

## 显示规则

- **作品卡片**：4:3 画框按 `object-fit: cover` 裁切展示，重要内容不要贴边。
- **详情弹窗**：完整展示（`object-fit: contain`），不裁切任何内容。
- 文件缺失或加载失败时，页面自动退回占位画面（城市剪影 + 文化贴纸 + 邮票 +
  「示例配图 · 正式素材制作中」标注），不会出现破图或白屏。

## 替换步骤

1. 将 12 张 webp 按上表命名放入本目录；
2. 运行 `npm run build`（`import.meta.glob` 会自动收录新文件）；
3. 无需改动任何代码，如个别文件名与作品 ID 不一致，改 `catalog.ts` 中该作品的
   `image` 字段即可（作品 ID 本身不要改）。
