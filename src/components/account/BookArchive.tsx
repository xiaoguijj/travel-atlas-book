import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { localClock, localDay } from '../../config/dates';
import { planPath } from '../../config/planRoutes';
import { bookPath, journalBookPath, collageBookPath, STAMP_BOOK_PATH } from '../../config/routes';
import { isCollageBlank, isJournalContentBlank } from '../../data/archive';
import { getCityById } from '../../data/cities';
import type { TravelBook, TravelPlan } from '../../data/contracts';
import { CityMotif } from '../city/CityMotif';
import styles from './BookArchive.module.css';

/**
 * 我的手账（V1-12）：全部手账的档案架。
 * 手账记录只有 books 表这一份；Journal 与 Collage 是同一本手账的两种模式，
 * 列表每本只出现一次，状态各自标注。
 */

export interface BookArchiveProps {
  books: TravelBook[] | undefined;
  plans: TravelPlan[] | undefined;
  error?: string;
  onRetry: () => void;
}

type SortOrder = 'recent' | 'oldest';

export function BookArchive({ books, plans, error, onRetry }: BookArchiveProps) {
  const [cityFilter, setCityFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortOrder>('recent');

  const planById = useMemo(() => new Map((plans ?? []).map((plan) => [plan.id, plan])), [plans]);

  const cityOptions = useMemo(() => {
    const ids = [...new Set((books ?? []).map((book) => book.cityId))];
    return ids
      .map((id) => ({ id, name: getCityById(id)?.name ?? id }))
      .sort((left, right) => left.name.localeCompare(right.name, 'zh-CN'));
  }, [books]);

  const visible = useMemo(() => {
    const list = (books ?? []).filter((book) => {
      if (cityFilter !== 'all' && book.cityId !== cityFilter) return false;
      const keyword = query.trim().toLowerCase();
      if (keyword && !book.title.toLowerCase().includes(keyword)) return false;
      return true;
    });
    return [...list].sort((left, right) => {
      const byTime = sort === 'recent'
        ? right.updatedAt.localeCompare(left.updatedAt)
        : left.updatedAt.localeCompare(right.updatedAt);
      return byTime !== 0 ? byTime : left.id.localeCompare(right.id);
    });
  }, [books, cityFilter, query, sort]);

  return (
    <section className={styles.archive} id="archive-books" aria-label="我的手账">
      <header className={styles.head}>
        <div>
          <h2 className={styles.title}>我的手账</h2>
          <p className={styles.sub}>
            {books ? `${books.length} 本手账 · Journal 创作 ${books.filter((b) => !isJournalContentBlank(b.journal)).length} · Collage 创作 ${books.filter((b) => !isCollageBlank(b.collage)).length}` : '正在翻档案…'}
          </p>
        </div>
        <Link className={styles.newBookLink} to={STAMP_BOOK_PATH}>
          去收藏册新建手账
        </Link>
      </header>

      {books && books.length > 0 ? (
        <div className={styles.toolbar}>
          <div className={styles.chips} role="group" aria-label="按城市筛选">
            <button
              type="button"
              className={cityFilter === 'all' ? `${styles.chip} ${styles.chipActive}` : styles.chip}
              onClick={() => setCityFilter('all')}
            >
              全部城市
            </button>
            {cityOptions.map((city) => (
              <button
                key={city.id}
                type="button"
                className={cityFilter === city.id ? `${styles.chip} ${styles.chipActive}` : styles.chip}
                onClick={() => setCityFilter(city.id)}
              >
                {city.name}
              </button>
            ))}
          </div>
          <div className={styles.tools}>
            <input
              className={styles.search}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索手账标题"
              aria-label="按手账标题搜索"
            />
            <label className={styles.sortLabel}>
              排序
              <select
                className={styles.sort}
                value={sort}
                onChange={(event) => setSort(event.target.value as SortOrder)}
                aria-label="按编辑时间排序"
              >
                <option value="recent">最近编辑在前</option>
                <option value="oldest">最早编辑在前</option>
              </select>
            </label>
          </div>
        </div>
      ) : null}

      {books && books.length === 0 && !error ? (
        <div className={styles.empty}>
          <p className={styles.emptyMain}>你的第一段旅程，等待被记录。</p>
          <p className={styles.emptySub}>先到邮票收藏册盖下一座城市的章，再为这座城市开一本手账。</p>
          <Link className={styles.emptyCta} to={STAMP_BOOK_PATH}>
            前往邮票收藏册
          </Link>
        </div>
      ) : null}

      {books && books.length > 0 && visible.length === 0 ? (
        <div className={styles.empty}>
          <p className={styles.emptyMain}>没有符合筛选条件的手账。</p>
          <button
            type="button"
            className={styles.emptyCta}
            onClick={() => {
              setCityFilter('all');
              setQuery('');
            }}
          >
            清除筛选
          </button>
        </div>
      ) : null}

      {books && visible.length > 0 ? (
        <ul className={styles.books}>
          {visible.map((book) => {
            const city = getCityById(book.cityId);
            const linkedPlan = book.planId ? planById.get(book.planId) : undefined;
            const journalStarted = !isJournalContentBlank(book.journal);
            const collageStarted = !isCollageBlank(book.collage);
            return (
              <li key={book.id} className={styles.book}>
                <span
                  className={styles.cover}
                  style={{
                    background: city
                      ? `linear-gradient(160deg, ${city.coverTint[0]}, ${city.coverTint[1]})`
                      : 'linear-gradient(160deg, var(--tab-ink-soft), var(--tab-seam))',
                  }}
                  aria-hidden="true"
                >
                  {city ? <CityMotif motif={city.motif} minimal className={styles.coverMotif} /> : null}
                </span>

                <div className={styles.bookInfo}>
                  <p className={styles.bookTitle}>{book.title}</p>
                  <p className={styles.bookMeta}>
                    {city ? `${city.name} · ` : ''}上次编辑 {localDay(book.updatedAt)} {localClock(book.updatedAt)}
                  </p>
                  <p className={styles.modes}>
                    <span className={journalStarted ? `${styles.mode} ${styles.modeOn}` : styles.mode}>
                      横线 {journalStarted ? '已有内容' : '还没动笔'}
                    </span>
                    <span className={collageStarted ? `${styles.mode} ${styles.modeOn}` : styles.mode}>
                      拼贴 {collageStarted ? '已有内容' : '还没动笔'}
                    </span>
                  </p>
                  <p className={styles.planLine}>
                    {linkedPlan ? (
                      <>
                        已关联计划 <Link to={planPath(linkedPlan.id)}>{linkedPlan.title}</Link>
                      </>
                    ) : book.planId ? (
                      '关联的行程已被删除'
                    ) : (
                      '未关联旅行计划'
                    )}
                  </p>
                </div>

                <div className={styles.bookActions}>
                  <Link className={styles.openBook} to={bookPath(book.id)}>
                    打开手账
                  </Link>
                  <Link className={styles.quickLink} to={journalBookPath(book.id)}>
                    继续横线
                  </Link>
                  <Link className={styles.quickLink} to={collageBookPath(book.id)}>
                    继续拼贴
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}

      {error ? (
        <p className={styles.error} role="alert">
          {error}{' '}
          <button type="button" className={styles.retry} onClick={onRetry}>
            重试
          </button>
        </p>
      ) : null}
    </section>
  );
}
