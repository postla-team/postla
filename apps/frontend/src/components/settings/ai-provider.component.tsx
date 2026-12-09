'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import useSWR, { useSWRConfig } from 'swr';
import clsx from 'clsx';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { useUser } from '@gitroom/frontend/components/layout/user.context';
import {
  BYOK_AI_PROVIDERS,
  BYOK_AI_PROVIDER_MAP,
  ByokAiProviderId,
  ByokRemoteModel,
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
              json?.message || json?.error || 'Model listesi alınamadı.'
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
          setModelsError(err?.message || 'Model listesi alınamadı.');
        }
      } finally {
        if (reqId === modelsReqIdRef.current) {
          setLoadingModels(false);
        }
      }
    },
    [fetch]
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
  }, [initialized, selectedProvider, isReadOnly, data?.source, data?.provider, fetchModels]);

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
  }, [remoteModels, modelSearch, hasFreeFlag, onlyFree, hasToolsFlag, onlyTools]);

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
          message:
            json?.message || json?.error || 'Bağlantı testi başarısız oldu.',
        });
      } else {
        setTestResult({
          ok: true,
          message: `Bağlantı başarılı (${json.model}): "${json.reply}"`,
        });
      }
    } catch (err: any) {
      setTestResult({
        ok: false,
        message: err?.message || 'Bağlantı testi sırasında hata oluştu.',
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
        const msg = json?.message || 'Ayarlar kaydedilemedi.';
        setTestResult({ ok: false, message: msg });
        toast.show(msg, 'warning');
        return;
      }
      await mutate(json, false);
      await globalMutate('/user/self');
      setApiKey('');
      setTestResult({
        ok: true,
        message: 'AI sağlayıcısı şifreli olarak kaydedildi.',
      });
      toast.show('AI sağlayıcısı kaydedildi', 'success');
    } catch (err: any) {
      toast.show(err?.message || 'Ayarlar kaydedilemedi.', 'warning');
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
      toast.show('AI sağlayıcısı kaldırıldı', 'success');
    } finally {
      setRemoving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="my-[16px] bg-sixth border border-fifth rounded-[8px] p-[24px] text-newTextColor/70">
        AI sağlayıcı ayarları yükleniyor...
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[20px]">
      <div className="flex flex-col gap-[6px]">
        <h3 className="text-[20px] font-[600] text-newTextColor">
          AI Sağlayıcı (Kendi API Anahtarını Getir · BYOK)
        </h3>
        <p className="text-[13px] text-textItemBlur leading-[1.6]">
          Site içi AI asistanını ek komisyon olmadan kendi ücretsiz veya
          ücretli API anahtarınızla kullanın. Anahtarınız sunucuda şifreli
          saklanır ve yalnızca seçtiğiniz sağlayıcıya istek atılır.
        </p>
      </div>

      {data?.configured && data.source === 'byok' && data.provider && (
        <div className="rounded-[10px] border border-emerald-500/40 bg-emerald-500/10 p-[16px] flex flex-wrap items-center justify-between gap-[12px]">
          <div className="flex flex-col gap-[4px]">
            <div className="text-[14px] font-[600] text-emerald-300">
              Aktif Sağlayıcı:{' '}
              {BYOK_AI_PROVIDER_MAP[data.provider]?.name || data.provider}
            </div>
            <div className="text-[12px] text-newTextColor/80">
              Model: <code className="font-mono">{data.model}</code>
              {data.apiKeyMasked ? (
                <>
                  {' · '}Anahtar:{' '}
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
              {removing ? 'Kaldırılıyor...' : 'Bağlantıyı Kaldır'}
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
                Köpük (Postla AI) Aktif
              </span>
              {(data.fallbackCount || 0) > 1 && (
                <span className="px-[8px] py-[2px] rounded-full bg-boxHover border border-newBorder text-[11px] font-[600] text-newTextColor/85">
                  {data.fallbackCount} yedekli sağlayıcı zinciri
                </span>
              )}
            </div>
            {data.quota && !data.quota.unlimited && (
              <span className="text-[12.5px] font-[600] text-newTextColor">
                Bu ay: {data.quota.used} / {data.quota.limit} mesaj (Kalan:{' '}
                {data.quota.remaining})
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
            Şu anda ek bir kurulum yapmadan Postla&apos;nın AI asistanı Köpük&apos;ü
            kullanıyorsunuz. Sınırsız kullanım ve özel model seçimi için
            aşağıdan kendi API anahtarınızı (BYOK) bağlayabilirsiniz.
          </div>
        </div>
      )}

      {isReadOnly && (
        <div className="rounded-[10px] border border-amber-500/30 bg-amber-500/10 p-[12px] text-[13px] text-amber-200">
          Çalışma alanı AI sağlayıcı ayarlarını yalnızca yöneticiler (Admin /
          SuperAdmin) değiştirebilir.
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
                    {provider.name}
                  </span>
                  <span className="text-[11px] px-[8px] py-[2px] rounded-full bg-newColColor text-newTextColor/80 whitespace-nowrap">
                    {provider.badge}
                  </span>
                </div>
                <p className="text-[12px] text-textItemBlur leading-[1.45]">
                  {provider.description}
                </p>
              </div>
              <a
                href={provider.docsUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="text-[12px] text-emerald-400 hover:underline font-[500] inline-flex items-center gap-[4px] w-fit"
              >
                API Anahtarı Al ({provider.docsLabel}) ↗
              </a>
            </div>
          );
        })}
      </div>

      <div className="rounded-[10px] border border-newBorder bg-newBgColorInner p-[20px] flex flex-col gap-[16px]">
        <div className="flex items-center justify-between gap-[12px] flex-wrap">
          <div className="text-[15px] font-[600] text-newTextColor">
            {activeConfig.name} Yapılandırması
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
              Postla bulut sunucularından çalıştığı için{' '}
              <code>localhost</code> / yerel IP adreslerine erişilemez; yalnızca
              internete açık HTTPS OpenAI-uyumlu uç noktalar (<code>/v1</code>)
              desteklenir.
            </span>
          </div>
        )}

        <div className="flex flex-col gap-[6px]">
          <label className="text-[13px] font-[500] text-newTextColor">
            API Anahtarı{' '}
            {!activeConfig.requiresApiKey && (
              <span className="text-textItemBlur font-[400]">
                (sunucunuz gerektiriyorsa opsiyonel)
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
                  ? `Mevcut kayıtlı anahtar: ${data.apiKeyMasked} (değiştirmek için yenisini yazın)`
                  : 'API anahtarınızı yapıştırın'
              }
              autoComplete="new-password"
              className="flex-1 h-[42px] px-[12px] rounded-[8px] border border-newBorder bg-newBgColor text-[14px] text-newTextColor outline-none focus:border-emerald-500 disabled:opacity-50"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              className="px-[12px] h-[42px] rounded-[8px] border border-newBorder bg-newBgColor text-[12px] text-newTextColor/80 hover:text-newTextColor"
            >
              {showKey ? 'Gizle' : 'Göster'}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-[10px]">
          <div className="flex items-center justify-between gap-[8px] flex-wrap">
            <label className="text-[13px] font-[500] text-newTextColor">
              Model Adı
            </label>
            {remoteModels.length > 0 && (
              <span className="text-[11px] text-emerald-400">
                {remoteModels.length} canlı model yüklendi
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
                  ? 'Yükleniyor...'
                  : remoteModels.length > 0
                  ? 'Yenile'
                  : 'Modelleri Getir'}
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
                  placeholder="Model ara... (örn. free, gemma, qwen, claude, llama)"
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
                    Sadece Ücretsiz ({freeCount})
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
                    Agent / Tool Uyumlu ({toolsCount})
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
                              Ücretsiz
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
                      İlk {visibleModels.length} model gösteriliyor — daha
                      spesifik arama yapabilirsiniz.
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-[16px] text-center text-[12px] text-textItemBlur flex flex-col items-center gap-[8px]">
                  <span>Seçili filtrelere uyan model bulunamadı.</span>
                  <button
                    type="button"
                    onClick={() => {
                      setModelSearch('');
                      setOnlyFree(false);
                      setOnlyTools(false);
                    }}
                    className="px-[10px] py-[4px] rounded-[6px] border border-newBorder bg-newBgColorInner text-newTextColor hover:bg-boxHover"
                  >
                    Filtreleri temizle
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
              {testing ? 'Test Ediliyor...' : 'Bağlantıyı Test Et'}
            </button>
            <button
              type="button"
              disabled={saving || testing || !model.trim()}
              onClick={handleSave}
              className="h-[40px] px-[20px] rounded-[8px] bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-[600] disabled:opacity-50"
            >
              {saving ? 'Kaydediliyor...' : 'Kaydet'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
