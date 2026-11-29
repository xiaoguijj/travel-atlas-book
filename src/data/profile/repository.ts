import {
  DataError,
  type IsoDateTime,
  type SupportedImageMimeType,
} from '../contracts';
import { toDataError } from '../db';
import { createStableId } from '../ids';
import { browserAvatarProcessor, readAvatarSource, type AvatarProcessor } from './avatar';
import {
  DEFAULT_NICKNAME,
  MAX_NICKNAME_LENGTH,
  MAX_SIGNATURE_LENGTH,
  PROFILE_SCHEMA_VERSION,
  PROFILE_STORAGE_KEY,
  type ProfileDraft,
  type TravelerAvatar,
  type TravelerProfile,
} from './types';

/**
 * 旅行者档案仓储（V1-12）。
 *
 * 刻意不碰 Dexie 业务库：档案是"这台设备上的旅行者"的本地记录，
 * 用带版本的 localStorage 方案保存，将来接账号/云同步时整包迁移即可。
 * 读取对脏数据宽容（返回默认档案），写入对输入严格（校验失败不落盘）。
 */

export interface ProfileStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface ProfileRepositoryOptions {
  /** 测试可注入固定时钟；生产缺省使用当前 UTC 时间。 */
  now?: () => IsoDateTime;
  /** 测试注入假头像处理器；生产使用浏览器 Canvas 压缩。 */
  avatarProcessor?: AvatarProcessor;
}

export interface ProfileRepository {
  /** 读取本机档案；从未保存过时首次读取即固化默认档案（身份稳定），记录损坏或存储异常时返回默认档案、不覆盖原始字节。 */
  loadProfile(): Promise<TravelerProfile>;
  /** 校验并保存资料修改；返回保存后的完整档案。 */
  saveProfile(draft: ProfileDraft): Promise<TravelerProfile>;
}

function defaultProfileStorage(): ProfileStorage {
  try {
    const storage = globalThis.localStorage;
    if (!storage) throw new Error('localStorage unavailable');
    return storage;
  } catch {
    throw new DataError('STORAGE_WRITE_FAILED', '当前浏览器不支持本地存储');
  }
}

function createTravelerNo(): string {
  return `TAB-${createStableId().replace(/-/g, '').slice(0, 8).toUpperCase()}`;
}

function normalizeNickname(value: string): string {
  const nickname = value?.trim() ?? '';
  if (!nickname) {
    throw new DataError('INVALID_TITLE', '昵称不能为空');
  }
  if (nickname.length > MAX_NICKNAME_LENGTH) {
    throw new DataError('INVALID_TITLE', `昵称不能超过 ${MAX_NICKNAME_LENGTH} 个字符`, {
      length: nickname.length,
    });
  }
  return nickname;
}

function normalizeSignature(value: string): string {
  const signature = value?.trim() ?? '';
  if (signature.length > MAX_SIGNATURE_LENGTH) {
    throw new DataError('INVALID_TITLE', `签名不能超过 ${MAX_SIGNATURE_LENGTH} 个字符`, {
      length: signature.length,
    });
  }
  return signature;
}

function dataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  // base64 每 4 字符 3 字节，填充按 '=' 数量扣除；仅用于展示与统计，无需精确到字节。
  return Math.floor((base64.length * 3) / 4) - (base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0);
}

