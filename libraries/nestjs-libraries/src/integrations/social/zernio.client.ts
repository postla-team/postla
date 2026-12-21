import { createHmac, timingSafeEqual } from 'crypto';
import dayjs from 'dayjs';
import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import { timer } from '@gitroom/helpers/utils/timer';
import { hasExtension } from '@gitroom/helpers/utils/has.extension';
import { ioRedis } from '@gitroom/nestjs-libraries/redis/redis.service';
import {
  BadBody,
  Disconnect,
  NotEnoughScopes,
} from '@gitroom/nestjs-libraries/integrations/social.abstract';
import {
  AnalyticsData,
  AuthTokenDetails,
  AutomationComment,
  PendingCheckResponse,
  PostResponse,
} from '@gitroom/nestjs-libraries/integrations/social/social.integrations.interface';

export const ZERNIO_TOKEN_PREFIX = 'zernio:';
export const ZERNIO_ERROR_PREFIX = 'zernio_error:';

// Every provider that can connect through Zernio, whatever ZERNIO_PROVIDERS
// says today: a channel connected before the list changed still holds a
// Zernio account
export const ZERNIO_CAPABLE_PROVIDERS = [
  'instagram-standalone',
  'instagram',
  'facebook',
  'youtube',
  'gmb',
  'tiktok-business',
];

export const isZernioConfigured = (): boolean =>
  Boolean(process.env.ZERNIO_API_KEY?.trim());

export const isZernioProviderActive = (identifier: string): boolean => {
  if (!isZernioConfigured()) {
    return false;
  }

  const configured = process.env.ZERNIO_PROVIDERS?.trim();
  if (configured) {
    return configured
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean)
      .includes(identifier);
  }

  return (
    identifier === 'instagram-standalone' &&
    !process.env.INSTAGRAM_APP_ID?.trim()
  );
};

export const isZernioInstagramActive = (): boolean =>
  isZernioProviderActive('instagram-standalone');

export const isZernioToken = (token?: string | null): boolean =>
  typeof token === 'string' && token.startsWith(ZERNIO_TOKEN_PREFIX);

export const extractZernioAccountId = (token: string): string =>
  token.slice(ZERNIO_TOKEN_PREFIX.length);

export const formatZernioToken = (accountId: string): string =>
  `${ZERNIO_TOKEN_PREFIX}${accountId}`;

export class ZernioApiError extends Error {
  status: number;
  code?: string;
  rawBody: string;

  constructor(
    message: string,
    status: number,
    code?: string,
    rawBody = ''
  ) {
    super(message);
    this.name = 'ZernioApiError';
    this.status = status;
    this.code = code;
    this.rawBody = rawBody;
  }
}

export interface ZernioAccount {
  _id: string;
  platform: string;
  username?: string;
  displayName?: string;
  platformUserId?: string;
  profilePicture?: string | null;
  profileUrl?: string;
  isActive: boolean;
  needsReconnection?: boolean;
  permissions?: string[];
  followersCount?: number;
  metadata?: {
    scope?: string;
    instagramScopedId?: string;
    profileData?: {
      id?: string;
      followersCount?: number;
      extraData?: {
        instagramScopedId?: string;
      };
    };
  };
}

export interface ZernioAccountMetricsRow {
  date: string;
  accountId?: string;
  metrics?: Record<string, number | null | undefined>;
}

export interface ZernioAnalyticsPostRecord {
  _id?: string;
  postId?: string;
  latePostId?: string;
  analytics?: Record<string, any>;
  platforms?: Array<{
    platform?: string;
    accountId?: string;
    platformPostId?: string;
    analytics?: Record<string, any>;
  }>;
}

export interface ZernioWebhookSetting {
  _id?: string;
  id?: string;
  name?: string;
  url?: string;
  events?: string[];
  isActive?: boolean;
}

export interface ZernioMediaItem {
  type: 'image' | 'video';
  url: string;
  altText?: string;
  thumbnail?: string;
}

export interface ZernioInstagramPlatformData {
  contentType?: 'story';
  shareToFeed?: boolean;
  collaborators?: string[];
  trialParams?: {
    graduationStrategy: 'MANUAL' | 'SS_PERFORMANCE';
  };
}

export interface ZernioPostPlatformResult {
  platform: string;
  status: string;
  platformPostId?: string;
  platformPostUrl?: string;
  errorMessage?: string;
  errorCategory?: string;
  errorSource?: string;
}

export interface ZernioPostResponse {
  post?: {
    _id: string;
    status: string;
    platforms?: ZernioPostPlatformResult[];
  };
  platformResults?: Array<{
    platform: string;
    status: string;
    error?: string | null;
  }>;
  message?: string;
  error?: string;
  code?: string;
}

export class ZernioClient {
  private cachedProfileId: string | null = null;

  private get baseUrl(): string {
    return (process.env.ZERNIO_API_URL || 'https://zernio.com/api/v1').replace(
      /\/$/,
      ''
    );
  }

