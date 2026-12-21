import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IntegrationService } from './integration.service';

// Importing the service would otherwise open a Redis connection
vi.mock('@gitroom/nestjs-libraries/redis/redis.service', () => ({
  ioRedis: {},
}));

const deleteAccount = vi.fn();
vi.mock(
  '@gitroom/nestjs-libraries/integrations/social/zernio.client',
  async (importOriginal) => {
    const original = await importOriginal<any>();
    return {
      ...original,
      zernioClient: {
        deleteAccount: (...args: any[]) => deleteAccount(...args),
      },
    };
  }
);

const setup = (
  channels: { id: string; token: string }[],
  failing: string[] = []
) => {
  const disabled: string[] = [];
  const refreshNeeded: string[] = [];
  const started: any[] = [];
  const rows = channels.map((channel) => ({
    ...channel,
    organizationId: 'org',
  }));
  const repository = {
    getUnsubscribedChannelTokens: async () => rows,
    getChannelTokens: async () => rows,
    disableChannel: async (org: string, id: string) => disabled.push(id),
    refreshNeeded: async (org: string, id: string) => refreshNeeded.push(id),
  };
  const encryption = {
    decryptFields: async (row: any) => row,
  };
  const temporal = {
    client: {
      getRawClient: () => ({
        workflow: {
          start: async (name: string, options: any) => {
            if (failing.includes('temporal')) {
              throw new Error('Temporal is down');
            }
            started.push({ name, ...options });
          },
        },
      }),
    },
  };
  deleteAccount.mockImplementation(async (accountId: string) => {
    if (failing.includes(accountId)) {
      throw new Error('Zernio is down');
    }
  });

  const service = new IntegrationService(
    repository as any,
    null as any,
    null as any,
    null as any,
    null as any,
    temporal as any,
    encryption as any
  );

  return { service, disabled, refreshNeeded, started };
};

describe('releaseLapsedZernioAccounts', () => {
  beforeEach(() => {
    deleteAccount.mockReset();
  });

  it('releases Zernio channels and leaves native ones alone', async () => {
    const { service, disabled, refreshNeeded } = setup([
      { id: 'zernio-1', token: 'zernio:acc-1' },
      { id: 'native-1', token: 'plain-oauth-token' },
    ]);

    const result = await service.releaseLapsedZernioAccounts('org');

    expect(deleteAccount).toHaveBeenCalledTimes(1);
    expect(deleteAccount).toHaveBeenCalledWith('acc-1', true);
    expect(disabled).toEqual(['zernio-1']);
    expect(refreshNeeded).toEqual(['zernio-1']);
    expect(result).toEqual({ released: 1, failed: 0 });
  });

  it('keeps a channel connected when Zernio refuses, and goes on', async () => {
    const { service, disabled } = setup(
      [
        { id: 'zernio-1', token: 'zernio:acc-1' },
        { id: 'zernio-2', token: 'zernio:acc-2' },
      ],
      ['acc-1']
    );

    const result = await service.releaseLapsedZernioAccounts('org');

    expect(disabled).toEqual(['zernio-2']);
    expect(result).toEqual({ released: 1, failed: 1 });
  });
});

describe('scheduleZernioRelease', () => {
  beforeEach(() => {
    vi.stubEnv('ZERNIO_API_KEY', 'key');
    vi.stubEnv('ZERNIO_ALLOW_FREE', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('starts one timer per organization and restarts it', async () => {
    const { service, started } = setup([]);

    await service.scheduleZernioRelease('org');

    expect(started).toEqual([
      expect.objectContaining({
        name: 'zernioReleaseWorkflow',
        workflowId: 'zernio-release-org',
        args: [{ organizationId: 'org' }],
        workflowIdConflictPolicy: 'TERMINATE_EXISTING',
      }),
    ]);
  });

  it('never throws inside the payment webhook', async () => {
    const { service } = setup([], ['temporal']);

    await expect(service.scheduleZernioRelease('org')).resolves.toBe(undefined);
  });

  it('does nothing when free plans may use Zernio', async () => {
    vi.stubEnv('ZERNIO_ALLOW_FREE', 'true');
    const { service, started } = setup([]);

    await service.scheduleZernioRelease('org');

    expect(started).toEqual([]);
  });
});

describe('deleteZernioAccountsForOrg', () => {
  beforeEach(() => {
    deleteAccount.mockReset();
  });

  it('removes every Zernio account and survives a failure', async () => {
    const { service } = setup(
      [
        { id: 'zernio-1', token: 'zernio:acc-1' },
        { id: 'zernio-2', token: 'zernio:acc-2' },
        { id: 'native-1', token: 'plain-oauth-token' },
      ],
      ['acc-1']
    );

    await expect(service.deleteZernioAccountsForOrg('org')).resolves.toBe(
      undefined
    );
    expect(deleteAccount.mock.calls.map((call) => call[0])).toEqual([
      'acc-1',
      'acc-2',
    ]);
  });
});
