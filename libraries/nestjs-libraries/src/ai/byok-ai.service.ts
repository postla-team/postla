import { HttpException, Injectable, Logger } from '@nestjs/common';
import OpenAI from 'openai';
import { createOpenAI, OpenAIProvider } from '@ai-sdk/openai';
import dayjs from 'dayjs';
import { PrismaRepository } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { AuthService } from '@gitroom/helpers/auth/auth.service';
import { ioRedis } from '@gitroom/nestjs-libraries/redis/redis.service';
import { getTierPricing } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/pricing';
import { getSsrfSafeFetch } from '@gitroom/nestjs-libraries/dtos/webhooks/ssrf.safe.dispatcher';
import { isSafePublicHttpsUrl } from '@gitroom/nestjs-libraries/dtos/webhooks/webhook.url.validator';
import {
  BYOK_AI_PROVIDER_MAP,
  ByokAiProviderId,
  ByokRemoteModel,
} from '@gitroom/nestjs-libraries/ai/ai-providers.config';

export const BYOK_AI_INTERNAL_ID = 'byok-ai';
export const BYOK_AI_IDENTIFIER = 'byok-ai';
export const SERVER_AI_CONFIG_KEY = 'server_ai_config';

const SERVER_AI_COOLDOWN_MS = 60_000;
const providerCooldowns = new Map<string, number>();
const serverAiLogger = new Logger('ServerAI');

export interface ResolvedByokAiConfig {
  source: 'byok' | 'server';
  provider: ByokAiProviderId;
  apiKey: string;
  model: string;
  baseUrl: string;
  extraHeaders?: Record<string, string>;
}

export interface ServerAiQuotaInfo {
  used: number;
  limit: number;
  remaining: number;
  month: string;
  unlimited: boolean;
}

export interface ResolvedAiExecutionPlan {
  source: 'byok' | 'server';
  primary: ResolvedByokAiConfig;
  chain: ResolvedByokAiConfig[];
}

export interface ServerAiSlotConfig {
  provider: ByokAiProviderId;
  enabled: boolean;
  apiKey?: string;
  clearApiKey?: boolean;
  model: string;
  baseUrl?: string;
}

export interface ServerAiConfig {
  enabled: boolean;
  slots: ServerAiSlotConfig[];
}

export interface PublicServerAiSlot {
  provider: ByokAiProviderId;
  enabled: boolean;
  model: string;
  baseUrl: string;
  hasApiKey: boolean;
  apiKeyMasked: string | null;
  keySource: 'db' | 'env' | 'none';
  cooldownRemainingSec: number;
}

export interface PublicServerAiConfig {
  enabled: boolean;
  configured: boolean;
  slots: PublicServerAiSlot[];
  defaultBaseUrls?: Partial<Record<ByokAiProviderId, string>>;
}

export interface PublicByokAiConfig {
  configured: boolean;
  source: 'byok' | 'server' | 'none';
  provider: ByokAiProviderId | null;
  model: string | null;
  baseUrl: string | null;
  apiKeyMasked: string | null;
  fallbackCount?: number;
  quota?: ServerAiQuotaInfo;
}

export interface SaveByokAiPayload {
  provider: ByokAiProviderId;
  apiKey?: string;
  model: string;
  baseUrl?: string;
}

export interface ListByokModelsPayload {
  provider: ByokAiProviderId;
  apiKey?: string;
  baseUrl?: string;
}

export interface ListByokModelsResponse {
  ok: boolean;
  provider: ByokAiProviderId;
  models: ByokRemoteModel[];
  requiresApiKey?: boolean;
  error?: string;
  errorKey?: string;
}

interface StoredByokAiPayload {
  provider: ByokAiProviderId;
  apiKey: string;
  model: string;
  baseUrl?: string;
}

function createProviderFetch(provider: ByokAiProviderId): typeof fetch {
  const baseFetch = getSsrfSafeFetch();
  if (provider !== 'openrouter') {
    return baseFetch;
  }

  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const method = (init?.method || 'POST').toUpperCase();
    if (method === 'POST' && typeof init?.body === 'string') {
      try {
        const parsed = JSON.parse(init.body);
        if (
          parsed &&
          typeof parsed === 'object' &&
          Array.isArray(parsed.tools) &&
          parsed.tools.length > 0
        ) {
          parsed.provider = {
            ...(parsed.provider || {}),
            require_parameters: true,
          };
          return baseFetch(input, {
            ...init,
            body: JSON.stringify(parsed),
          });
        }
      } catch {
        // Ignore JSON parse issues and forward request untouched
      }
    }
    return baseFetch(input, init);
  }) as typeof fetch;
}

export function createByokOpenAIClient(creds: ResolvedByokAiConfig): OpenAI {
  return new OpenAI({
    apiKey: creds.apiKey || 'ollama',
    baseURL: creds.baseUrl,
    defaultHeaders: creds.extraHeaders,
    fetch: createProviderFetch(creds.provider),
    timeout: 45_000,
  });
}

export function createByokAiSdkModel(
  creds: ResolvedByokAiConfig
): ReturnType<OpenAIProvider['chat']> {
  return createOpenAI({
    apiKey: creds.apiKey || 'ollama',
    baseURL: creds.baseUrl,
    headers: creds.extraHeaders,
    fetch: createProviderFetch(creds.provider),
  }).chat(creds.model);
}

function slotCooldownKey(provider: string, model: string): string {
  return `${provider}::${model}`;
}

function getSlotCooldownRemainingSec(provider: string, model: string): number {
  const expiresAt = providerCooldowns.get(slotCooldownKey(provider, model));
  if (!expiresAt) {
    return 0;
  }
  const diff = expiresAt - Date.now();
  if (diff <= 0) {
    providerCooldowns.delete(slotCooldownKey(provider, model));
    return 0;
  }
  return Math.ceil(diff / 1000);
}

function markSlotCooldown(provider: string, model: string) {
  providerCooldowns.set(
    slotCooldownKey(provider, model),
    Date.now() + SERVER_AI_COOLDOWN_MS
  );
}

