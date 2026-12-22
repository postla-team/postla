export type PaidPlanTier = 'standard' | 'team' | 'pro' | 'ultimate';
export type BillingPeriod = 'monthly' | 'yearly';
export type SelectedWaitlistPlan = `${PaidPlanTier}_${BillingPeriod}`;

// Every channel Zernio bills per connected account, not only the Meta ones
export const META_CHANNEL_PROVIDERS = [
  'instagram',
  'instagram-standalone',
  'facebook',
  'youtube',
  'tiktok-business',
  'gmb',
] as const;

export const isMetaChannelProvider = (identifier: string): boolean =>
  (META_CHANNEL_PROVIDERS as readonly string[]).includes(identifier);

export const META_ADDON_MIN_QUANTITY = 1;
export const META_ADDON_MAX_QUANTITY = 100;
export const META_ADDON_PRESET_QUANTITIES = [1, 5, 15, 30] as const;

export interface MetaAddonTierConfig {
  min: number;
  max: number | null;
  monthlyUsd: number;
  yearlyUsd: number;
}

export const META_ADDON_TIERS: readonly MetaAddonTierConfig[] = [
  { min: 1, max: 4, monthlyUsd: 3, yearlyUsd: 30 },
  { min: 5, max: 14, monthlyUsd: 2.5, yearlyUsd: 25 },
  { min: 15, max: null, monthlyUsd: 2, yearlyUsd: 20 },
] as const;

export const calculateMetaAddonPricing = (
  rawQuantity: number,
  yearly: boolean
): { quantity: number; unitPriceUsd: number; totalUsd: number } => {
  const quantity = Math.min(
    META_ADDON_MAX_QUANTITY,
    Math.max(META_ADDON_MIN_QUANTITY, Math.floor(rawQuantity || 1))
  );
  const tier =
    META_ADDON_TIERS.find(
      (t) => quantity >= t.min && (t.max === null || quantity <= t.max)
    ) || META_ADDON_TIERS[0];
  const unitPriceUsd = yearly ? tier.yearlyUsd : tier.monthlyUsd;
  return {
    quantity,
    unitPriceUsd,
    totalUsd: Number((quantity * unitPriceUsd).toFixed(2)),
  };
};

export const FREE_PLAN_LIMITS = {
  maxChannels: 3,
  maxMetaChannels: 0,
  maxPostsPerMonth: 15,
  maxActiveQueuePosts: 5,
  maxScheduleDaysAhead: 7,
  maxUploadSizeMb: 500,
  maxImageSizeMb: 20,
  maxStorageMb: 2048,
  mediaRetentionDays: 30,
  maxAiMessagesPerMonth: 20,
  maxAutomationRunsPerMonth: 50,
  features: {
    bulkUpload: false,
    teamMembers: false,
    autoFirstComment: false,
  },
} as const;

export const PLATFORM_IMAGE_LIMITS = [
  { platform: 'X (Twitter)', limit: '5 MB (GIF: 15 MB)' },
  { platform: 'Instagram / Threads', limit: '8 MB' },
  { platform: 'Facebook', limit: '10 MB' },
  { platform: 'LinkedIn', limit: '10–20 MB' },
  { platform: 'Pinterest', limit: '20–32 MB' },
] as const;

export const PLATFORM_VIDEO_LIMITS = [
  { platform: 'YouTube', limit: '256 GB' },
  { platform: 'TikTok', limit: '4 GB' },
  { platform: 'Pinterest', limit: '2 GB' },
  { platform: 'Instagram Reels', limit: '300 MB' },
  { platform: 'Threads / Facebook', limit: '1 GB' },
  { platform: 'X (Twitter)', limit: '512 MB (Premium: 5 GB)' },
  { platform: 'LinkedIn', limit: '500 MB' },
  { platform: 'Bluesky', limit: '100 MB' },
] as const;

export const mbToBytes = (mb: number): number => Math.round(mb * 1024 * 1024);

