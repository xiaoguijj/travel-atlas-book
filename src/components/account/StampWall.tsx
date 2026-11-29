import { Link } from 'react-router-dom';
import { localDay } from '../../config/dates';
import { stampBookPath } from '../../config/routes';
import { CityMotif } from '../city/CityMotif';
import { stampDefinitions } from '../../data/catalog';
import { getCityById } from '../../data/cities';
import type { StampCollection } from '../../data/contracts';
import styles from './StampWall.module.css';

/**
 * 我的邮票收藏册（V1-12）：六城邮票墙。
 * 目录与收藏数据完全复用邮票模块——这里只是一面展示墙，
 * 盖章仍回邮票收藏册完成，不维护第二份收藏记录。
 */

export interface StampWallProps {
  collections: StampCollection[] | undefined;
  error?: string;
  onRetry: () => void;
}

export function StampWall({ collections, error, onRetry }: StampWallProps) {
  const collectedBy = new Map((collections ?? []).map((row) => [row.stampId, row.collectedAt]));
  const collected = collections ? stampDefinitions.filter((stamp) => collectedBy.has(stamp.id)).length : 0;

  return (
    <section className={styles.wall} aria-label="我的邮票收藏册">
      <header className={styles.head}>
        <div>
          <h2 className={styles.title}>我的邮票收藏册</h2>
          <p className={styles.progressText}>
            {collections ? `已收藏 ${collected} / ${stampDefinitions.length} 座城市` : '正在清点邮票…'}
          </p>
        </div>
        <div
          className={styles.progressTrack}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={stampDefinitions.length}
          aria-valuenow={collections ? collected : 0}
          aria-label="邮票收藏进度"
        >
          <span
            className={styles.progressFill}
            style={{ width: `${collections ? (100 * collected) / stampDefinitions.length : 0}%` }}
          />
        </div>
      </header>

      {collections && collections.length === 0 ? (
        <p className={styles.emptyLine}>每一座城市，都是一枚等待收藏的邮票。</p>
      ) : null}

      {collections ? (
        <ul className={styles.stamps}>
          {stampDefinitions.map((stamp) => {
            const city = getCityById(stamp.cityId);
            const collectedAt = collectedBy.get(stamp.id);
            if (!city) return null;
            return (
              <li key={stamp.id}>
                <Link
                  to={stampBookPath(city.id)}
                  className={collectedAt ? styles.stamp : `${styles.stamp} ${styles.stampLocked}`}
                  aria-label={`${stamp.title}，${collectedAt ? `已收藏于 ${localDay(collectedAt)}` : '尚未收藏'}，前往邮票收藏册`}
                >
                  <span className={styles.stampInner}>
                    <CityMotif motif={stamp.motif} minimal className={styles.motif} />
                    <span className={styles.stampTitle}>{stamp.title}</span>
                    <span className={styles.stampState}>
                      {collectedAt ? `藏于 ${localDay(collectedAt)}` : '未收藏'}
                    </span>
                  </span>
                </Link>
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

      <p className={styles.foot}>
        盖章与书架都在<Link to={stampBookPath()}>邮票收藏册</Link>里，这里只记录收藏进度。
      </p>
    </section>
  );
}