  private getApiKey(): string {
    const apiKey = process.env.ZERNIO_API_KEY?.trim();
    if (!apiKey) {
      throw new ZernioApiError('ZERNIO_API_KEY is not configured', 500);
    }
    return apiKey;
  }

  private async request<T>(
    path: string,
    init: RequestInit = {}
  ): Promise<{ status: number; data: T; rawBody: string }> {
    const apiKey = this.getApiKey();
    const headers: Record<string, string> = {
      Authorization: `Bearer ${apiKey}`,
      ...(init.headers as Record<string, string> | undefined),
    };
    if (init.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers,
    });

    const rawBody = await res.text();
    let data: any = {};
    if (rawBody) {
      try {
        data = JSON.parse(rawBody);
      } catch {
        data = {};
      }
    }

    return {
      status: res.status,
      data: data as T,
      rawBody,
    };
  }

  async resolveProfileId(): Promise<string> {
    const envProfileId = process.env.ZERNIO_PROFILE_ID?.trim();
    if (envProfileId) {
      return envProfileId;
    }

    if (this.cachedProfileId) {
      return this.cachedProfileId;
    }

    const listRes = await this.request<{
      profiles?: Array<{ _id: string; isDefault?: boolean }>;
      error?: string;
      message?: string;
      code?: string;
    }>('/profiles');

    if (listRes.status >= 400) {
      throw new ZernioApiError(
        listRes.data?.error ||
          listRes.data?.message ||
          `Failed to list Zernio profiles (HTTP ${listRes.status})`,
        listRes.status,
        listRes.data?.code,
        listRes.rawBody
      );
    }

    const existing =
      listRes.data?.profiles?.find((p) => p.isDefault)?._id ||
      listRes.data?.profiles?.[0]?._id;

    if (existing) {
      this.cachedProfileId = existing;
      return existing;
    }

    const createRes = await this.request<{
      profile?: { _id: string };
      details?: { existingProfileId?: string };
      error?: string;
      message?: string;
      code?: string;
    }>('/profiles', {
      method: 'POST',
      body: JSON.stringify({ name: 'Postla' }),
    });

    if (createRes.status === 409 && createRes.data?.details?.existingProfileId) {
      this.cachedProfileId = createRes.data.details.existingProfileId;
      return this.cachedProfileId;
    }

    if (createRes.status >= 400 || !createRes.data?.profile?._id) {
      throw new ZernioApiError(
        createRes.data?.error ||
          createRes.data?.message ||
          `Failed to create Zernio profile (HTTP ${createRes.status})`,
        createRes.status,
        createRes.data?.code,
        createRes.rawBody
      );
    }

    this.cachedProfileId = createRes.data.profile._id;
    return this.cachedProfileId;
  }

  async getConnectUrl(
    platform: string,
    redirectUrl: string,
    options?: {
      reconnectAccountId?: string;
      forceReauth?: boolean;
      loginMethod?: 'instagram_login' | 'facebook_login';
    }
  ): Promise<{ authUrl: string; state?: string }> {
    const profileId = await this.resolveProfileId();
    const params = new URLSearchParams({
      profileId,
      redirect_url: redirectUrl,
    });

    if (options?.reconnectAccountId) {
      params.set('reconnectAccountId', options.reconnectAccountId);
    }
    if (options?.forceReauth) {
      params.set('forceReauth', 'true');
    }
    if (options?.loginMethod) {
      params.set('loginMethod', options.loginMethod);
    }

    const res = await this.request<{
      authUrl?: string;
      state?: string;
      error?: string;
      message?: string;
      code?: string;
    }>(`/connect/${encodeURIComponent(platform)}?${params.toString()}`);

    if (res.status >= 400 || !res.data?.authUrl) {
      throw new ZernioApiError(
        res.data?.error ||
          res.data?.message ||
          `Failed to get Zernio connect URL (HTTP ${res.status})`,
        res.status,
        res.data?.code,
        res.rawBody
      );
    }

    return {
      authUrl: res.data.authUrl,
      state: res.data.state,
    };
  }

  async getAccount(accountId: string): Promise<ZernioAccount> {
    const res = await this.request<{
      account?: ZernioAccount;
      error?: string;
      message?: string;
      code?: string;
    }>(`/accounts/${encodeURIComponent(accountId)}`);

    if (res.status >= 400 || !res.data?.account) {
      throw new ZernioApiError(
        res.data?.error ||
          res.data?.message ||
          `Failed to fetch Zernio account ${accountId} (HTTP ${res.status})`,
        res.status,
        res.data?.code,
        res.rawBody
      );
    }

    return res.data.account;
  }

  async deleteAccount(accountId: string, purge = true): Promise<void> {
    const res = await this.request<{
      error?: string;
      message?: string;
      code?: string;
    }>(
      `/accounts/${encodeURIComponent(accountId)}${purge ? '?purge=true' : ''}`,
      { method: 'DELETE' }
    );

    if (res.status === 404) {
      return;
    }

    if (res.status >= 400) {
      throw new ZernioApiError(
        res.data?.error ||
          res.data?.message ||
          `Failed to delete Zernio account ${accountId} (HTTP ${res.status})`,
        res.status,
        res.data?.code,
        res.rawBody
      );
    }
  }

  async createPost(
    payload: {
      content?: string;
      mediaItems?: ZernioMediaItem[];
      tags?: string[];
      platforms: Array<{
        platform: string;
        accountId: string;
        platformSpecificData?: Record<string, any>;
      }>;
      publishNow: boolean;
    },
    idempotencyKey?: string
  ): Promise<{ status: number; data: ZernioPostResponse; rawBody: string }> {
    return this.request<ZernioPostResponse>('/posts', {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      body: JSON.stringify(payload),
    });
  }

  async getPost(
    postId: string
  ): Promise<{ status: number; data: ZernioPostResponse; rawBody: string }> {
    return this.request<ZernioPostResponse>(
      `/posts/${encodeURIComponent(postId)}`
    );
  }

  async createComment(
    postId: string,
    accountId: string,
    message: string,
    idempotencyKey?: string
  ): Promise<{ commentId: string }> {
    const res = await this.request<{
      data?: { commentId?: string };
      error?: string;
      message?: string;
      code?: string;
    }>(`/inbox/comments/${encodeURIComponent(postId)}`, {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      body: JSON.stringify({ accountId, message }),
    });

    if (res.status >= 400) {
      throw new ZernioApiError(
        res.data?.error ||
          res.data?.message ||
          `Failed to create Zernio comment (HTTP ${res.status})`,
        res.status,
        res.data?.code,
        res.rawBody
      );
    }

    return {
      commentId: res.data?.data?.commentId || '',
    };
  }

  async getAccountMetrics(
    accountId: string,
    fromDate: string,
    toDate: string
  ): Promise<{ data: ZernioAccountMetricsRow[] }> {
    const params = new URLSearchParams({
      accountId,
      fromDate,
      toDate,
      granularity: 'day',
    });
    const res = await this.request<{
      data?: ZernioAccountMetricsRow[];
      error?: string;
      message?: string;
      code?: string;
    }>(`/metrics/accounts?${params.toString()}`);

    if (res.status >= 400) {
      throw new ZernioApiError(
        res.data?.error ||
          res.data?.message ||
          `Failed to fetch Zernio account metrics (HTTP ${res.status})`,
        res.status,
        res.data?.code,
        res.rawBody
      );
    }

    return {
      data: Array.isArray(res.data?.data) ? res.data.data : [],
    };
  }

  async getPostAnalytics(postId: string): Promise<{
    post?: ZernioAnalyticsPostRecord;
    posts?: ZernioAnalyticsPostRecord[];
  }> {
    const params = new URLSearchParams({ postId });
    const res = await this.request<
      ZernioAnalyticsPostRecord & {
        posts?: ZernioAnalyticsPostRecord[];
        error?: string;
        message?: string;
        code?: string;
      }
    >(`/analytics?${params.toString()}`);

    if (res.status >= 400) {
      throw new ZernioApiError(
        res.data?.error ||
          res.data?.message ||
          `Failed to fetch Zernio post analytics (HTTP ${res.status})`,
        res.status,
        res.data?.code,
        res.rawBody
      );
    }

    return {
      ...(res.data?.analytics ? { post: res.data } : {}),
      ...(Array.isArray(res.data?.posts) ? { posts: res.data.posts } : {}),
    };
  }

  async getPostComments(
    postId: string,
    accountId: string
  ): Promise<{
    status: number;
    data: {
      comments?: Array<{ id?: string; commentId?: string }>;
      pagination?: { hasMore?: boolean };
    };
  }> {
    const res = await this.request<{
      comments?: Array<{ id?: string; commentId?: string }>;
      pagination?: { hasMore?: boolean };
    }>(
      `/inbox/comments/${encodeURIComponent(postId)}?accountId=${encodeURIComponent(accountId)}`
    );
    return {
      status: res.status,
      data: res.data || {},
    };
  }

  async replyToComment(
    postId: string,
    commentId: string,
    accountId: string,
    message: string,
    idempotencyKey?: string
  ): Promise<{ id: string }> {
    const res = await this.request<{
      id?: string;
      commentId?: string;
      data?: { id?: string; commentId?: string };
      error?: string;
      message?: string;
      code?: string;
    }>(`/inbox/comments/${encodeURIComponent(postId)}`, {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      body: JSON.stringify({ accountId, commentId, message }),
    });

    if (res.status >= 400) {
      throw new ZernioApiError(
        res.data?.error ||
          res.data?.message ||
          `Failed to reply to Zernio comment (HTTP ${res.status})`,
        res.status,
        res.data?.code,
        res.rawBody
      );
    }

    return {
      id:
        res.data?.data?.commentId ||
        res.data?.commentId ||
        res.data?.id ||
        'sent',
    };
  }

  async sendPrivateReply(
    postId: string,
    commentId: string,
    accountId: string,
    message: string,
    idempotencyKey?: string
  ): Promise<{ id: string; recipientId?: string }> {
    const res = await this.request<{
      id?: string;
      messageId?: string;
      recipientId?: string;
      data?: { id?: string; messageId?: string; recipientId?: string };
      error?: string;
      message?: string;
      code?: string;
    }>(
      `/inbox/comments/${encodeURIComponent(postId)}/${encodeURIComponent(commentId)}/private-reply`,
      {
        method: 'POST',
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
        body: JSON.stringify({ accountId, message }),
      }
    );

    if (res.status >= 400) {
      throw new ZernioApiError(
        res.data?.error ||
          res.data?.message ||
          `Failed to send Zernio private reply (HTTP ${res.status})`,
        res.status,
        res.data?.code,
        res.rawBody
      );
    }

    return {
      id:
        res.data?.data?.messageId ||
        res.data?.messageId ||
        res.data?.id ||
        'sent',
      recipientId: res.data?.data?.recipientId || res.data?.recipientId,
    };
  }

  async listWebhooks(): Promise<ZernioWebhookSetting[]> {
    const res = await this.request<{
      webhooks?: ZernioWebhookSetting[];
      error?: string;
      message?: string;
      code?: string;
    }>('/webhooks/settings');

    if (res.status >= 400) {
      throw new ZernioApiError(
        res.data?.error ||
          res.data?.message ||
          `Failed to list Zernio webhooks (HTTP ${res.status})`,
        res.status,
        res.data?.code,
        res.rawBody
      );
    }

    return Array.isArray(res.data?.webhooks) ? res.data.webhooks : [];
  }

  async createWebhook(payload: {
    name: string;
    url: string;
    secret?: string;
    events: string[];
    isActive: boolean;
  }): Promise<ZernioWebhookSetting> {
    const res = await this.request<{
      webhook?: ZernioWebhookSetting;
      error?: string;
      message?: string;
      code?: string;
    }>('/webhooks/settings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (res.status >= 400) {
      throw new ZernioApiError(
        res.data?.error ||
          res.data?.message ||
          `Failed to create Zernio webhook (HTTP ${res.status})`,
        res.status,
        res.data?.code,
        res.rawBody
      );
    }

    return res.data?.webhook || {};
  }
}

