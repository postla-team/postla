import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PermissionsService } from './permissions.service';

// Importing the service would otherwise open a Redis connection
vi.mock('@gitroom/nestjs-libraries/redis/redis.service', () => ({
  ioRedis: {},
}));

const setup = (
  subscription: { subscriptionTier: string; extraMetaChannels?: number } | null,
  channels: {
    id?: string;
    internalId?: string;
    providerIdentifier: string;
    disabled?: boolean;
  }[] = []
) =>
  new PermissionsService(
    { getSubscriptionByOrganizationId: async () => subscription } as any,
    null as any,
    { getIntegrationsList: async () => channels } as any,
    null as any
  );

const twoChannels = [
  { id: 'id-1', internalId: 'account-1', providerIdentifier: 'tiktok-business' },
  { id: 'id-2', internalId: 'account-2', providerIdentifier: 'gmb' },
];

describe('assertZernioChannelAllowed', () => {
  beforeEach(() => {
    vi.stubEnv('ZERNIO_API_KEY', 'test');
    vi.stubEnv(
      'ZERNIO_PROVIDERS',
      'instagram,facebook,youtube,gmb,tiktok-business,other-zernio'
    );
    vi.stubEnv('ZERNIO_ALLOW_FREE', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each(['instagram', 'tiktok-business', 'gmb', 'other-zernio'])(
    'refuses %s without a paid plan',
    async (provider) => {
      await expect(
        setup(null).assertZernioChannelAllowed('org', provider)
      ).rejects.toMatchObject({ status: 402 });
    }
  );

  it('never limits a provider Zernio does not serve', async () => {
    await expect(
      setup(null).assertZernioChannelAllowed('org', 'tiktok')
    ).resolves.toBeUndefined();
  });

  it('counts TikTok and Google Business toward the shared limit', async () => {
    const service = setup({ subscriptionTier: 'STANDARD' }, twoChannels);

    await expect(
      service.assertZernioChannelAllowed('org', 'instagram')
    ).rejects.toMatchObject({ status: 402 });
  });

  it('leaves disabled and native channels out of the limit', async () => {
    const service = setup({ subscriptionTier: 'STANDARD' }, [
      { providerIdentifier: 'gmb' },
      { providerIdentifier: 'facebook', disabled: true },
      { providerIdentifier: 'tiktok' },
    ]);

    await expect(
      service.assertZernioChannelAllowed('org', 'instagram')
    ).resolves.toBeUndefined();
  });

  it('adds the purchased slots to the limit', async () => {
    const service = setup(
      { subscriptionTier: 'STANDARD', extraMetaChannels: 1 },
      twoChannels
    );

    await expect(
      service.assertZernioChannelAllowed('org', 'instagram')
    ).resolves.toBeUndefined();
  });

  it.each(['id-2', 'account-2'])(
    'lets a full plan refresh the channel %s it already has',
    async (refresh) => {
      const service = setup({ subscriptionTier: 'STANDARD' }, twoChannels);

      await expect(
        service.assertZernioChannelAllowed('org', 'gmb', refresh)
      ).resolves.toBeUndefined();
    }
  );

  it.each(['made-up', 'account-3'])(
    'refuses a full plan refreshing %s, which holds no slot',
    async (refresh) => {
      const service = setup({ subscriptionTier: 'STANDARD' }, [
        ...twoChannels,
        {
          id: 'id-3',
          internalId: 'account-3',
          providerIdentifier: 'gmb',
          disabled: true,
        },
      ]);

      await expect(
        service.assertZernioChannelAllowed('org', 'gmb', refresh)
      ).rejects.toMatchObject({ status: 402 });
    }
  );
});
