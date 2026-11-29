import { Link } from 'react-router-dom';
import { PLAN_MAP_PATH } from '../../config/planRoutes';
import { STAMP_BOOK_PATH } from '../../config/routes';
import type { ArchiveStats } from '../../data/archive';
import styles from './StatsPlaques.module.css';

/**
 * 旅行足迹总览（V1-12）：四块复古数字铭牌。
 * 数字全部来自 computeArchiveStats 的派生结果；手账铭牌的副行注明
 * Journal / Collage 创作数，但手账总数永远按本数计（一本两模式不重复计数）。
 */

export interface StatsPlaquesProps {
  stats: ArchiveStats | undefined;
  error?: string;
}

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function StatsPlaques({ stats, error }: StatsPlaquesProps) {
  return (
    <section className={styles.section} aria-label="旅行足迹总览">
      <div className={styles.plaques}>
        <Link className={styles.plaque} to={STAMP_BOOK_PATH}>
          <span className={styles.number}>{stats ? stats.collectedCityCount : '–'}</span>
          <span className={styles.label}>已收藏城市</span>
          <span className={styles.caption}>
            {stats ? `共 ${stats.totalStampCities} 城邮票` : '读取中…'}
          </span>
        </Link>

        <button type="button" className={styles.plaque} onClick={() => scrollToSection('archive-books')}>
          <span className={styles.number}>{stats ? stats.bookCount : '–'}</span>
          <span className={styles.label}>手账总数</span>
          <span className={styles.caption}>
            {stats ? `横线 ${stats.journalCount} · 拼贴 ${stats.collageCount}` : '读取中…'}
          </span>
        </button>

        <Link className={styles.plaque} to={PLAN_MAP_PATH}>
          <span className={styles.number}>{stats ? stats.wishCount : '–'}</span>
          <span className={styles.label}>愿望城市</span>
          <span className={styles.caption}>前往愿望地图</span>
        </Link>

        <button type="button" className={styles.plaque} onClick={() => scrollToSection('archive-plans')}>
          <span className={styles.number}>{stats ? stats.planCount : '–'}</span>
          <span className={styles.label}>旅行计划</span>
          <span className={styles.caption}>查看我的行程</span>
        </button>
      </div>

      {error ? (
        <p className={styles.error} role="status">
          {error}
        </p>
      ) : null}
    </section>
  );
}