export const zernioClient = new ZernioClient();

export const zernioNormalizeMediaUrl = (url: string): string => {
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  const base = (
    process.env.MAIN_URL ||
    process.env.FRONTEND_URL ||
    ''
  ).replace(/\/$/, '');
  return `${base}${url.startsWith('/') ? url : `/${url}`}`;
};

export const zernioMapMediaItems = (
  media?: Array<{ path: string; alt?: string; thumbnail?: string }>,
  options?: { videoThumbnailOverride?: string }
): ZernioMediaItem[] =>
  (media || []).map((m) => {
    const url = zernioNormalizeMediaUrl(m.path);
    const isVideo = hasExtension(url, 'mp4') || hasExtension(url, 'mov');
    const thumb = isVideo
      ? options?.videoThumbnailOverride || m.thumbnail
      : undefined;
    return {
      type: isVideo ? 'video' : 'image',
      url,
      ...(m.alt && !isVideo ? { altText: m.alt } : {}),
      ...(thumb ? { thumbnail: zernioNormalizeMediaUrl(thumb) } : {}),
    };
  });

export const zernioGenerateAuthUrl = async (
  providerIdentifier: string,
  zernioPlatform: string,
  options?: {
    reconnectAccountId?: string;
    forceReauth?: boolean;
    loginMethod?: 'instagram_login' | 'facebook_login';
  }
): Promise<{ url: string; codeVerifier: string; state: string }> => {
  const state = makeSecureId(6);
  const codeVerifier = makeSecureId(10);
  const frontendBase = (process.env.FRONTEND_URL || '').replace(/\/$/, '');
  const redirectUrl = `${frontendBase}/integrations/social/${providerIdentifier}?state=${state}`;
  const { authUrl } = await zernioClient.getConnectUrl(
    zernioPlatform,
    redirectUrl,
    options
  );
  return {
    url: authUrl,
    codeVerifier,
    state,
  };
};

