import { useMemo, useRef, useState } from 'react';
import { InnerPageLayout } from '../../components/layout/InnerPageLayout';
import { backTargets } from '../../config/innerLayout';
import { stickerArtworkUrl } from '../../data/catalog/stickerArtwork';
import { getCityById } from '../../data/cities';
import { getInspirationWork, inspirationWorks } from '../../data/inspiration';
import { useInspirationFavorites } from '../../hooks/useInspirationFavorites';
import { CityMotif } from '../../components/city/CityMotif';
import { InspirationFilters, type CityFilter, type ModeFilter } from '../../components/inspiration/InspirationFilters';
import { WorkCard } from '../../components/inspiration/WorkCard';
import { WorkDetail } from '../../components/inspiration/WorkDetail';
import styles from './InspirationPage.module.css';

/** 顶部专题区的手绘明信片组合。 */
const HERO_POSTCARDS: { cityId: 'nanjing' | 'hangzhou' | 'chengdu'; tilt: number; stamp: string }[] = [
  { cityId: 'nanjing', tilt: -5, stamp: 'stamp-nanjing' },
  { cityId: 'hangzhou', tilt: 2, stamp: 'stamp-hangzhou' },
  { cityId: 'chengdu', tilt: -2, stamp: 'stamp-chengdu' },
];

/**
 * 灵感发现（V1-13）：复古旅行杂志风格的灵感展览馆。
 *
 * 十二份预设作品全部是项目团队的创作示例，页面不显示作者、时间、点赞、
 * 浏览或评论。城市、类型与收藏三组筛选即时组合；收藏只把稳定作品 ID
 * 存进版本化 localStorage，不复制图片或作品数据。
 */
