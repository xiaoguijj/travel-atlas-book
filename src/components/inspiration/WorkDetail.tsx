import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { planCityPath } from '../../config/planRoutes';
import { stampBookPath } from '../../config/routes';
import { getCityById } from '../../data/cities';
import {
  INSPIRATION_MODE_LABELS,
  type InspirationWork,
  type ToggleFavoriteResult,
} from '../../data/inspiration';
import { WorkArtwork } from './WorkArtwork';
import styles from './WorkDetail.module.css';

export interface WorkDetailProps {
  work: InspirationWork;
  favorite: boolean;
  onToggleFavorite(): ToggleFavoriteResult;
  onClose(): void;
}

const TITLE_ID = 'inspiration-work-detail-title';

/**
 * 复古风格作品详情弹窗：完整展示作品图片（不裁切），
 * 支持关闭按钮、ESC、遮罩点击关闭；打开时锁定背景滚动并管理焦点，
 * 关闭后把焦点还给触发元素，页面原有的筛选与浏览位置不受影响。
 * 收藏失败的错误提示显示在弹窗内，收藏状态保持原样。
 */
export function WorkDetail({ work, favorite, onToggleFavorite, onClose }: WorkDetailProps) {
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [favoriteError, setFavoriteError] = useState<string | null>(null);
  const city = getCityById(work.cityId);

  // onClose 由页面内联创建、每次渲染都会换引用；焦点管理只挂载一次，
  // 通过 ref 读最新回调，收藏状态变化引起的重渲染不会重新初始化焦点。
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, []);

  const handleToggleFavorite = () => {
    const result = onToggleFavorite();
    setFavoriteError(result.ok ? null : result.error);
  };

  return (
    <div className={styles.backdrop} onMouseDown={onClose}>
      <section
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={TITLE_ID}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className={styles.head}>
          <p className={styles.kicker}>Travel Atlas Book · 创作示例</p>
          <button ref={closeRef} type="button" className={styles.close} onClick={onClose} aria-label="关闭作品详情">
            ✕
          </button>
        </header>

        <div className={styles.body}>
          <div className={styles.picture}>
            <WorkArtwork work={work} variant="detail" />
          </div>

          <div className={styles.panel}>
            <h2 id={TITLE_ID} className={styles.title}>{work.title}</h2>

            <p className={styles.meta}>
              <span className={styles.city}>{city?.name ?? work.cityId}</span>
              <span className={styles.mode}>{INSPIRATION_MODE_LABELS[work.mode]}</span>
              <span className={styles.sample}>创作示例</span>
            </p>

            <p className={styles.description}>{work.description}</p>

            <div className={styles.tagsBlock}>
              <p className={styles.tagsLabel}>推荐使用的城市文化元素</p>
              <ul className={styles.tags}>
                {work.tags.map((tag) => (
                  <li key={tag} className={styles.tag}>{tag}</li>
                ))}
              </ul>
            </div>

            {favoriteError ? (
              <p className={styles.favoriteError} role="alert">
                <span>{favoriteError}</span>
                <button type="button" onClick={() => setFavoriteError(null)} aria-label="关闭收藏提示">
                  ✕
                </button>
              </p>
            ) : null}

            <div className={styles.actions}>
              <button
                type="button"
                className={favorite ? `${styles.favorite} ${styles.favoriteOn}` : styles.favorite}
                aria-pressed={favorite}
                onClick={handleToggleFavorite}
              >
                <svg className={styles.heart} viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 20.2 4.6 13a5 5 0 0 1 7-7.1L12 6.4l.4-.5a5 5 0 0 1 7 7.1Z" />
                </svg>
                <span>{favorite ? '已收藏 · 点击取消' : '收藏这份灵感'}</span>
              </button>

              <Link className={styles.create} to={stampBookPath(work.cityId)} onClick={onClose}>
                前往该城市创作
              </Link>
              <Link className={styles.plan} to={planCityPath(work.cityId)} onClick={onClose}>
                规划同城旅行
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
