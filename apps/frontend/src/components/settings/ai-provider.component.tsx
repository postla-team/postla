'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import useSWR, { useSWRConfig } from 'swr';
import clsx from 'clsx';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { useUser } from '@gitroom/frontend/components/layout/user.context';
import {
  BYOK_AI_PROVIDERS,
  BYOK_AI_PROVIDER_MAP,
  ByokAiProviderId,
  ByokRemoteModel,
  getByokAiErrorMessage,
} from '@gitroom/nestjs-libraries/ai/ai-providers.config';

function formatContextLength(ctx?: number): string | null {
  if (!ctx || ctx <= 0) {
    return null;
  }
  if (ctx >= 1_000_000) {
    const val = ctx / 1_000_000;
    return `${Number.isInteger(val) ? val : val.toFixed(1)}M`;
  }
  if (ctx >= 1_000) {
    return `${Math.round(ctx / 1_000)}K`;
  }
  return `${ctx}`;
}

interface AiProviderStatus {
  configured: boolean;
  source: 'byok' | 'server' | 'none';
  provider: ByokAiProviderId | null;
  model: string | null;
  baseUrl: string | null;
  apiKeyMasked: string | null;
  fallbackCount?: number;
  quota?: {
    used: number;
    limit: number;
    remaining: number;
    month: string;
    unlimited: boolean;
  };
}