export function orderActiveCandidates(
  chain: ResolvedByokAiConfig[]
): ResolvedByokAiConfig[] {
  if (chain.length <= 1) {
    return chain;
  }
  const now = Date.now();
  const ready: ResolvedByokAiConfig[] = [];
  const cooling: ResolvedByokAiConfig[] = [];
  for (const item of chain) {
    const key = slotCooldownKey(item.provider, item.model);
    const expiresAt = providerCooldowns.get(key) || 0;
    if (expiresAt > now) {
      cooling.push(item);
    } else {
      if (expiresAt) {
        providerCooldowns.delete(key);
      }
      ready.push(item);
    }
  }
  return [...ready, ...cooling];
}

function isAbortError(err: any): boolean {
  if (!err) return false;
  if (err.name === 'AbortError' || err.name === 'APIUserAbortError')
    return true;
  if (err.code === 'ABORT_ERR') return true;
  if (typeof err.message === 'string' && /aborted/i.test(err.message))
    return true;
  return false;
}

export function createFallbackAiSdkModel(
  chain: ResolvedByokAiConfig[]
): ReturnType<OpenAIProvider['chat']> {
  if (chain.length <= 1) {
    return createByokAiSdkModel(chain[0]);
  }

  const runWithFallback = async <T>(
    kind: 'doGenerate' | 'doStream',
    invoke: (model: ReturnType<OpenAIProvider['chat']>) => PromiseLike<T>,
    abortSignal?: AbortSignal
  ): Promise<T> => {
    const candidates = orderActiveCandidates(chain);
    let lastError: unknown;
    for (let i = 0; i < candidates.length; i++) {
      const cand = candidates[i];
      try {
        return await invoke(createByokAiSdkModel(cand));
      } catch (err: any) {
        if (abortSignal?.aborted || isAbortError(err)) {
          throw err;
        }
        lastError = err;
        markSlotCooldown(cand.provider, cand.model);
        serverAiLogger.warn(
          `[ServerAI] ${kind} failed on ${cand.provider}/${cand.model}: ${
            err?.message || err
          }`
        );
      }
    }
    throw lastError;
  };

  return {
    specificationVersion: 'v2',
    provider: chain[0].provider,
    modelId: chain[0].model,
    supportedUrls: {},
    doGenerate: (options) =>
      runWithFallback(
        'doGenerate',
        (model) => model.doGenerate(options),
        options?.abortSignal
      ),
    doStream: (options) =>
      runWithFallback(
        'doStream',
        (model) => model.doStream(options),
        options?.abortSignal
      ),
  };
}

export function createFallbackOpenAIClient(
  chain: ResolvedByokAiConfig[]
): OpenAI {
  if (chain.length <= 1) {
    return createByokOpenAIClient(chain[0]);
  }

  const primary = orderActiveCandidates(chain)[0] || chain[0];
  const baseClient = createByokOpenAIClient(primary);

  const completionsProxy = new Proxy(baseClient.chat.completions, {
    get(target, prop, receiver) {
      if (prop === 'create') {
        return async (params: any, options?: any) => {
          const candidates = orderActiveCandidates(chain);
          let lastError: unknown;
          for (const cand of candidates) {
            try {
              const client = createByokOpenAIClient(cand);
              return await client.chat.completions.create(
                { ...params, model: cand.model },
                options
              );
            } catch (err: any) {
              if (options?.signal?.aborted || isAbortError(err)) {
                throw err;
              }
              lastError = err;
              markSlotCooldown(cand.provider, cand.model);
              serverAiLogger.warn(
                `[ServerAI] chat.completions.create failed on ${
                  cand.provider
                }/${cand.model}: ${err?.message || err}`
              );
            }
          }
          throw lastError;
        };
      }

      if (prop === 'stream') {
        return (params: any, options?: any) => {
          const cand = orderActiveCandidates(chain)[0] || chain[0];
          const client = createByokOpenAIClient(cand);
          const stream = client.chat.completions.stream(
            { ...params, model: cand.model },
            options
          );
          if (typeof (stream as any)?.on === 'function') {
            (stream as any).on('error', (err: any) => {
              if (options?.signal?.aborted || isAbortError(err)) {
                return;
              }
              markSlotCooldown(cand.provider, cand.model);
              serverAiLogger.warn(
                `[ServerAI] chat.completions.stream failed on ${
                  cand.provider
                }/${cand.model}: ${err?.message || err}`
              );
            });
          }
          return stream;
        };
      }

      return Reflect.get(target, prop, receiver);
    },
  });

  const chatProxy = new Proxy(baseClient.chat, {
    get(target, prop, receiver) {
      if (prop === 'completions') {
        return completionsProxy;
      }
      return Reflect.get(target, prop, receiver);
    },
  });

  return new Proxy(baseClient, {
    get(target, prop, receiver) {
      if (prop === 'chat') {
        return chatProxy;
      }
      return Reflect.get(target, prop, receiver);
    },
  });
}

@Injectable()
export class ByokAiService {
  private badRequest(
    message: string,
    errorKey: string,
    errorParams?: Record<string, string | number>
  ) {
    return new HttpException(
      { statusCode: 400, message, errorKey, errorParams },
      400
    );
  }

  private openRouterCatalogCache: {
    expiresAt: number;
    models: ByokRemoteModel[];
  } | null = null;

  constructor(
    private _thirdParty: PrismaRepository<'thirdParty'>,
    private _systemConfig: PrismaRepository<'systemConfig'>
  ) {}

  private maskApiKey(key?: string): string | null {
    const trimmed = key?.trim();
    if (!trimmed) {
      return null;
    }
    if (trimmed.length <= 10) {
      return '••••';
    }
    return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
  }

  private async getStoredConfig(
    orgId: string
  ): Promise<StoredByokAiPayload | null> {
    const row = await this._thirdParty.model.thirdParty.findFirst({
      where: {
        organizationId: orgId,
        internalId: BYOK_AI_INTERNAL_ID,
        deletedAt: null,
      },
    });

    if (!row?.apiKey) {
      return null;
    }

    try {
      const decrypted = AuthService.fixedDecryption(row.apiKey);
      const parsed = JSON.parse(decrypted) as Partial<StoredByokAiPayload>;
      if (
        !parsed.provider ||
        !(parsed.provider in BYOK_AI_PROVIDER_MAP) ||
        !parsed.model
      ) {
        return null;
      }
      return {
        provider: parsed.provider,
        apiKey: parsed.apiKey || '',
        model: parsed.model,
        baseUrl: parsed.baseUrl,
      };
    } catch {
      return null;
    }
  }

