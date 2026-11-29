import type { BookMode, BusinessCityId } from '../../data/contracts';
import { getCityById } from '../../data/cities';
import { INSPIRATION_CITY_FILTER_ORDER, INSPIRATION_MODE_LABELS } from '../../data/inspiration/catalog';
import styles from './InspirationFilters.module.css';

export type CityFilter = 'all' | BusinessCityId;
export type ModeFilter = 'all' | BookMode;

export interface InspirationFiltersProps {
  city: CityFilter;
  mode: ModeFilter;
  favoritesOnly: boolean;
  onCityChange(city: CityFilter): void;
  onModeChange(mode: ModeFilter): void;
  onFavoritesChange(only: boolean): void;
}

const MODE_OPTIONS: { value: ModeFilter; label: string }[] = [
  { value: 'all', label: '全部作品' },
  { value: 'journal', label: INSPIRATION_MODE_LABELS.journal },
  { value: 'collage', label: INSPIRATION_MODE_LABELS.collage },
];

/**
 * 复古标签式筛选栏：城市、创作类型、我的灵感收藏三组条件可以任意组合，
 * 切换只更新列表状态，不刷新整页。
 */
export function InspirationFilters({
  city,
  mode,
  favoritesOnly,
  onCityChange,
  onModeChange,
  onFavoritesChange,
}: InspirationFiltersProps) {
  return (
    <div className={styles.bar} role="group" aria-label="作品筛选">
      <div className={styles.group}>
        <span className={styles.groupLabel}>城市</span>
        <div className={styles.options}>
          <FilterChip label="全部" active={city === 'all'} onClick={() => onCityChange('all')} />
          {INSPIRATION_CITY_FILTER_ORDER.map((cityId) => {
            const label = getCityById(cityId)?.name ?? cityId;
            return (
              <FilterChip
                key={cityId}
                label={label}
                active={city === cityId}
                onClick={() => onCityChange(cityId)}
              />
            );
          })}
        </div>
      </div>

      <div className={styles.group}>
        <span className={styles.groupLabel}>类型</span>
        <div className={styles.options}>
          {MODE_OPTIONS.map((option) => (
            <FilterChip
              key={option.value}
              label={option.label}
              active={mode === option.value}
              onClick={() => onModeChange(option.value)}
            />
          ))}
        </div>
      </div>

      <div className={styles.group}>
        <span className={styles.groupLabel}>收藏</span>
        <div className={styles.options}>
          <button
            type="button"
            className={favoritesOnly ? `${styles.favoriteChip} ${styles.favoriteChipOn}` : styles.favoriteChip}
            aria-pressed={favoritesOnly}
            onClick={() => onFavoritesChange(!favoritesOnly)}
          >
            <svg className={styles.heart} viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 20.2 4.6 13a5 5 0 0 1 7-7.1L12 6.4l.4-.5a5 5 0 0 1 7 7.1Z" />
            </svg>
            我的灵感收藏
          </button>
        </div>
      </div>
    </div>
  );
}

function FilterChip({ label, active, onClick }: { label: string; active: boolean; onClick(): void }) {
  return (
    <button type="button" className={active ? `${styles.chip} ${styles.chipOn}` : styles.chip} aria-pressed={active} onClick={onClick}>
      {label}
    </button>
  );
}
