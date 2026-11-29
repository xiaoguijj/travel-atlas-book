import { useState } from 'react';
import type { BookMode } from '../../data/contracts';
import { placeholderAssetUrls, workImageSource, workPlaceholderVisual } from '../../data/inspiration';
import type { InspirationWork } from '../../data/inspiration';
import paperTexture from '../../assets/collage-paper.jpg';
import { CityMotif } from '../city/CityMotif';
import styles from './WorkArtwork.module.css';

export interface WorkArtworkProps {
  work: InspirationWork;
  /** card：4:3 cover 裁切；detail：完整展示不裁切。 */
  variant: 'card' | 'detail';
}

/** 占位里每张贴纸的摆位（百分比 + 旋转角）。 */
const STICKER_SLOTS: Record<BookMode, { left: string; top: string; rotate: number; width: number }[]> = {
  journal: [
    { left: '7%', top: '9%', rotate: -6, width: 34 },
    { left: '62%', top: '44%', rotate: 4, width: 30 },
  ],
  collage: [
    { left: '5%', top: '8%', rotate: -8, width: 30 },
    { left: '58%', top: '5%', rotate: 5, width: 32 },
    { left: '9%', top: '50%', rotate: 3, width: 36 },
  ],
};

/**
 * 作品预览：官方素材就绪时显示图片（加载失败退回占位），
 * 未就绪时显示由城市剪影 + 文化贴纸 + 邮票组成的占位画面，
 * 并明确标注「示例配图」。两种状态共用同一容器与比例，切换素材不需要动这里。
 */
export function WorkArtwork({ work, variant }: WorkArtworkProps) {
  const source = workImageSource(work);
  const [failed, setFailed] = useState(false);

  if (source.kind === 'official' && !failed) {
    return (
      <span
        className={variant === 'card' ? `${styles.frame} ${styles.frameCard}` : `${styles.frame} ${styles.frameDetail}`}
        data-work-artwork={work.id}
      >
        <img
          className={styles.image}
          src={source.src}
          alt={work.alt}
          loading={variant === 'card' ? 'lazy' : undefined}
          onError={() => setFailed(true)}
        />
      </span>
    );
  }

  return (
    <PlaceholderArtwork work={work} variant={variant} />
  );
}

function PlaceholderArtwork({ work, variant }: WorkArtworkProps) {
  const visual = workPlaceholderVisual(work);
  const { stickerUrls, stampUrl } = placeholderAssetUrls(visual);
  const slots = STICKER_SLOTS[work.mode];

  return (
    <span
      className={`${styles.placeholder} ${visual.ruled ? styles.placeholderJournal : styles.placeholderCollage} ${
        variant === 'card' ? styles.frameCard : styles.frameDetail
      }`}
      role="img"
      aria-label={work.alt}
      data-work-artwork={work.id}
      data-placeholder="true"
    >
      <span className={styles.paper} aria-hidden="true" style={{ backgroundImage: `url(${paperTexture})` }} />
      <span className={styles.grain} aria-hidden="true" />
      {visual.ruled ? <span className={styles.ruledLines} aria-hidden="true" /> : null}

      <span className={styles.motif} aria-hidden="true">
        <CityMotif motif={visual.motif} minimal />
      </span>

      <span className={styles.titleLine} aria-hidden="true">{work.title}</span>

      {stickerUrls.map((url, index) => {
        const slot = slots[index];
        return (
          <span
            key={url}
            className={styles.sticker}
            aria-hidden="true"
            style={{
              left: slot.left,
              top: slot.top,
              width: `${slot.width}%`,
              transform: `rotate(${slot.rotate}deg)`,
            }}
          >
            <span className={styles.tape} />
            <img src={url} alt="" />
          </span>
        );
      })}

      {!visual.ruled ? (
        <span className={styles.stamp} aria-hidden="true">
          <img src={stampUrl} alt="" />
        </span>
      ) : null}

      <span className={styles.sampleBadge}>示例配图 · 正式素材制作中</span>
    </span>
  );
}