// Largest video one request can carry: R2 caps a single PUT at about 5 GiB.
// Bigger files only go up as multipart from the web app
export const MAX_SINGLE_REQUEST_VIDEO_BYTES = mbToBytes(5120);

export const formatStorageSize = (bytes: number): string => {
  const safeBytes = Math.max(0, Number.isFinite(bytes) ? bytes : 0);
  if (safeBytes < 1024) {
    return `${Math.round(safeBytes)} B`;
  }
  const kb = safeBytes / 1024;
  if (kb < 1024) {
    return `${Number(kb.toFixed(1))} KB`;
  }
  const mb = kb / 1024;
  if (mb < 1024) {
    return `${Number(mb.toFixed(1))} MB`;
  }
  const gb = mb / 1024;
  return `${Number(gb.toFixed(1))} GB`;
};

export interface EarlyAccessPlanConfig {
  id: PaidPlanTier;
  name: string;
  subtitle: string;
  channels: number;
  metaChannels: number;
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
    channels: 7,
    metaChannels: 2,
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
      '7 bağlı sosyal medya kanalı',
      'En fazla 2 Instagram / Facebook / YouTube / TikTok / Google Business kanalı (ek kanal alınabilir)',
      'Sınırsız aylık ve ileri tarihli zamanlama',
      'Dosya başına 2 GB video yükleme · 25 GB depolama (60 gün)',
      'MCP (Claude & AI ajan) bağlantısı',
      'Otomatik ilk yorum ve yanıt zinciri',
      'Aylık 1.000 yorum → otomatik DM (Instagram & Facebook)',
      'Public API ve 2 Webhook',
    ],
  },
  {
    id: 'team',
    name: 'Team',
    subtitle: 'Küçük işletmeler ve markalar için.',
    channels: 15,
    metaChannels: 3,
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
      '15 bağlı sosyal medya kanalı',
      'En fazla 3 Instagram / Facebook / YouTube / TikTok / Google Business kanalı (ek kanal alınabilir)',
      'Sınırsız zamanlama ve toplu yükleme (Bulk)',
      'Dosya başına 2 GB video yükleme · 75 GB depolama (90 gün)',
      'Sınırsız ekip üyesi ve rol yönetimi',
      'MCP (Claude & AI ajan) bağlantısı',
      'Public API ve 10 Webhook',
      'Aylık 3.000 yorum → otomatik DM (Instagram & Facebook)',
      'Otomatik tekrar paylaşım',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    subtitle: 'Büyüyen ekipler ve çoklu kanallar için.',
    channels: 45,
    metaChannels: 5,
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
      '45 bağlı sosyal medya kanalı',
      'En fazla 5 Instagram / Facebook / YouTube / TikTok / Google Business kanalı (ek kanal alınabilir)',
      'Sınırsız zamanlama ve toplu yükleme (Bulk)',
      'Dosya başına 4 GB video yükleme · 150 GB depolama (120 gün)',
      'Sınırsız ekip üyesi ve rol yönetimi',
      'Kanal ve gönderi analitiği',
      'MCP (Claude & AI ajan) bağlantısı',
      'Public API ve 30 Webhook',
      'Aylık 10.000 yorum → otomatik DM (Instagram & Facebook)',
      'Öncelikli kurucu üye desteği',
    ],
  },
  {
    id: 'ultimate',
    name: 'Ultimate',
    subtitle: 'Ajanslar ve yüksek hacimli ekipler için.',
    channels: 150,
    metaChannels: 10,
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
      '150 bağlı sosyal medya kanalı',
      'En fazla 10 Instagram / Facebook / YouTube / TikTok / Google Business kanalı (ek kanal alınabilir)',
      'Sınırsız zamanlama ve toplu yükleme (Bulk)',
      'Dosya başına 25 GB video yükleme · 300 GB depolama (180 gün)',
      'Sınırsız ekip üyesi ve rol yönetimi',
      'Gelişmiş analitik ve müşteri grupları',
      'MCP (Claude & AI ajan) bağlantısı',
      'Public API ve sınırsız Webhook',
      'Aylık 30.000 yorum → otomatik DM (Instagram & Facebook)',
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
