import { FREE_PLAN_LIMITS } from './plan-limits';

export interface PricingInnerInterface {
  current: string;
  month_price: number;
  year_price: number;
  channel?: number;
  posts_per_month: number;
  max_schedule_days?: number;
  team_members: boolean;
  bulk_upload: boolean;
  auto_first_comment: boolean;
  community_features: boolean;
  featured_by_gitroom: boolean;
  ai: boolean;
  import_from_channels: boolean;
  image_generator?: boolean;
  image_generation_count: number;
  generate_videos: number;
  clipping_minutes: number;
  automation_runs: number; // comment automation runs a month, one run is one person answered on one post
  public_api: boolean;
  webhooks: number;
  autoPost: boolean;
}
export interface PricingInterface {
  [key: string]: PricingInnerInterface;
}
export const pricing: PricingInterface = {
  FREE: {
    current: 'FREE',
    month_price: 0,
    year_price: 0,
    channel: FREE_PLAN_LIMITS.maxChannels,
    image_generation_count: 0,
    posts_per_month: FREE_PLAN_LIMITS.maxPostsPerMonth,
    max_schedule_days: FREE_PLAN_LIMITS.maxScheduleDaysAhead,
    team_members: FREE_PLAN_LIMITS.features.teamMembers,
    bulk_upload: FREE_PLAN_LIMITS.features.bulkUpload,
    auto_first_comment: FREE_PLAN_LIMITS.features.autoFirstComment,
    community_features: false,
    featured_by_gitroom: false,
    ai: false,
    import_from_channels: false,
    image_generator: false,
    public_api: false,
    webhooks: 0,
    autoPost: false,
    generate_videos: 0,
    clipping_minutes: 0,
    automation_runs: 0,
  },
  STANDARD: {
    current: 'STANDARD',
    month_price: 10,
    year_price: 100,
    channel: 5,
    posts_per_month: 1000000,
    image_generation_count: 0,
    team_members: false,
    bulk_upload: true,
    auto_first_comment: true,
    ai: true,
    community_features: false,
    featured_by_gitroom: false,
    import_from_channels: true,
    image_generator: false,
    public_api: true,
    webhooks: 2,
    autoPost: false,
    generate_videos: 0,
    clipping_minutes: 0,
    automation_runs: 1000,
  },
  TEAM: {
    current: 'TEAM',
    month_price: 20,
    year_price: 200,
    channel: 10,
    posts_per_month: 1000000,
    image_generation_count: 0,
    community_features: true,
    team_members: true,
    bulk_upload: true,
    auto_first_comment: true,
    featured_by_gitroom: true,
    ai: true,
    import_from_channels: true,
    image_generator: false,
    public_api: true,
    webhooks: 10,
    autoPost: true,
    generate_videos: 0,
    clipping_minutes: 0,
    automation_runs: 3000,
  },
  PRO: {
    current: 'PRO',
    month_price: 30,
    year_price: 300,
    channel: 30,
    posts_per_month: 1000000,
    image_generation_count: 0,
    community_features: true,
    team_members: true,
    bulk_upload: true,
    auto_first_comment: true,
    featured_by_gitroom: true,
    ai: true,
    import_from_channels: true,
    image_generator: false,
    public_api: true,
    webhooks: 30,
    autoPost: true,
    generate_videos: 0,
    clipping_minutes: 0,
    automation_runs: 10000,
  },
  ULTIMATE: {
    current: 'ULTIMATE',
    month_price: 60,
    year_price: 600,
    channel: 100,
    posts_per_month: 1000000,
    image_generation_count: 0,
    community_features: true,
    team_members: true,
    bulk_upload: true,
    auto_first_comment: true,
    featured_by_gitroom: true,
    ai: true,
    import_from_channels: true,
    image_generator: false,
    public_api: true,
    webhooks: 10000,
    autoPost: true,
    generate_videos: 0,
    clipping_minutes: 0,
    automation_runs: 30000,
  },
};
