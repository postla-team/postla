import { PrismaRepository } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { Injectable } from '@nestjs/common';
import { SaveMediaInformationDto } from '@gitroom/nestjs-libraries/dtos/media/save.media.information.dto';

const VIDEO_EXTENSIONS = new Set(['mp4', 'mov', 'webm', 'mpeg', 'm4v']);

function inferMediaType(fileName: string): 'video' | 'image' {
  const clean = fileName.split('?')[0];
  const dotIdx = clean.lastIndexOf('.');
  const ext = dotIdx >= 0 ? clean.slice(dotIdx + 1).toLowerCase() : '';
  return VIDEO_EXTENSIONS.has(ext) ? 'video' : 'image';
}

@Injectable()
export class MediaRepository {
  constructor(
    private _media: PrismaRepository<'media'>,
    private _post: PrismaRepository<'post'>,
    private _integration: PrismaRepository<'integration'>
  ) {}

  async saveFile(
    org: string,
    fileName: string,
    filePath: string,
    originalName?: string,
    fileSize = 0
  ) {
    const created = await this._media.model.media.create({
      data: {
        organization: {
          connect: {
            id: org,
          },
        },
        name: fileName,
        path: filePath,
        originalName: originalName || null,
        fileSize: BigInt(Math.max(0, Math.round(fileSize || 0))),
        type: inferMediaType(fileName),
      },
      select: {
        id: true,
        name: true,
        originalName: true,
        path: true,
        thumbnail: true,
        alt: true,
        status: true,
        fileSize: true,
        type: true,
      },
    });
    return {
      ...created,
      fileSize: Number(created.fileSize),
    };
  }

  startProcessing(org: string, id: string) {
    return this._media.model.media.update({
      where: { id, organizationId: org },
      data: { status: 'processing', processingError: null },
      select: { id: true, status: true },
    });
  }

  finishProcessing(
    org: string,
    id: string,
    data: { name?: string; path?: string; fileSize?: number; error?: string }
  ) {
    return this._media.model.media.update({
      where: { id, organizationId: org },
      data: {
        ...(data.name ? { name: data.name } : {}),
        ...(data.path ? { path: data.path } : {}),
        ...(data.fileSize
          ? { fileSize: BigInt(Math.max(0, Math.round(data.fileSize))) }
          : {}),
        status: data.error ? 'failed' : 'ready',
        processingError: data.error || null,
      },
      select: { id: true, status: true },
    });
  }

  getMediaStatus(org: string, id: string) {
    return this._media.model.media.findFirst({
      where: {
        id,
        organizationId: org,
        deletedAt: null,
      },
      select: {
        id: true,
        name: true,
        originalName: true,
        path: true,
        thumbnail: true,
        alt: true,
        status: true,
        processingError: true,
      },
    });
  }

  async getMediaById(id: string) {
    const row = await this._media.model.media.findUnique({
      where: {
        id,
      },
    });
    return row ? { ...row, fileSize: Number(row.fileSize) } : null;
  }

  getExistingMediaPaths(org: string, paths: string[]) {
    const names = paths
      .map((p) => p.split('?')[0].split('/').pop())
      .filter((n): n is string => Boolean(n));
    return this._media.model.media.findMany({
      where: {
        organizationId: org,
        OR: [
          { path: { in: paths } },
          ...(names.length ? [{ name: { in: names } }] : []),
        ],
      },
      select: {
        name: true,
        path: true,
        fileSize: true,
        status: true,
      },
    });
  }

  getMediaByIdForOrg(org: string, id: string) {
    return this._media.model.media.findFirst({
      where: {
        id,
        organizationId: org,
      },
      select: {
        id: true,
        name: true,
        path: true,
        thumbnail: true,
      },
    });
  }

  async getStorageUsageBytes(org: string): Promise<number> {
    const agg = await this._media.model.media.aggregate({
      where: {
        organizationId: org,
        deletedAt: null,
      },
      _sum: {
        fileSize: true,
      },
    });
    return Number(agg._sum.fileSize ?? 0);
  }

  async isPathStillReferenced(
    org: string,
    path: string,
    excludeMediaId: string
  ): Promise<boolean> {
    const [mediaCount, postCount, integrationCount] = await Promise.all([
      this._media.model.media.count({
        where: {
          organizationId: org,
          deletedAt: null,
          id: { not: excludeMediaId },
          OR: [{ path }, { thumbnail: path }],
        },
      }),
      this._post.model.post.count({
        where: {
          organizationId: org,
          deletedAt: null,
          image: { contains: path },
          OR: [
            { state: { in: ['QUEUE', 'DRAFT'] } },
            { intervalInDays: { not: null } },
          ],
        },
      }),
      this._integration.model.integration.count({
        where: {
          organizationId: org,
          picture: path,
        },
      }),
    ]);

    return mediaCount > 0 || postCount > 0 || integrationCount > 0;
  }

