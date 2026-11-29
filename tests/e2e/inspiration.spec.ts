import { expect, test, type Page } from '@playwright/test';

const workCards = (page: Page) => page.locator('[data-work-id]');
const card = (page: Page, workId: string) => page.locator(`[data-work-id="${workId}"]`);
const galleryHeading = (page: Page) => page.getByRole('heading', { name: '精选创作' });
const favoriteChip = (page: Page) => page.getByRole('button', { name: /我的灵感收藏/ });

async function countRecords(page: Page, store: 'books' | 'plans'): Promise<number> {
  return page.evaluate(
    (storeName) =>
      new Promise<number>((resolve, reject) => {
        const request = indexedDB.open('travel-atlas-book');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const database = request.result;
          if (!database.objectStoreNames.contains(storeName)) {
            database.close();
            resolve(0);
            return;
          }
          const count = database.transaction(storeName, 'readonly').objectStore(storeName).count();
          count.onsuccess = () => {
            database.close();
            resolve(count.result);
          };
          count.onerror = () => {
            database.close();
            reject(count.error);
          };
        };
      }),
    store,
  );
}

test('窄屏导航可以进入灵感发现', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: '主导航' });
  await nav.getByRole('link', { name: '灵感发现' }).click();
  await expect(page).toHaveURL(/#\/section\/inspiration$/);
  await expect(page.getByRole('heading', { name: /灵感发现/ })).toBeVisible();
});

test('默认展示 12 份作品与展览标题', async ({ page }) => {
  await page.goto('/#/section/inspiration');
  await expect(page.getByRole('heading', { name: /灵感发现/ })).toBeVisible();
  await expect(galleryHeading(page)).toBeVisible();
  await expect(workCards(page)).toHaveCount(12);
  await expect(page.getByText('共 12 份创作示例', { exact: true })).toBeVisible();
});

test('六个城市的筛选各自准确，回到全部恢复 12 份', async ({ page }) => {
  await page.goto('/#/section/inspiration');
  const cityCases = [
    ['北京', 'beijing'],
    ['上海', 'shanghai'],
    ['南京', 'nanjing'],
    ['杭州', 'hangzhou'],
    ['成都', 'chengdu'],
    ['西安', 'xian'],
  ] as const;
  for (const [label, cityId] of cityCases) {
    await page.getByRole('button', { name: label, exact: true }).click();
    const filtered = workCards(page);
    await expect(filtered).toHaveCount(2);
    await expect(page.locator(`[data-work-id][data-city="${cityId}"]`)).toHaveCount(2);
  }
  await page.getByRole('button', { name: '全部', exact: true }).click();
  await expect(workCards(page)).toHaveCount(12);
});

test('Journal 与 Collage 类型筛选准确', async ({ page }) => {
  await page.goto('/#/section/inspiration');
  await page.getByRole('button', { name: 'Journal', exact: true }).click();
  await expect(workCards(page)).toHaveCount(6);
  await expect(page.locator('[data-work-id][data-mode="journal"]')).toHaveCount(6);
  await page.getByRole('button', { name: 'Collage', exact: true }).click();
  await expect(workCards(page)).toHaveCount(6);
  await expect(page.locator('[data-work-id][data-mode="collage"]')).toHaveCount(6);
});

test('城市与类型筛选可以组合', async ({ page }) => {
  await page.goto('/#/section/inspiration');
  await page.getByRole('button', { name: '南京', exact: true }).click();
  await page.getByRole('button', { name: 'Collage', exact: true }).click();
  await expect(workCards(page)).toHaveCount(1);
  await expect(card(page, 'nanjing-collage').getByRole('heading', { name: '金陵旧梦' })).toBeVisible();
  await expect(page.getByText(/当前显示 1 份/)).toBeVisible();
});

