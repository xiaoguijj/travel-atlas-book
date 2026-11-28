import type { IsoDateTime, SupportedImageMimeType } from '../contracts';

/**
 * 旅行者个人档案（V1-12）。
 *
 * 独立于 Dexie 业务库：没有账号系统之前，档案只存在本机 localStorage，
 * 带 schemaVersion 便于以后迁移到账号/云同步时做版本对齐。
 * 头像入库前已压缩成 data URL，不会把原始大图写进存储。
 */

export const PROFILE_SCHEMA_VERSION = 1;
export const PROFILE_STORAGE_KEY = 'travel-atlas-book:profile:v1';

export const DEFAULT_NICKNAME = '旅途记录者';
export const MAX_NICKNAME_LENGTH = 24;
export const MAX_SIGNATURE_LENGTH = 80;

/** 头像源文件上限；入库头像最长边压到 AVATAR_EDGE_PX。 */
export const MAX_AVATAR_SOURCE_BYTES = 2 * 1024 * 1024;
export const AVATAR_EDGE_PX = 256;

export interface TravelerAvatar {
  dataUrl: string;
  mime: SupportedImageMimeType;
  width: number;
  height: number;
  /** data URL 解码后的字节数。 */
  size: number;
}

export interface TravelerProfile {
  schemaVersion: typeof PROFILE_SCHEMA_VERSION;
  nickname: string;
  signature: string;
  /** 本机生成的旅行者编号，例如 TAB-3F9K2Q8P；非敏感，只用于展示。 */
  travelerNo: string;
  avatar?: TravelerAvatar;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

/**
 * 资料修改草稿。avatar 传 Blob 表示换新头像（仓储负责压缩），
 * 传 null 表示移除头像；不传表示保持原样。
 */
export interface ProfileDraft {
  nickname?: string;
  signature?: string;
  avatar?: Blob | null;
}
