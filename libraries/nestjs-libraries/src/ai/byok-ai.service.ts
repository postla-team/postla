import { HttpException, Injectable } from '@nestjs/common';
import OpenAI from 'openai';
import { createOpenAI, OpenAIProvider } from '@ai-sdk/openai';
import { PrismaRepository } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { AuthService } from '@gitroom/helpers/auth/auth.service';
import { getSsrfSafeFetch } from '@gitroom/nestjs-libraries/dtos/webhooks/ssrf.safe.dispatcher';
import { isSafePublicHttpsUrl } from '@gitroom/nestjs-libraries/dtos/webhooks/webhook.url.validator';
import {
  BYOK_AI_PROVIDER_MAP,
  ByokAiProviderId,
  ByokRemoteModel,
} from '@gitroom/nestjs-libraries/ai/ai-providers.config';

export const BYOK_AI_INTERNAL_ID = 'byok-ai';
export const BYOK_AI_IDENTIFIER = 'byok-ai';

export interface ResolvedByokAiConfig {
  source: 'byok' | 'server';
  provider: ByokAiProviderId;
  apiKey: string;
  model: string;
  baseUrl: string;
  extraHeaders?: Record<string, string>;
}

export interface PublicByokAiConfig {
  configured: boolean;
  source: 'byok' | 'server' | 'none';
  provider: ByokAiProviderId | null;
  model: string | null;
  baseUrl: string | null;
  apiKeyMasked: string | null;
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
}

interface StoredByokAiPayload {
  provider: ByokAiProviderId;
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export function createByokOpenAIClient(creds: ResolvedByokAiConfig): OpenAI {
  return new OpenAI({
    apiKey: creds.apiKey || 'ollama',
    baseURL: creds.baseUrl,
    defaultHeaders: creds.extraHeaders,
    fetch: getSsrfSafeFetch(),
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
    fetch: getSsrfSafeFetch(),
  }).chat(creds.model);
}

@Injectable()
export class ByokAiService {
  private openRouterCatalogCache: {
    expiresAt: number;
    models: ByokRemoteModel[];
  } | null = null;

  constructor(private _thirdParty: PrismaRepository<'thirdParty'>) {}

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

  async getPublicConfig(orgId: string): Promise<PublicByokAiConfig> {
    const stored = await this.getStoredConfig(orgId);
    if (stored) {
      return {
        configured: true,
        source: 'byok',
        provider: stored.provider,
        model: stored.model,
        baseUrl: stored.baseUrl || null,
        apiKeyMasked: this.maskApiKey(stored.apiKey),
      };
    }

    if (process.env.OPENAI_API_KEY) {
      return {
        configured: true,
        source: 'server',
        provider: 'openai',
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        baseUrl: null,
        apiKeyMasked: null,
      };
    }

    return {
      configured: false,
      source: 'none',
      provider: null,
      model: null,
      baseUrl: null,
      apiKeyMasked: null,
    };
  }

  async getResolvedCredentials(
    orgId: string
  ): Promise<ResolvedByokAiConfig | null> {
    const stored = await this.getStoredConfig(orgId);
    if (stored) {
      const providerConfig = BYOK_AI_PROVIDER_MAP[stored.provider];
      const baseUrl = providerConfig.requiresBaseUrl
        ? stored.baseUrl || ''
        : providerConfig.baseUrl;

      if (!baseUrl) {
        return null;
      }

      return {
        source: 'byok',
        provider: stored.provider,
        apiKey: stored.apiKey,
        model: stored.model,
        baseUrl,
        extraHeaders: providerConfig.extraHeaders,
      };
    }

    if (process.env.OPENAI_API_KEY) {
      const openaiConfig = BYOK_AI_PROVIDER_MAP.openai;
      return {
        source: 'server',
        provider: 'openai',
        apiKey: process.env.OPENAI_API_KEY,
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        baseUrl: openaiConfig.baseUrl,
      };
    }

    return null;
  }