export const extractZernioScopes = (
  account: ZernioAccount,
  providerIdentifier?: string
): string[] => {
  const scopes = new Set<string>();

  if (Array.isArray(account.permissions)) {
    for (const p of account.permissions) {
      const cleaned = String(p || '').trim();
      if (cleaned) {
        scopes.add(cleaned);
      }
    }
  }

  if (typeof account.metadata?.scope === 'string') {
    for (const p of account.metadata.scope.split(/[\s,]+/)) {
      const cleaned = p.trim();
      if (cleaned) {
        scopes.add(cleaned);
      }
    }
  }

  if (providerIdentifier === 'instagram-standalone') {
    if (scopes.has('instagram_manage_comments')) {
      scopes.add('instagram_business_manage_comments');
    }
    if (scopes.has('instagram_manage_messages')) {
      scopes.add('instagram_business_manage_messages');
    }
  } else if (providerIdentifier === 'instagram') {
    if (
      scopes.has('instagram_manage_comments') ||
      scopes.has('instagram_business_manage_comments')
    ) {
      scopes.add('instagram_manage_comments');
      scopes.add('pages_manage_metadata');
    }
    if (
      scopes.has('instagram_manage_messages') ||
      scopes.has('instagram_business_manage_messages')
    ) {
      scopes.add('instagram_manage_messages');
      scopes.add('pages_manage_metadata');
    }
  } else if (providerIdentifier === 'facebook') {
    if (scopes.has('pages_manage_engagement')) {
      scopes.add('pages_manage_metadata');
    }
    if (scopes.has('pages_messaging')) {
      scopes.add('pages_manage_metadata');
    }
  }

  return Array.from(scopes);
};

