import { expect, test } from '@playwright/test';
import type { TravelBook } from '../../src/data/contracts';
import { readBook, seedBook, seedBooks } from './book-helpers';
import { seedPlan, seedProfileRaw, seedStamp, seedStore, seedWish } from './archive-helpers';

/**
 * 我的旅行档案（V1-12）E2E：验证档案页与邮票、手账、愿望、行程、成就的真实联动。
 * 数据只通过公开 IndexedDB Schema 造入；页面跳转全部走真实路由契约。
 */

const ACCOUNT_URL = '/#/section/account';

test.describe('我的旅行档案 · 空状态', () => {
  test('全新浏览器展示完整的空档案', async ({ page }) => {
    await page.goto(ACCOUNT_URL);

    await expect(page.getByRole('heading', { name: '我的旅行档案' })).toBeVisible();
    // 默认昵称与本地档案说明
    await expect(page.getByText('旅途记录者')).toBeVisible();
    await expect(page.getByText('旅行者编号')).toBeVisible();
    await expect(page.getByText(/^TAB-[0-9A-Z]{8}$/)).toBeVisible();
    await expect(page.getByText('档案仅保存在当前浏览器，未登录、未上云。')).toBeVisible();

    // 足迹总览全部为零
    const overview = page.getByRole('region', { name: '旅行足迹总览' });
    await expect(overview.getByText('已收藏城市')).toBeVisible();
    await expect(overview.getByText('手账总数')).toBeVisible();
    await expect(overview.getByText('愿望城市')).toBeVisible();
    await expect(overview.getByText('旅行计划')).toBeVisible();

    // 邮票进度 0/6
    await expect(page.getByRole('region', { name: '我的邮票收藏册' }).getByText('已收藏 0 / 6 座城市')).toBeVisible();

    // 三个空状态
    await expect(page.getByText('每一座城市，都是一枚等待收藏的邮票。')).toBeVisible();
    await expect(page.getByText('你的第一段旅程，等待被记录。')).toBeVisible();
    await expect(page.getByText('下一站，想去哪里？')).toBeVisible();

    // 六枚勋章全部未解锁
    await expect(page.getByText('已解锁 0 / 6 枚勋章')).toBeVisible();
    await expect(page.getByText('收藏第一座城市的邮票')).toBeVisible();
    await expect(page.getByText('收藏全部六座核心城市的邮票')).toBeVisible();
  });
});

