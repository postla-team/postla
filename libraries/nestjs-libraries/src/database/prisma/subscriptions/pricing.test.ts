import { describe, expect, it } from 'vitest';
import { pricing } from './pricing';
import { EARLY_ACCESS_PLANS } from './plan-limits';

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