const toAuthDetails = (
  providerLabel: string,
  account: ZernioAccount,
  providerIdentifier?: string
): AuthTokenDetails => {
  const cleanUsername = (account.username || '').replace(/^@/, '');
  const scopes = extractZernioScopes(account, providerIdentifier);
  return {
    id: account.platformUserId || account._id,
    name: account.displayName || cleanUsername || providerLabel,
    accessToken: formatZernioToken(account._id),
    refreshToken: formatZernioToken(account._id),
    expiresIn: 365 * 24 * 60 * 60,
    picture: account.profilePicture || '',
    username: cleanUsername,
    ...(scopes.length ? { scopes } : {}),
  };
};

export const zernioAuthenticate = async (
  providerLabel: string,
  code: string,
  providerIdentifier?: string
): Promise<AuthTokenDetails> => {
  if (code?.startsWith(ZERNIO_ERROR_PREFIX)) {
    const reason =
      code.slice(ZERNIO_ERROR_PREFIX.length) ||
      `${providerLabel} connection failed`;
    throw new NotEnoughScopes(`${providerLabel} connection failed: ${reason}`);
  }

  const accountId = extractZernioAccountId(code);
  const account = await zernioClient.getAccount(accountId);
  if (!account || account.isActive === false) {
    throw new NotEnoughScopes(`Connected ${providerLabel} account is not active`);
  }

  return toAuthDetails(providerLabel, account, providerIdentifier);
};

export const zernioRefreshToken = async (
  providerIdentifier: string,
  providerLabel: string,
  refreshToken: string
): Promise<AuthTokenDetails> => {
  const accountId = extractZernioAccountId(refreshToken);
  const account = await zernioClient.getAccount(accountId);
  if (!account || account.isActive === false || account.needsReconnection) {
    throw new Disconnect(
      providerIdentifier,
      JSON.stringify(account || {}),
      Buffer.from('{}'),
      `${providerLabel} account needs reconnection`
    );
  }

  return toAuthDetails(providerLabel, account, providerIdentifier);
};

export const zernioGrantedScopes = async (
  token: string,
  providerIdentifier: string
): Promise<string[]> => {
  try {
    const account = await zernioClient.getAccount(extractZernioAccountId(token));
    return extractZernioScopes(account, providerIdentifier);
  } catch (err) {
    return [];
  }
};

export const zernioPublishPost = async (opts: {
  providerIdentifier: string;
  zernioPlatform: string;
  accessToken: string;
  postId: string;
  content: string;
  mediaItems?: ZernioMediaItem[];
  tags?: string[];
  platformSpecificData?: Record<string, any>;
  fallbackUrl: string;
}): Promise<PostResponse[]> => {
  const accountId = extractZernioAccountId(opts.accessToken);
  const { status, data, rawBody } = await zernioClient.createPost(
    {
      content: opts.content,
      ...(opts.mediaItems?.length ? { mediaItems: opts.mediaItems } : {}),
      ...(opts.tags?.length ? { tags: opts.tags } : {}),
      platforms: [
        {
          platform: opts.zernioPlatform,
          accountId,
          ...(opts.platformSpecificData &&
          Object.keys(opts.platformSpecificData).length
            ? { platformSpecificData: opts.platformSpecificData }
            : {}),
        },
      ],
      publishNow: true,
    },
    `postla-${opts.postId}`
  );

  if (
    (status === 403 && data?.code === 'ACCOUNT_DISCONNECTED') ||
    (status === 404 && data?.code === 'account_not_found')
  ) {
    throw new Disconnect(
      opts.providerIdentifier,
      rawBody,
      Buffer.from('{}'),
      data?.error ||
        `${opts.providerIdentifier} account disconnected, please reconnect`
    );
  }

  if (status >= 400) {
    throw new BadBody(
      opts.providerIdentifier,
      rawBody,
      Buffer.from('{}'),
      data?.error ||
        data?.message ||
        `Zernio ${opts.zernioPlatform} publish failed (HTTP ${status})`
    );
  }

  const pRes =
    data?.post?.platforms?.find((p) => p.platform === opts.zernioPlatform) ||
    data?.post?.platforms?.[0];

  if (pRes?.status === 'published' || data?.post?.status === 'published') {
    return [
      {
        id: opts.postId,
        postId: pRes?.platformPostId || data?.post?._id || '',
        releaseURL: pRes?.platformPostUrl || opts.fallbackUrl,
        status: 'published',
      },
    ];
  }

  if (
    data?.post?._id &&
    (pRes?.status === 'pending' ||
      data?.post?.status === 'scheduled' ||
      data?.post?.status === 'publishing')
  ) {
    return [
      {
        id: opts.postId,
        postId: '',
        releaseURL: '',
        status: 'pending',
        pendingData: {
          zernio: true,
          zernioPlatform: opts.zernioPlatform,
          zernioPostId: data.post._id,
          accountId,
        },
      },
    ];
  }

  throw new BadBody(
    opts.providerIdentifier,
    rawBody,
    Buffer.from('{}'),
    pRes?.errorMessage ||
      data?.error ||
      data?.message ||
      `${opts.providerIdentifier} publish failed`
  );
};

