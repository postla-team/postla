import * as SecureStore from 'expo-secure-store';
import {
  AgentMessage,
  AgentThread,
  AiProviderStatus,
  AnalyticsMetric,
  CalendarPost,
  ChannelPostAnalytics,
  CreateCustomSpecialDayPayload,
  CreatePostPayload,
  CustomSpecialDay,
  EditorPostGroup,
  EmailNotificationSettings,
  IntegrationChannel,
  MediaItem,
  NotificationItem,
  PostlaOrg,
  PostlaUser,
} from './types';

export const STORAGE_KEYS = {
  AUTH_TOKEN: 'postla_auth_token',
  ORG_ID: 'postla_org_id',
  API_URL: 'postla_api_url',
} as const;

export const DEFAULT_API_URL = 'https://usepostla.com/api';

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export function normalizeApiUrl(raw: string): string {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) {
    return DEFAULT_API_URL;
  }
  return trimmed;
}

export function getWebOriginFromApiUrl(apiUrl: string): string {
  const normalized = normalizeApiUrl(apiUrl);
  return normalized.endsWith('/api')
    ? normalized.slice(0, -4)
    : normalized;
}

export function resolveMediaUrl(path: string | null | undefined, apiUrl: string): string {
  if (!path) {
    return '';
  }
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  const origin = getWebOriginFromApiUrl(apiUrl);
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return cleanPath.startsWith('/uploads')
    ? `${origin}${cleanPath}`
    : `${origin}/uploads${cleanPath}`;
}

async function getStoredCredentials() {
  const [token, orgId, apiUrl] = await Promise.all([
    SecureStore.getItemAsync(STORAGE_KEYS.AUTH_TOKEN).catch(() => null),
    SecureStore.getItemAsync(STORAGE_KEYS.ORG_ID).catch(() => null),
    SecureStore.getItemAsync(STORAGE_KEYS.API_URL).catch(() => null),
  ]);

  return {
    token,
    orgId,
    apiUrl: normalizeApiUrl(apiUrl || DEFAULT_API_URL),
  };
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { baseUrlOverride?: string; skipAuthCheck?: boolean } = {}
): Promise<T> {
  const { baseUrlOverride, skipAuthCheck, headers: customHeaders, ...rest } = options;
  const { token, orgId, apiUrl } = await getStoredCredentials();
  const baseUrl = normalizeApiUrl(baseUrlOverride || apiUrl);
  const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;

  const isFormData = typeof FormData !== 'undefined' && rest.body instanceof FormData;

  const headers: Record<string, string> = {
    'x-postla-client': 'mobile',
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { auth: token } : {}),
    ...(orgId ? { showorg: orgId } : {}),
    ...((customHeaders as Record<string, string>) || {}),
  };

  const response = await fetch(url, {
    ...rest,
    headers,
  });

  if (!skipAuthCheck && (response.status === 401 || response.status === 403)) {
    unauthorizedHandler?.();
  }

  const rawText = await response.text();
  let parsed: any = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = rawText;
    }
  }

  if (!response.ok) {
    const message =
      (parsed && typeof parsed === 'object' && (parsed.message || parsed.error)) ||
      (typeof parsed === 'string' && parsed) ||
      `HTTP ${response.status}`;
    throw new ApiError(
      Array.isArray(message) ? message.join('\n') : String(message),
      response.status
    );
  }

  return parsed as T;
}

