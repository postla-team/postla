export type PaidPlanTier = 'standard' | 'team' | 'pro' | 'ultimate';
export type BillingPeriod = 'monthly' | 'yearly';
export type SelectedWaitlistPlan = `${PaidPlanTier}_${BillingPeriod}`;

export const FREE_PLAN_LIMITS = {
  maxChannels: 3,
  maxPostsPerMonth: 15,
  maxActiveQueuePosts: 5,
  maxScheduleDaysAhead: 7,
  features: {
    bulkUpload: false,
    teamMembers: false,
    autoFirstComment: false,
  },
} as const;

export interface EarlyAccessPlanConfig {
  id: PaidPlanTier;
  name: string;
  subtitle: string;
  channels: number;
  popular: boolean;
  regularMonthlyUsd: number;
  regularMonthlyTry: number;
  regularYearlyUsd: number;
  regularYearlyTry: number;
  monthlyUsd: number;
  monthlyTry: number;
  yearlyUsd: number;
  yearlyTry: number;
  features: readonly string[];
}

export const EARLY_ACCESS_PLANS: readonly EarlyAccessPlanConfig[] = [
  {
    id: 'standard',
    name: 'Standard',
    subtitle: 'Bireysel içerik üreticileri için.',
    channels: 5,
    popular: false,
    regularMonthlyUsd: 10,
    regularMonthlyTry: 500,
    regularYearlyUsd: 100,
    regularYearlyTry: 5000,
    monthlyUsd: 6,
    monthlyTry: 300,
    yearlyUsd: 60,
    yearlyTry: 3000,
    features: [
      '5 bağlı sosyal medya kanalı',
      'Sınırsız aylık ve ileri tarihli zamanlama',
      'MCP (Claude & AI ajan) bağlantısı',
      'Otomatik ilk yorum ve yanıt zinciri',
      'Public API ve 2 Webhook',
    ],
  },
  {
    id: 'team',
    name: 'Team',
    subtitle: 'Küçük işletmeler ve markalar için.',
    channels: 10,
    popular: false,
    regularMonthlyUsd: 20,
    regularMonthlyTry: 1000,
    regularYearlyUsd: 200,
    regularYearlyTry: 10000,
    monthlyUsd: 12,
    monthlyTry: 600,
    yearlyUsd: 120,
    yearlyTry: 6000,
    features: [
      '10 bağlı sosyal medya kanalı',
      'Sınırsız zamanlama ve toplu yükleme (Bulk)',
      'Sınırsız ekip üyesi ve rol yönetimi',
      'MCP (Claude & AI ajan) bağlantısı',
      'Public API ve 10 Webhook',
      'Otomatik tekrar paylaşım',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    subtitle: 'Büyüyen ekipler ve çoklu kanallar için.',
    channels: 30,
    popular: true,
    regularMonthlyUsd: 30,
    regularMonthlyTry: 1500,
    regularYearlyUsd: 300,
    regularYearlyTry: 15000,
    monthlyUsd: 18,
    monthlyTry: 900,
    yearlyUsd: 180,
    yearlyTry: 9000,
    features: [
      '30 bağlı sosyal medya kanalı',
      'Sınırsız zamanlama ve toplu yükleme (Bulk)',
      'Sınırsız ekip üyesi ve rol yönetimi',
      'Kanal ve gönderi analitiği',
      'MCP (Claude & AI ajan) bağlantısı',
      'Public API ve 30 Webhook',
      'Öncelikli kurucu üye desteği',
    ],
  },
  {
    id: 'ultimate',
    name: 'Ultimate',
    subtitle: 'Ajanslar ve yüksek hacimli ekipler için.',
    channels: 100,
    popular: false,
    regularMonthlyUsd: 60,
    regularMonthlyTry: 3000,
    regularYearlyUsd: 600,
    regularYearlyTry: 30000,
    monthlyUsd: 36,
    monthlyTry: 1800,
    yearlyUsd: 360,
    yearlyTry: 18000,
    features: [
      '100 bağlı sosyal medya kanalı',
      'Sınırsız zamanlama ve toplu yükleme (Bulk)',
      'Sınırsız ekip üyesi ve rol yönetimi',
      'Gelişmiş analitik ve müşteri grupları',
      'MCP (Claude & AI ajan) bağlantısı',
      'Public API ve sınırsız Webhook',
      'Öncelikli ajans desteği',
    ],
  },
] as const;

export const EARLY_ACCESS_PLAN_MAP: Record<
  PaidPlanTier,
  EarlyAccessPlanConfig
> = {
  standard: EARLY_ACCESS_PLANS[0],
  team: EARLY_ACCESS_PLANS[1],
  pro: EARLY_ACCESS_PLANS[2],
  ultimate: EARLY_ACCESS_PLANS[3],
};

export const PRO_EARLY_ACCESS_PRICING = {
  discountPercent: 40,
  monthlyUsd: 18,
  monthlyTry: 900,
  yearlyUsd: 180,
  yearlyTry: 9000,
  regularMonthlyUsd: 30,
  regularMonthlyTry: 1500,
} as const;

/**
 * Enforces Free Plan limits in beta even when Stripe billing is not active,
 * unless explicitly disabled via DISABLE_PLAN_LIMITS=true.
 */
export const isPlanLimitsEnforced = (): boolean => {
  return process.env.DISABLE_PLAN_LIMITS !== 'true';
};