export const zernioCheckPostStatus = async (opts: {
  providerIdentifier: string;
  zernioPlatform: string;
  pendingData: any;
  fallbackUrl: string;
}): Promise<PendingCheckResponse> => {
  const { status, data, rawBody } = await zernioClient.getPost(
    opts.pendingData.zernioPostId
  );
  if (status >= 400) {
    throw new BadBody(
      opts.providerIdentifier,
      rawBody,
      Buffer.from('{}'),
      data?.error ||
        data?.message ||
        `Failed to check Zernio ${opts.zernioPlatform} post status`
    );
  }

  const pRes =
    data?.post?.platforms?.find((p) => p.platform === opts.zernioPlatform) ||
    data?.post?.platforms?.[0];

  if (pRes?.status === 'published' || data?.post?.status === 'published') {
    return {
      status: 'completed',
      postId: pRes?.platformPostId || opts.pendingData.zernioPostId,
      releaseURL: pRes?.platformPostUrl || opts.fallbackUrl,
    };
  }

  if (pRes?.status === 'failed' || data?.post?.status === 'failed') {
    throw new BadBody(
      opts.providerIdentifier,
      rawBody,
      Buffer.from('{}'),
      pRes?.errorMessage ||
        data?.error ||
        data?.message ||
        `${opts.providerIdentifier} publishing failed`
    );
  }

  return { status: 'pending', pendingData: opts.pendingData };
};

export const zernioPollUntilPublished = async (opts: {
  providerIdentifier: string;
  zernioPlatform: string;
  initialResponse: PostResponse;
  fallbackUrl: string;
  progress?: (response: PostResponse) => Promise<unknown> | unknown;
}): Promise<PostResponse[]> => {
  if (opts.initialResponse.status === 'published') {
    await opts.progress?.(opts.initialResponse);
    return [opts.initialResponse];
  }

  if (
    opts.initialResponse.status === 'pending' &&
    opts.initialResponse.pendingData
  ) {
    let pendingData = opts.initialResponse.pendingData;
    for (let i = 0; i < 12; i++) {
      await timer(5000);
      const check = await zernioCheckPostStatus({
        providerIdentifier: opts.providerIdentifier,
        zernioPlatform: opts.zernioPlatform,
        pendingData,
        fallbackUrl: opts.fallbackUrl,
      });
      if (check.status === 'completed') {
        const published: PostResponse = {
          id: opts.initialResponse.id,
          postId: check.postId,
          releaseURL: check.releaseURL,
          status: 'published',
        };
        await opts.progress?.(published);
        return [published];
      }
      pendingData = check.pendingData;
    }
    throw new BadBody(
      opts.providerIdentifier,
      '{}',
      Buffer.from('{}'),
      `${opts.providerIdentifier} post is still processing via Zernio`
    );
  }

  return [opts.initialResponse];
};

export const zernioCreateComment = async (opts: {
  providerIdentifier: string;
  accessToken: string;
  postId: string;
  commentPostId: string;
  message: string;
  fallbackUrl: string;
}): Promise<PostResponse[]> => {
  const accountId = extractZernioAccountId(opts.accessToken);
  try {
    const { commentId } = await zernioClient.createComment(
      opts.postId,
      accountId,
      opts.message,
      `postla-comment-${opts.commentPostId}`
    );
    return [
      {
        id: opts.commentPostId,
        postId: commentId || '',
        releaseURL: opts.fallbackUrl,
        status: 'published',
      },
    ];
  } catch (err) {
    if (
      err instanceof ZernioApiError &&
      err.status === 403 &&
      err.code === 'ACCOUNT_DISCONNECTED'
    ) {
      throw new Disconnect(
        opts.providerIdentifier,
        err.rawBody,
        Buffer.from('{}'),
        err.message
      );
    }
    throw new BadBody(
      opts.providerIdentifier,
      err instanceof ZernioApiError ? err.rawBody : '{}',
      Buffer.from('{}'),
      err instanceof Error ? err.message : `${opts.providerIdentifier} comment failed`
    );
  }
};

