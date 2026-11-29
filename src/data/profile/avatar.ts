import { DataError, type SupportedImageMimeType } from '../contracts';
import { calculateScaledSize, detectImageMime } from '../photos/image';
import { AVATAR_EDGE_PX, MAX_AVATAR_SOURCE_BYTES } from './types';

/**
 * 头像压缩边界（V1-12）。
 *
 * 与照片管线同款思路：按文件头识别真实格式、限制源文件体积、
 * 解码后等比缩放到 AVATAR_EDGE_PX 再编码。头像不需要保留透明通道以外的
 * 细节，PNG 也直接按原格式重编码，体积由 256px 上限兜住。
 */

const HEADER_BYTES = 16;
const AVATAR_QUALITY = 0.85;

export interface AvatarSource {
  blob: Blob;
  /** 由文件头实际识别出的格式，而不是只相信扩展名或 MIME 声明。 */
  sourceMime: SupportedImageMimeType;
}

export interface ProcessedAvatar {
  dataUrl: string;
  mime: SupportedImageMimeType;
  width: number;
  height: number;
}

/** 浏览器实现与测试注入的边界；档案仓储不直接假定 Canvas 可用。 */
export interface AvatarProcessor {
  process(source: AvatarSource): Promise<ProcessedAvatar>;
}

export function assertAvatarSourceSize(size: number): void {
  if (!Number.isFinite(size) || size <= 0) {
    throw new DataError('INVALID_PHOTO', '头像文件为空');
  }
  if (size > MAX_AVATAR_SOURCE_BYTES) {
    throw new DataError('PHOTO_TOO_LARGE', `头像不能超过 ${MAX_AVATAR_SOURCE_BYTES / 1024 / 1024} MB`, {
      size,
      maxSize: MAX_AVATAR_SOURCE_BYTES,
    });
  }
}

/** 读取文件头、校验体积与真实格式。实际解码发生在 AvatarProcessor。 */
export async function readAvatarSource(blob: Blob): Promise<AvatarSource> {
  assertAvatarSourceSize(blob.size);
  let header: Uint8Array;
  try {
    header = new Uint8Array(await blob.slice(0, HEADER_BYTES).arrayBuffer());
  } catch (error) {
    throw new DataError('INVALID_PHOTO', '无法读取头像文件', {
      cause: (error as { message?: string } | null)?.message,
    });
  }
  const sourceMime = detectImageMime(header);
  if (!sourceMime) {
    throw new DataError('UNSUPPORTED_IMAGE_TYPE', '头像仅支持 JPEG、PNG、WebP 图片');
  }
  return { blob, sourceMime };
}

async function processAvatarInBrowser(source: AvatarSource): Promise<ProcessedAvatar> {
  if (typeof createImageBitmap !== 'function') {
    throw new DataError('PHOTO_PROCESSING_FAILED', '当前浏览器不支持图片处理');
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(source.blob, { imageOrientation: 'from-image' });
  } catch (firstError) {
    try {
      bitmap = await createImageBitmap(source.blob);
    } catch {
      throw new DataError('IMAGE_DECODE_FAILED', '无法解码头像，请确认文件未损坏', {
        cause: (firstError as { message?: string } | null)?.message,
      });
    }
  }

  try {
    const target = calculateScaledSize(bitmap.width, bitmap.height, AVATAR_EDGE_PX);
    const canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new DataError('PHOTO_PROCESSING_FAILED', '无法创建头像处理画布');
    }
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, target.width, target.height);
    const dataUrl = canvas.toDataURL(source.sourceMime, source.sourceMime === 'image/png' ? undefined : AVATAR_QUALITY);
    return { dataUrl, mime: source.sourceMime, width: target.width, height: target.height };
  } finally {
    bitmap.close();
  }
}

export const browserAvatarProcessor: AvatarProcessor = {
  process: processAvatarInBrowser,
};