  async getOrgIdsWithOldVideos(
    minCutoffDate: Date,
    limit = 200
  ): Promise<string[]> {
    const rows = await this._media.model.media.findMany({
      where: {
        deletedAt: null,
        status: { not: 'processing' },
        createdAt: { lt: minCutoffDate },
        OR: [
          { type: 'video' },
          { path: { endsWith: '.mp4', mode: 'insensitive' } },
          { path: { endsWith: '.mov', mode: 'insensitive' } },
        ],
      },
      distinct: ['organizationId'],
      select: {
        organizationId: true,
      },
      take: limit,
    });
    return rows.map((r) => r.organizationId);
  }

  async findCleanupCandidateVideos(
    orgId: string,
    cutoffDate: Date,
    limit = 50
  ) {
    const rows = await this._media.model.media.findMany({
      where: {
        organizationId: orgId,
        deletedAt: null,
        status: { not: 'processing' },
        createdAt: { lt: cutoffDate },
        userPicture: { none: {} },
        agencies: { none: {} },
        oauthApps: { none: {} },
        OR: [
          { type: 'video' },
          { path: { endsWith: '.mp4', mode: 'insensitive' } },
          { path: { endsWith: '.mov', mode: 'insensitive' } },
        ],
      },
      orderBy: {
        createdAt: 'asc',
      },
      take: limit,
      select: {
        id: true,
        name: true,
        path: true,
        thumbnail: true,
        fileSize: true,
        createdAt: true,
      },
    });
    return rows.map((row) => ({
      ...row,
      fileSize: Number(row.fileSize),
    }));
  }

  getReferencingPostsForMedia(orgId: string, path: string, name: string) {
    return this._post.model.post.findMany({
      where: {
        organizationId: orgId,
        deletedAt: null,
        OR: [{ image: { contains: path } }, { image: { contains: name } }],
      },
      select: {
        id: true,
        state: true,
        publishDate: true,
        publishedAt: true,
        intervalInDays: true,
      },
    });
  }

  async deleteMedia(org: string, id: string) {
    const deleted = await this._media.model.media.update({
      where: {
        id,
        organizationId: org,
      },
      data: {
        deletedAt: new Date(),
      },
    });
    return {
      ...deleted,
      fileSize: Number(deleted.fileSize),
    };
  }

  saveMediaInformation(org: string, data: SaveMediaInformationDto) {
    return this._media.model.media.update({
      where: {
        id: data.id,
        organizationId: org,
      },
      data: {
        alt: data.alt,
        thumbnail: data.thumbnail,
        thumbnailTimestamp: data.thumbnailTimestamp,
      },
      select: {
        id: true,
        name: true,
        originalName: true,
        alt: true,
        thumbnail: true,
        path: true,
        thumbnailTimestamp: true,
      },
    });
  }

  async getMedia(org: string, page: number, search?: string) {
    const pageNum = (page || 1) - 1;
    const trimmedSearch = search?.trim();
    const searchFilter = trimmedSearch
      ? {
          originalName: {
            contains: trimmedSearch,
            mode: 'insensitive' as const,
          },
        }
      : {};
    const query = {
      where: {
        organization: {
          id: org,
        },
        deletedAt: null,
        status: { not: 'processing' },
        ...searchFilter,
      },
    };
    const pages = Math.ceil((await this._media.model.media.count(query)) / 18);
    const results = await this._media.model.media.findMany({
      where: {
        organizationId: org,
        deletedAt: null,
        // still being normalized: it shows up once the workflow releases it
        status: { not: 'processing' },
        ...searchFilter,
      },
      orderBy: {
        createdAt: 'desc',
      },
      select: {
        id: true,
        name: true,
        originalName: true,
        path: true,
        thumbnail: true,
        alt: true,
        thumbnailTimestamp: true,
        createdAt: true,
        fileSize: true,
        type: true,
      },
      skip: pageNum * 18,
      take: 18,
    });

    return {
      pages,
      results: results.map((row) => ({
        ...row,
        fileSize: Number(row.fileSize),
      })),
    };
  }
}