export const zernioAnalytics = async (
  accessToken: string,
  date: number,
  offset = 0
): Promise<AnalyticsData[]> => {
  const accountId = extractZernioAccountId(accessToken);
  const end = dayjs().subtract(offset ? offset + 1 : 0, 'day');
  const toDate = end.format('YYYY-MM-DD');
  const totalDays = Math.max(1, Number(date) || 7);
  const fromDate = end.subtract(totalDays - 1, 'day').format('YYYY-MM-DD');

  try {
    const [metricsRes, account] = await Promise.all([
      zernioClient.getAccountMetrics(accountId, fromDate, toDate),
      zernioClient.getAccount(accountId).catch(() => null),
    ]);

    const rows = metricsRes.data || [];
    const byDate = new Map(rows.map((r) => [r.date, r]));

    const allDates: string[] = [];
    for (let i = totalDays - 1; i >= 0; i--) {
      allDates.push(end.subtract(i, 'day').format('YYYY-MM-DD'));
    }

    const result: AnalyticsData[] = [];

    const addDailySumMetric = (
      label: string,
      key: string,
      alwaysIncludeIfRows = false
    ) => {
      const hasNumericValue = rows.some(
        (r) => typeof r.metrics?.[key] === 'number'
      );
      if (!hasNumericValue && !(alwaysIncludeIfRows && rows.length > 0)) {
        return;
      }

      result.push({
        label,
        percentageChange: 0,
        aggregation: 'sum',
        data: allDates.map((d) => ({
          total: String(Number(byDate.get(d)?.metrics?.[key] ?? 0)),
          date: d,
        })),
      });
    };

    addDailySumMetric('Views', 'views', true);
    addDailySumMetric('Reach', 'reach', true);
    addDailySumMetric('Impressions', 'impressions', false);
    addDailySumMetric('Likes', 'likes', true);

    const followerPoints = rows
      .filter((r) => typeof r.metrics?.followers === 'number')
      .map((r) => ({
        total: String(r.metrics!.followers),
        date: r.date,
      }));
    const latestFollowerCount =
      typeof account?.followersCount === 'number'
        ? account.followersCount
        : typeof account?.metadata?.profileData?.followersCount === 'number'
        ? account.metadata.profileData.followersCount
        : undefined;
    if (
      latestFollowerCount !== undefined &&
      !followerPoints.some((p) => p.date === toDate)
    ) {
      followerPoints.push({
        total: String(latestFollowerCount),
        date: toDate,
      });
    }
    if (followerPoints.length > 0) {
      result.push({
        label: 'Followers',
        percentageChange: 0,
        aggregation: 'latest',
        data: followerPoints,
      });
    }

    addDailySumMetric('Comments', 'comments', true);
    addDailySumMetric('Shares', 'shares', true);
    addDailySumMetric('Saves', 'saves', false);
    addDailySumMetric('Clicks', 'clicks', false);

    const engagementRatePoints = rows
      .filter((r) => typeof r.metrics?.engagementRate === 'number')
      .map((r) => ({
        total: String(r.metrics!.engagementRate),
        date: r.date,
      }));
    if (engagementRatePoints.length > 0) {
      result.push({
        label: 'Engagement Rate',
        percentageChange: 0,
        average: true,
        data: engagementRatePoints,
      });
    }

    return result;
  } catch (err) {
    if (
      err instanceof ZernioApiError &&
      ((err.status === 403 && err.code === 'ACCOUNT_DISCONNECTED') ||
        (err.status === 404 && err.code === 'account_not_found'))
    ) {
      throw new Disconnect(
        'zernio',
        err.rawBody,
        Buffer.from('{}'),
        err.message
      );
    }

    console.warn(
      '[zernio] failed to load account analytics:',
      (err as Error)?.message
    );
    return [];
  }
};