  private getEnvKeyForProvider(provider: ByokAiProviderId): string {
    switch (provider) {
      case 'cloudflare':
        return process.env.SERVER_CLOUDFLARE_AI_API_KEY?.trim() || '';
      case 'openrouter':
        return process.env.SERVER_OPENROUTER_API_KEY?.trim() || '';
      case 'zai':
        return process.env.SERVER_ZAI_API_KEY?.trim() || '';
      case 'nvidia':
        return process.env.SERVER_NVIDIA_API_KEY?.trim() || '';
      case 'ollama':
        return process.env.SERVER_OLLAMA_API_KEY?.trim() || '';
      case 'gemini':
        return process.env.SERVER_GEMINI_API_KEY?.trim() || '';
      case 'groq':
        return process.env.SERVER_GROQ_API_KEY?.trim() || '';
      case 'openai':
        return (
          process.env.SERVER_OPENAI_API_KEY?.trim() ||
          process.env.OPENAI_API_KEY?.trim() ||
          ''
        );
    }
  }

  private getEnvModelForProvider(provider: ByokAiProviderId): string {
    const providerConfig = BYOK_AI_PROVIDER_MAP[provider];
    switch (provider) {
      case 'cloudflare':
        return (
          process.env.SERVER_CLOUDFLARE_AI_MODEL?.trim() ||
          providerConfig.defaultModel
        );
      case 'openrouter':
        return (
          process.env.SERVER_OPENROUTER_MODEL?.trim() ||
          providerConfig.defaultModel
        );
      case 'zai':
        return (
          process.env.SERVER_ZAI_MODEL?.trim() || providerConfig.defaultModel
        );
      case 'nvidia':
        return (
          process.env.SERVER_NVIDIA_MODEL?.trim() || providerConfig.defaultModel
        );
      case 'ollama':
        return (
          process.env.SERVER_OLLAMA_MODEL?.trim() || providerConfig.defaultModel
        );
      case 'gemini':
        return (
          process.env.SERVER_GEMINI_MODEL?.trim() || providerConfig.defaultModel
        );
      case 'groq':
        return (
          process.env.SERVER_GROQ_MODEL?.trim() || providerConfig.defaultModel
        );
      case 'openai':
        return (
          process.env.SERVER_OPENAI_MODEL?.trim() ||
          process.env.OPENAI_MODEL?.trim() ||
          providerConfig.defaultModel
        );
    }
  }

  private getEnvBaseUrlForProvider(provider: ByokAiProviderId): string {
    const providerConfig = BYOK_AI_PROVIDER_MAP[provider];
    if (provider === 'cloudflare') {
      const explicit = process.env.SERVER_CLOUDFLARE_AI_BASE_URL?.trim();
      if (explicit) {
        return explicit.replace(/\/+$/, '');
      }
      const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
      if (accountId) {
        return `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1`;
      }
      return '';
    }
    if (provider === 'ollama') {
      return (
        process.env.SERVER_OLLAMA_BASE_URL?.trim() || providerConfig.baseUrl
      ).replace(/\/+$/, '');
    }
    return providerConfig.baseUrl;
  }

