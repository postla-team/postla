import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SubscriptionService } from './subscription.service';

// Importing the service would otherwise open a Redis connection
vi.mock('@gitroom/nestjs-libraries/redis/redis.service', () => ({
  ioRedis: {},
}));

// id-0 is the channel connected first
const lapsed = (providers: string[], disabled = true) =>
  providers.map((providerIdentifier, index) => ({
    id: `id-${index}`,
    providerIdentifier,
    disabled,
    createdAt: new Date(2026, 0, index + 1),
  }));

const setup = (
  channels: ReturnType<typeof lapsed>,
  current: any = null,
  failing = false
) => {
  const enableAllIntegrations = vi.fn(async () => {
    if (failing) {
      throw new Error('Database is down');
    }
  });
  const createOrUpdateSubscription = vi.fn();
  const disabled: string[] = [];
  const service = new SubscriptionService(
    {
      getSubscriptionByOrgId: async () => current,
      getSubscriptionByCustomerId: async () => current,
      getOrganizationByCustomerId: async () => ({ id: 'org' }),
      createOrUpdateSubscription,
    } as any,
    {
      getIntegrationsList: async () => channels,
      disableIntegrations: vi.fn(),
      disableChannel: async (org: string, id: string) => {
        if (failing) {
          throw new Error('Database is down');
        }
        disabled.push(id);
      },
      changeActiveCron: vi.fn(),
      scheduleZernioRelease: vi.fn(),
      enableAllIntegrations,
    } as any,
    { disableOrEnableNonSuperAdminUsers: vi.fn() } as any
  );
  const subscribe = (extraMetaChannels?: number) =>
    service.createOrUpdateSubscriptionByOrg(
      false,
      'org',
      'polar',
      'checkout',
      7,
      'STANDARD',
      'MONTHLY',
      null,
      extraMetaChannels
    );

  return {
    service,
    subscribe,
    enableAllIntegrations,
    createOrUpdateSubscription,
    disabled,
  };
};

const heldBack = [
  'instagram',
  'instagram-standalone',
  'facebook',
  'youtube',
  'tiktok-business',
  'gmb',
];

describe('channels enabled back by a new subscription', () => {
  beforeEach(() => {
    vi.stubEnv('ZERNIO_API_KEY', 'test');
    vi.stubEnv('ZERNIO_PROVIDERS', heldBack.join(','));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('are all enabled when they fit the shared channel limit', async () => {
    const { subscribe, enableAllIntegrations } = setup(
      lapsed(['instagram', 'gmb', 'x', 'linkedin'])
    );

    await subscribe();

    expect(enableAllIntegrations).toHaveBeenCalledWith('org', []);
  });

  it('leave out the Zernio ones when they do not fit', async () => {
    const { subscribe, enableAllIntegrations } = setup(
      lapsed([...Array(6).fill('instagram'), 'x'])
    );

    await subscribe();

    expect(enableAllIntegrations).toHaveBeenCalledWith('org', heldBack);
  });

  it('count the slots purchased with the new subscription', async () => {
    const { subscribe, enableAllIntegrations } = setup(
      lapsed(Array(6).fill('instagram'))
    );

    await subscribe(4);

    expect(enableAllIntegrations).toHaveBeenCalledWith('org', []);
  });

  it('count the slots already on the subscription row', async () => {
    const { service, enableAllIntegrations } = setup(
      lapsed(Array(6).fill('instagram')),
      { subscriptionTier: 'FREE', totalChannels: 3, extraMetaChannels: 4 }
    );

    await service.modifySubscription('customer', 7, 'STANDARD');

    expect(enableAllIntegrations).toHaveBeenCalledWith('org', []);
  });

  it('are limited for customer keyed subscriptions too', async () => {
    const { service, enableAllIntegrations } = setup(
      lapsed(Array(6).fill('instagram'))
    );

    await service.modifySubscription('customer', 7, 'STANDARD');

    expect(enableAllIntegrations).toHaveBeenCalledWith('org', heldBack);
  });

  it('are not limited when Zernio does not serve the providers', async () => {
    vi.stubEnv('ZERNIO_API_KEY', '');
    const { subscribe, enableAllIntegrations } = setup(
      lapsed(Array(6).fill('instagram'))
    );

    await subscribe();

    expect(enableAllIntegrations).toHaveBeenCalledWith('org', []);
  });

  it('never stop the subscription from being saved', async () => {
    const { subscribe, createOrUpdateSubscription } = setup(
      lapsed(['x']),
      null,
      true
    );

    await subscribe();

    expect(createOrUpdateSubscription).toHaveBeenCalledTimes(1);
  });
});

describe('enabled channels over the limit of a changed subscription', () => {
  const ultimate = {
    provider: 'polar',
    subscriptionTier: 'ULTIMATE',
    totalChannels: 150,
    extraMetaChannels: 0,
  };
  const six = lapsed([...Array(5).fill('instagram'), 'tiktok-business'], false);

  beforeEach(() => {
    vi.stubEnv('ZERNIO_API_KEY', 'test');
    vi.stubEnv('ZERNIO_PROVIDERS', heldBack.join(','));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('keeps the ones connected first on a downgrade', async () => {
    const { subscribe, disabled } = setup(six, ultimate);

    await subscribe();

    expect(disabled).toEqual(['id-5', 'id-4', 'id-3', 'id-2']);
  });

  it('limits customer keyed subscriptions too', async () => {
    const { service, disabled } = setup(six, ultimate);

    await service.modifySubscription('customer', 7, 'STANDARD');

    expect(disabled).toHaveLength(4);
  });

  it('limits a new subscription bought after a lapse', async () => {
    const { subscribe, disabled } = setup(
      lapsed(Array(3).fill('instagram'), false)
    );

    await subscribe();

    expect(disabled).toEqual(['id-2']);
  });

  it('counts the slots purchased with the subscription', async () => {
    const { subscribe, disabled } = setup(six, ultimate);

    await subscribe(3);

    expect(disabled).toEqual(['id-5']);
  });

  it('limits a plan that loses its purchased slots', async () => {
    const { subscribe, disabled } = setup(six, {
      ...ultimate,
      subscriptionTier: 'STANDARD',
      totalChannels: 7,
      extraMetaChannels: 4,
    });

    await subscribe(0);

    expect(disabled).toHaveLength(4);
  });

  it('leaves the other channels enabled', async () => {
    const { subscribe, disabled } = setup(
      lapsed(['instagram', 'gmb', 'x', 'linkedin', 'tiktok'], false),
      ultimate
    );

    await subscribe();

    expect(disabled).toEqual([]);
  });

  it.each(['STANDARD', 'PRO'] as const)(
    'never disables a channel when STANDARD renews or moves to %s',
    async (billing) => {
      const { service, disabled } = setup(six, {
        ...ultimate,
        subscriptionTier: 'STANDARD',
        totalChannels: 7,
      });

      await service.modifySubscriptionByOrg('org', 45, billing);

      expect(disabled).toEqual([]);
    }
  );

  it('leaves a lapse to the Zernio release', async () => {
    const { service, disabled } = setup(six, ultimate);

    await service.modifySubscriptionByOrg('org', 6, 'FREE');

    expect(disabled).toEqual([]);
  });

  it('never stops the subscription from being saved', async () => {
    const { subscribe, createOrUpdateSubscription } = setup(
      six,
      ultimate,
      true
    );

    await subscribe();

    expect(createOrUpdateSubscription).toHaveBeenCalledTimes(1);
  });
});