export const zernioPostAnalytics = async (
  accessToken: string,
  postId: string
): Promise<AnalyticsData[]> => {
  if (!postId) {
    return [];
  }

  const accountId = extractZernioAccountId(accessToken);
  const today = dayjs().format('YYYY-MM-DD');

  try {
    const res = await zernioClient.getPostAnalytics(postId);
    const record = res.post || res.posts?.[0];
    if (!record) {
      return [];
    }

    const platformMatch = record.platforms?.find(
      (p) => p.accountId === accountId
    );
    if (record.platforms?.length && !platformMatch) {
      return [];
    }

    const stats = platformMatch?.analytics || record.analytics;
    if (!stats || typeof stats !== 'object') {
      return [];
    }

    const metricMap: Array<{
      key: string;
      label: string;
      average?: boolean;
      transform?: (v: number) => number;
      skipZero?: boolean;
    }> = [
      { key: 'views', label: 'Views' },
      { key: 'reach', label: 'Reach' },
      { key: 'impressions', label: 'Impressions' },
      { key: 'likes', label: 'Likes' },
      { key: 'comments', label: 'Comments' },
      { key: 'shares', label: 'Shares' },
      { key: 'saves', label: 'Saves' },
      { key: 'clicks', label: 'Clicks' },
      { key: 'reposts', label: 'Reposts' },
      { key: 'follows', label: 'Follows' },
      {
        key: 'igReelsAvgWatchTime',
        label: 'Average Seconds Watched',
        transform: (v) => Math.round(v / 1000),
        skipZero: true,
      },
      {
        key: 'igReelsVideoViewTotalTime',
        label: 'Minutes Watched',
        transform: (v) => Math.round(v / 60000),
        skipZero: true,
      },
      {
        key: 'reelsSkipRate',
        label: 'Skip Rate',
        average: true,
        skipZero: true,
      },
    ];

    const result: AnalyticsData[] = [];
    for (const def of metricMap) {
      const raw = stats[def.key];
      if (typeof raw !== 'number' || !Number.isFinite(raw)) {
        continue;
      }
      if (def.skipZero && raw <= 0) {
        continue;
      }
      const value = def.transform ? def.transform(raw) : raw;
      result.push({
        label: def.label,
        percentageChange: 0,
        ...(def.average ? { average: true } : {}),
        data: [{ total: String(value), date: today }],
      });
    }

    return result;
  } catch (err) {
    console.warn(
      '[zernio] failed to load post analytics:',
      (err as Error)?.message
    );
    return [];
  }
};

export const getZernioWebhookSecret = (): string | undefined =>
  (
    process.env.ZERNIO_WEBHOOK_SECRET ||
    process.env.AUTOMATIONS_VERIFY_TOKEN ||
    ''
  ).trim() || undefined;

export const getZernioWebhookUrl = (): string | undefined => {
  const base = (
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    (process.env.MAIN_URL
      ? `${process.env.MAIN_URL.replace(/\/$/, '')}/api`
      : '')
  ).replace(/\/$/, '');
  return base.startsWith('https://')
    ? `${base}/public/automations/zernio`
    : undefined;
};

export const verifyZernioWebhookSignature = (
  rawBody?: Buffer,
  signatureHeader?: string | string[],
  secret = getZernioWebhookSecret()
): boolean => {
  if (!secret) {
    return true;
  }

  const header = Array.isArray(signatureHeader)
    ? signatureHeader[0]
    : signatureHeader;
  if (!rawBody || !header) {
    return false;
  }

  const normalized = header.replace(/^sha256=/i, '').trim();
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');

  const sigBuf = Buffer.from(normalized, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  return sigBuf.length === expBuf.length && timingSafeEqual(sigBuf, expBuf);
};

export const zernioEnsureAutomationWebhook = async (): Promise<void> => {
  if (!isZernioConfigured()) {
    return;
  }

  const webhookUrl = getZernioWebhookUrl();
  if (!webhookUrl) {
    return;
  }

  const lockSet = await ioRedis
    .set('zernio:webhook_ensured', '1', 'EX', 43200, 'NX')
    .catch(() => 'OK');
  if (!lockSet) {
    return;
  }

  try {
    const existing = await zernioClient.listWebhooks();
    const requiredEvents = ['comment.received', 'message.received'];
    const hasMatch = existing.some(
      (w) =>
        w.url === webhookUrl &&
        w.isActive !== false &&
        requiredEvents.every((ev) => w.events?.includes(ev))
    );

    if (!hasMatch) {
      const secret = getZernioWebhookSecret();
      await zernioClient.createWebhook({
        name: 'Postla Automations',
        url: webhookUrl,
        ...(secret ? { secret } : {}),
        events: requiredEvents,
        isActive: true,
      });
    }
  } catch (err) {
    await ioRedis.del('zernio:webhook_ensured').catch(() => {});
    throw err;
  }
};

export const zernioCommentExists = async (
  token: string,
  comment: AutomationComment
): Promise<boolean> => {
  try {
    const accountId = extractZernioAccountId(token);
    const { status, data } = await zernioClient.getPostComments(
      comment.postId,
      accountId
    );
    if (
      status === 200 &&
      Array.isArray(data?.comments) &&
      !data?.pagination?.hasMore &&
      data.comments.length > 0
    ) {
      return data.comments.some(
        (c) => String(c.id || c.commentId) === String(comment.id)
      );
    }
    return true;
  } catch (err) {
    return true;
  }
};

export const zernioAutomationReply = async (
  token: string,
  comment: AutomationComment,
  message: string
): Promise<{ id: string }> => {
  return zernioClient.replyToComment(
    comment.postId,
    comment.id,
    extractZernioAccountId(token),
    message,
    `postla-auto-reply-${comment.id}`
  );
};

export const zernioAutomationDm = async (
  token: string,
  comment: AutomationComment,
  message: string
): Promise<{ id: string; recipientId?: string }> => {
  return zernioClient.sendPrivateReply(
    comment.postId,
    comment.id,
    extractZernioAccountId(token),
    message,
    `postla-auto-dm-${comment.id}`
  );
};