test('详情弹窗展示作品内容，ESC 与关闭按钮都能关闭且保留筛选', async ({ page }) => {
  await page.goto('/#/section/inspiration');
  await page.getByRole('button', { name: '上海', exact: true }).click();
  await page.getByRole('button', { name: '查看创作示例：漫步海派街头' }).click();

  const dialog = page.getByRole('dialog', { name: '漫步海派街头' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('从武康大楼走到外滩', { exact: false })).toBeVisible();
  await expect(dialog.getByText('推荐使用的城市文化元素')).toBeVisible();
  for (const tag of ['海派旗袍', '白玉兰', '生煎包', '城市建筑']) {
    await expect(dialog.getByText(tag, { exact: true })).toBeVisible();
  }

  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: '上海', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(workCards(page)).toHaveCount(2);

  await page.getByRole('button', { name: '查看创作示例：漫步海派街头' }).click();
  await page.getByRole('button', { name: '关闭作品详情' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('卡片与详情弹窗的收藏状态一致，取消后同步', async ({ page }) => {
  await page.goto('/#/section/inspiration');
  const cardFavorite = card(page, 'hangzhou-journal').getByRole('button', { name: /收藏《西湖烟雨》/ });
  await cardFavorite.click();
  await expect(card(page, 'hangzhou-journal').getByRole('button', { name: /取消收藏《西湖烟雨》/ })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: '查看创作示例：西湖烟雨' }).click();
  const dialog = page.getByRole('dialog', { name: '西湖烟雨' });
  await expect(dialog.getByRole('button', { name: '已收藏 · 点击取消' })).toHaveAttribute('aria-pressed', 'true');

  await dialog.getByRole('button', { name: '已收藏 · 点击取消' }).click();
  await expect(dialog.getByRole('button', { name: '收藏这份灵感' })).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('Escape');
  await expect(card(page, 'hangzhou-journal').getByRole('button', { name: /收藏《西湖烟雨》/ })).toHaveAttribute('aria-pressed', 'false');
});

test('刷新页面后收藏状态恢复', async ({ page }) => {
  await page.goto('/#/section/inspiration');
  await card(page, 'xian-collage').getByRole('button', { name: /收藏《长安拾遗》/ }).click();
  await page.reload();
  await expect(card(page, 'xian-collage').getByRole('button', { name: /取消收藏《长安拾遗》/ })).toHaveAttribute('aria-pressed', 'true');
});

test('收藏筛选与其他筛选组合，未收藏时显示空状态', async ({ page }) => {
  await page.goto('/#/section/inspiration');

  await favoriteChip(page).click();
  await expect(page.getByRole('heading', { name: '还没有收藏任何灵感' })).toBeVisible();
  await expect(workCards(page)).toHaveCount(0);

  await page.getByRole('button', { name: '先去看看全部作品' }).click();
  await expect(workCards(page)).toHaveCount(12);

  await card(page, 'beijing-journal').getByRole('button', { name: /收藏《胡同里的慢时光》/ }).click();
  await favoriteChip(page).click();
  await expect(workCards(page)).toHaveCount(1);
  await expect(card(page, 'beijing-journal')).toBeVisible();

  await page.getByRole('button', { name: '北京', exact: true }).click();
  await expect(workCards(page)).toHaveCount(1);
  await page.getByRole('button', { name: '上海', exact: true }).click();
  await expect(workCards(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: '没有找到符合条件的作品' })).toBeVisible();

  await page.getByRole('button', { name: '清除筛选条件' }).click();
  await expect(workCards(page)).toHaveCount(12);
});

test('损坏的收藏数据不会导致白屏', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('travel-atlas-book.inspiration.favorites.v1', '{corrupted json');
  });
  await page.goto('/#/section/inspiration');
  await expect(workCards(page)).toHaveCount(12);
});

test('收藏写入失败时明确提示，不假装收藏成功', async ({ page }) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === 'travel-atlas-book.inspiration.favorites.v1') {
        throw new DOMException('quota exceeded', 'QuotaExceededError');
      }
      return original.call(this, key, value);
    };
  });
  await page.goto('/#/section/inspiration');
  await card(page, 'chengdu-journal').getByRole('button', { name: /收藏《巴蜀慢生活》/ }).click();
  await expect(page.getByRole('alert')).toContainText('收藏没能写进这台设备');
  await expect(card(page, 'chengdu-journal').getByRole('button', { name: /收藏《巴蜀慢生活》/ })).toHaveAttribute('aria-pressed', 'false');
});

test('正式素材正常加载，不再显示占位画面', async ({ page }) => {
  await page.goto('/#/section/inspiration');
  const img = card(page, 'beijing-journal').locator('[data-work-artwork] img');
  await expect(img).toBeVisible();
  await expect
    .poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  await expect(page.locator('[data-placeholder="true"]')).toHaveCount(0);
});

test('素材文件缺失时回退到明确标注的占位画面', async ({ page }) => {
  await page.route('**/assets/*.webp', (route) => route.abort());
  await page.goto('/#/section/inspiration');
  const firstArtwork = card(page, 'beijing-journal').locator('[data-work-artwork]');
  await expect(firstArtwork).toHaveAttribute('data-placeholder', 'true');
  await expect(firstArtwork).toContainText('示例配图 · 正式素材制作中');
});

test('探索城市灵感按钮滚动到展览区', async ({ page }) => {
  await page.goto('/#/section/inspiration');
  await page.getByRole('button', { name: '探索城市灵感' }).click();
  await expect(galleryHeading(page)).toBeInViewport();
});