function isIsoDateTime(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function isValidStoredAvatar(value: unknown): value is TravelerAvatar {
  if (!value || typeof value !== 'object') return false;
  const avatar = value as Partial<TravelerAvatar>;
  return (
    typeof avatar.dataUrl === 'string' &&
    typeof avatar.mime === 'string' &&
    typeof avatar.width === 'number' &&
    Number.isFinite(avatar.width) &&
    typeof avatar.height === 'number' &&
    Number.isFinite(avatar.height) &&
    typeof avatar.size === 'number' &&
    Number.isFinite(avatar.size)
  );
}

/** 宽松解析：只接受当前版本、字段齐全且时间合法的记录，其余一律当作「还没有档案」，绝不改写原始字节。 */
function parseStoredProfile(raw: string | null, fallback: TravelerProfile): TravelerProfile {
  if (!raw) return fallback;
  try {
    const record = JSON.parse(raw) as Partial<TravelerProfile> | null;
    if (!record || typeof record !== 'object') return fallback;
    if (
      record.schemaVersion !== PROFILE_SCHEMA_VERSION ||
      typeof record.nickname !== 'string' ||
      typeof record.signature !== 'string' ||
      typeof record.travelerNo !== 'string' ||
      !isIsoDateTime(record.createdAt) ||
      !isIsoDateTime(record.updatedAt)
    ) {
      return fallback;
    }
    if (record.avatar !== undefined && !isValidStoredAvatar(record.avatar)) {
      return fallback;
    }
    return record as TravelerProfile;
  } catch {
    return fallback;
  }
}

export function createProfileRepository(
  storage: ProfileStorage = defaultProfileStorage(),
  options: ProfileRepositoryOptions = {},
): ProfileRepository {
  const now = options.now ?? (() => new Date().toISOString());
  const processor = options.avatarProcessor ?? browserAvatarProcessor;

  function freshProfile(): TravelerProfile {
    const timestamp = now();
    return {
      schemaVersion: PROFILE_SCHEMA_VERSION,
      nickname: DEFAULT_NICKNAME,
      signature: '',
      travelerNo: createTravelerNo(),
      createdAt: timestamp,
      updatedAt: timestamp,
    };
  }

  async function processAvatarDraft(draft: ProfileDraft, current: TravelerProfile) {
    if (draft.avatar === undefined) return current.avatar;
    if (draft.avatar === null) return undefined;
    const source = await readAvatarSource(draft.avatar);
    const processed = await processor.process(source);
    const avatar: TravelerAvatar = {
      dataUrl: processed.dataUrl,
      mime: processed.mime as SupportedImageMimeType,
      width: processed.width,
      height: processed.height,
      size: dataUrlBytes(processed.dataUrl),
    };
    return avatar;
  }

  return {
    async loadProfile() {
      // 读取可能抛同步异常（隐私模式等）：返回临时默认档案，绝不把护照异常扩散到其他业务数据。
      let raw: string | null = null;
      try {
        raw = storage.getItem(PROFILE_STORAGE_KEY);
      } catch {
        return freshProfile();
      }
      if (raw === null) {
        // 从未保存过：首次读取即固化默认档案，保证保存前多次刷新时
        // 旅行者编号与建档时间保持一致。
        const fresh = freshProfile();
        try {
          storage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(fresh));
        } catch {
          // 固化失败（配额、隐私模式）只影响身份稳定性，页面仍可正常使用。
        }
        return fresh;
      }
      return parseStoredProfile(raw, freshProfile());
    },

    async saveProfile(draft) {
      try {
        const current = parseStoredProfile(storage.getItem(PROFILE_STORAGE_KEY), freshProfile());
        const next: TravelerProfile = {
          ...current,
          nickname: draft.nickname !== undefined ? normalizeNickname(draft.nickname) : current.nickname,
          signature: draft.signature !== undefined ? normalizeSignature(draft.signature) : current.signature,
          avatar: await processAvatarDraft(draft, current),
          updatedAt: now(),
        };
        storage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
        return next;
      } catch (error) {
        throw toDataError(error, 'STORAGE_WRITE_FAILED', '保存个人档案失败，请重试');
      }
    },
  };
}

// localStorage 只在调用时解析（node 测试环境没有它），避免模块导入即抛错。
// 代理必须是 async 函数：defaultProfileStorage()（如 localStorage getter 抛
// SecurityError）产生的同步异常要转成 Promise rejection，由页面数据装配的
// catch 统一接管，而不是在调用点同步炸开。
const defaultRepository: ProfileRepository = {
  loadProfile: async (...args) => createProfileRepository().loadProfile(...args),
  saveProfile: async (...args) => createProfileRepository().saveProfile(...args),
};

export const loadProfile = defaultRepository.loadProfile;
export const saveProfile = defaultRepository.saveProfile;
