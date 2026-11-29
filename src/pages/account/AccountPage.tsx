import { useCallback, useMemo } from 'react';
import { InnerPageLayout } from '../../components/layout/InnerPageLayout';
import { AchievementWall } from '../../components/account/AchievementWall';
import { BookArchive } from '../../components/account/BookArchive';
import { PassportCard } from '../../components/account/PassportCard';
import { PlanArchive } from '../../components/account/PlanArchive';
import { StampWall } from '../../components/account/StampWall';
import { StatsPlaques } from '../../components/account/StatsPlaques';
import { backTargets } from '../../config/innerLayout';
import { computeArchiveStats, type ArchiveStats } from '../../data/archive';
import { saveProfile, type ProfileDraft, type TravelerProfile } from '../../data/profile';
import { useArchiveData } from './useArchiveData';
import styles from './AccountPage.module.css';

/**
 * 我的旅行档案（V1-12）：/section/account 的真实页面。
 *
 * 像一本属于自己的旅行护照：上方是旅行者档案卡，往下依次是
 * 足迹总览、邮票收藏、手账架、旅行计划与成就勋章。
 * 所有数字都从现有业务仓储派生，本页不持有任何第二份业务数据。
 */
export function AccountPage() {
  const { data, errors, reload, setProfile } = useArchiveData();

  const stats: ArchiveStats | undefined = useMemo(
    () =>
      data.books && data.collections && data.wishes && data.plans
        ? computeArchiveStats({
            books: data.books,
            stampCollections: data.collections,
            wishes: data.wishes,
            plans: data.plans,
          })
        : undefined,
    [data.books, data.collections, data.wishes, data.plans],
  );

  const handleSaveProfile = useCallback(
    async (draft: ProfileDraft): Promise<TravelerProfile> => {
      const next = await saveProfile(draft);
      setProfile(next);
      return next;
    },
    [setProfile],
  );

  return (
    <InnerPageLayout back={backTargets.globe} maxWidth={1180}>
      <div className={styles.page}>
        <header className={styles.pageHead}>
          <h1 className={styles.pageTitle}>我的旅行档案</h1>
          <p className={styles.pageLede}>My Travel Archive · 这本档案只记录真实的旅行创作</p>
        </header>

        <PassportCard profile={data.profile} error={errors.profile} onSave={handleSaveProfile} />

        <StatsPlaques stats={stats} />

        <StampWall collections={data.collections} error={errors.stamps} onRetry={reload} />

        <BookArchive books={data.books} plans={data.plans} error={errors.books} onRetry={reload} />

        <PlanArchive
          wishes={data.wishes}
          plans={data.plans}
          books={data.books}
          error={errors.wishesPlans}
          onRetry={reload}
        />

        <AchievementWall stats={stats} />
      </div>
    </InnerPageLayout>
  );
}
