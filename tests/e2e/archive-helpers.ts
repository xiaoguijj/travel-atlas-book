import type { Page } from '@playwright/test';
import type { CityWish, StampCollection, TravelPlan } from '../../src/data/contracts';

/**
 * 个人档案 E2E 的数据造路：只通过公开的 IndexedDB Schema 写入记录，
 * 与 book-helpers.seedBooks 同一套路 —— 不引入生产测试钩子。
 */

// 与 book-helpers 里相同的建表逻辑：数据库不存在时以 v1 建全五张表。
// 注意：page.evaluate 只序列化回调本身，IDB 打开逻辑必须内联在回调里。

type SeedStore = 'stamps' | 'wishes' | 'plans' | 'books';

export async function seedStore(page: Page, store: SeedStore, records: unknown[]): Promise<void> {
  // 用一个不需要 WebGL 的轻页面取得同源上下文，避免为造数据先启动地球场景。
  await page.goto('/#/section/inspiration', { waitUntil: 'domcontentloaded' });
  await page.evaluate(
    async ({ storeName, rows }) => {
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('travel-atlas-book');
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains('books')) {
            const books = db.createObjectStore('books', { keyPath: 'id' });
            books.createIndex('cityId', 'cityId');
            books.createIndex('planId', 'planId');
          }
          if (!db.objectStoreNames.contains('photos')) {
            db.createObjectStore('photos', { keyPath: 'id' }).createIndex('cityId', 'cityId');
          }
          if (!db.objectStoreNames.contains('stamps')) {
            db.createObjectStore('stamps', { keyPath: 'stampId' });
          }
          if (!db.objectStoreNames.contains('wishes')) {
            db.createObjectStore('wishes', { keyPath: 'cityId' });
          }
          if (!db.objectStoreNames.contains('plans')) {
            db.createObjectStore('plans', { keyPath: 'id' }).createIndex('cityIds', 'cityIds', { multiEntry: true });
          }
        };
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
      });
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(storeName, 'readwrite');
        const objectStore = transaction.objectStore(storeName);
        for (const record of rows) objectStore.put(record);
        transaction.oncomplete = () => {
          database.close();
          resolve();
        };
        transaction.onerror = () => {
          database.close();
          reject(transaction.error);
        };
      });
    },
    { storeName: store, rows: records },
  );
}

export function seedStamp(cityId: string, collectedAt = '2026-11-22T08:00:00.000Z'): StampCollection {
  return { stampId: `${cityId}-postmark`, collectedAt };
}

export function seedWish(cityId: string, note = ''): CityWish {
  return {
    cityId,
    note,
    createdAt: '2026-11-22T08:00:00.000Z',
    updatedAt: '2026-11-22T08:00:00.000Z',
  };
}

export function seedPlan(overrides: Partial<TravelPlan> = {}): TravelPlan {
  return {
    id: 'plan-archive-1',
    title: '南京两日游',
    cityIds: ['nanjing'],
    startDate: '2026-12-01',
    endDate: '2026-12-02',
    days: [],
    createdAt: '2026-11-22T08:00:00.000Z',
    updatedAt: '2026-11-22T08:00:00.000Z',
    ...overrides,
  };
}

/** 直接写入损坏的个人档案字节，模拟 localStorage 里的脏数据。 */
export async function seedProfileRaw(page: Page, raw: string): Promise<void> {
  await page.goto('/#/section/inspiration', { waitUntil: 'domcontentloaded' });
  await page.evaluate(
    (value) => window.localStorage.setItem('travel-atlas-book:profile:v1', value),
    raw,
  );
}
