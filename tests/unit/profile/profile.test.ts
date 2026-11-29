import { beforeEach, describe, expect, it } from 'vitest';
import {
  createProfileRepository,
  loadProfile,
  MAX_AVATAR_SOURCE_BYTES,
  PROFILE_STORAGE_KEY,
  type ProfileRepository,
  type ProfileStorage,
} from '../../../src/data/profile';
import type { ProcessedAvatar } from '../../../src/data/profile';
import { DataError, isDataError } from '../../../src/data/contracts';
import { createGifBlob, createJpegBlob, createPngBlob } from '../helpers';

function createMemoryStorage(): ProfileStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

const fakeAvatar = (overrides: Partial<ProcessedAvatar> = {}): ProcessedAvatar => ({
  dataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
  mime: 'image/jpeg',
  width: 256,
  height: 256,
  ...overrides,
});

describe('traveler profile repository', () => {
  let storage: ReturnType<typeof createMemoryStorage>;
  let repository: ProfileRepository;

  beforeEach(() => {
    storage = createMemoryStorage();
    repository = createProfileRepository(storage, { avatarProcessor: { process: async () => fakeAvatar() } });
  });

  it('returns the default profile and pins its identity on the first read', async () => {
    const profile = await repository.loadProfile();
    expect(profile.nickname).toBe('旅途记录者');
    expect(profile.signature).toBe('');
    expect(profile.avatar).toBeUndefined();
    expect(profile.travelerNo).toMatch(/^TAB-[0-9A-Z]{8}$/);
    // 首次读取即固化默认档案：刷新（新实例读取）后编号与建档时间不再漂移
    expect(storage.data.has(PROFILE_STORAGE_KEY)).toBe(true);
    const reloaded = await createProfileRepository(storage).loadProfile();
    expect(reloaded.travelerNo).toBe(profile.travelerNo);
    expect(reloaded.createdAt).toBe(profile.createdAt);
  });

  it('persists nickname and signature and reloads them like a fresh browser session', async () => {
    const saved = await repository.saveProfile({ nickname: '山风', signature: '慢慢走，欣赏啊' });
    expect(saved.nickname).toBe('山风');

    const reloaded = createProfileRepository(storage).loadProfile;
    const profile = await reloaded();
    expect(profile.nickname).toBe('山风');
    expect(profile.signature).toBe('慢慢走，欣赏啊');
    expect(profile.travelerNo).toBe(saved.travelerNo);
    expect(profile.createdAt).toBe(saved.createdAt);
  });

  it('keeps nickname and traveler number stable across later saves', async () => {
    const first = await repository.saveProfile({ nickname: '山风' });
    const second = await repository.saveProfile({ signature: '只写真实走过的' });
    expect(second.nickname).toBe('山风');
    expect(second.travelerNo).toBe(first.travelerNo);
    expect(second.createdAt).toBe(first.createdAt);
  });

  it('trims whitespace around nickname and signature', async () => {
    const saved = await repository.saveProfile({ nickname: '  山风  ', signature: '  在路上  ' });
    expect(saved.nickname).toBe('山风');
    expect(saved.signature).toBe('在路上');
  });

  it('rejects an empty nickname without persisting anything', async () => {
    const error = await repository.saveProfile({ nickname: '   ' }).catch((caught) => caught);
    expect(isDataError(error)).toBe(true);
    expect((error as DataError).code).toBe('INVALID_TITLE');
    expect(storage.data.has(PROFILE_STORAGE_KEY)).toBe(false);
  });

  it('rejects an oversized nickname', async () => {
    const error = await repository.saveProfile({ nickname: '很'.repeat(25) }).catch((caught) => caught);
    expect(isDataError(error)).toBe(true);
    expect((error as DataError).code).toBe('INVALID_TITLE');
  });

  it('rejects an oversized signature', async () => {
    const error = await repository.saveProfile({ signature: 'a'.repeat(81) }).catch((caught) => caught);
    expect(isDataError(error)).toBe(true);
    expect((error as DataError).code).toBe('INVALID_TITLE');
  });

  it('compresses a new avatar through the injected processor', async () => {
    let receivedSize = 0;
    const repositoryWithProcessor = createProfileRepository(storage, {
      avatarProcessor: {
        async process(source) {
          receivedSize = source.blob.size;
          return fakeAvatar({
            mime: source.sourceMime,
            dataUrl: `data:${source.sourceMime};base64,/9j/4AAQSkZJRg==`,
          });
        },
      },
    });
    const blob = createPngBlob();
    const saved = await repositoryWithProcessor.saveProfile({ avatar: blob });
    expect(receivedSize).toBe(blob.size);
    expect(saved.avatar?.mime).toBe('image/png');
    expect(saved.avatar?.dataUrl.startsWith('data:image/png;base64,')).toBe(true);
    expect(saved.avatar?.size).toBeGreaterThan(0);
  });

  it('rejects an avatar with an unsupported file header', async () => {
    const error = await repository.saveProfile({ avatar: createGifBlob() }).catch((caught) => caught);
    expect(isDataError(error)).toBe(true);
    expect((error as DataError).code).toBe('UNSUPPORTED_IMAGE_TYPE');
    expect(storage.data.has(PROFILE_STORAGE_KEY)).toBe(false);
  });

  it('rejects an avatar larger than the source limit', async () => {
    const big = new Blob([new Uint8Array(MAX_AVATAR_SOURCE_BYTES + 1)], { type: 'image/jpeg' });
    const error = await repository.saveProfile({ avatar: big }).catch((caught) => caught);
    expect(isDataError(error)).toBe(true);
    expect((error as DataError).code).toBe('PHOTO_TOO_LARGE');
  });

  it('removes the avatar when the draft passes null', async () => {
    const withAvatar = await repository.saveProfile({ avatar: createJpegBlob() });
    expect(withAvatar.avatar).toBeDefined();
    const withoutAvatar = await repository.saveProfile({ avatar: null });
    expect(withoutAvatar.avatar).toBeUndefined();

    const reloaded = await createProfileRepository(storage).loadProfile();
    expect(reloaded.avatar).toBeUndefined();
  });

  it('surfaces quota errors as STORAGE_QUOTA_EXCEEDED', async () => {
    const quotaStorage: ProfileStorage = {
      getItem: () => null,
      setItem: () => {
        const error = new Error('quota');
        error.name = 'QuotaExceededError';
        throw error;
      },
    };
    const error = await createProfileRepository(quotaStorage)
      .saveProfile({ nickname: '山风' })
      .catch((caught) => caught);
    expect(isDataError(error)).toBe(true);
    expect((error as DataError).code).toBe('STORAGE_QUOTA_EXCEEDED');
  });

  it('surfaces processor failures without persisting a partial profile', async () => {
    const failing = createProfileRepository(storage, {
      avatarProcessor: {
        async process() {
          throw new DataError('IMAGE_DECODE_FAILED', '无法解码头像');
        },
      },
    });
    const error = await failing.saveProfile({ avatar: createPngBlob() }).catch((caught) => caught);
    expect((error as DataError).code).toBe('IMAGE_DECODE_FAILED');
    expect(storage.data.has(PROFILE_STORAGE_KEY)).toBe(false);
  });

  it('falls back to the default profile when stored JSON is corrupt or from another version', async () => {
    storage.setItem(PROFILE_STORAGE_KEY, '{not json');
    expect((await repository.loadProfile()).nickname).toBe('旅途记录者');
    // 损坏的原始字节保持原样，读取回退不覆盖用户存档
    expect(storage.data.get(PROFILE_STORAGE_KEY)).toBe('{not json');

    storage.setItem(PROFILE_STORAGE_KEY, 'null');
    expect((await repository.loadProfile()).nickname).toBe('旅途记录者');
    expect(storage.data.get(PROFILE_STORAGE_KEY)).toBe('null');

    storage.setItem(PROFILE_STORAGE_KEY, JSON.stringify({ schemaVersion: 99, nickname: '未来版本' }));
    expect((await repository.loadProfile()).nickname).toBe('旅途记录者');
  });

  it('falls back to the default profile when stored timestamps are not valid dates', async () => {
    const invalidDate = {
      schemaVersion: 1,
      nickname: '坏日期',
      signature: '',
      travelerNo: 'TAB-00000000',
      createdAt: '昨天',
      updatedAt: '2026-11-22T00:00:00.000Z',
    };
    storage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(invalidDate));
    expect((await repository.loadProfile()).nickname).toBe('旅途记录者');
    expect(storage.data.get(PROFILE_STORAGE_KEY)).toBe(JSON.stringify(invalidDate));
  });

  it('falls back to the default profile when the stored avatar lacks valid dimensions', async () => {
    const brokenAvatar = {
      schemaVersion: 1,
      nickname: '坏头像',
      signature: '',
      travelerNo: 'TAB-00000000',
      createdAt: '2026-11-22T00:00:00.000Z',
      updatedAt: '2026-11-22T00:00:00.000Z',
      avatar: { dataUrl: 'data:image/png;base64,xx', mime: 'image/png' },
    };
    storage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(brokenAvatar));
    expect((await repository.loadProfile()).nickname).toBe('旅途记录者');
  });

  it('keeps loading the default profile when storage reads throw synchronously', async () => {
    const brokenStorage: ProfileStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('SecurityError');
      },
    };
    const profile = await createProfileRepository(brokenStorage).loadProfile();
    expect(profile.nickname).toBe('旅途记录者');
    expect(profile.travelerNo).toMatch(/^TAB-[0-9A-Z]{8}$/);
  });

  it('still returns the default profile when the first identity pin cannot be written', async () => {
    const readonlyStorage: ProfileStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    };
    const profile = await createProfileRepository(readonlyStorage).loadProfile();
    expect(profile.nickname).toBe('旅途记录者');
    expect(profile.travelerNo).toMatch(/^TAB-[0-9A-Z]{8}$/);
  });

  it('turns a SecurityError from the localStorage getter into a rejected loadProfile', async () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('存储访问被拒绝', 'SecurityError');
      },
    });
    try {
      // defaultRepository 初始化产生的同步异常必须变成 Promise rejection，
      // 由页面数据装配的 catch 接管，而不是在调用点同步炸开。
      let threwSynchronously = false;
      let promise: Promise<unknown>;
      try {
        promise = loadProfile();
      } catch {
        threwSynchronously = true;
      }
      expect(threwSynchronously).toBe(false);
      const error = await promise!.catch((caught) => caught);
      expect(isDataError(error)).toBe(true);
      expect((error as DataError).code).toBe('STORAGE_WRITE_FAILED');
    } finally {
      if (original) Object.defineProperty(globalThis, 'localStorage', original);
      else delete (globalThis as Record<string, unknown>).localStorage;
    }
  });
});
