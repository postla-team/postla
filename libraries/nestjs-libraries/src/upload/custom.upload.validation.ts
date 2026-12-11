import { BadRequestException } from '@nestjs/common';
import { pipeline, Readable, Transform } from 'stream';
import { IUploadProvider } from './upload.interface';
import { MAX_SINGLE_REQUEST_VIDEO_BYTES } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/plan-limits';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { fileTypeStream } = require('file-type');

// What users may put in the media library, whether by multipart upload or
// from a remote URL; narrower than what storage itself accepts, no audio
export const UPLOAD_ALLOWED_MIME = new Set<string>([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/avif',
  'image/bmp',
  'image/tiff',
  'video/mp4',
]);

export interface StreamUploadLimits {
  maxImageBytes?: number;
  maxVideoBytes?: number;
  remainingStorageBytes?: number;
  tier?: string;
}

export function getMaxSize(
  mimeType: string,
  opts?: { maxImageBytes?: number; maxVideoBytes?: number }
): number {
  if (mimeType.startsWith('image/')) {
    return opts?.maxImageBytes ?? 50 * 1024 * 1024;
  } else if (mimeType.startsWith('video/')) {
    return opts?.maxVideoBytes ?? MAX_SINGLE_REQUEST_VIDEO_BYTES;
  } else {
    throw new BadRequestException('Unsupported file type.');
  }
}

// Passes bytes through and fails once they exceed maxSize, so a body with a
// missing or lying Content-Length cannot be streamed into storage unbounded
export function maxSizeStream(
  maxSize: number,
  onBytes?: (total: number) => void,
  errorPayload?: string | Record<string, any>
) {
  let total = 0;
  return new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      total += chunk.length;
      if (total > maxSize) {
        return callback(
          new BadRequestException(errorPayload ?? 'File is too large.')
        );
      }
      onBytes?.(total);
      callback(null, chunk);
    },
  });
}

// Sniffs the real type from the first bytes, applies the per-type size cap
// and streams the rest into storage, so only the sniffing prefix and a few
// upload parts are ever in memory. Rejections are BadRequestException with
// the same messages the old buffer validation used. `declaredSize` is the
// Content-Length when the sender gave one; it may be absent or wrong, so the
// stream cap is what really enforces the limit
export async function uploadStreamToStorage(
  storage: IUploadProvider,
  webStream: ReadableStream,
  declaredSize = 0,
  opts?: StreamUploadLimits
) {
  let sniffed: ReadableStream & { fileType?: { mime: string; ext: string } };
  try {
    sniffed = await fileTypeStream(webStream);
  } catch (err) {
    throw new BadRequestException('Failed to read file', { cause: err });
  }
  const detected = sniffed.fileType;
  if (!detected || !UPLOAD_ALLOWED_MIME.has(detected.mime)) {
    await sniffed.cancel();
    throw new BadRequestException('Unsupported file type.');
  }

  const perFileMax = getMaxSize(detected.mime, opts);
  if (declaredSize > perFileMax) {
    await sniffed.cancel();
    throw new BadRequestException({
      code: 'FILE_TOO_LARGE',
      limitBytes: perFileMax,
      tier: opts?.tier,
      message: 'File is too large.',
    });
  }

  if (
    opts?.remainingStorageBytes !== undefined &&
    declaredSize > opts.remainingStorageBytes
  ) {
    await sniffed.cancel();
    throw new BadRequestException({
      code: 'STORAGE_QUOTA_EXCEEDED',
      remainingBytes: opts.remainingStorageBytes,
      tier: opts.tier,
      message: 'Storage quota exceeded.',
    });
  }

  const quotaTighter =
    opts?.remainingStorageBytes !== undefined &&
    opts.remainingStorageBytes < perFileMax;
  const effectiveMax =
    opts?.remainingStorageBytes !== undefined
      ? Math.min(perFileMax, Math.max(0, opts.remainingStorageBytes))
      : perFileMax;
  const overflowPayload = quotaTighter
    ? {
        code: 'STORAGE_QUOTA_EXCEEDED',
        remainingBytes: opts?.remainingStorageBytes,
        tier: opts?.tier,
        message: 'Storage quota exceeded.',
      }
    : {
        code: 'FILE_TOO_LARGE',
        limitBytes: perFileMax,
        tier: opts?.tier,
        message: 'File is too large.',
      };

  let bytesWritten = 0;
  // pipeline (not pipe) so failing the cap also tears down the source
  const body = pipeline(
    Readable.fromWeb(sniffed as any),
    maxSizeStream(
      effectiveMax,
      (total) => {
        bytesWritten = total;
      },
      overflowPayload
    ),
    () => {}
  );

  try {
    const uploaded = await storage.uploadStream(
      body,
      detected.mime,
      detected.ext
    );
    return { ...uploaded, ext: detected.ext, size: bytesWritten };
  } catch (err) {
    // The size cap rejects mid-upload with its own BadRequestException
    body.destroy();
    throw err;
  }
}