  private async validateAndNormalizeInput(
    orgId: string,
    body: SaveByokAiPayload
  ): Promise<ResolvedByokAiConfig> {
    const provider = body?.provider;
    if (!provider || !(provider in BYOK_AI_PROVIDER_MAP)) {
      throw new HttpException('Geçersiz AI sağlayıcı.', 400);
    }

    const providerConfig = BYOK_AI_PROVIDER_MAP[provider];
    const model = body?.model?.trim();
    if (!model || model.length > 120) {
      throw new HttpException('Geçerli bir model adı giriniz.', 400);
    }

    let baseUrl = providerConfig.baseUrl;
    if (providerConfig.requiresBaseUrl) {
      const rawUrl = body?.baseUrl?.trim();
      if (!rawUrl) {
        throw new HttpException('Sunucu URL adresi gereklidir.', 400);
      }
      const normalizedUrl = rawUrl.replace(/\/+$/, '');
      const isSafe = await isSafePublicHttpsUrl(normalizedUrl);
      if (!isSafe) {
        throw new HttpException(
          'Yalnızca internete açık HTTPS URL desteklenir (localhost/özel IP kullanılamaz).',
          400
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
      throw new HttpException('API anahtarı gereklidir.', 400);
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

  async testConnection(
    orgId: string,
    body?: Partial<SaveByokAiPayload>
  ): Promise<{
    ok: boolean;
    provider?: ByokAiProviderId;
    model?: string;
    reply?: string;
    error?: string;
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
        error: 'Yapılandırılmış bir AI sağlayıcısı bulunamadı.',
      };
    }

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
        reply,
      };
    } catch (err: any) {
      const status = err?.status ? ` (HTTP ${err.status})` : '';
      const rawMessage =
        err?.error?.message ||
        err?.message ||
        'Bağlantı testi başarısız oldu.';
      return {
        ok: false,
        provider: creds.provider,
        model: creds.model,
        error: `${String(rawMessage).slice(0, 240)}${status}`,
      };
    }
  }

  private normalizeRemoteModels(
    provider: ByokAiProviderId,
    rawItems: any[]
  ): ByokRemoteModel[] {
    const deduped = new Map<string, ByokRemoteModel>();

    for (const item of rawItems) {
      let id = String(item?.id || item?.name || item?.model || '').trim();
      if (!id) {
        continue;
      }

      if (provider === 'gemini') {
        id = id.replace(/^models\//, '');
        if (
          /embedding|imagen|veo|aqa|tts|lyria|robotics|computer-use/i.test(id) ||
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
        error: 'Geçersiz AI sağlayıcı.',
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
          error: 'Modelleri çekmek için önce HTTPS Endpoint URL girin.',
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
            'Yalnızca internete açık HTTPS URL desteklenir (localhost/özel IP kullanılamaz).',
        };
      }
      baseUrl = normalizedUrl;
    }

    let apiKey = body?.apiKey?.trim() || '';
    if (!apiKey && existing && existing.provider === provider && existing.apiKey) {
      apiKey = existing.apiKey;
    }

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

    if (
      providerConfig.requiresApiKey &&
      provider !== 'openrouter' &&
      !apiKey
    ) {
      return {
        ok: false,
        provider,
        models: [],
        requiresApiKey: true,
        error: 'Canlı model listesini çekmek için API anahtarınızı girin.',
      };
    }

    try {
      const safeFetch = getSsrfSafeFetch();
      const headers: Record<string, string> = {
        Accept: 'application/json',
        ...(providerConfig.extraHeaders || {}),
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      };
      const res = await safeFetch(`${baseUrl}/models`, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(12_000),
      });

      if (!res.ok) {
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
          error: `${detail || 'Model listesi alınamadı.'} (HTTP ${res.status})`,
        };
      }

      const json = (await res.json().catch(() => null)) as any;
      const rawItems = Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json?.models)
        ? json.models
        : [];
      const models = this.normalizeRemoteModels(provider, rawItems);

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
        error: String(err?.message || 'Model listesi alınamadı.').slice(0, 200),
      };
    }
  }
}
