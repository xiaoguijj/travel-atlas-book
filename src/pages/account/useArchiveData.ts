import { useCallback, useEffect, useState } from 'react';
import { listBooks } from '../../data/books';
import type {
  CityWish,
  StampCollection,
  TravelBook,
  TravelPlan,
} from '../../data/contracts';
import { listPlans } from '../../data/plans';
import { loadProfile } from '../../data/profile';
import type { TravelerProfile } from '../../data/profile';
import { listCollections } from '../../data/stamps';
import { listWishes } from '../../data/wishes';
import { isDataError } from '../../data/contracts';

/**
 * 个人档案页的数据装配（V1-12）。
 *
 * 每个数据集独立加载、独立报错：一本书读失败不会拖垮整页，
 * 出错的区块自己显示重试，其余区块照常展示。
 */

export interface ArchiveData {
  profile: TravelerProfile;
  books: TravelBook[];
  collections: StampCollection[];
  wishes: CityWish[];
  plans: TravelPlan[];
}

export interface ArchiveErrors {
  profile?: string;
  books?: string;
  stamps?: string;
  wishesPlans?: string;
}

export function readableError(error: unknown, fallback: string): string {
  return isDataError(error) ? error.message : fallback;
}

export interface ArchiveDataState {
  data: Partial<ArchiveData>;
  errors: ArchiveErrors;
  loading: boolean;
  reload: () => void;
  /** 资料保存成功后同步进页面数据。 */
  setProfile: (profile: TravelerProfile) => void;
}

export function useArchiveData(): ArchiveDataState {
  const [data, setData] = useState<Partial<ArchiveData>>({});
  const [errors, setErrors] = useState<ArchiveErrors>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setErrors({});
    const mark = (key: keyof ArchiveErrors) => (error: unknown) => {
      setErrors((current) => ({
        ...current,
        [key]: readableError(error, '这部分数据暂时读不到本机记录。'),
      }));
      return undefined;
    };
    const [profile, books, collections, wishes, plans] = await Promise.all([
      loadProfile().catch(mark('profile')),
      listBooks().catch(mark('books')),
      listCollections().catch(mark('stamps')),
      listWishes().catch(mark('wishesPlans')),
      listPlans().catch(mark('wishesPlans')),
    ]);
    setData({ profile, books, collections, wishes, plans });
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const setProfile = useCallback((profile: TravelerProfile) => {
    setData((current) => ({ ...current, profile }));
  }, []);

  return { data, errors, loading, reload: () => void load(), setProfile };
}