function extractCookieValue(setCookieHeader: string | null, name: string): string | null {
  if (!setCookieHeader) {
    return null;
  }
  const match = setCookieHeader.match(new RegExp(`(?:^|,\\s*|;\\s*)${name}=([^;]+)`));
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

function expandCalendarPost(raw: any): CalendarPost {
  const integrationRaw = raw.integration || raw.n || {};
  const rawImage = raw.image ?? raw.attachments;
  let attachments: MediaItem[] = [];

  if (typeof rawImage === 'string') {
    try {
      const parsed = JSON.parse(rawImage);
      if (Array.isArray(parsed)) {
        attachments = parsed;
      }
    } catch {
      attachments = [];
    }
  } else if (Array.isArray(rawImage)) {
    attachments = rawImage;
  }

  return {
    id: raw.id ?? raw.i ?? '',
    content: raw.content ?? raw.c ?? '',
    publishDate: raw.publishDate ?? raw.d ?? '',
    state: raw.state ?? raw.s ?? 'QUEUE',
    group: raw.group ?? raw.g ?? '',
    releaseURL: raw.releaseURL ?? raw.u ?? null,
    error: raw.error ?? null,
    integration: {
      id: integrationRaw.id ?? integrationRaw.i ?? '',
      name: integrationRaw.name ?? integrationRaw.n ?? '',
      picture: integrationRaw.picture ?? integrationRaw.p ?? undefined,
      providerIdentifier:
        integrationRaw.providerIdentifier ?? integrationRaw.pi ?? '',
    },
    attachments,
  };
}

function cleanAgentText(raw: string): string {
  if (!raw) {
    return '';
  }
  return raw
    .replace(/\[--integrations--\][\s\S]*?\[--integrations--\]/g, '')
    .replace(/\[--Media--\]/g, '')
    .trim();
}

export const postlaApi = {
  async login(email: string, password: string, baseUrlOverride?: string) {
    const baseUrl = normalizeApiUrl(baseUrlOverride || DEFAULT_API_URL);
    const response = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-postla-client': 'mobile',
      },
      body: JSON.stringify({
        email: email.trim(),
        password,
        provider: 'LOCAL',
      }),
    });

    const rawText = await response.text();
    let parsed: any = null;
    if (rawText) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = rawText;
      }
    }

    if (!response.ok) {
      const msg =
        (parsed && typeof parsed === 'object' && parsed.message) ||
        (typeof parsed === 'string' && parsed) ||
        `HTTP ${response.status}`;
      throw new ApiError(String(msg), response.status);
    }

    const setCookie = response.headers.get('set-cookie');
    const token =
      (parsed && typeof parsed === 'object' && parsed.token) ||
      response.headers.get('auth') ||
      extractCookieValue(setCookie, 'auth');

    const orgId =
      response.headers.get('showorg') || extractCookieValue(setCookie, 'showorg');

    if (!token) {
      throw new ApiError(
        'Sunucudan oturum anahtarı alınamadı (auth token missing).',
        500
      );
    }

    return { token: String(token), orgId: orgId ? String(orgId) : null };
  },

  getSelf() {
    return apiFetch<PostlaUser>('/user/self');
  },

  getOrganizations() {
    return apiFetch<PostlaOrg[]>('/user/organizations');
  },

  async getIntegrations(): Promise<IntegrationChannel[]> {
    const res = await apiFetch<{ integrations?: IntegrationChannel[] }>(
      '/integrations/list'
    );
    return res?.integrations || [];
  },

  async getPosts(startDate: string, endDate: string): Promise<CalendarPost[]> {
    const query = new URLSearchParams({
      startDate,
      endDate,
      includeAttachments: 'true',
    });
    const res = await apiFetch<any>(`/posts?${query.toString()}`);
    const list = Array.isArray(res?.posts)
      ? res.posts
      : Array.isArray(res?.p)
      ? res.p
      : [];
    return list.map(expandCalendarPost);
  },

  findSlot() {
    return apiFetch<{ date: string }>('/posts/find-slot');
  },

  createPost(payload: CreatePostPayload) {
    return apiFetch<any>('/posts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getPostGroup(group: string) {
    return apiFetch<EditorPostGroup>(`/posts/group/${encodeURIComponent(group)}`);
  },

  deletePost(group: string) {
    return apiFetch<any>(`/posts/${encodeURIComponent(group)}`, {
      method: 'DELETE',
    });
  },

  reschedulePost(id: string, date: string) {
    return apiFetch<any>(`/posts/${encodeURIComponent(id)}/date`, {
      method: 'PUT',
      body: JSON.stringify({ date, action: 'schedule' }),
    });
  },

  async getMedia(page = 1): Promise<{ pages: number; results: MediaItem[] }> {
    const res = await apiFetch<{ pages?: number; results?: MediaItem[] }>(
      `/media?page=${page}`
    );
    return {
      pages: res?.pages || 1,
      results: res?.results || [],
    };
  },

  async uploadMedia(asset: {
    uri: string;
    fileName?: string | null;
    mimeType?: string | null;
    type?: string | null;
  }): Promise<MediaItem> {
    const formData = new FormData();
    const fallbackExt = asset.type === 'video' ? 'mp4' : 'jpg';
    const name = asset.fileName || `upload-${Date.now()}.${fallbackExt}`;
    const mimeType =
      asset.mimeType || (asset.type === 'video' ? 'video/mp4' : 'image/jpeg');

    formData.append('file', {
      uri: asset.uri,
      name,
      type: mimeType,
    } as any);

    return apiFetch<MediaItem>('/media/upload-simple', {
      method: 'POST',
      body: formData,
    });
  },

  async getNotifications(): Promise<NotificationItem[]> {
    const res = await apiFetch<{
      notifications?: Array<{ id?: string; content: string; createdAt: string; link?: string | null }>;
    }>('/notifications/list');
    return (res?.notifications || []).map((n, index) => ({
      id: n.id || `${n.createdAt}-${index}`,
      content: n.content,
      createdAt: n.createdAt,
      link: n.link || null,
    }));
  },

  getNotificationCount() {
    return apiFetch<{ total?: number }>('/notifications');
  },

  getProviderConnectUrl(identifier: string, refresh?: string) {
    const query = refresh ? `?refresh=${encodeURIComponent(refresh)}` : '';
    return apiFetch<{ url?: string; err?: boolean }>(
      `/integrations/social/${encodeURIComponent(identifier)}${query}`
    );
  },

  getAiStatus() {
    return apiFetch<AiProviderStatus>('/settings/ai-provider');
  },

  async getAgentThreads(): Promise<AgentThread[]> {
    const res = await apiFetch<{ threads?: AgentThread[] }>('/copilot/list');
    return res?.threads || [];
  },

  async getAgentMessages(threadId: string): Promise<AgentMessage[]> {
    const res = await apiFetch<{ messages?: any[] }>(
      `/copilot/${encodeURIComponent(threadId)}/list`
    );
    const rawList = Array.isArray(res?.messages) ? res.messages : [];
    const mapped: AgentMessage[] = [];

    for (let i = 0; i < rawList.length; i += 1) {
      const m = rawList[i];
      if (m?.role !== 'user' && m?.role !== 'assistant') {
        continue;
      }
      const rawText =
        typeof m?.content === 'string'
          ? m.content
          : typeof m?.content?.content === 'string'
          ? m.content.content
          : Array.isArray(m?.content?.parts)
          ? m.content.parts
              .filter((part: any) => part?.type === 'text')
              .map((part: any) => part?.text || '')
              .join('')
          : '';
      const cleaned = cleanAgentText(rawText);
      if (!cleaned) {
        continue;
      }
      mapped.push({
        id: m.id || `${threadId}-${i}`,
        role: m.role,
        content: cleaned,
        createdAt: m.createdAt,
      });
    }

    return mapped;
  },

  sendAgentMessage(
    payload: {
      message: string;
      threadId?: string;
      integrations?: Array<{ id: string; name: string; identifier: string }>;
      timezone?: string;
    },
    signal?: AbortSignal
  ) {
    return apiFetch<{ threadId: string; reply: string; toolsUsed?: string[] }>(
      '/copilot/mobile-chat',
      {
        method: 'POST',
        body: JSON.stringify(payload),
        signal,
      }
    );
  },

  async streamAgentMessage(
    payload: {
      message: string;
      threadId?: string;
      integrations?: Array<{ id: string; name: string; identifier: string }>;
      timezone?: string;
    },
    callbacks: {
      onMeta?: (threadId: string) => void;
      onDelta?: (delta: string) => void;
      onTool?: (toolName: string) => void;
      onDone?: (result: { threadId?: string; toolsUsed: string[] }) => void;
    },
    signal?: AbortSignal
  ): Promise<{ threadId?: string; toolsUsed: string[] }> {
    const makeAbortError = () => {
      const err = new Error('Aborted');
      err.name = 'AbortError';
      return err;
    };

    if (signal?.aborted) {
      throw makeAbortError();
    }

    const { token, orgId, apiUrl } = await getStoredCredentials();
    const baseUrl = normalizeApiUrl(apiUrl);
    const url = `${baseUrl}/copilot/mobile-chat/stream`;

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      let lastIndex = 0;
      let sseBuffer = '';
      let settled = false;
      let resolvedThreadId = payload.threadId;
      const toolsUsed = new Set<string>();
      let receivedDone = false;
      let streamError: Error | null = null;

      const cleanup = () => {
        signal?.removeEventListener('abort', handleAbort);
      };

      const finishResolve = (val: { threadId?: string; toolsUsed: string[] }) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(val);
      };

      const finishReject = (err: Error) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(err);
      };

      const parseFrame = (rawFrame: string) => {
        const lines = rawFrame.split(/\r?\n/);
        let eventName = 'message';
        const dataLines: string[] = [];

        for (const line of lines) {
          if (!line || line.startsWith(':')) continue;
          if (line.startsWith('event:')) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataLines.push(line.slice(5).trimStart());
          }
        }

        if (!dataLines.length) return;
        const dataStr = dataLines.join('\n');
        let parsed: any = null;
        try {
          parsed = JSON.parse(dataStr);
        } catch {
          parsed = { text: dataStr };
        }

        if (eventName === 'meta') {
          if (typeof parsed?.threadId === 'string' && parsed.threadId) {
            resolvedThreadId = parsed.threadId;
            callbacks.onMeta?.(parsed.threadId);
          }
        } else if (eventName === 'delta') {
          if (typeof parsed?.text === 'string' && parsed.text.length > 0) {
            callbacks.onDelta?.(parsed.text);
          }
        } else if (eventName === 'tool') {
          if (typeof parsed?.name === 'string' && parsed.name) {
            toolsUsed.add(parsed.name);
            callbacks.onTool?.(parsed.name);
          }
        } else if (eventName === 'done') {
          receivedDone = true;
          if (typeof parsed?.threadId === 'string' && parsed.threadId) {
            resolvedThreadId = parsed.threadId;
          }
          if (Array.isArray(parsed?.toolsUsed)) {
            for (const tName of parsed.toolsUsed) {
              if (typeof tName === 'string' && tName) {
                toolsUsed.add(tName);
              }
            }
          }
          callbacks.onDone?.({
            threadId: resolvedThreadId,
            toolsUsed: Array.from(toolsUsed),
          });
        } else if (eventName === 'error') {
          streamError = new Error(
            parsed?.message || 'AI agent failed during streaming.'
          );
        }
      };

      const consumeChunk = (flush = false) => {
        const text = xhr.responseText || '';
        if (text.length > lastIndex) {
          sseBuffer += text.slice(lastIndex);
          lastIndex = text.length;
        }
        const frames = sseBuffer.split(/\r?\n\r?\n/);
        sseBuffer = frames.pop() || '';
        for (const frame of frames) {
          if (frame.trim()) {
            parseFrame(frame);
          }
        }
        if (flush && sseBuffer.trim()) {
          parseFrame(sseBuffer);
          sseBuffer = '';
        }
      };

      const handleAbort = () => {
        try {
          xhr.abort();
        } catch {
          // ignore abort error
        }
        finishReject(makeAbortError());
      };

      signal?.addEventListener('abort', handleAbort);

      xhr.open('POST', url, true);
      xhr.setRequestHeader('x-postla-client', 'mobile');
      xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.setRequestHeader('Accept', 'text/event-stream');
      if (token) xhr.setRequestHeader('auth', token);
      if (orgId) xhr.setRequestHeader('showorg', orgId);

      xhr.onprogress = () => {
        if (xhr.status >= 400 || settled) return;
        consumeChunk(false);
      };

      xhr.onload = async () => {
        if (settled) return;
        if (xhr.status === 401 || xhr.status === 403) {
          unauthorizedHandler?.();
          finishReject(new ApiError(`HTTP ${xhr.status}`, xhr.status));
          return;
        }

        if (xhr.status === 404 || xhr.status === 405) {
          try {
            const fallback = await postlaApi.sendAgentMessage(payload, signal);
            if (fallback.threadId) {
              callbacks.onMeta?.(fallback.threadId);
            }
            if (Array.isArray(fallback.toolsUsed)) {
              for (const toolName of fallback.toolsUsed) {
                callbacks.onTool?.(toolName);
              }
            }
            if (fallback.reply) {
              callbacks.onDelta?.(fallback.reply);
            }
            const finalTools = Array.isArray(fallback.toolsUsed)
              ? fallback.toolsUsed
              : [];
            callbacks.onDone?.({
              threadId: fallback.threadId,
              toolsUsed: finalTools,
            });
            finishResolve({
              threadId: fallback.threadId,
              toolsUsed: finalTools,
            });
          } catch (err: any) {
            finishReject(err instanceof Error ? err : new Error(String(err)));
          }
          return;
        }

        if (xhr.status >= 400) {
          let errMessage = `HTTP ${xhr.status}`;
          try {
            const parsedErr = JSON.parse(xhr.responseText || '{}');
            errMessage =
              parsedErr?.message || parsedErr?.error || errMessage;
          } catch {
            if (xhr.responseText) {
              errMessage = xhr.responseText;
            }
          }
          finishReject(new ApiError(String(errMessage), xhr.status));
          return;
        }

        consumeChunk(true);
        if (streamError) {
          finishReject(streamError);
          return;
        }
        const finalResult = {
          threadId: resolvedThreadId,
          toolsUsed: Array.from(toolsUsed),
        };
        if (!receivedDone) {
          callbacks.onDone?.(finalResult);
        }
        finishResolve(finalResult);
      };

      xhr.onerror = () => {
        finishReject(new Error('Network error while streaming AI response.'));
      };

      xhr.onabort = () => {
        finishReject(makeAbortError());
      };

      xhr.send(JSON.stringify(payload));
    });
  },

  getChannelAnalytics(integrationId: string, days: number) {
    return apiFetch<AnalyticsMetric[]>(
      `/analytics/${encodeURIComponent(integrationId)}?date=${days}`
    );
  },

  getChannelPostsAnalytics(integrationId: string, days: number) {
    return apiFetch<ChannelPostAnalytics[]>(
      `/analytics/${encodeURIComponent(integrationId)}/posts?date=${days}`
    );
  },

  async getSpecialDayCountries(): Promise<string[]> {
    const res = await apiFetch<{ specialDayCountries?: string[] } | null>(
      '/settings/special-days'
    );
    return Array.isArray(res?.specialDayCountries)
      ? res.specialDayCountries
      : [];
  },

  // admin only on the server: a member gets 403, which must show as a failed
  // update instead of signing the user out
  updateSpecialDayCountries(specialDayCountries: string[]) {
    return apiFetch<{ specialDayCountries: string[] }>('/settings/special-days', {
      method: 'POST',
      body: JSON.stringify({ specialDayCountries }),
      skipAuthCheck: true,
    });
  },

  async getCustomSpecialDays(): Promise<CustomSpecialDay[]> {
    const res = await apiFetch<CustomSpecialDay[]>('/custom-special-days');
    return Array.isArray(res) ? res : [];
  },

  createCustomSpecialDay(payload: CreateCustomSpecialDayPayload) {
    return apiFetch<CustomSpecialDay>('/custom-special-days', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteCustomSpecialDay(id: string) {
    return apiFetch<{ id: string }>(
      `/custom-special-days/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },

  async getEmailNotifications(): Promise<EmailNotificationSettings> {
    const res = await apiFetch<Partial<EmailNotificationSettings> | null>(
      '/user/email-notifications'
    );
    return {
      sendSuccessEmails: res?.sendSuccessEmails ?? true,
      sendFailureEmails: res?.sendFailureEmails ?? true,
      sendStreakEmails: res?.sendStreakEmails ?? true,
      sendSpecialDayEmails: res?.sendSpecialDayEmails ?? true,
    };
  },

  updateEmailNotifications(settings: EmailNotificationSettings) {
    return apiFetch<unknown>('/user/email-notifications', {
      method: 'POST',
      body: JSON.stringify(settings),
    });
  },

  sendSupportMessage(subject: string, message: string) {
    return apiFetch<{ sent: boolean }>('/user/support', {
      method: 'POST',
      body: JSON.stringify({ subject, message }),
    });
  },
};