test('前往该城市创作进入对应书架，且不会自动创建手账', async ({ page }) => {
  await page.goto('/#/section/inspiration');
  await page.getByRole('button', { name: '查看创作示例：梧桐树下的秋日' }).click();
  const dialog = page.getByRole('dialog', { name: '梧桐树下的秋日' });
  await dialog.getByRole('link', { name: '前往该城市创作' }).click();
  await expect(page).toHaveURL(/#\/section\/journals\?cityId=nanjing$/);
  await expect(page.getByRole('button', { name: /^南京 Nanjing 邮票，/ })).toHaveAttribute('aria-expanded', 'true');
  expect(await countRecords(page, 'books')).toBe(0);
});

test('规划同城旅行进入对应计划页，且不会自动创建行程', async ({ page }) => {
  await page.goto('/#/section/inspiration');
  await page.getByRole('button', { name: '查看创作示例：穿越千年的古城' }).click();
  const dialog = page.getByRole('dialog', { name: '穿越千年的古城' });
  await dialog.getByRole('link', { name: '规划同城旅行' }).click();
  await expect(page).toHaveURL(/#\/plan\/city\/xian$/);
  await expect(page.getByRole('heading', { name: '西安的计划页' })).toBeVisible();
  expect(await countRecords(page, 'plans')).toBe(0);
});

test('双标签页收藏互相同步，取消收藏与刷新恢复都不丢数据', async ({ page, context }) => {
  await page.goto('/#/section/inspiration');
  const pageB = await context.newPage();
  await pageB.goto('/#/section/inspiration');

  await card(page, 'beijing-journal').getByRole('button', { name: /收藏《胡同里的慢时光》/ }).click();
  await expect(
    card(pageB, 'beijing-journal').getByRole('button', { name: /取消收藏《胡同里的慢时光》/ }),
  ).toHaveAttribute('aria-pressed', 'true');

  await card(pageB, 'shanghai-collage').getByRole('button', { name: /收藏《摩登上海》/ }).click();
  await expect(
    card(page, 'shanghai-collage').getByRole('button', { name: /取消收藏《摩登上海》/ }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    card(page, 'beijing-journal').getByRole('button', { name: /取消收藏《胡同里的慢时光》/ }),
  ).toHaveAttribute('aria-pressed', 'true');

  await card(page, 'beijing-journal').getByRole('button', { name: /取消收藏《胡同里的慢时光》/ }).click();
  await expect(
    card(pageB, 'beijing-journal').getByRole('button', { name: /收藏《胡同里的慢时光》/ }),
  ).toHaveAttribute('aria-pressed', 'false');

  await pageB.reload();
  await expect(
    card(pageB, 'shanghai-collage').getByRole('button', { name: /取消收藏《摩登上海》/ }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    card(pageB, 'beijing-journal').getByRole('button', { name: /收藏《胡同里的慢时光》/ }),
  ).toHaveAttribute('aria-pressed', 'false');
});

test('详情弹窗内收藏失败提示显示在弹窗里，收藏状态不变', async ({ page }) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === 'travel-atlas-book.inspiration.favorites.v1') {
        throw new DOMException('quota exceeded', 'QuotaExceededError');
      }
      return original.call(this, key, value);
    };
  });
  await page.goto('/#/section/inspiration');
  await page.getByRole('button', { name: '查看创作示例：京韵印象' }).click();
  const dialog = page.getByRole('dialog', { name: '京韵印象' });
  await dialog.getByRole('button', { name: '收藏这份灵感' }).click();
  await expect(dialog.getByRole('alert')).toContainText('收藏没能写进这台设备');
  await expect(dialog.getByRole('button', { name: '收藏这份灵感' })).toHaveAttribute('aria-pressed', 'false');
  await expect(dialog).toBeVisible();
  await expect(page.locator('[role="alert"]')).toHaveCount(1);
});

test('详情弹窗内切换收藏不抢焦点，关闭后焦点还给打开它的卡片按钮', async ({ page }) => {
  await page.goto('/#/section/inspiration');
  const opener = page.getByRole('button', { name: '查看创作示例：漫步海派街头' });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: '漫步海派街头' });
  await dialog.getByRole('button', { name: '收藏这份灵感' }).click();
  await expect(dialog.getByRole('button', { name: '已收藏 · 点击取消' })).toHaveAttribute('aria-pressed', 'true');
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.textContent?.trim() ?? ''))
    .toContain('已收藏');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? ''))
    .toBe('查看创作示例：漫步海派街头');
});
