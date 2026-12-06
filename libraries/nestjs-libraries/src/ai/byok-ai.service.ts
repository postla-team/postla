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
}
