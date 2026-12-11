import { Request } from 'express';
import { StorageEngine } from 'multer';
import { Readable } from 'stream';
import { IUploadProvider } from './upload.interface';
import { UploadFactory } from './upload.factory';
import { uploadStreamToStorage } from './custom.upload.validation';
import { getTierPricing } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/pricing';
import {
  isPlanLimitsEnforced,
  MAX_SINGLE_REQUEST_VIDEO_BYTES,
  mbToBytes,
} from '@gitroom/nestjs-libraries/database/prisma/subscriptions/plan-limits';

// Multer storage engine that streams each incoming file straight into
// storage instead of multer's default of buffering it whole in memory.
// `file.filename` / `file.path` end up as the stored key and public URL,
// `file.originalname` keeps the sender's name with the detected extension
export class MulterStreamEngine implements StorageEngine {
  constructor(private storage: IUploadProvider) {}

  _handleFile(
    req: Request,
    file: Express.Multer.File,
    cb: (error?: any, info?: Partial<Express.Multer.File>) => void
  ) {
    const org = (req as any).org;
    let limits:
      | { maxImageBytes?: number; maxVideoBytes?: number; tier?: string }
      | undefined;

    if (!isPlanLimitsEnforced()) {
      const ultimate = getTierPricing('ULTIMATE');
      limits = {
        tier: 'ULTIMATE',
        maxImageBytes: mbToBytes(ultimate.max_image_size_mb),
        maxVideoBytes: mbToBytes(ultimate.max_upload_size_mb),
      };
    } else if (org && 'subscription' in org) {
      const tier = org.subscription?.subscriptionTier || 'FREE';
      const tierPricing = getTierPricing(tier);
      limits = {
        tier,
        maxImageBytes: mbToBytes(tierPricing.max_image_size_mb),
        maxVideoBytes: mbToBytes(tierPricing.max_upload_size_mb),
      };
    } else {
      limits = {
        maxVideoBytes: MAX_SINGLE_REQUEST_VIDEO_BYTES,
      };
    }

    limits.maxVideoBytes = Math.min(
      limits.maxVideoBytes!,
      MAX_SINGLE_REQUEST_VIDEO_BYTES
    );

    uploadStreamToStorage(
      this.storage,
      Readable.toWeb(file.stream) as any,
      0,
      limits
    ).then(
      (uploaded) => {
        const safeBase =
          (file.originalname || 'upload')
            .replace(/\.[^./\\]*$/, '')
            .replace(/[\\/]/g, '_')
            .slice(0, 100) || 'upload';
        cb(null, {
          filename: uploaded.filename,
          path: uploaded.path,
          mimetype: uploaded.mimetype,
          originalname: `${safeBase}.${uploaded.ext}`,
          size: uploaded.size,
        });
      },
      (err) => cb(err)
    );
  }

  // Multer calls this when the request fails after the file was already
  // stored (e.g. another part hit a limit), so the orphan is dropped
  _removeFile(
    req: Request,
    file: Express.Multer.File,
    cb: (error: Error | null) => void
  ) {
    this.storage.removeFile(file.path).then(
      () => cb(null),
      (err) => cb(err)
    );
  }
}

let engine: MulterStreamEngine;

// Options for FileInterceptor on the multipart upload routes. Multer's own
// limit sits one byte above the largest allowed type so the in-stream cap is
// what rejects (a uniform 400 that aborts the upload) rather than multer
// truncating the file, storing it whole and only then failing with a 413
export function streamUploadOptions() {
  engine = engine || new MulterStreamEngine(UploadFactory.createStorage());
  return {
    storage: engine,
    limits: { fileSize: MAX_SINGLE_REQUEST_VIDEO_BYTES + 1 },
  };
}
