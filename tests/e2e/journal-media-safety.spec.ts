import { expect, test, type Page } from '@playwright/test';
import { readBook, seedBook, seedBooks } from './book-helpers';

const bookId = 'unfinished-media-gesture';
const media = (page: Page) => page.locator('[data-type="atlasMedia"]');
const storedAttrs = async (page: Page) =>
  (await readBook(page, bookId))?.journal?.doc.content?.find(node => node.type === 'atlasMedia')?.attrs;

async function openMedia(page: Page) {
  await seedBooks(page, [seedBook(bookId, '媒体草稿保护', 'nanjing', {
    journal: { doc: { type: 'doc', content: [
      { type: 'paragraph', content: [{ type: 'text', text: '保留前面的正文' }] },
      { type: 'atlasMedia', attrs: { assetId: 'sticker:common-camera', rotation: 0, lines: 3 } },
      { type: 'paragraph', content: [{ type: 'text', text: '保留后面的正文' }] },
    ] } },
  })]);
  await page.goto(`/#/book/${bookId}?mode=journal`);
  const image = media(page).getByRole('img');
  await expect(image).toBeVisible();
  await image.evaluate(async element => {
    for (let node: Element | null = element; node; node = node.parentElement) {
      await Promise.all(node.getAnimations().map(animation => animation.finished));
    }
  });
  await image.click();
  await expect(media(page).getByRole('button', { name: '旋转这一格', exact: true })).toBeVisible();
}

for (const gesture of [
  { label: '旋转这一格', field: 'rotation', initial: 0, variable: '--media-rotation' },
  { label: '缩放这一格', field: 'lines', initial: 3, variable: '--media-lines' },
] as const) {
  test(`unfinished ${gesture.field} warns before refresh and still saves with one undo after staying`, async ({ page }) => {
    await openMedia(page);
    const handle = media(page).getByRole('button', { name: gesture.label, exact: true });
    const box = (await handle.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 70, y + 40, { steps: 6 });
    const draftValue = await media(page).locator('[style*="--media-rotation"]').evaluate(
      (element, variable) => parseFloat((element as HTMLElement).style.getPropertyValue(variable)), gesture.variable,
    );
    expect(draftValue).not.toBe(gesture.initial);
    expect((await storedAttrs(page))?.[gesture.field]).toBe(gesture.initial);

    const warning = page.waitForEvent('dialog', { timeout: 3000 });
    // Cancelled navigation can remain pending in Chromium; bound that wait independently of the test.
    const refresh = page.reload({ timeout: 3000 }).catch(() => null);
    const dialog = await warning;
    expect(dialog.type()).toBe('beforeunload');
    await dialog.dismiss();
    await refresh;
    await page.mouse.up();
    await expect.poll(async () => (await storedAttrs(page))?.[gesture.field]).toBeCloseTo(draftValue, 6);

    await page.getByRole('button', { name: '撤销', exact: true }).click();
    await expect.poll(async () => (await storedAttrs(page))?.[gesture.field]).toBe(gesture.initial);
    await expect(page.getByRole('button', { name: '重做', exact: true })).toBeEnabled();
    await page.getByRole('button', { name: '重做', exact: true }).click();
    await expect.poll(async () => (await storedAttrs(page))?.[gesture.field]).toBeCloseTo(draftValue, 6);
    await expect(page.getByRole('textbox', { name: '手账正文', exact: true })).toContainText('保留后面的正文');

    const warnings: string[] = [];
    page.on('dialog', dialog => { warnings.push(dialog.type()); void dialog.dismiss(); });
    await page.reload();
    await expect(media(page).getByRole('img')).toBeVisible();
    expect((await storedAttrs(page))?.[gesture.field]).toBeCloseTo(draftValue, 6);
    expect(warnings).toEqual([]);
  });
}

test('an untouched or cancelled media gesture does not trigger a refresh warning', async ({ page }) => {
  await openMedia(page);
  const warnings: string[] = [];
  page.on('dialog', dialog => { warnings.push(dialog.type()); void dialog.dismiss(); });
  const handle = media(page).getByRole('button', { name: '旋转这一格', exact: true });
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.reload();
  await page.mouse.up();
  await expect(media(page).getByRole('img')).toBeVisible();
  expect(warnings).toEqual([]);

  await media(page).getByRole('img').click();
  const next = (await handle.boundingBox())!;
  await page.mouse.move(next.x + next.width / 2, next.y + next.height / 2);
  await page.mouse.down();
  await page.mouse.move(next.x + 80, next.y + 30, { steps: 6 });
  // Browser pointer cancellation must retain the existing cancel-and-restore behavior.
  await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1 })));
  await page.mouse.up();
  await expect(media(page).getByRole('img')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
  await page.reload();
  await expect(media(page).getByRole('img')).toBeVisible();
  expect(warnings).toEqual([]);
  expect((await storedAttrs(page))?.rotation).toBe(0);
});