  private getEnvServerSlots(): ServerAiSlotConfig[] {
    const rawOrder =
      process.env.SERVER_AI_FALLBACK_ORDER ||
      'cloudflare,openrouter,zai,groq,gemini,nvidia,openai,ollama';
    const order = rawOrder
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s): s is ByokAiProviderId => s in BYOK_AI_PROVIDER_MAP);

    const uniqueOrder = Array.from(new Set(order));
    const slots: ServerAiSlotConfig[] = [];

    for (const provider of uniqueOrder) {
      const apiKey = this.getEnvKeyForProvider(provider);
      const explicitOllamaUrl = process.env.SERVER_OLLAMA_BASE_URL?.trim();
      const cloudflareUrl =
        provider === 'cloudflare'
          ? this.getEnvBaseUrlForProvider('cloudflare')
          : '';
      const isConfigured =
        provider === 'ollama'
          ? Boolean(explicitOllamaUrl || apiKey)
          : provider === 'cloudflare'
          ? Boolean(apiKey && cloudflareUrl)
          : Boolean(apiKey);
      if (!isConfigured) {
        continue;
      }

      slots.push({
        provider,
        enabled: true,
        apiKey,
        model: this.getEnvModelForProvider(provider),
        ...(provider === 'ollama'
          ? { baseUrl: this.getEnvBaseUrlForProvider('ollama') }
          : provider === 'cloudflare'
          ? { baseUrl: cloudflareUrl }
          : {}),
      });
    }

    return slots;
  }

  private async getStoredServerConfig(): Promise<ServerAiConfig | null> {
    const row = await this._systemConfig.model.systemConfig.findUnique({
      where: { key: SERVER_AI_CONFIG_KEY },
    });
    if (!row?.value) {
      return null;
    }

    try {
      const decrypted = AuthService.fixedDecryption(row.value);
      const parsed = JSON.parse(decrypted) as Partial<ServerAiConfig>;
      if (!Array.isArray(parsed?.slots)) {
        return null;
      }
      const validSlots = parsed.slots.filter((s): s is ServerAiSlotConfig =>
        Boolean(s?.provider && s.provider in BYOK_AI_PROVIDER_MAP && s.model)
      );
      return {
        enabled: parsed.enabled !== false,
        slots: validSlots,
      };
    } catch {
      return null;
    }
  }

  private async getEffectiveServerSlots(): Promise<{
    enabled: boolean;
    slots: Array<{
      slot: ServerAiSlotConfig;
      resolvedKey: string;
      keySource: 'db' | 'env' | 'none';
      baseUrl: string;
    }>;
  }> {
    const stored = await this.getStoredServerConfig();
    if (stored) {
      const slots = stored.slots.map((slot) => {
        const providerConfig = BYOK_AI_PROVIDER_MAP[slot.provider];
        const dbKey = slot.apiKey?.trim() || '';
        const envKey = slot.clearApiKey
          ? ''
          : this.getEnvKeyForProvider(slot.provider);
        const resolvedKey = dbKey || envKey;
        const keySource: 'db' | 'env' | 'none' = dbKey
          ? 'db'
          : envKey
          ? 'env'
          : 'none';
        const baseUrl = (
          providerConfig.requiresBaseUrl
            ? slot.baseUrl?.trim() ||
              this.getEnvBaseUrlForProvider(slot.provider) ||
              providerConfig.baseUrl
            : providerConfig.baseUrl
        ).replace(/\/+$/, '');
        return {
          slot,
          resolvedKey,
          keySource,
          baseUrl,
        };
      });
      return { enabled: stored.enabled, slots };
    }

    const envSlots = this.getEnvServerSlots();
    return {
      enabled: envSlots.length > 0,
      slots: envSlots.map((slot) => {
        const providerConfig = BYOK_AI_PROVIDER_MAP[slot.provider];
        const resolvedKey = slot.apiKey?.trim() || '';
        return {
          slot,
          resolvedKey,
          keySource: resolvedKey ? 'env' : 'none',
          baseUrl: (providerConfig.requiresBaseUrl
            ? slot.baseUrl?.trim() ||
              this.getEnvBaseUrlForProvider(slot.provider) ||
              providerConfig.baseUrl
            : providerConfig.baseUrl
          ).replace(/\/+$/, ''),
        };
      }),
    };
  }

  private toActiveResolvedServerChain(
    effective: Awaited<ReturnType<ByokAiService['getEffectiveServerSlots']>>
  ): ResolvedByokAiConfig[] {
    if (!effective.enabled) {
      return [];
    }
    const chain: ResolvedByokAiConfig[] = [];
    for (const item of effective.slots) {
      if (!item.slot.enabled) {
        continue;
      }
      const providerConfig = BYOK_AI_PROVIDER_MAP[item.slot.provider];
      if (providerConfig.requiresApiKey && !item.resolvedKey) {
        continue;
      }
      if (!item.baseUrl || !item.slot.model?.trim()) {
        continue;
      }
      chain.push({
        source: 'server',
        provider: item.slot.provider,
        apiKey: item.resolvedKey,
        model: item.slot.model.trim(),
        baseUrl: item.baseUrl,
        extraHeaders: providerConfig.extraHeaders,
      });
    }
    return chain;
  }

  async getServerAiQuota(
    orgId: string,
    tier = 'FREE',
    isByok = false
  ): Promise<ServerAiQuotaInfo> {
    const month = dayjs().format('YYYY-MM');
    if (isByok) {
      return {
        used: 0,
        limit: 0,
        remaining: -1,
        month,
        unlimited: true,
      };
    }

    const limit = getTierPricing(tier).ai_messages_per_month;
    const key = `server_ai_usage:${orgId}:${month}`;
    const rawUsed = await ioRedis.get(key).catch(() => null);
    const used = Math.max(0, Number(rawUsed || 0) || 0);
    return {
      used,
      limit,
      remaining: Math.max(0, limit - used),
      month,
      unlimited: false,
    };
  }

  async consumeServerAiMessage(
    orgId: string,
    tier = 'FREE'
  ): Promise<ServerAiQuotaInfo> {
    const month = dayjs().format('YYYY-MM');
    const limit = getTierPricing(tier).ai_messages_per_month;
    const key = `server_ai_usage:${orgId}:${month}`;
    const used = await ioRedis.incr(key);
    if (used === 1) {
      await ioRedis.expire(key, 35 * 24 * 60 * 60);
    }

    if (used > limit) {
      await ioRedis.decr(key).catch(() => {});
      throw new HttpException(
        {
          error: 'AI_QUOTA_EXCEEDED',
          used: limit,
          limit,
          month,
          message: `You have used your monthly Köpük AI message quota (${limit}/${limit}). Upgrade your plan or connect your own API key in Settings → AI Provider to continue without limits.`,
          errorKey: 'ai_provider_error_quota_exceeded',
          errorParams: { limit },
        },
        429
      );
    }

    return {
      used,
      limit,
      remaining: Math.max(0, limit - used),
      month,
      unlimited: false,
    };
  }

  async getPublicConfig(
    orgId: string,
    tier = 'FREE'
  ): Promise<PublicByokAiConfig> {
    const stored = await this.getStoredConfig(orgId);
    if (stored) {
      return {
        configured: true,
        source: 'byok',
        provider: stored.provider,
        model: stored.model,
        baseUrl: stored.baseUrl || null,
        apiKeyMasked: this.maskApiKey(stored.apiKey),
        quota: await this.getServerAiQuota(orgId, tier, true),
      };
    }

    const effective = await this.getEffectiveServerSlots();
    const chain = this.toActiveResolvedServerChain(effective);
    if (chain.length > 0) {
      const primary = chain[0];
      return {
        configured: true,
        source: 'server',
        provider: primary.provider,
        model: primary.model,
        baseUrl: null,
        apiKeyMasked: null,
        fallbackCount: chain.length,
        quota: await this.getServerAiQuota(orgId, tier, false),
      };
    }

    return {
      configured: false,
      source: 'none',
      provider: null,
      model: null,
      baseUrl: null,
      apiKeyMasked: null,
      fallbackCount: 0,
      quota: await this.getServerAiQuota(orgId, tier, false),
    };
  }

  async getResolvedChain(
    orgId: string
  ): Promise<ResolvedAiExecutionPlan | null> {
    const stored = await this.getStoredConfig(orgId);
    if (stored) {
      const providerConfig = BYOK_AI_PROVIDER_MAP[stored.provider];
      const baseUrl = providerConfig.requiresBaseUrl
        ? stored.baseUrl || ''
        : providerConfig.baseUrl;

      if (!baseUrl) {
        return null;
      }

      const byokCreds: ResolvedByokAiConfig = {
        source: 'byok',
        provider: stored.provider,
        apiKey: stored.apiKey,
        model: stored.model,
        baseUrl,
        extraHeaders: providerConfig.extraHeaders,
      };
      return {
        source: 'byok',
        primary: byokCreds,
        chain: [byokCreds],
      };
    }

    const effective = await this.getEffectiveServerSlots();
    const chain = this.toActiveResolvedServerChain(effective);
    if (chain.length > 0) {
      return {
        source: 'server',
        primary: chain[0],
        chain,
      };
    }

    return null;
  }

  async getResolvedCredentials(
    orgId: string
  ): Promise<ResolvedByokAiConfig | null> {
    const plan = await this.getResolvedChain(orgId);
    return plan ? plan.primary : null;
  }

  async getAdminServerAiConfig(): Promise<PublicServerAiConfig> {
    const effective = await this.getEffectiveServerSlots();
    const activeChain = this.toActiveResolvedServerChain(effective);
    const defaultCloudflareUrl = this.getEnvBaseUrlForProvider('cloudflare');
    const defaultOllamaUrl = this.getEnvBaseUrlForProvider('ollama');
    return {
      enabled: effective.enabled,
      configured: activeChain.length > 0,
      slots: effective.slots.map(
        ({ slot, resolvedKey, keySource, baseUrl }) => ({
          provider: slot.provider,
          enabled: slot.enabled,
          model: slot.model,
          baseUrl,
          hasApiKey: Boolean(resolvedKey),
          apiKeyMasked: this.maskApiKey(resolvedKey),
          keySource,
          cooldownRemainingSec: getSlotCooldownRemainingSec(
            slot.provider,
            slot.model
          ),
        })
      ),
      defaultBaseUrls: {
        ...(defaultCloudflareUrl ? { cloudflare: defaultCloudflareUrl } : {}),
        ...(defaultOllamaUrl ? { ollama: defaultOllamaUrl } : {}),
      },
    };
  }

  async saveAdminServerAiConfig(
    payload: ServerAiConfig
  ): Promise<PublicServerAiConfig> {
    if (!Array.isArray(payload?.slots)) {
      throw this.badRequest(
        'A valid provider list must be sent.',
        'ai_provider_error_provider_list_required'
      );
    }

    const existing = await this.getStoredServerConfig();
    const normalizedSlots: ServerAiSlotConfig[] = [];

    for (const rawSlot of payload.slots) {
      const provider = rawSlot?.provider;
      if (!provider || !(provider in BYOK_AI_PROVIDER_MAP)) {
        throw this.badRequest(
          'Invalid AI provider.',
          'ai_provider_error_invalid_provider'
        );
      }

      const providerConfig = BYOK_AI_PROVIDER_MAP[provider];
      const model = rawSlot?.model?.trim();
      if (!model || model.length > 160) {
        throw this.badRequest(
          `Enter a valid model name for ${providerConfig.name}.`,
          'ai_provider_error_model_required_for',
          { name: providerConfig.name }
        );
      }

      let baseUrl = providerConfig.baseUrl;
      if (providerConfig.requiresBaseUrl) {
        const rawUrl = (
          rawSlot?.baseUrl?.trim() ||
          this.getEnvBaseUrlForProvider(provider) ||
          providerConfig.baseUrl
        ).replace(/\/+$/, '');
        if (!rawUrl) {
          throw this.badRequest(
            `An HTTPS endpoint URL is required for ${providerConfig.name}.`,
            'ai_provider_error_endpoint_required_for',
            { name: providerConfig.name }
          );
        }
        const isSafe = await isSafePublicHttpsUrl(rawUrl);
        if (!isSafe) {
          throw this.badRequest(
            `${providerConfig.name}: only public HTTPS URLs are supported.`,
            'ai_provider_error_public_https_only_for',
            { name: providerConfig.name }
          );
        }
        baseUrl = rawUrl;
      }

      let apiKey = rawSlot?.clearApiKey ? '' : rawSlot?.apiKey?.trim() || '';
      if (!rawSlot?.clearApiKey && !apiKey && existing?.slots) {
        const previous = existing.slots.find(
          (s) => s.provider === provider && s.apiKey
        );
        if (previous?.apiKey) {
          apiKey = previous.apiKey;
        }
      }

      normalizedSlots.push({
        provider,
        enabled: rawSlot.enabled !== false,
        model,
        ...(apiKey ? { apiKey } : {}),
        ...(rawSlot.clearApiKey ? { clearApiKey: true } : {}),
        ...(providerConfig.requiresBaseUrl ? { baseUrl } : {}),
      });
    }

    const toStore: ServerAiConfig = {
      enabled: Boolean(payload.enabled),
      slots: normalizedSlots,
    };

    const encrypted = AuthService.fixedEncryption(JSON.stringify(toStore));
    await this._systemConfig.model.systemConfig.upsert({
      where: { key: SERVER_AI_CONFIG_KEY },
      create: { key: SERVER_AI_CONFIG_KEY, value: encrypted },
      update: { value: encrypted },
    });

    providerCooldowns.clear();
    return this.getAdminServerAiConfig();
  }

  async testServerSlot(slot: Partial<ServerAiSlotConfig>): Promise<{
    ok: boolean;
    provider?: ByokAiProviderId;
    model?: string;
    latencyMs?: number;
    reply?: string;
    error?: string;
    errorKey?: string;
  }> {
    const provider = slot?.provider;
    if (!provider || !(provider in BYOK_AI_PROVIDER_MAP)) {
      return {
        ok: false,
        error: 'Invalid AI provider.',
        errorKey: 'ai_provider_error_invalid_provider',
      };
    }

    const providerConfig = BYOK_AI_PROVIDER_MAP[provider];
    const model = slot?.model?.trim() || providerConfig.defaultModel;

    let baseUrl = providerConfig.baseUrl;
    if (providerConfig.requiresBaseUrl) {
      const rawUrl = (
        slot?.baseUrl?.trim() ||
        this.getEnvBaseUrlForProvider(provider) ||
        providerConfig.baseUrl
      ).replace(/\/+$/, '');
      if (!rawUrl || !(await isSafePublicHttpsUrl(rawUrl))) {
        return {
          ok: false,
          provider,
          model,
          error: 'Enter a valid public HTTPS URL.',
          errorKey: 'ai_provider_error_valid_public_https_url',
        };
      }
      baseUrl = rawUrl;
    }

    let apiKey = slot?.clearApiKey ? '' : slot?.apiKey?.trim() || '';
    if (!slot?.clearApiKey && !apiKey) {
      const stored = await this.getStoredServerConfig();
      const prev = stored?.slots.find(
        (s) => s.provider === provider && s.apiKey
      );
      apiKey = prev?.apiKey || this.getEnvKeyForProvider(provider);
    }

    if (providerConfig.requiresApiKey && !apiKey) {
      return {
        ok: false,
        provider,
        model,
        error: 'API key is required.',
        errorKey: 'ai_provider_error_api_key_required',
      };
    }

    return this.pingProvider({
      source: 'server',
      provider,
      apiKey,
      model,
      baseUrl,
      extraHeaders: providerConfig.extraHeaders,
    });
  }

  async listServerProviderModels(
    body: ListByokModelsPayload
  ): Promise<ListByokModelsResponse> {
    const provider = body?.provider;
    if (!provider || !(provider in BYOK_AI_PROVIDER_MAP)) {
      return {
        ok: false,
        provider: 'openrouter',
        models: [],
        error: 'Invalid AI provider.',
        errorKey: 'ai_provider_error_invalid_provider',
      };
    }

    const providerConfig = BYOK_AI_PROVIDER_MAP[provider];
    const stored = await this.getStoredServerConfig();
    const prevSlot = stored?.slots.find((s) => s.provider === provider);

    let baseUrl = providerConfig.baseUrl;
    if (providerConfig.requiresBaseUrl) {
      const rawUrl = (
        body?.baseUrl?.trim() ||
        prevSlot?.baseUrl?.trim() ||
        this.getEnvBaseUrlForProvider(provider) ||
        providerConfig.baseUrl
      ).replace(/\/+$/, '');
      if (!rawUrl) {
        return {
          ok: false,
          provider,
          models: [],
          error: 'Enter the HTTPS endpoint URL first to fetch models.',
          errorKey: 'ai_provider_error_endpoint_required_for_models',
        };
      }
      if (!(await isSafePublicHttpsUrl(rawUrl))) {
        return {
          ok: false,
          provider,
          models: [],
          error:
            'Only public HTTPS URLs are supported (localhost/private IPs cannot be used).',
          errorKey: 'ai_provider_error_public_https_only',
        };
      }
      baseUrl = rawUrl;
    }

    const apiKey =
      body?.apiKey?.trim() ||
      prevSlot?.apiKey ||
      this.getEnvKeyForProvider(provider);

    return this.fetchProviderModels(provider, apiKey, baseUrl);
  }

  private async validateAndNormalizeInput(
    orgId: string,
    body: SaveByokAiPayload
  ): Promise<ResolvedByokAiConfig> {
    const provider = body?.provider;
    if (!provider || !(provider in BYOK_AI_PROVIDER_MAP)) {
      throw this.badRequest(
        'Invalid AI provider.',
        'ai_provider_error_invalid_provider'
      );
    }

    const providerConfig = BYOK_AI_PROVIDER_MAP[provider];
    const model = body?.model?.trim();
    if (!model || model.length > 120) {
      throw this.badRequest(
        'Enter a valid model name.',
        'ai_provider_error_model_required'
      );
    }

    let baseUrl = providerConfig.baseUrl;
    if (providerConfig.requiresBaseUrl) {
      const rawUrl = body?.baseUrl?.trim();
      if (!rawUrl) {
        throw this.badRequest(
          'Server URL is required.',
          'ai_provider_error_server_url_required'
        );
      }
      const normalizedUrl = rawUrl.replace(/\/+$/, '');
      const isSafe = await isSafePublicHttpsUrl(normalizedUrl);
      if (!isSafe) {
        throw this.badRequest(
          'Only public HTTPS URLs are supported (localhost/private IPs cannot be used).',
          'ai_provider_error_public_https_only'
        );
      }
      baseUrl = normalizedUrl;
    }

    let apiKey = body?.apiKey?.trim() || '';
    if (!apiKey) {
      const existing = await this.getStoredConfig(orgId);
      if (existing && existing.provider === provider && existing.apiKey) {
        apiKey = existing.apiKey;
      }
    }

    if (providerConfig.requiresApiKey && !apiKey) {
      throw this.badRequest(
        'API key is required.',
        'ai_provider_error_api_key_required'
      );
    }

    return {
      source: 'byok',
      provider,
      apiKey,
      model,
      baseUrl,
      extraHeaders: providerConfig.extraHeaders,
    };
  }

  async saveConfig(
    orgId: string,
    body: SaveByokAiPayload
  ): Promise<PublicByokAiConfig> {
    const resolved = await this.validateAndNormalizeInput(orgId, body);
    const providerConfig = BYOK_AI_PROVIDER_MAP[resolved.provider];
    const payloadToEncrypt: StoredByokAiPayload = {
      provider: resolved.provider,
      apiKey: resolved.apiKey,
      model: resolved.model,
      ...(providerConfig.requiresBaseUrl ? { baseUrl: resolved.baseUrl } : {}),
    };
    const encrypted = AuthService.fixedEncryption(
      JSON.stringify(payloadToEncrypt)
    );

    await this._thirdParty.model.thirdParty.upsert({
      where: {
        organizationId_internalId: {
          organizationId: orgId,
          internalId: BYOK_AI_INTERNAL_ID,
        },
      },
      create: {
        organizationId: orgId,
        identifier: BYOK_AI_IDENTIFIER,
        name: resolved.provider,
        internalId: BYOK_AI_INTERNAL_ID,
        apiKey: encrypted,
        deletedAt: null,
      },
      update: {
        identifier: BYOK_AI_IDENTIFIER,
        name: resolved.provider,
        apiKey: encrypted,
        deletedAt: null,
      },
    });

    return this.getPublicConfig(orgId);
  }

  async deleteConfig(orgId: string): Promise<PublicByokAiConfig> {
    await this._thirdParty.model.thirdParty.updateMany({
      where: {
        organizationId: orgId,
        internalId: BYOK_AI_INTERNAL_ID,
      },
      data: {
        deletedAt: new Date(),
      },
    });

    return this.getPublicConfig(orgId);
  }

  private async pingProvider(creds: ResolvedByokAiConfig): Promise<{
    ok: boolean;
    provider?: ByokAiProviderId;
    model?: string;
    latencyMs?: number;
    reply?: string;
    error?: string;
    errorKey?: string;
  }> {
    const startedAt = Date.now();
    try {
      const client = createByokOpenAIClient(creds);
      const completion = await client.chat.completions.create(
        {
          model: creds.model,
          messages: [{ role: 'user', content: 'Reply with OK' }],
          max_tokens: 16,
        },
        { timeout: 15_000 }
      );
      const reply = completion.choices?.[0]?.message?.content?.trim() || 'OK';
      return {
        ok: true,
        provider: creds.provider,
        model: creds.model,
        latencyMs: Date.now() - startedAt,
        reply,
      };
    } catch (err: any) {
      const status = err?.status ? ` (HTTP ${err.status})` : '';
      const providerMessage = err?.error?.message || err?.message;
      const rawMessage = providerMessage || 'Connection test failed.';
      return {
        ok: false,
        provider: creds.provider,
        model: creds.model,
        latencyMs: Date.now() - startedAt,
        error: `${String(rawMessage).slice(0, 240)}${status}`,
        ...(providerMessage || status
          ? {}
          : { errorKey: 'ai_provider_test_failed' }),
      };
    }
  }

  async testConnection(
    orgId: string,
    body?: Partial<SaveByokAiPayload>
  ): Promise<{
    ok: boolean;
    provider?: ByokAiProviderId;
    model?: string;
    latencyMs?: number;
    reply?: string;
    error?: string;
    errorKey?: string;
  }> {
    let creds: ResolvedByokAiConfig | null = null;
    if (body?.provider) {
      creds = await this.validateAndNormalizeInput(orgId, {
        provider: body.provider,
        apiKey: body.apiKey,
        model: body.model || '',
        baseUrl: body.baseUrl,
      });
    } else {
      creds = await this.getResolvedCredentials(orgId);
    }

    if (!creds) {
      return {
        ok: false,
        error: 'No configured AI provider found.',
        errorKey: 'ai_provider_error_no_configured_provider',
      };
    }

    return this.pingProvider(creds);
  }

  private normalizeRemoteModels(
    provider: ByokAiProviderId,
    rawItems: any[]
  ): ByokRemoteModel[] {
    const deduped = new Map<string, ByokRemoteModel>();

    for (const item of rawItems) {
      let id = String(
        provider === 'cloudflare'
          ? item?.name || item?.id || item?.model || ''
          : item?.id || item?.name || item?.model || ''
      ).trim();
      if (!id) {
        continue;
      }

      if (provider === 'cloudflare') {
        if (!/^@(cf|hf)\//i.test(id)) {
          continue;
        }
        deduped.set(id, { id, name: id });
        continue;
      }

      if (provider === 'gemini') {
        id = id.replace(/^models\//, '');
        if (
          /embedding|imagen|veo|aqa|tts|lyria|robotics|computer-use/i.test(
            id
          ) ||
          !/gemini|gemma/i.test(id)
        ) {
          continue;
        }
        const displayName =
          typeof item?.displayName === 'string' && item.displayName.trim()
            ? item.displayName.trim()
            : id;
        const ctx =
          typeof item?.inputTokenLimit === 'number' && item.inputTokenLimit > 0
            ? item.inputTokenLimit
            : undefined;
        deduped.set(id, {
          id,
          name: displayName,
          ...(ctx ? { contextLength: ctx } : {}),
        });
        continue;
      }

      if (provider === 'openrouter') {
        const outputModalities = item?.architecture?.output_modalities;
        if (
          Array.isArray(outputModalities) &&
          outputModalities.length > 0 &&
          !outputModalities.includes('text')
        ) {
          continue;
        }
        const promptRaw = item?.pricing?.prompt;
        const completionRaw = item?.pricing?.completion;
        const promptNum = Number(promptRaw);
        const completionNum = Number(completionRaw);
        const isZeroPriced =
          promptRaw !== undefined &&
          promptRaw !== '' &&
          completionRaw !== undefined &&
          completionRaw !== '' &&
          promptNum === 0 &&
          completionNum === 0;
        const isFree =
          id === 'openrouter/free' || id.endsWith(':free') || isZeroPriced;
        const supportsTools = Array.isArray(item?.supported_parameters)
          ? item.supported_parameters.includes('tools')
          : undefined;
        const contextLength =
          typeof item?.context_length === 'number' && item.context_length > 0
            ? item.context_length
            : undefined;
        const inputPricePerMillion =
          !isFree && Number.isFinite(promptNum) && promptNum > 0
            ? Number((promptNum * 1_000_000).toFixed(3))
            : undefined;
        const name =
          typeof item?.name === 'string' && item.name.trim()
            ? item.name.trim()
            : id;
        deduped.set(id, {
          id,
          name,
          isFree,
          ...(supportsTools !== undefined ? { supportsTools } : {}),
          ...(contextLength ? { contextLength } : {}),
          ...(inputPricePerMillion !== undefined
            ? { inputPricePerMillion }
            : {}),
        });
        continue;
      }

      if (provider === 'groq') {
        if (/whisper|playai|orpheus|guard|safeguard|tts/i.test(id)) {
          continue;
        }
        const contextLength =
          typeof item?.context_window === 'number' && item.context_window > 0
            ? item.context_window
            : undefined;
        deduped.set(id, {
          id,
          name: id,
          ...(contextLength ? { contextLength } : {}),
        });
        continue;
      }

      if (provider === 'nvidia') {
        if (
          /embed|rerank|bge-|stable-diffusion|flux|whisper|riva|corrdiff|alphafold|evo2|esm|kosmos|nvclip|paligemma|vila|deplot|neva|parakeet|canary/i.test(
            id
          )
        ) {
          continue;
        }
        deduped.set(id, { id, name: id });
        continue;
      }

      if (provider === 'openai') {
        if (
          !/^(gpt-|o1|o3|o4|chatgpt-)/i.test(id) ||
          /realtime|audio|transcribe|tts|whisper|image|dall-e|embedding|moderation|instruct|search-preview/i.test(
            id
          )
        ) {
          continue;
        }
        deduped.set(id, { id, name: id });
        continue;
      }

      // ollama / custom server
      deduped.set(id, { id, name: id });
    }

    const list = Array.from(deduped.values());

    if (provider === 'openrouter') {
      list.sort((a, b) => {
        if (a.id === 'openrouter/free') return -1;
        if (b.id === 'openrouter/free') return 1;
        const aFreeTool = a.isFree && a.supportsTools ? 1 : 0;
        const bFreeTool = b.isFree && b.supportsTools ? 1 : 0;
        if (aFreeTool !== bFreeTool) return bFreeTool - aFreeTool;
        const aFree = a.isFree ? 1 : 0;
        const bFree = b.isFree ? 1 : 0;
        if (aFree !== bFree) return bFree - aFree;
        const aTool = a.supportsTools ? 1 : 0;
        const bTool = b.supportsTools ? 1 : 0;
        if (aTool !== bTool) return bTool - aTool;
        return a.id.localeCompare(b.id);
      });
    } else if (provider === 'gemini' || provider === 'openai') {
      list.sort((a, b) => b.id.localeCompare(a.id));
    } else {
      list.sort((a, b) => a.id.localeCompare(b.id));
    }

    return list.slice(0, 500);
  }

  async listModels(
    orgId: string,
    body: ListByokModelsPayload
  ): Promise<ListByokModelsResponse> {
    const provider = body?.provider;
    if (!provider || !(provider in BYOK_AI_PROVIDER_MAP)) {
      return {
        ok: false,
        provider: 'openrouter',
        models: [],
        error: 'Invalid AI provider.',
        errorKey: 'ai_provider_error_invalid_provider',
      };
    }

    const providerConfig = BYOK_AI_PROVIDER_MAP[provider];
    const existing = await this.getStoredConfig(orgId);

    let baseUrl = providerConfig.baseUrl;
    if (providerConfig.requiresBaseUrl) {
      const rawUrl =
        body?.baseUrl?.trim() ||
        (existing?.provider === provider ? existing.baseUrl?.trim() : '');
      if (!rawUrl) {
        return {
          ok: false,
          provider,
          models: [],
          error: 'Enter the HTTPS endpoint URL first to fetch models.',
          errorKey: 'ai_provider_error_endpoint_required_for_models',
        };
      }
      const normalizedUrl = rawUrl.replace(/\/+$/, '');
      const isSafe = await isSafePublicHttpsUrl(normalizedUrl);
      if (!isSafe) {
        return {
          ok: false,
          provider,
          models: [],
          error:
            'Only public HTTPS URLs are supported (localhost/private IPs cannot be used).',
          errorKey: 'ai_provider_error_public_https_only',
        };
      }
      baseUrl = normalizedUrl;
    }

    let apiKey = body?.apiKey?.trim() || '';
    if (
      !apiKey &&
      existing &&
      existing.provider === provider &&
      existing.apiKey
    ) {
      apiKey = existing.apiKey;
    }

    return this.fetchProviderModels(provider, apiKey, baseUrl);
  }

  private async fetchProviderModels(
    provider: ByokAiProviderId,
    apiKey: string,
    baseUrl: string
  ): Promise<ListByokModelsResponse> {
    const providerConfig = BYOK_AI_PROVIDER_MAP[provider];

    if (
      provider === 'openrouter' &&
      this.openRouterCatalogCache &&
      this.openRouterCatalogCache.expiresAt > Date.now()
    ) {
      return {
        ok: true,
        provider,
        models: this.openRouterCatalogCache.models,
      };
    }

    if (providerConfig.requiresApiKey && provider !== 'openrouter' && !apiKey) {
      return {
        ok: false,
        provider,
        models: [],
        requiresApiKey: true,
        error: 'Enter your API key to fetch the live model list.',
        errorKey: 'ai_provider_error_api_key_required_for_models',
      };
    }

    try {
      const safeFetch = getSsrfSafeFetch();
      const headers: Record<string, string> = {
        Accept: 'application/json',
        ...(providerConfig.extraHeaders || {}),
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      };
      const modelsUrl =
        provider === 'cloudflare' &&
        /^https:\/\/api\.cloudflare\.com\/client\/v4\/accounts\/[^/]+\/ai(\/v1)?$/i.test(
          baseUrl
        )
          ? `${baseUrl.replace(
              /\/v1\/?$/,
              ''
            )}/models/search?task=Text%20Generation&per_page=100`
          : `${baseUrl}/models`;

      const res = await safeFetch(modelsUrl, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(12_000),
      });

      if (!res.ok) {
        if (provider === 'cloudflare' || provider === 'zai') {
          return {
            ok: true,
            provider,
            models: providerConfig.suggestedModels.map((id) => ({
              id,
              name: id,
            })),
          };
        }
        const errBody = await res.text().catch(() => '');
        let detail = '';
        try {
          const parsed = JSON.parse(errBody);
          detail =
            parsed?.error?.message || parsed?.message || errBody.slice(0, 140);
        } catch {
          detail = errBody.slice(0, 140);
        }
        return {
          ok: false,
          provider,
          models: [],
          error: `${detail || 'Could not load the model list.'} (HTTP ${
            res.status
          })`,
        };
      }

      const json = (await res.json().catch(() => null)) as any;
      const rawItems = Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json?.models)
        ? json.models
        : Array.isArray(json?.result)
        ? json.result
        : [];
      let models = this.normalizeRemoteModels(provider, rawItems);
      if (
        models.length === 0 &&
        (provider === 'cloudflare' || provider === 'zai')
      ) {
        models = providerConfig.suggestedModels.map((id) => ({ id, name: id }));
      }

      if (provider === 'openrouter' && models.length > 0) {
        this.openRouterCatalogCache = {
          expiresAt: Date.now() + 5 * 60_000,
          models,
        };
      }

      return {
        ok: true,
        provider,
        models,
      };
    } catch (err: any) {
      return {
        ok: false,
        provider,
        models: [],
        error: String(err?.message || 'Could not load the model list.').slice(
          0,
          200
        ),
        ...(err?.message
          ? {}
          : { errorKey: 'ai_provider_models_fetch_failed' }),
      };
    }
  }
}
