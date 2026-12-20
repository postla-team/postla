import { describe, expect, it } from 'vitest';
import { pricing } from './pricing';
import {
  EARLY_ACCESS_PLANS,
  formatStorageSize,
  mbToBytes,
} from './plan-limits';

describe('media retention', () => {
  it('keeps longer on each higher plan', () => {
    expect(
      ['FREE', 'STANDARD', 'TEAM', 'PRO', 'ULTIMATE'].map(
        (tier) => pricing[tier].media_retention_days
      )
    ).toEqual([30, 60, 90, 120, 180]);
  });

  it('shows the same days on the pricing page as the cleanup uses', () => {
    for (const plan of EARLY_ACCESS_PLANS) {
      expect(plan.features.join('\n')).toContain(
        `(${pricing[plan.id.toUpperCase()].media_retention_days} gün)`
      );
    }
  });
});

describe('media storage quotas', () => {
  it('sets balanced storage quotas per plan', () => {
    expect(
      ['FREE', 'STANDARD', 'TEAM', 'PRO', 'ULTIMATE'].map(
        (tier) => pricing[tier].max_storage_mb
      )
    ).toEqual([2048, 25600, 76800, 153600, 307200]);
  });

  it('shows the same storage sizes on the pricing page as pricing.ts enforces', () => {
    for (const plan of EARLY_ACCESS_PLANS) {
      const tier = pricing[plan.id.toUpperCase()];
      const storageLabel = formatStorageSize(mbToBytes(tier.max_storage_mb));
      expect(plan.features.join('\n')).toContain(`${storageLabel} depolama`);
    }
  });
});
