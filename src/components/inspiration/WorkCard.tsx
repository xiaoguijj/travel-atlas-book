import { getCityById } from '../../data/cities';
import { INSPIRATION_MODE_LABELS, type InspirationWork } from '../../data/inspiration';
import { WorkArtwork } from './WorkArtwork';
import styles from './WorkCard.module.css';

export interface WorkCardProps {
  work: InspirationWork;
  favorite: boolean;
  onOpen(): void;
  onToggleFavorite(): void;
}

/**
 * 灵感作品卡片：点图片或标题打开详情，收藏按钮只切换收藏状态。
 * 「创作示例」标识明示内容来自项目团队，不是社区用户发布的作品。
 */
export function WorkCard({ work, favorite, onOpen, onToggleFavorite }: WorkCardProps) {
  const city = getCityById(work.cityId);
  const favoriteLabel = favorite ? `取消收藏《${work.title}》` : `收藏《${work.title}》`;

  return (
    <article className={styles.card} data-work-id={work.id} data-city={work.cityId} data-mode={work.mode}>
      <button
        type="button"
        className={styles.artworkButton}
        onClick={onOpen}
        aria-haspopup="dialog"
        aria-label={`查看创作示例：${work.title}`}
      >
        <WorkArtwork work={work} variant="card" />
        <span className={styles.artworkOverlay} aria-hidden="true" />
      </button>

      <div className={styles.info}>
        <h3 className={styles.title}>
          <button type="button" className={styles.titleButton} onClick={onOpen} aria-haspopup="dialog">
            {work.title}
          </button>
        </h3>

        <p className={styles.meta}>
          <span className={styles.city}>{city?.name ?? work.cityId}</span>
          <span className={styles.mode}>{INSPIRATION_MODE_LABELS[work.mode]}</span>
          <span className={styles.sample}>创作示例</span>
        </p>

        <button
          type="button"
          className={favorite ? `${styles.favorite} ${styles.favoriteOn}` : styles.favorite}
          aria-pressed={favorite}
          aria-label={favoriteLabel}
          title={favoriteLabel}
          onClick={(event) => {
            event.stopPropagation();
            onToggleFavorite();
          }}
        >
          <svg className={styles.heart} viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 20.2 4.6 13a5 5 0 0 1 7-7.1L12 6.4l.4-.5a5 5 0 0 1 7 7.1Z" />
          </svg>
          <span>{favorite ? '已收藏' : '收藏'}</span>
        </button>
      </div>
    </article>
  );
}