export const AiProviderComponent = () => {
  const fetch = useFetch();
  const toast = useToaster();
  const t = useT();
  const user = useUser();
  const { mutate: globalMutate } = useSWRConfig();

  const fetcher = useCallback(async (): Promise<AiProviderStatus> => {
    const res = await fetch('/settings/ai-provider');
    return res.json();
  }, [fetch]);

  const { data, isLoading, mutate } = useSWR<AiProviderStatus>(
    'ai-provider-config',
    fetcher,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
    }
  );

  const [selectedProvider, setSelectedProvider] =
    useState<ByokAiProviderId>('openrouter');
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [model, setModel] = useState(
    BYOK_AI_PROVIDER_MAP.openrouter.defaultModel
  );
  const [baseUrl, setBaseUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [modelsByProvider, setModelsByProvider] = useState<
    Partial<Record<ByokAiProviderId, ByokRemoteModel[]>>
  >({});
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [modelSearch, setModelSearch] = useState('');
  const [onlyFree, setOnlyFree] = useState(true);
  const [onlyTools, setOnlyTools] = useState(true);
  const modelsReqIdRef = useRef(0);
  const loadedProvidersRef = useRef<Set<ByokAiProviderId>>(new Set());

  useEffect(() => {
    if (!data || initialized) {
      return;
    }
    const nextProvider: ByokAiProviderId =
      data.provider && data.provider in BYOK_AI_PROVIDER_MAP
        ? data.provider
        : 'openrouter';
    setSelectedProvider(nextProvider);
    setModel(data.model || BYOK_AI_PROVIDER_MAP[nextProvider].defaultModel);
    setBaseUrl(data.baseUrl || '');
    setOnlyFree(nextProvider === 'openrouter');
    setOnlyTools(nextProvider === 'openrouter');
    setInitialized(true);
  }, [data, initialized]);

  const activeConfig = BYOK_AI_PROVIDER_MAP[selectedProvider];
  const isReadOnly = user?.role === 'USER';
  const isSameAsSaved =
    data?.source === 'byok' && data?.provider === selectedProvider;

  const fetchModels = useCallback(
    async (
      providerId: ByokAiProviderId,
      opts?: {
        silent?: boolean;
        apiKeyOverride?: string;
        baseUrlOverride?: string;
      }
    ) => {
      const reqId = ++modelsReqIdRef.current;
      setLoadingModels(true);
      setModelsError(null);
      try {
        const res = await fetch('/settings/ai-provider/models', {
          method: 'POST',
          body: JSON.stringify({
            provider: providerId,
            apiKey: opts?.apiKeyOverride?.trim() || undefined,
            baseUrl: BYOK_AI_PROVIDER_MAP[providerId].requiresBaseUrl
              ? opts?.baseUrlOverride?.trim() || undefined
              : undefined,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (reqId !== modelsReqIdRef.current) {
          return;
        }
        if (!res.ok || !json?.ok) {
          if (!(opts?.silent && json?.requiresApiKey)) {
            setModelsError(
              getByokAiErrorMessage(
                t,
                json,
                t(
                  'ai_provider_models_fetch_failed',
                  'Could not load the model list.'
                )
              )
            );
          }
          return;
        }
        const list = Array.isArray(json.models)
          ? (json.models as ByokRemoteModel[])
          : [];
        loadedProvidersRef.current.add(providerId);
        setModelsByProvider((prev) => ({
          ...prev,
          [providerId]: list,
        }));
      } catch (err: any) {
        if (reqId !== modelsReqIdRef.current) {
          return;
        }
        if (!opts?.silent) {
          setModelsError(
            err?.message ||
              t(
                'ai_provider_models_fetch_failed',
                'Could not load the model list.'
              )
          );
        }
      } finally {
        if (reqId === modelsReqIdRef.current) {
          setLoadingModels(false);
        }
      }
    },
    [fetch, t]
  );

  useEffect(() => {
    if (!initialized || isReadOnly) {
      return;
    }
    if (loadedProvidersRef.current.has(selectedProvider)) {
      return;
    }
    const canAutoFetch =
      selectedProvider === 'openrouter' ||
      (data?.source === 'byok' && data?.provider === selectedProvider);
    if (!canAutoFetch) {
      return;
    }
    void fetchModels(selectedProvider, { silent: true });
  }, [
    initialized,
    selectedProvider,
    isReadOnly,
    data?.source,
    data?.provider,
    fetchModels,
  ]);

  const remoteModels = useMemo(
    () => modelsByProvider[selectedProvider] || [],
    [modelsByProvider, selectedProvider]
  );
  const hasFreeFlag = useMemo(
    () => remoteModels.some((m) => m.isFree !== undefined),
    [remoteModels]
  );
  const hasToolsFlag = useMemo(
    () => remoteModels.some((m) => m.supportsTools !== undefined),
    [remoteModels]
  );
  const freeCount = useMemo(
    () => remoteModels.filter((m) => m.isFree).length,
    [remoteModels]
  );
  const toolsCount = useMemo(
    () => remoteModels.filter((m) => m.supportsTools).length,
    [remoteModels]
  );

  const filteredModels = useMemo(() => {
    const q = modelSearch.trim().toLowerCase();
    return remoteModels.filter((m) => {
      if (hasFreeFlag && onlyFree && !m.isFree) {
        return false;
      }
      if (hasToolsFlag && onlyTools && !m.supportsTools) {
        return false;
      }
      if (q) {
        return (
          m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [
    remoteModels,
    modelSearch,
    hasFreeFlag,
    onlyFree,
    hasToolsFlag,
    onlyTools,
  ]);

  const visibleModels = useMemo(
    () => filteredModels.slice(0, 120),
    [filteredModels]
  );

  const handleSelectProvider = (providerId: ByokAiProviderId) => {
    const cfg = BYOK_AI_PROVIDER_MAP[providerId];
    setSelectedProvider(providerId);
    setTestResult(null);
    setModelsError(null);
    setModelSearch('');
    setOnlyFree(providerId === 'openrouter');
    setOnlyTools(providerId === 'openrouter');
    setApiKey('');
    if (data?.source === 'byok' && data?.provider === providerId) {
      setModel(data.model || cfg.defaultModel);
      setBaseUrl(data.baseUrl || '');
    } else {
      setModel(cfg.defaultModel);
      setBaseUrl('');
    }
  };

  const buildPayload = () => ({
    provider: selectedProvider,
    apiKey: apiKey.trim() || undefined,
    model: model.trim(),
    baseUrl: activeConfig.requiresBaseUrl ? baseUrl.trim() : undefined,
  });

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/settings/ai-provider/test', {
        method: 'POST',
        body: JSON.stringify(buildPayload()),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setTestResult({
          ok: false,
          message: getByokAiErrorMessage(
            t,
            json,
            t('ai_provider_test_failed', 'Connection test failed.')
          ),
        });
      } else {
        setTestResult({
          ok: true,
          message: t(
            'ai_provider_test_success',
            'Connection successful ({{model}}): "{{reply}}"',
            {
              model: json.model,
              reply: json.reply,
              interpolation: { escapeValue: false },
            }
          ),
        });
      }
    } catch (err: any) {
      setTestResult({
        ok: false,
        message:
          err?.message ||
          t(
            'ai_provider_test_error',
            'An error occurred during the connection test.'
          ),
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setTestResult(null);
    try {
      const res = await fetch('/settings/ai-provider', {
        method: 'POST',
        body: JSON.stringify(buildPayload()),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = getByokAiErrorMessage(
          t,
          json,
          t('ai_provider_save_failed', 'Could not save settings.')
        );
        setTestResult({ ok: false, message: msg });
        toast.show(msg, 'warning');
        return;
      }
      await mutate(json, false);
      await globalMutate('/user/self');
      setApiKey('');
      setTestResult({
        ok: true,
        message: t(
          'ai_provider_saved_encrypted',
          'AI provider saved with encryption.'
        ),
      });
      toast.show(t('ai_provider_saved', 'AI provider saved'), 'success');
    } catch (err: any) {
      toast.show(
        err?.message ||
          t('ai_provider_save_failed', 'Could not save settings.'),
        'warning'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    setRemoving(true);
    setTestResult(null);
    try {
      const res = await fetch('/settings/ai-provider', {
        method: 'DELETE',
      });
      const json = await res.json().catch(() => ({}));
      await mutate(json, false);
      await globalMutate('/user/self');
      setApiKey('');
      setBaseUrl('');
      toast.show(t('ai_provider_removed', 'AI provider removed'), 'success');
    } finally {
      setRemoving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="my-[16px] bg-sixth border border-fifth rounded-[8px] p-[24px] text-newTextColor/70">
        {t('ai_provider_loading_settings', 'Loading AI provider settings...')}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[20px]">
      <div className="flex flex-col gap-[6px]">
        <h3 className="text-[20px] font-[600] text-newTextColor">
          {t('ai_provider_title', 'AI Provider (Bring Your Own Key · BYOK)')}
        </h3>
        <p className="text-[13px] text-textItemBlur leading-[1.6]">
          {t(
            'ai_provider_subtitle',
            'Use the in-app AI assistant with your own free or paid API key at no extra commission. Your key is stored encrypted on the server and requests are sent only to the provider you choose.'
          )}
        </p>
      </div>

      {data?.configured && data.source === 'byok' && data.provider && (
        <div className="rounded-[10px] border border-emerald-500/40 bg-emerald-500/10 p-[16px] flex flex-wrap items-center justify-between gap-[12px]">
          <div className="flex flex-col gap-[4px]">
            <div className="text-[14px] font-[600] text-emerald-300">
              {t('ai_provider_active_provider', 'Active Provider:')}{' '}
              {BYOK_AI_PROVIDER_MAP[data.provider]?.nameKey
                ? t(
                    BYOK_AI_PROVIDER_MAP[data.provider].nameKey!,
                    BYOK_AI_PROVIDER_MAP[data.provider].name
                  )
                : BYOK_AI_PROVIDER_MAP[data.provider]?.name || data.provider}
            </div>
            <div className="text-[12px] text-newTextColor/80">
              {t('ai_provider_model_label', 'Model:')}{' '}
              <code className="font-mono">{data.model}</code>
              {data.apiKeyMasked ? (
                <>
                  {' · '}
                  {t('ai_provider_key_label', 'Key:')}{' '}
                  <code className="font-mono">{data.apiKeyMasked}</code>
                </>
              ) : null}
              {data.baseUrl ? (
                <>
                  {' · '}URL: <code className="font-mono">{data.baseUrl}</code>
                </>
              ) : null}
            </div>
          </div>
          {!isReadOnly && (
            <button
              type="button"
              disabled={removing}
              onClick={handleRemove}
              className="px-[14px] py-[8px] rounded-[8px] border border-red-500/40 text-red-400 text-[13px] font-[500] hover:bg-red-500/10 disabled:opacity-50"
            >
              {removing
                ? t('ai_provider_removing', 'Removing...')
                : t('ai_provider_remove_connection', 'Remove Connection')}
            </button>
          )}
        </div>
      )}

      {data?.configured && data.source === 'server' && (
        <div className="rounded-[10px] border border-[#14B8A6]/35 bg-[#0F3D36]/35 p-[16px] flex flex-col gap-[10px]">
          <div className="flex flex-wrap items-center justify-between gap-[8px]">
            <div className="flex items-center gap-[8px]">
              <span className="w-[8px] h-[8px] rounded-full bg-[#14B8A6]" />
              <span className="text-[14px] font-[700] text-[#5EEAD4]">
                {t('ai_provider_kopuk_active', 'Köpük (Postla AI) Active')}
              </span>
              {(data.fallbackCount || 0) > 1 && (
                <span className="px-[8px] py-[2px] rounded-full bg-boxHover border border-newBorder text-[11px] font-[600] text-newTextColor/85">
                  {t(
                    'ai_provider_fallback_chain',
                    '{{total}} provider fallback chain',
                    { total: data.fallbackCount }
                  )}
                </span>
              )}
            </div>
            {data.quota && !data.quota.unlimited && (
              <span className="text-[12.5px] font-[600] text-newTextColor">
                {t(
                  'ai_provider_monthly_quota',
                  'This month: {{used}} / {{limit}} messages (Remaining: {{remaining}})',
                  {
                    used: data.quota.used,
                    limit: data.quota.limit,
                    remaining: data.quota.remaining,
                  }
                )}
              </span>
            )}
          </div>
          {data.quota && !data.quota.unlimited && data.quota.limit > 0 && (
            <div className="w-full h-[6px] rounded-full bg-newSep overflow-hidden">
              <div
                className="h-full rounded-full bg-[#14B8A6] transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((data.quota.used / data.quota.limit) * 100)
                  )}%`,
                }}
              />
            </div>
          )}
          <div className="text-[12.5px] text-newTextColor/80">
            {t(
              'ai_provider_server_info',
              "You are using Postla's AI assistant Köpük with no extra setup. For unlimited usage and your own model choice, connect your own API key (BYOK) below."
            )}
          </div>
        </div>
      )}

      {isReadOnly && (
        <div className="rounded-[10px] border border-amber-500/30 bg-amber-500/10 p-[12px] text-[13px] text-amber-200">
          {t(
            'ai_provider_readonly_notice',
            'Only admins (Admin / SuperAdmin) can change the workspace AI provider settings.'
          )}
        </div>
      )}

      <div className="grid grid-cols-3 tablet:grid-cols-2 mobile:grid-cols-1 gap-[12px]">
        {BYOK_AI_PROVIDERS.map((provider) => {
          const isSelected = selectedProvider === provider.id;
          return (
            <div
              key={provider.id}
              onClick={() => handleSelectProvider(provider.id)}
              className={clsx(
                'cursor-pointer rounded-[10px] border p-[14px] flex flex-col justify-between gap-[10px] transition-colors',
                isSelected
                  ? 'border-emerald-500 bg-emerald-500/10'
                  : 'border-newBorder bg-newBgColorInner hover:border-newTextColor/40'
              )}
            >
              <div className="flex flex-col gap-[6px]">
                <div className="flex items-center justify-between gap-[8px]">
                  <span className="text-[14px] font-[600] text-newTextColor">
                    {provider.nameKey
                      ? t(provider.nameKey, provider.name)
                      : provider.name}
                  </span>
                  <span className="text-[11px] px-[8px] py-[2px] rounded-full bg-newColColor text-newTextColor/80 whitespace-nowrap">
                    {t(provider.badgeKey, provider.badge)}
                  </span>
                </div>
                <p className="text-[12px] text-textItemBlur leading-[1.45]">
                  {t(provider.descriptionKey, provider.description)}
                </p>
              </div>
              <a
                href={provider.docsUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="text-[12px] text-emerald-400 hover:underline font-[500] inline-flex items-center gap-[4px] w-fit"
              >
                {t('ai_provider_get_api_key', 'Get API Key ({{label}})', {
                  label: provider.docsLabel,
                  interpolation: { escapeValue: false },
                })}{' '}
                ↗
              </a>
            </div>
          );
        })}
      </div>

      <div className="rounded-[10px] border border-newBorder bg-newBgColorInner p-[20px] flex flex-col gap-[16px]">
        <div className="flex items-center justify-between gap-[12px] flex-wrap">
          <div className="text-[15px] font-[600] text-newTextColor">
            {t('ai_provider_configuration', '{{name}} Configuration', {
              name: activeConfig.nameKey
                ? t(activeConfig.nameKey, activeConfig.name)
                : activeConfig.name,
              interpolation: { escapeValue: false },
            })}
          </div>
          <a
            href={activeConfig.docsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[12px] text-emerald-400 hover:underline"
          >
            {activeConfig.docsLabel} ↗
          </a>
        </div>

        {activeConfig.requiresBaseUrl && (
          <div className="flex flex-col gap-[6px]">
            <label className="text-[13px] font-[500] text-newTextColor">
              HTTPS Endpoint URL
            </label>
            <input
              type="url"
              value={baseUrl}
              disabled={isReadOnly}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder={
                activeConfig.baseUrlPlaceholder ||
                activeConfig.baseUrl ||
                'https://ollama.com/v1'
              }
              className="h-[42px] px-[12px] rounded-[8px] border border-newBorder bg-newBgColor text-[14px] text-newTextColor outline-none focus:border-emerald-500 disabled:opacity-50"
            />
            <span className="text-[12px] text-textItemBlur">
              {t(
                'ai_provider_localhost_hint',
                'Because Postla runs on cloud servers, localhost / local IP addresses cannot be reached; only public HTTPS OpenAI-compatible endpoints (/v1) are supported.'
              )}
            </span>
          </div>
        )}

        <div className="flex flex-col gap-[6px]">
          <label className="text-[13px] font-[500] text-newTextColor">
            {t('ai_provider_api_key_label', 'API Key')}{' '}
            {!activeConfig.requiresApiKey && (
              <span className="text-textItemBlur font-[400]">
                {t(
                  'ai_provider_api_key_optional',
                  '(optional if your server requires it)'
                )}
              </span>
            )}
          </label>
          <div className="flex gap-[8px]">
            <input
              type={showKey ? 'text' : 'password'}
              value={apiKey}
              disabled={isReadOnly}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={
                isSameAsSaved && data?.apiKeyMasked
                  ? t(
                      'ai_provider_api_key_saved_placeholder',
                      'Current saved key: {{key}} (type a new one to change it)',
                      {
                        key: data.apiKeyMasked,
                        interpolation: { escapeValue: false },
                      }
                    )
                  : t('ai_provider_api_key_placeholder', 'Paste your API key')
              }
              autoComplete="new-password"
              className="flex-1 h-[42px] px-[12px] rounded-[8px] border border-newBorder bg-newBgColor text-[14px] text-newTextColor outline-none focus:border-emerald-500 disabled:opacity-50"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              className="px-[12px] h-[42px] rounded-[8px] border border-newBorder bg-newBgColor text-[12px] text-newTextColor/80 hover:text-newTextColor"
            >
              {showKey
                ? t('ai_provider_hide', 'Hide')
                : t('ai_provider_show', 'Show')}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-[10px]">
          <div className="flex items-center justify-between gap-[8px] flex-wrap">
            <label className="text-[13px] font-[500] text-newTextColor">
              {t('ai_provider_model_name', 'Model Name')}
            </label>
            {remoteModels.length > 0 && (
              <span className="text-[11px] text-emerald-400">
                {t(
                  'ai_provider_live_models_loaded',
                  '{{total}} live models loaded',
                  { total: remoteModels.length }
                )}
              </span>
            )}
          </div>
          <div className="flex gap-[8px]">
            <input
              type="text"
              value={model}
              disabled={isReadOnly}
              onChange={(e) => setModel(e.target.value)}
              placeholder={activeConfig.defaultModel}
              className="flex-1 h-[42px] px-[12px] rounded-[8px] border border-newBorder bg-newBgColor text-[14px] text-newTextColor outline-none focus:border-emerald-500 disabled:opacity-50 font-mono"
            />
            {!isReadOnly && (
              <button
                type="button"
                disabled={loadingModels}
                onClick={() =>
                  void fetchModels(selectedProvider, {
                    apiKeyOverride: apiKey,
                    baseUrlOverride: baseUrl,
                  })
                }
                className="px-[14px] h-[42px] rounded-[8px] border border-newBorder bg-newBgColor text-[12px] font-[500] text-newTextColor hover:bg-boxHover disabled:opacity-50 whitespace-nowrap"
              >
                {loadingModels
                  ? t('ai_provider_loading', 'Loading...')
                  : remoteModels.length > 0
                  ? t('ai_provider_refresh', 'Refresh')
                  : t('ai_provider_fetch_models', 'Fetch Models')}
              </button>
            )}
          </div>

          {modelsError && (
            <div className="rounded-[8px] border border-amber-500/30 bg-amber-500/10 px-[12px] py-[8px] text-[12px] text-amber-200">
              {modelsError}
            </div>
          )}

          {remoteModels.length > 0 ? (
            <div className="rounded-[8px] border border-newBorder bg-newBgColor overflow-hidden flex flex-col">
              <div className="p-[10px] border-b border-newBorder flex flex-wrap items-center gap-[8px]">
                <input
                  type="text"
                  value={modelSearch}
                  onChange={(e) => setModelSearch(e.target.value)}
                  placeholder={t(
                    'ai_provider_search_models',
                    'Search models... (e.g. free, gemma, qwen, claude, llama)'
                  )}
                  className="flex-1 min-w-[180px] h-[34px] px-[10px] rounded-[6px] border border-newBorder bg-newBgColorInner text-[13px] text-newTextColor outline-none focus:border-emerald-500"
                />
                {hasFreeFlag && (
                  <button
                    type="button"
                    onClick={() => setOnlyFree((prev) => !prev)}
                    className={clsx(
                      'px-[10px] h-[34px] rounded-[6px] text-[12px] font-[500] border transition-colors whitespace-nowrap',
                      onlyFree
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                        : 'border-newBorder bg-newBgColorInner text-textItemBlur hover:text-newTextColor'
                    )}
                  >
                    {t('ai_provider_only_free', 'Free only ({{total}})', {
                      total: freeCount,
                    })}
                  </button>
                )}
                {hasToolsFlag && (
                  <button
                    type="button"
                    onClick={() => setOnlyTools((prev) => !prev)}
                    className={clsx(
                      'px-[10px] h-[34px] rounded-[6px] text-[12px] font-[500] border transition-colors whitespace-nowrap',
                      onlyTools
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                        : 'border-newBorder bg-newBgColorInner text-textItemBlur hover:text-newTextColor'
                    )}
                  >
                    {t(
                      'ai_provider_tools_compatible',
                      'Agent / Tool compatible ({{total}})',
                      { total: toolsCount }
                    )}
                  </button>
                )}
                <span className="text-[11px] text-textItemBlur ml-auto whitespace-nowrap">
                  {filteredModels.length} / {remoteModels.length}
                </span>
              </div>

              {visibleModels.length > 0 ? (
                <div className="max-h-[260px] overflow-y-auto divide-y divide-newBorder/50">
                  {visibleModels.map((item) => {
                    const isSelectedModel = model === item.id;
                    const ctxLabel = formatContextLength(item.contextLength);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => setModel(item.id)}
                        className={clsx(
                          'w-full text-left px-[12px] py-[9px] flex items-center justify-between gap-[10px] transition-colors disabled:opacity-50',
                          isSelectedModel
                            ? 'bg-emerald-500/15'
                            : 'hover:bg-boxHover/60'
                        )}
                      >
                        <div className="min-w-0 flex flex-col gap-[2px]">
                          <div className="text-[13px] font-[500] text-newTextColor truncate">
                            {item.name}
                          </div>
                          <div className="text-[11px] font-mono text-textItemBlur truncate">
                            {item.id}
                          </div>
                        </div>
                        <div className="flex items-center gap-[6px] shrink-0">
                          {item.isFree === true && (
                            <span className="px-[7px] py-[2px] rounded-full text-[11px] font-[500] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                              {t('ai_provider_free', 'Free')}
                            </span>
                          )}
                          {item.isFree === false &&
                            item.inputPricePerMillion !== undefined && (
                              <span className="px-[7px] py-[2px] rounded-full text-[11px] bg-newColColor text-textItemBlur">
                                ${item.inputPricePerMillion}/1M
                              </span>
                            )}
                          {item.supportsTools && (
                            <span className="px-[7px] py-[2px] rounded-full text-[11px] bg-newColColor text-newTextColor/80">
                              Tool ✓
                            </span>
                          )}
                          {ctxLabel && (
                            <span className="px-[7px] py-[2px] rounded-full text-[11px] bg-newColColor text-textItemBlur font-mono">
                              {ctxLabel}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                  {filteredModels.length > visibleModels.length && (
                    <div className="px-[12px] py-[8px] text-[11px] text-textItemBlur text-center bg-newBgColorInner">
                      {t(
                        'ai_provider_showing_first',
                        'Showing the first {{total}} models — try a more specific search.',
                        { total: visibleModels.length }
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-[16px] text-center text-[12px] text-textItemBlur flex flex-col items-center gap-[8px]">
                  <span>
                    {t(
                      'ai_provider_no_models_match',
                      'No models match the selected filters.'
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setModelSearch('');
                      setOnlyFree(false);
                      setOnlyTools(false);
                    }}
                    className="px-[10px] py-[4px] rounded-[6px] border border-newBorder bg-newBgColorInner text-newTextColor hover:bg-boxHover"
                  >
                    {t('ai_provider_clear_filters', 'Clear filters')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap gap-[6px]">
              {activeConfig.suggestedModels.map((suggested) => (
                <button
                  key={suggested}
                  type="button"
                  disabled={isReadOnly}
                  onClick={() => setModel(suggested)}
                  className={clsx(
                    'px-[10px] py-[4px] rounded-[6px] text-[12px] border transition-colors disabled:opacity-50',
                    model === suggested
                      ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                      : 'border-newBorder bg-newBgColor text-textItemBlur hover:text-newTextColor'
                  )}
                >
                  {suggested}
                </button>
              ))}
            </div>
          )}
        </div>

        {testResult && (
          <div
            className={clsx(
              'rounded-[8px] border p-[12px] text-[13px]',
              testResult.ok
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-red-500/40 bg-red-500/10 text-red-300'
            )}
          >
            {testResult.message}
          </div>
        )}

        {!isReadOnly && (
          <div className="flex flex-wrap items-center gap-[10px] pt-[4px]">
            <button
              type="button"
              disabled={testing || saving || !model.trim()}
              onClick={handleTest}
              className="h-[40px] px-[16px] rounded-[8px] border border-newBorder bg-newBgColor text-[13px] font-[500] text-newTextColor hover:bg-boxHover disabled:opacity-50"
            >
              {testing
                ? t('ai_provider_testing', 'Testing...')
                : t('ai_provider_test_connection', 'Test Connection')}
            </button>
            <button
              type="button"
              disabled={saving || testing || !model.trim()}
              onClick={handleSave}
              className="h-[40px] px-[20px] rounded-[8px] bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-[600] disabled:opacity-50"
            >
              {saving
                ? t('ai_provider_saving', 'Saving...')
                : t('ai_provider_save', 'Save')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
