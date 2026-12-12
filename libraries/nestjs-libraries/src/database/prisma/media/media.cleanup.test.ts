import { describe, expect, it, vi } from 'vitest';
import { MediaRepository } from './media.repository';
import { MediaService } from './media.service';

// Importing the service would otherwise open a Redis connection
vi.mock('@gitroom/nestjs-libraries/redis/redis.service', () => ({
  ioRedis: {},
}));

const DAY = 24 * 60 * 60 * 1000;

// Videos are given oldest first. A published one is long expired, the others
// were never used in a post, so the cleanup has to keep them
const setup = (videos: { id: string; published?: boolean }[]) => {
  const deleted: string[] = [];
  const repository = {
    getOrgIdsWithOldVideos: async () => ['org'],
    findCleanupCandidateVideos: async (
      orgId: string,
      cutoffDate: Date,
      take: number,
      skip = 0
    ) =>
      videos
        .filter((video) => !deleted.includes(video.id))
        .slice(skip, skip + take)
        .map(({ id }) => ({ id, name: id, path: id, fileSize: 1 })),
    getReferencingPostsForMedia: async (orgId: string, path: string) =>
      videos.find((video) => video.id === path)!.published
        ? [
            {
              state: 'PUBLISHED',
              intervalInDays: null,
              publishedAt: new Date(Date.now() - 400 * DAY),
            },
          ]
        : [],
    getMediaByIdForOrg: async (orgId: string, id: string) => ({ path: id }),
    deleteMedia: async (orgId: string, id: string) => deleted.push(id),
    isPathStillReferenced: async () => true,
  };
  const subscriptions = {
    getSubscriptionByOrganizationId: async () => ({ subscriptionTier: 'PRO' }),
  };
  const service = new MediaService(
    repository as any,
    null as any,
    subscriptions as any,
    null as any,
    null as any
  );

  return { service, deleted };
};

describe('cleanupExpiredPublishedMedia', () => {
  it('reaches expired videos behind the ones it has to keep', async () => {
    const { service, deleted } = setup([
      { id: 'unused-1' },
      { id: 'published-1', published: true },
      { id: 'unused-2' },
      { id: 'unused-3' },
      { id: 'unused-4' },
      { id: 'published-2', published: true },
      { id: 'published-3', published: true },
    ]);

    const result = await service.cleanupExpiredPublishedMedia(2);

    expect(deleted).toEqual(['published-1', 'published-2', 'published-3']);
    expect(result).toMatchObject({ scanned: 7, deleted: 3 });
  });

  it('does nothing instead of looping forever when the batch size is 0', async () => {
    const { service, deleted } = setup([
      { id: 'published-1', published: true },
    ]);

    const result = await service.cleanupExpiredPublishedMedia(0);

    expect(deleted).toEqual([]);
    expect(result).toMatchObject({ scanned: 0, deleted: 0 });
  });

  it('deletes every expired video, not only the first batch', async () => {
    const { service, deleted } = setup(
      [1, 2, 3, 4, 5].map((i) => ({ id: `published-${i}`, published: true }))
    );

    await service.cleanupExpiredPublishedMedia(2);

    expect(deleted).toHaveLength(5);
  });
});

describe('media cleanup queries', () => {
  const findMany = vi.fn().mockResolvedValue([]);
  const repository = new MediaRepository(
    { model: { media: { findMany } } } as any,
    null as any,
    null as any
  );

  it('look at every account that has old videos', async () => {
    await repository.getOrgIdsWithOldVideos(new Date());

    expect(findMany.mock.lastCall![0].take).toBeUndefined();
  });

  it('page through the videos in a stable order', async () => {
    await repository.findCleanupCandidateVideos('org', new Date(), 50, 100);

    expect(findMany.mock.lastCall![0]).toMatchObject({
      skip: 100,
      take: 50,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  });
});
