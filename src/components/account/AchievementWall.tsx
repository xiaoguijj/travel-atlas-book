import { useMemo } from 'react';
import { computeAchievements, type ArchiveStats } from '../../data/archive';
import styles from './AchievementWall.module.css';

/**
 * 旅行成就（V1-12）：六枚复古勋章墙。
 * 勋章只由当前数据实时派生——删掉对应内容后勋章会按定义回到未解锁状态。
 */

export interface AchievementWallProps {
  stats: ArchiveStats | undefined;
}

export function AchievementWall({ stats }: AchievementWallProps) {
  const achievements = useMemo(() => (stats ? computeAchievements(stats) : null), [stats]);
  const unlockedCount = achievements ? achievements.filter((item) => item.unlocked).length : 0;

  return (
    <section className={styles.wall} aria-label="旅行成就">
      <header className={styles.head}>
        <div>
          <h2 className={styles.title}>旅行成就</h2>
          <p className={styles.sub}>
            {achievements ? `已解锁 ${unlockedCount} / ${achievements.length} 枚勋章` : '正在核对成就…'}
          </p>
        </div>
      </header>

      {achievements ? (
        <ul className={styles.medals}>
          {achievements.map((achievement) => (
            <li
              key={achievement.id}
              className={achievement.unlocked ? `${styles.medal} ${styles.medalUnlocked}` : styles.medal}
            >
              <span className={styles.seal} aria-hidden="true">
                <svg viewBox="0 0 72 72" className={styles.sealSvg}>
                  <circle cx="36" cy="36" r="33" className={styles.sealOuter} />
                  <circle cx="36" cy="36" r="26" className={styles.sealInner} />
                  <path
                    className={styles.sealStar}
                    d="M36 19 L40.5 30.5 L52.5 31.5 L43.2 39.2 L46.3 51 L36 44.4 L25.7 51 L28.8 39.2 L19.5 31.5 L31.5 30.5 Z"
                  />
                </svg>
              </span>
              <span className={styles.medalTitle}>{achievement.title}</span>
              <span className={styles.medalCondition}>
                {achievement.unlocked ? '已达成' : achievement.condition}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
