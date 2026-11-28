import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createBookRepository, type BookRepository } from '../../../src/data/books';
import { TravelAtlasDatabase } from '../../../src/data/db';
import { createClock, createTestDatabase, destroyTestDatabase } from '../helpers';

describe('book repository listBooks', () => {
  let database: TravelAtlasDatabase;
  let repository: BookRepository;
  let clock: ReturnType<typeof createClock>;

  beforeEach(() => {
    database = createTestDatabase();
    clock = createClock();
    repository = createBookRepository(database, { now: clock.now });
  });

  afterEach(async () => {
    await destroyTestDatabase(database);
  });

  it('returns an empty list for a fresh database', async () => {
    await expect(repository.listBooks()).resolves.toEqual([]);
  });

  it('returns books across every city sorted by recently updated first', async () => {
    await repository.createBook('nanjing', '南京手账');
    clock.advance(60_000);
    await repository.createBook('chengdu', '成都手账');
    clock.advance(60_000);
    const oldest = await repository.createBook('beijing', '北京手账');
    clock.advance(60_000);
    await repository.saveJournal(oldest.id, { doc: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: '更新一下' }] }] } });

    const books = await repository.listBooks();
    expect(books).toHaveLength(3);
    expect(books[0].title).toBe('北京手账');
    expect(books[1].title).toBe('成都手账');
    expect(books[2].title).toBe('南京手账');
  });
});
