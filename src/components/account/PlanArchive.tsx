import { Link } from 'react-router-dom';
import { PLAN_MAP_PATH, planCityPath, planNewPath, planPath } from '../../config/planRoutes';
import { getCityById } from '../../data/cities';
import type { CityWish, TravelBook, TravelPlan } from '../../data/contracts';
import styles from './PlanArchive.module.css';

/**
 * 我的旅行计划（V1-12）：愿望城市与旅行行程的档案视图。
 * 数据复用愿望与计划仓储；这里不提供编辑能力，
 * 新建与修改都回愿望地图和行程详情页完成。
 */

export interface PlanArchiveProps {
  wishes: CityWish[] | undefined;
  plans: TravelPlan[] | undefined;
  books: TravelBook[] | undefined;
  error?: string;
  onRetry: () => void;
}

export function PlanArchive({ wishes, plans, books, error, onRetry }: PlanArchiveProps) {
  const loading = wishes === undefined || plans === undefined;
  const bookCountByPlan = new Map<string, number>();
  for (const book of books ?? []) {
    if (book.planId) {
      bookCountByPlan.set(book.planId, (bookCountByPlan.get(book.planId) ?? 0) + 1);
    }
  }

  return (
    <section className={styles.archive} id="archive-plans" aria-label="我的旅行计划">
      <header className={styles.head}>
        <div>
          <h2 className={styles.title}>我的旅行计划</h2>
          <p className={styles.sub}>
            {loading
              ? '正在整理行程…'
              : `${wishes.length} 个愿望城市 · ${plans.length} 份旅行行程`}
          </p>
        </div>
        <div className={styles.headLinks}>
          <Link to={PLAN_MAP_PATH}>前往愿望地图</Link>
          <Link to={planNewPath()}>新建行程</Link>
        </div>
      </header>

      <div className={styles.columns}>
        <div className={styles.column}>
          <h3 className={styles.columnTitle}>愿望城市</h3>
          {wishes && wishes.length > 0 ? (
            <ul className={styles.wishList}>
              {wishes.map((wish) => {
                const city = getCityById(wish.cityId);
                return (
                  <li key={wish.cityId}>
                    <Link className={styles.wishItem} to={planCityPath(wish.cityId)}>
                      <span className={styles.wishName}>{city?.name ?? wish.cityId}</span>
                      <span className={styles.wishNote}>{wish.note || '还没有写下愿望'}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : null}
          {wishes && wishes.length === 0 ? (
            <div className={styles.empty}>
              <p className={styles.emptyMain}>愿望地图上还没有标记。</p>
              <p className={styles.emptySub}>把想去的城市先钉在地图上，再慢慢排成行程。</p>
              <Link className={styles.emptyCta} to={PLAN_MAP_PATH}>
                打开愿望地图
              </Link>
            </div>
          ) : null}
        </div>

        <div className={styles.column}>
          <h3 className={styles.columnTitle}>旅行行程</h3>
          {plans && plans.length > 0 ? (
            <ul className={styles.planList}>
              {plans.map((plan) => (
                <li key={plan.id}>
                  <Link className={styles.planItem} to={planPath(plan.id)}>
                    <span className={styles.planTitle}>{plan.title}</span>
                    <span className={styles.planMeta}>
                      {plan.cityIds.map((cityId) => getCityById(cityId)?.name ?? cityId).join(' · ')}
                    </span>
                    <span className={styles.planMeta}>
                      {plan.startDate} 至 {plan.endDate}
                    </span>
                    <span className={styles.planMeta}>
                      已关联手账 {bookCountByPlan.get(plan.id) ?? 0} 本
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
          {plans && plans.length === 0 ? (
            <div className={styles.empty}>
              <p className={styles.emptyMain}>下一站，想去哪里？</p>
              <p className={styles.emptySub}>从愿望城市里挑几座，排一份多日的旅行行程。</p>
              <Link className={styles.emptyCta} to={planNewPath()}>
                新建第一份行程
              </Link>
            </div>
          ) : null}
        </div>
      </div>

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
