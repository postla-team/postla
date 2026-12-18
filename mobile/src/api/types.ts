export interface PostlaUser {
  id: string;
  email: string;
  name?: string | null;
  picture?: string | null;
  orgId: string;
  monthlyPostsUsed?: number;
  totalChannels?: number;
  tier?: string;
  role?: string;
  streakSince?: string | null;
}

export interface PostlaOrg {
  id: string;
  name: string;
  users?: Array<{ role: string }>;
}

export interface IntegrationChannel {
  id: string;
  name: string;
  originalName?: string;
  internalId?: string;
  disabled?: boolean;
  picture?: string;
  identifier: string;
  inBetweenSteps?: boolean;
  refreshNeeded?: boolean;
  display?: string;
  type?: string;
  analyticsDays?: number[];
  customer?: {
    id: string;
    name: string;
  } | null;
}

export interface MediaItem {
  id: string;
  name?: string;
  path: string;
  thumbnail?: string | null;
  thumbnailTimestamp?: number | null;
  type?: string;
  alt?: string;
  createdAt?: string;
}

export interface CalendarPost {
  id: string;
  content: string;
  publishDate: string;
  state: 'QUEUE' | 'PUBLISHED' | 'ERROR' | 'DRAFT' | string;
  group: string;
  releaseURL?: string | null;
  error?: string | null;
  integration: {
    id: string;
    name: string;
    picture?: string;
    providerIdentifier: string;
  };
  attachments?: MediaItem[];
}

export interface NotificationItem {
  id: string;
  content: string;
  createdAt: string;
  link?: string | null;
}

export interface CreatePostPayload {
  type: 'draft' | 'schedule' | 'now' | 'update';
  shortLink: boolean;
  date: string;
  tags: Array<{ value: string; label: string }>;
  posts: Array<{
    integration: { id: string };
    // set when an existing post is saved again
    group?: string;
    automationId?: string;
    value: Array<{
      id?: string;
      content: string;
      delay?: number;
      image: Array<{ id?: string; path: string; [key: string]: unknown }>;
    }>;
    settings: {
      __type: string;
      [key: string]: unknown;
    };
  }>;
}

export interface AgentThread {
  id: string;
  title?: string | null;
}

export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolsUsed?: string[];
  createdAt?: string;
  streaming?: boolean;
  stopped?: boolean;
}

export interface AiProviderStatus {
  configured: boolean;
  source: 'byok' | 'server' | 'none';
  quota?: {
    used: number;
    limit: number;
    remaining: number;
    month: string;
    unlimited: boolean;
  };
}

export interface AnalyticsBreakdownItem {
  label: string;
  value: number;
  percentage?: number;
}

export interface AnalyticsBreakdownGroup {
  label: string;
  values: Array<{ label: string; total: string | number }>;
}

export interface AnalyticsMetric {
  label: string;
  data: Array<{ total: string | number; date: string }>;
  average?: boolean;
  ratio?: boolean;
  notDaily?: boolean;
  aggregation?: 'sum' | 'average' | 'latest';
  total?: string | number;
  percentageChange?: number;
  previous?: number | { total: string | number; from?: string; to?: string };
  breakdown?: AnalyticsBreakdownItem[];
  breakdowns?: AnalyticsBreakdownGroup[];
}

export interface ChannelPostAnalytics {
  id: string;
  content: string;
  image?: string | null;
  publishDate?: string | null;
  releaseURL?: string | null;
  analytics: Array<{
    label: string;
    total: number;
    average?: boolean;
    ratio?: number;
  }>;
}

export interface CustomSpecialDay {
  id: string;
  name: string;
  date: string;
  repeatYearly: boolean;
}

export interface CreateCustomSpecialDayPayload {
  name: string;
  date: string;
  repeatYearly: boolean;
}

export interface EmailNotificationSettings {
  sendSuccessEmails: boolean;
  sendFailureEmails: boolean;
  sendStreakEmails: boolean;
  sendSpecialDayEmails: boolean;
}

export interface EditorPostValue {
  id: string;
  content: string;
  delay?: number | null;
  state: string;
  publishDate: string;
  intervalInDays?: number | null;
  image: Array<{ id?: string; path: string; [key: string]: unknown }>;
  tags?: Array<{ tag: { id: string; name: string } }>;
  integration?: {
    id: string;
    name: string;
    picture?: string;
    providerIdentifier: string;
  };
}

// GET /posts/group/:group, the shape the web editor opens
export interface EditorPostGroup {
  group: string;
  integration: string;
  settings: { __type?: string; automationId?: string; [key: string]: unknown };
  posts: EditorPostValue[];
  siblings?: unknown[];
}