test.describe('我的旅行档案 · 个人资料', () => {
  test('修改昵称与签名后刷新仍保留', async ({ page }) => {
    await page.goto(ACCOUNT_URL);
    await page.getByRole('button', { name: '编辑档案' }).click();

    await page.getByLabel('昵称').fill('山风');
    await page.getByLabel('个性签名').fill('慢慢走，欣赏啊');
    await page.getByRole('button', { name: '保存档案' }).click();

    await expect(page.getByText('山风')).toBeVisible();
    await expect(page.getByText('“慢慢走，欣赏啊”')).toBeVisible();

    await page.reload();
    await expect(page.getByText('山风')).toBeVisible();
    await expect(page.getByText('“慢慢走，欣赏啊”')).toBeVisible();
  });

  test('昵称清空时保存失败并给出提示，不假装成功', async ({ page }) => {
    await page.goto(ACCOUNT_URL);
    await page.getByRole('button', { name: '编辑档案' }).click();
    await page.getByLabel('昵称').fill('');
    await page.getByRole('button', { name: '保存档案' }).click();

    await expect(page.getByRole('alert')).toContainText('昵称不能为空');
    // 表单保持编辑状态，昵称没有被改写成空
    await page.getByRole('button', { name: '取消' }).click();
    await expect(page.getByText('旅途记录者')).toBeVisible();
  });

  test('头像拒绝不支持的格式与超大文件，接受合法 PNG 并在刷新后保留', async ({ page }) => {
    await page.goto(ACCOUNT_URL);
    await page.getByRole('button', { name: '编辑档案' }).click();

    await page
      .getByLabel('选择头像图片')
      .setInputFiles('tests/fixtures/atlas-sample.gif');
    await expect(page.getByRole('alert')).toContainText('头像仅支持 JPEG、PNG、WebP 图片');

    await page
      .getByLabel('选择头像图片')
      .setInputFiles({ name: 'huge.png', mimeType: 'image/png', buffer: Buffer.alloc(3 * 1024 * 1024, 1) });
    await expect(page.getByRole('alert')).toContainText('头像不能超过 2 MB');

    await page.getByLabel('选择头像图片').setInputFiles('tests/fixtures/atlas-sample.png');
    await page.getByRole('button', { name: '保存档案' }).click();

    // exact 匹配：编辑态的预览图 alt 是「旅行者头像预览」，不能算数；
    // 必须等到表单关闭、展示视图渲染出真正的头像（即保存完成）再刷新，
    // 否则会打断仍在压缩中的异步保存。
    await expect(page.getByAltText('旅行者头像', { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByAltText('旅行者头像', { exact: true })).toBeVisible();
  });
});

test.describe('我的旅行档案 · 业务联动', () => {
  test('邮票进度、手账统计、计划与成就全部由真实数据派生', async ({ page }) => {
    const journalDoc = {
      doc: {
        type: 'doc' as const,
        content: [
          {
            type: 'paragraph' as const,
            content: [{ type: 'text' as const, text: '南京的秋天' }],
          },
        ],
      },
    };
    const collageCanvas = {
      width: 2133,
      height: 1600,
      items: [{ id: 't1', kind: 'text' as const, text: '一路向暖', x: 0, y: 0, width: 100, height: 40, rotation: 0 }],
    };
    await seedBooks(page, [
      seedBook('book-dual', '南京手账 · 双模式', 'nanjing', {
        journal: journalDoc,
        collage: collageCanvas,
        planId: 'plan-archive-1',
        updatedAt: '2026-11-24T08:00:00.000Z',
      }),
      seedBook('book-blank', '北京手账 · 空白', 'beijing', {
        updatedAt: '2026-11-23T08:00:00.000Z',
      }),
    ]);
    await seedStore(page, 'stamps', [
      seedStamp('nanjing', '2026-11-22T12:00:00.000Z'),
      seedStamp('shanghai', '2026-11-23T08:00:00.000Z'),
      seedStamp('xian', '2026-11-24T08:00:00.000Z'),
    ]);
    await seedStore(page, 'wishes', [seedWish('nanjing', '想去看梧桐')]);
    await seedStore(page, 'plans', [
      seedPlan(),
      seedPlan({ id: 'plan-archive-2', title: '杭州一日', cityIds: ['hangzhou'], startDate: '2026-12-05', endDate: '2026-12-05' }),
    ]);

    await page.goto(ACCOUNT_URL);

    // 邮票进度 3/6，未收藏的邮票仍可见
    await expect(page.getByText('已收藏 3 / 6 座城市')).toBeVisible();
    await expect(page.getByText('藏于 2026-11-22')).toBeVisible();
    await expect(page.getByLabel(/尚未收藏，前往邮票收藏册/)).toHaveCount(3);

    // 手账统计：两本手账（一本双模式不重复计数），横线 1、拼贴 1
    await expect(page.getByRole('button', { name: /手账总数/ })).toContainText('2');
    await expect(page.getByRole('button', { name: /手账总数/ })).toContainText('横线 1 · 拼贴 1');

    // 愿望与计划
    await expect(page.getByRole('link', { name: /愿望城市/ })).toContainText('1');
    await expect(page.getByRole('button', { name: /旅行计划/ })).toContainText('2');

    // 成就：五枚解锁、六城探索者未解锁
    await expect(page.getByText('已解锁 5 / 6 枚勋章')).toBeVisible();
    const medals = page.getByRole('region', { name: '旅行成就' });
    await expect(medals.getByText('已达成')).toHaveCount(5);
    await expect(medals.getByText('收藏全部六座核心城市的邮票')).toBeVisible();

    // 手账卡片：模式状态与关联计划
    const dualCard = page.getByRole('listitem').filter({ hasText: '南京手账 · 双模式' });
    await expect(dualCard.getByText('横线 已有内容')).toBeVisible();
    await expect(dualCard.getByText('拼贴 已有内容')).toBeVisible();
    await expect(dualCard.getByRole('link', { name: '南京两日游' })).toBeVisible();
    const blankCard = page.getByRole('listitem').filter({ hasText: '北京手账 · 空白' });
    await expect(blankCard.getByText('横线 还没动笔')).toBeVisible();
    await expect(blankCard.getByText('未关联旅行计划')).toBeVisible();

    // 计划卡片：城市、日期范围与关联手账数
    const planEntry = page
      .getByRole('region', { name: '我的旅行计划' })
      .getByRole('link', { name: /南京两日游/ });
    await expect(planEntry).toContainText('2026-12-01 至 2026-12-02');
    await expect(planEntry).toContainText('已关联手账 1 本');

    // 刷新后统计保持一致
    await page.reload();
    await expect(page.getByText('已收藏 3 / 6 座城市')).toBeVisible();
    await expect(page.getByRole('button', { name: /手账总数/ })).toContainText('2');
    await expect(page.getByText('已解锁 5 / 6 枚勋章')).toBeVisible();
  });

  test('手账支持按城市筛选、标题搜索与编辑时间排序', async ({ page }) => {
    await seedBooks(page, [
      seedBook('book-nj-1', '南京 · 秋日 walk', 'nanjing', { updatedAt: '2026-11-20T08:00:00.000Z' }),
      seedBook('book-nj-2', '南京 · 城墙根下', 'nanjing', { updatedAt: '2026-11-24T08:00:00.000Z' }),
      seedBook('book-cd-1', '成都 · 巷子灯笼', 'chengdu', { updatedAt: '2026-11-22T08:00:00.000Z' }),
    ]);
    await page.goto(ACCOUNT_URL);
    const booksRegion = page.getByRole('region', { name: '我的手账' });

    // 默认按最近编辑排序：南京城墙根下(24) → 成都(22) → 南京秋日(20)
    await expect(booksRegion.getByRole('listitem').nth(0)).toContainText('南京 · 城墙根下');
    await expect(booksRegion.getByRole('listitem').nth(2)).toContainText('南京 · 秋日 walk');

    // 切换为最早编辑在前
    await page.getByLabel('按编辑时间排序').selectOption('oldest');
    await expect(booksRegion.getByRole('listitem').nth(0)).toContainText('南京 · 秋日 walk');

    // 按城市筛选
    await page.getByRole('button', { name: '成都' }).click();
    await expect(booksRegion.getByRole('listitem')).toHaveCount(1);
    await expect(booksRegion.getByRole('listitem').nth(0)).toContainText('成都 · 巷子灯笼');

    // 标题搜索
    await page.getByRole('button', { name: '全部城市' }).click();
    await page.getByLabel('按手账标题搜索').fill('城墙');
    await expect(booksRegion.getByRole('listitem')).toHaveCount(1);
    await expect(booksRegion.getByRole('listitem').nth(0)).toContainText('南京 · 城墙根下');
  });

  test('手账卡片的打开与继续创作链接指向正确的 bookId', async ({ page }) => {
    await seedBooks(page, [seedBook('book-target-1', '南京 · 目标手账', 'nanjing')]);
    await page.goto(ACCOUNT_URL);
    const card = page.getByRole('listitem').filter({ hasText: '南京 · 目标手账' });

    await card.getByRole('link', { name: '继续横线' }).click();
    await expect(page).toHaveURL(/#\/book\/book-target-1\?mode=journal/);

    await page.goto(ACCOUNT_URL);
    await page.getByRole('listitem').filter({ hasText: '南京 · 目标手账' }).getByRole('link', { name: '打开手账' }).click();
    await expect(page).toHaveURL(/#\/book\/book-target-1$/);
  });

  test('关联行程被删除后展示失效说明而不是坏链接，页面不崩溃', async ({ page }) => {
    await seedBooks(page, [
      seedBook('book-orphan', '南京 · 孤儿手账', 'nanjing', { planId: 'plan-deleted' }),
    ]);
    await seedStore(page, 'plans', [seedPlan({ id: 'plan-alive', title: '现存行程' })]);
    await page.goto(ACCOUNT_URL);

    await expect(page.getByText('关联的行程已被删除')).toBeVisible();
    await expect(page.getByText('我的旅行档案')).toBeVisible();
  });

  test('损坏的 Journal 正文不崩溃档案页，仍按已有内容计数', async ({ page }) => {
    // journal-safety 同款损坏样本：doc.content 混入 null，且不修复性改写原始存档。
    const damaged = {
      doc: { type: 'doc', content: [null] },
    } as unknown as NonNullable<TravelBook['journal']>;
    await seedBooks(page, [seedBook('book-broken', '南京 · 待恢复手账', 'nanjing', { journal: damaged })]);
    await seedStore(page, 'stamps', [seedStamp('nanjing')]);
    await page.goto(ACCOUNT_URL);

    await expect(page.getByRole('heading', { name: '我的旅行档案' })).toBeVisible();
    await expect(page.getByRole('button', { name: /手账总数/ })).toContainText('1');
    await expect(page.getByRole('button', { name: /手账总数/ })).toContainText('横线 1');
    const card = page.getByRole('listitem').filter({ hasText: '南京 · 待恢复手账' });
    await expect(card.getByText('横线 已有内容')).toBeVisible();
    // 原始存档保持原样，没有被"修复"或清空
    await expect
      .poll(async () => (await readBook(page, 'book-broken'))?.journal)
      .toEqual(damaged);
  });

  test('损坏的个人档案字节不影响邮票与手账等其他业务数据加载', async ({ page }) => {
    await seedProfileRaw(page, '{not json');
    await seedStore(page, 'stamps', [seedStamp('nanjing')]);
    await seedBooks(page, [seedBook('book-healthy', '南京 · 正常手账', 'nanjing')]);
    await page.goto(ACCOUNT_URL);

    // 护照回退默认档案，页面其余部分照常
    await expect(page.getByText('旅途记录者')).toBeVisible();
    await expect(page.getByText('已收藏 1 / 6 座城市')).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: '南京 · 正常手账' })).toBeVisible();
    await expect(page.getByText('已解锁 2 / 6 枚勋章')).toBeVisible();
  });

  test('邮票与手账入口跳转到现有业务页面', async ({ page }) => {
    await seedStore(page, 'stamps', [seedStamp('nanjing')]);
    await page.goto(ACCOUNT_URL);

    await page.getByLabel(/南京 · 中华门城墙/).click();
    await expect(page).toHaveURL(/#\/section\/journals\?cityId=nanjing/);

    await page.goto(ACCOUNT_URL);
    await page.getByRole('region', { name: '旅行足迹总览' }).getByRole('link', { name: /愿望城市/ }).click();
    await expect(page).toHaveURL(/#\/section\/plans/);
  });
});