export function InspirationPage() {
  const [city, setCity] = useState<CityFilter>('all');
  const [mode, setMode] = useState<ModeFilter>('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [selectedWorkId, setSelectedWorkId] = useState<string | null>(null);
  const [favoriteError, setFavoriteError] = useState<string | null>(null);
  const galleryRef = useRef<HTMLElement>(null);
  const { favoriteIds, isFavorite, toggle } = useInspirationFavorites();

  const filtered = useMemo(
    () =>
      inspirationWorks.filter((work) => {
        if (city !== 'all' && work.cityId !== city) return false;
        if (mode !== 'all' && work.mode !== mode) return false;
        if (favoritesOnly && !favoriteIds.has(work.id)) return false;
        return true;
      }),
    [city, mode, favoritesOnly, favoriteIds],
  );

  const selectedWork = selectedWorkId ? getInspirationWork(selectedWorkId) : undefined;

  const scrollToGallery = () => {
    galleryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toggleFavorite = (workId: string) => {
    const result = toggle(workId);
    setFavoriteError(result.ok ? null : result.error);
    return result;
  };

  /** 详情弹窗自己展示收藏失败提示，不再往背景页的筛选区写错误。 */
  const toggleFavoriteInDetail = (workId: string) => toggle(workId);

  const clearFilters = () => {
    setCity('all');
    setMode('all');
    setFavoritesOnly(false);
  };

  return (
    <InnerPageLayout back={backTargets.globe} maxWidth={1120}>
      <div className={styles.pageInner}>
        <Hero onExplore={scrollToGallery} />

        <section className={styles.filters} aria-label="作品筛选区">
          <InspirationFilters
            city={city}
            mode={mode}
            favoritesOnly={favoritesOnly}
            onCityChange={setCity}
            onModeChange={setMode}
            onFavoritesChange={setFavoritesOnly}
          />
          {favoriteError ? (
            <p className={styles.errorNotice} role="alert">
              <span>{favoriteError}</span>
              <button type="button" onClick={() => setFavoriteError(null)} aria-label="关闭收藏提示">
                ✕
              </button>
            </p>
          ) : null}
        </section>

        <section ref={galleryRef} className={styles.gallery} aria-label="精选作品展览">
          <header className={styles.galleryHead}>
            <h2 className={styles.galleryTitle}>精选创作</h2>
            <p className={styles.galleryCount}>
              共 {inspirationWorks.length} 份创作示例
              {city !== 'all' || mode !== 'all' || favoritesOnly ? ` · 当前显示 ${filtered.length} 份` : ''}
            </p>
          </header>

          {filtered.length > 0 ? (
            <ul className={styles.grid}>
              {filtered.map((work) => (
                <li key={work.id} className={styles.gridItem}>
                  <WorkCard
                    work={work}
                    favorite={isFavorite(work.id)}
                    onOpen={() => setSelectedWorkId(work.id)}
                    onToggleFavorite={() => toggleFavorite(work.id)}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState favoritesOnly={favoritesOnly} hasFavorites={favoriteIds.size > 0} onClear={clearFilters} onExitFavorites={() => setFavoritesOnly(false)} />
          )}
        </section>
      </div>

      {selectedWork ? (
        <WorkDetail
          work={selectedWork}
          favorite={isFavorite(selectedWork.id)}
          onToggleFavorite={() => toggleFavoriteInDetail(selectedWork.id)}
          onClose={() => setSelectedWorkId(null)}
        />
      ) : null}
    </InnerPageLayout>
  );
}

function Hero({ onExplore }: { onExplore(): void }) {
  return (
    <section className={styles.hero}>
      <div className={styles.heroCopy}>
        <p className={styles.heroKicker}>Travel Atlas Book · Inspiration Gallery</p>
        <h1 className={styles.heroTitle}>
          Travel <em>Inspiration</em>
          <span className="srOnly">灵感发现</span>
        </h1>
        <p className={styles.heroChinese}>
          <span>灵感发现</span>
        </p>
        <p className={styles.heroLede}>每一段旅程，都始于一个灵感。</p>
        <p className={styles.heroSub}>
          六座城市、十二份手账与拼贴创作示例——翻开这本旅行杂志，挑一个喜欢的灵感出发。
        </p>
        <button type="button" className={styles.heroCta} onClick={onExplore}>
          探索城市灵感
          <span aria-hidden="true">↓</span>
        </button>
      </div>

      <div className={styles.heroArt} aria-hidden="true">
        {HERO_POSTCARDS.map(({ cityId, tilt, stamp }) => {
          const city = getCityById(cityId);
          if (!city) return null;
          return (
            <figure
              key={cityId}
              className={styles.heroCard}
              style={{ transform: `rotate(${tilt}deg)` }}
            >
              <span className={styles.heroTape} />
              <CityMotif motif={city.motif} />
              <figcaption className={styles.heroCardCaption}>
                <span className={styles.heroCardName}>{city.name}</span>
                <span className={styles.heroCardEn}>{city.nameEn}</span>
              </figcaption>
              <img className={styles.heroCardStamp} src={stickerArtworkUrl(stamp)} alt="" />
            </figure>
          );
        })}
        <img className={styles.heroGramophone} src={stickerArtworkUrl('common-gramophone')} alt="" />
        <img className={styles.heroTrain} src={stickerArtworkUrl('common-train')} alt="" />
      </div>
    </section>
  );
}

function EmptyState({
  favoritesOnly,
  hasFavorites,
  onClear,
  onExitFavorites,
}: {
  favoritesOnly: boolean;
  hasFavorites: boolean;
  onClear(): void;
  onExitFavorites(): void;
}) {
  if (favoritesOnly && !hasFavorites) {
    return (
      <div className={styles.empty}>
        <span className={styles.emptyStamp} aria-hidden="true">空</span>
        <h3 className={styles.emptyTitle}>还没有收藏任何灵感</h3>
        <p className={styles.emptyNote}>
          在作品卡片或详情里点「收藏」，喜欢的灵感就会收进这里，刷新页面也不会丢。
        </p>
        <button type="button" className={styles.emptyAction} onClick={onExitFavorites}>
          先去看看全部作品
        </button>
      </div>
    );
  }
  return (
    <div className={styles.empty}>
      <span className={styles.emptyStamp} aria-hidden="true">无</span>
      <h3 className={styles.emptyTitle}>没有找到符合条件的作品</h3>
      <p className={styles.emptyNote}>换一组筛选条件试试，或回到全部作品重新挑选。</p>
      <button type="button" className={styles.emptyAction} onClick={onClear}>
        清除筛选条件
      </button>
    </div>
  );
}
