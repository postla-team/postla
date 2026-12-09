'use client';

import React, { FC, useCallback, useEffect, useState } from 'react';
import useSWR from 'swr';
import clsx from 'clsx';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useUser } from '@gitroom/frontend/components/layout/user.context';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { LoadingComponent } from '@gitroom/frontend/components/layout/loading';
import { AdminNav } from '@gitroom/frontend/components/admin/admin-nav.component';
import {
  BYOK_AI_PROVIDERS,
  BYOK_AI_PROVIDER_MAP,
  ByokAiProviderId,
  ByokRemoteModel,
  getByokAiErrorMessage,
} from '@gitroom/nestjs-libraries/ai/ai-providers.config';

interface ServerSlotApi {
  provider: ByokAiProviderId;
  enabled: boolean;
  model: string;
  baseUrl: string;
  hasApiKey: boolean;
  apiKeyMasked: string | null;
  keySource: 'db' | 'env' | 'none';
  cooldownRemainingSec: number;
}

interface ServerAiConfigResponse {
  enabled: boolean;
  configured: boolean;
  slots: ServerSlotApi[];
  defaultBaseUrls?: Partial<Record<ByokAiProviderId, string>>;
}

interface EditableSlot extends ServerSlotApi {
  localId: string;
  apiKeyInput: string;
  clearApiKey: boolean;
}

let slotSeq = 0;
const nextLocalId = () => `slot-${++slotSeq}`;

const toEditableSlots = (slots: ServerSlotApi[]): EditableSlot[] =>
  slots.map((slot) => ({
    ...slot,
    localId: nextLocalId(),
    apiKeyInput: '',
    clearApiKey: false,
  }));

export const AdminAiComponent: FC = () => {
  const user = useUser();
  const fetch = useFetch();
  const toaster = useToaster();
  const t = useT();

  const [enabled, setEnabled] = useState(true);
  const [slots, setSlots] = useState<EditableSlot[]>([]);
  const [initialized, setInitialized] = useState(false);
  const [addProvider, setAddProvider] =
    useState<ByokAiProviderId>('cloudflare');
  const [saving, setSaving] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<
    Record<string, { ok: boolean; message: string }>
  >({});
  const [modelsOpenId, setModelsOpenId] = useState<string | null>(null);
  const [loadingModelsId, setLoadingModelsId] = useState<string | null>(null);
  const [modelsBySlot, setModelsBySlot] = useState<
    Record<string, ByokRemoteModel[]>
  >({});
  const [modelSearch, setModelSearch] = useState('');
  const [onlyFree, setOnlyFree] = useState(true);
  const [onlyTools, setOnlyTools] = useState(true);

  const { data, isLoading, mutate } = useSWR<ServerAiConfigResponse>(
    user?.isSuperAdmin ? '/admin/ai-config' : null,
    async (url: string) => {
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error('Failed to load AI config');
      }
      return res.json();
    },
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  useEffect(() => {
    if (!data || initialized) {
      return;
    }
    setEnabled(data.enabled);
    setSlots(toEditableSlots(data.slots || []));
    setInitialized(true);
  }, [data, initialized]);

  const updateSlot = useCallback(
    (localId: string, patch: Partial<EditableSlot>) => {
      setSlots((prev) =>
        prev.map((s) => (s.localId === localId ? { ...s, ...patch } : s))
      );
    },
    []
  );

  const moveSlot = useCallback((index: number, delta: -1 | 1) => {
    setSlots((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) {
        return prev;
      }
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  }, []);

  const removeSlot = useCallback((localId: string) => {
    setSlots((prev) => prev.filter((s) => s.localId !== localId));
  }, []);

  const addSingleSlot = useCallback(
    (providerId: ByokAiProviderId) => {
      const cfg = BYOK_AI_PROVIDER_MAP[providerId];
      const defaultUrl = data?.defaultBaseUrls?.[providerId] || cfg.baseUrl;
      setSlots((prev) => [
        ...prev,
        {
          localId: nextLocalId(),
          provider: providerId,
          enabled: true,
          model: cfg.defaultModel,
          baseUrl: defaultUrl,
          hasApiKey: false,
          apiKeyMasked: null,
          keySource: 'none',
          cooldownRemainingSec: 0,
          apiKeyInput: '',
          clearApiKey: false,
        },
      ]);
    },
    [data?.defaultBaseUrls]
  );

  const addRecommendedTriple = useCallback(() => {
    const order: ByokAiProviderId[] = ['cloudflare', 'openrouter', 'zai'];
    setEnabled(true);
    setSlots(
      order.map((providerId) => {
        const cfg = BYOK_AI_PROVIDER_MAP[providerId];
        const defaultUrl = data?.defaultBaseUrls?.[providerId] || cfg.baseUrl;
        return {
          localId: nextLocalId(),
          provider: providerId,
          enabled: true,
          model: cfg.defaultModel,
          baseUrl: defaultUrl,
          hasApiKey: false,
          apiKeyMasked: null,
          keySource: 'none',
          cooldownRemainingSec: 0,
          apiKeyInput: '',
          clearApiKey: false,
        };
      })
    );
  }, [data?.defaultBaseUrls]);

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      const res = await fetch('/admin/ai-config', {
        method: 'POST',
        body: JSON.stringify({
          enabled,
          slots: slots.map((s) => ({
            provider: s.provider,
            enabled: s.enabled,
            model: s.model,
            baseUrl: BYOK_AI_PROVIDER_MAP[s.provider].requiresBaseUrl
              ? s.baseUrl
              : undefined,
            apiKey: s.apiKeyInput.trim() || undefined,
            clearApiKey: s.clearApiKey || undefined,
          })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          getByokAiErrorMessage(
            t,
            json,
            t('ai_provider_save_failed', 'Could not save settings.')
          )
        );
      }
      setEnabled(Boolean(json.enabled));
      setSlots(toEditableSlots(json.slots || []));
      setTestResults({});
      await mutate(json, false);
      toaster.show('Yerleşik AI fallback zinciri kaydedildi.', 'success');
    } catch (err: any) {
      toaster.show(err?.message || 'Kaydedilemedi.', 'warning');
    } finally {
      setSaving(false);
    }
  }, [enabled, slots, fetch, mutate, toaster, t]);

  const handleTestSlot = useCallback(
    async (slot: EditableSlot) => {
      setTestingId(slot.localId);
      try {
        const res = await fetch('/admin/ai-config/test', {
          method: 'POST',
          body: JSON.stringify({
            provider: slot.provider,
            model: slot.model,
            baseUrl: BYOK_AI_PROVIDER_MAP[slot.provider].requiresBaseUrl
              ? slot.baseUrl
              : undefined,
            apiKey: slot.apiKeyInput.trim() || undefined,
            clearApiKey: slot.clearApiKey || undefined,
          }),
        });
        const json = await res.json().catch(() => ({}));
        setTestResults((prev) => ({
          ...prev,
          [slot.localId]: json?.ok
            ? {
                ok: true,
                message: `Başarılı (${json.latencyMs ?? 0}ms) · Yanıt: "${
                  json.reply || 'OK'
                }"`,
              }
            : {
                ok: false,
                message: getByokAiErrorMessage(
                  t,
                  json,
                  t('ai_provider_test_failed', 'Connection test failed.')
                ),
              },
        }));
      } catch (err: any) {
        setTestResults((prev) => ({
          ...prev,
          [slot.localId]: {
            ok: false,
            message: err?.message || 'Test başarısız oldu.',
          },
        }));
      } finally {
        setTestingId(null);
      }
    },
    [fetch, t]
  );

  const handleFetchModels = useCallback(
    async (slot: EditableSlot) => {
      setLoadingModelsId(slot.localId);
      setModelsOpenId(slot.localId);
      setModelSearch('');
      setOnlyFree(slot.provider === 'openrouter');
      setOnlyTools(slot.provider === 'openrouter');
      try {
        const res = await fetch('/admin/ai-config/models', {
          method: 'POST',
          body: JSON.stringify({
            provider: slot.provider,
            apiKey: slot.apiKeyInput.trim() || undefined,
            baseUrl: BYOK_AI_PROVIDER_MAP[slot.provider].requiresBaseUrl
              ? slot.baseUrl.trim() || undefined
              : undefined,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json?.ok) {
          toaster.show(
            getByokAiErrorMessage(
              t,
              json,
              t(
                'ai_provider_models_fetch_failed',
                'Could not load the model list.'
              )
            ),
            'warning'
          );
          return;
        }
        setModelsBySlot((prev) => ({
          ...prev,
          [slot.localId]: Array.isArray(json.models) ? json.models : [],
        }));
      } catch (err: any) {
        toaster.show(err?.message || 'Model listesi alınamadı.', 'warning');
      } finally {
        setLoadingModelsId(null);
      }
    },
    [fetch, toaster, t]
  );

  if (!user?.isSuperAdmin) {
    return (
      <div className="p-[24px] text-center text-textColor/70">
        Bu sayfaya yalnızca Super Admin erişebilir.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[16px] max-w-[1040px]">
      <AdminNav active="ai" />

      <div className="rounded-[12px] border border-newBorder bg-newBgColor p-[18px] flex flex-wrap items-center justify-between gap-[14px]">
        <div className="flex flex-col gap-[4px]">
          <h1 className="text-[20px] font-[700] text-newTextColor">
            Postla Yerleşik AI & Fallback Zinciri
          </h1>
          <p className="text-[13px] text-textItemBlur">
            Kendi API anahtarını girmeyen kullanıcılar sırasıyla aşağıdaki
            sağlayıcıları kullanır. Bir sağlayıcı hata / limit verirse 60 sn
            beklemeye alınır ve otomatik sonrakine geçer. Modelleri dilediğin
            zaman yeniden derlemeden değiştirebilirsin.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEnabled((v) => !v)}
          className={clsx(
            'px-[14px] py-[8px] rounded-[8px] text-[13px] font-[700] border cursor-pointer transition-colors',
            enabled
              ? 'bg-[#0F3D36] border-[#14B8A6]/50 text-[#5EEAD4]'
              : 'bg-boxHover border-newBorder text-textItemBlur'
          )}
        >
          {enabled ? 'Yerleşik AI: AKTİF' : 'Yerleşik AI: KAPALI'}
        </button>
      </div>

      {isLoading && !initialized ? (
        <LoadingComponent />
      ) : (
        <>
          {slots.length === 0 && (
            <div className="rounded-[12px] border border-dashed border-newBorder bg-newBgColor p-[22px] flex flex-col items-start gap-[12px]">
              <div className="text-[14px] font-[600] text-newTextColor">
                Henüz tanımlı sunucu AI sağlayıcısı yok.
              </div>
              <p className="text-[13px] text-textItemBlur">
                İstersen tek tıkla önerilen Cloudflare Workers AI → OpenRouter →
                Z.ai üçlü zincirini ekleyebilirsin (Cloudflare Account ID sunucu
                ortamından otomatik doldurulur; OpenRouter hesabına tek seferlik
                $10 kredi yüklemek :free limitini 1.000 istek/güne çıkarır).
              </p>
              <button
                type="button"
                onClick={addRecommendedTriple}
                className="px-[14px] py-[8px] rounded-[8px] bg-[#14B8A6] text-[#042F2E] text-[13px] font-[700] cursor-pointer"
              >
                Cloudflare → OpenRouter → Z.ai Zincirini Ekle
              </button>
            </div>
          )}

          <div className="flex flex-col gap-[12px]">
            {slots.map((slot, index) => {
              const cfg = BYOK_AI_PROVIDER_MAP[slot.provider];
              const fetchedModels = modelsBySlot[slot.localId] || [];
              const hasFree = fetchedModels.some((m) => m.isFree !== undefined);
              const hasTools = fetchedModels.some(
                (m) => m.supportsTools !== undefined
              );
              const q = modelSearch.trim().toLowerCase();
              const visibleModels = fetchedModels.filter((m) => {
                if (hasFree && onlyFree && !m.isFree) return false;
                if (hasTools && onlyTools && !m.supportsTools) return false;
                if (q) {
                  return (
                    m.id.toLowerCase().includes(q) ||
                    m.name.toLowerCase().includes(q)
                  );
                }
                return true;
              });
              const testRes = testResults[slot.localId];

              return (
                <div
                  key={slot.localId}
                  className={clsx(
                    'rounded-[12px] border p-[16px] flex flex-col gap-[12px] bg-newBgColor',
                    slot.enabled
                      ? 'border-newBorder'
                      : 'border-newBorder/50 opacity-70'
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-[10px]">
                    <div className="flex items-center gap-[8px] flex-wrap">
                      <span className="px-[8px] py-[2px] rounded-full bg-[#0F3D36] border border-[#14B8A6]/40 text-[#5EEAD4] text-[11px] font-[700]">
                        {index === 0 ? '#1 Birincil' : `#${index + 1} Yedek`}
                      </span>
                      <span className="text-[15px] font-[700] text-newTextColor">
                        {cfg.nameKey ? t(cfg.nameKey, cfg.name) : cfg.name}
                      </span>
                      <a
                        href={cfg.docsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11.5px] text-emerald-400 hover:underline"
                      >
                        {cfg.docsLabel} ↗
                      </a>
                      {slot.cooldownRemainingSec > 0 && (
                        <span className="px-[8px] py-[2px] rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-[600]">
                          Cooldown: {slot.cooldownRemainingSec}s
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-[6px]">
                      <button
                        type="button"
                        onClick={() =>
                          updateSlot(slot.localId, { enabled: !slot.enabled })
                        }
                        className={clsx(
                          'px-[10px] py-[5px] rounded-[6px] text-[12px] font-[600] border cursor-pointer',
                          slot.enabled
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-boxHover border-newBorder text-textItemBlur'
                        )}
                      >
                        {slot.enabled ? 'Aktif' : 'Pasif'}
                      </button>
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => moveSlot(index, -1)}
                        className="px-[8px] py-[5px] rounded-[6px] border border-newBorder text-[12px] disabled:opacity-35 cursor-pointer"
                        title="Yukarı taşı"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={index === slots.length - 1}
                        onClick={() => moveSlot(index, 1)}
                        className="px-[8px] py-[5px] rounded-[6px] border border-newBorder text-[12px] disabled:opacity-35 cursor-pointer"
                        title="Aşağı taşı"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSlot(slot.localId)}
                        className="px-[10px] py-[5px] rounded-[6px] border border-red-500/35 text-red-400 text-[12px] cursor-pointer hover:bg-red-500/10"
                      >
                        Sil
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-[12px]">
                    <div className="flex flex-col gap-[6px]">
                      <div className="flex items-center justify-between gap-[8px]">
                        <label className="text-[12px] font-[600] text-textItemBlur">
                          Model ID
                        </label>
                        <button
                          type="button"
                          onClick={() => handleFetchModels(slot)}
                          disabled={loadingModelsId === slot.localId}
                          className="text-[11.5px] font-[600] text-[#5EEAD4] hover:underline cursor-pointer disabled:opacity-50"
                        >
                          {loadingModelsId === slot.localId
                            ? 'Modeller çekiliyor...'
                            : 'Canlı Modelleri Çek'}
                        </button>
                      </div>
                      <input
                        type="text"
                        value={slot.model}
                        onChange={(e) =>
                          updateSlot(slot.localId, { model: e.target.value })
                        }
                        placeholder={cfg.defaultModel}
                        className="h-[38px] px-[10px] rounded-[8px] bg-newBgColorInner border border-newBorder text-[13px] font-mono text-newTextColor outline-none focus:border-[#14B8A6]"
                      />
                      <div className="flex flex-wrap gap-[5px]">
                        {cfg.suggestedModels.map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() =>
                              updateSlot(slot.localId, { model: m })
                            }
                            className={clsx(
                              'px-[7px] py-[2px] rounded-[5px] text-[11px] font-mono border cursor-pointer',
                              slot.model === m
                                ? 'bg-[#0F3D36] border-[#14B8A6]/50 text-[#5EEAD4]'
                                : 'bg-newBgColorInner border-newBorder text-textItemBlur hover:text-newTextColor'
                            )}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col gap-[6px]">
                      <div className="flex items-center justify-between gap-[8px]">
                        <label className="text-[12px] font-[600] text-textItemBlur">
                          API Anahtarı {!cfg.requiresApiKey && '(Opsiyonel)'}
                        </label>
                        {slot.hasApiKey && !slot.clearApiKey && (
                          <button
                            type="button"
                            onClick={() =>
                              updateSlot(slot.localId, {
                                apiKeyInput: '',
                                clearApiKey: true,
                              })
                            }
                            className="text-[11px] text-red-400 hover:underline cursor-pointer"
                          >
                            Anahtarı Temizle
                          </button>
                        )}
                      </div>
                      <input
                        type="password"
                        value={slot.apiKeyInput}
                        onChange={(e) =>
                          updateSlot(slot.localId, {
                            apiKeyInput: e.target.value,
                            clearApiKey: false,
                          })
                        }
                        placeholder={
                          slot.clearApiKey
                            ? 'Anahtar silinecek (kaydedince)'
                            : slot.hasApiKey
                            ? `Kayıtlı (${slot.keySource.toUpperCase()}): ${
                                slot.apiKeyMasked
                              } — değiştirmek için yazın`
                            : 'API anahtarını girin'
                        }
                        className="h-[38px] px-[10px] rounded-[8px] bg-newBgColorInner border border-newBorder text-[13px] font-mono text-newTextColor outline-none focus:border-[#14B8A6]"
                      />
                      {cfg.requiresBaseUrl && (
                        <input
                          type="text"
                          value={slot.baseUrl}
                          onChange={(e) =>
                            updateSlot(slot.localId, {
                              baseUrl: e.target.value,
                            })
                          }
                          placeholder={
                            cfg.baseUrlPlaceholder ||
                            cfg.baseUrl ||
                            'https://...'
                          }
                          className="h-[36px] px-[10px] rounded-[8px] bg-newBgColorInner border border-newBorder text-[12.5px] font-mono text-newTextColor outline-none focus:border-[#14B8A6]"
                        />
                      )}
                    </div>
                  </div>

                  {modelsOpenId === slot.localId &&
                    fetchedModels.length > 0 && (
                      <div className="rounded-[10px] border border-newBorder bg-newBgColorInner p-[10px] flex flex-col gap-[8px]">
                        <div className="flex flex-wrap items-center gap-[8px]">
                          <input
                            type="text"
                            value={modelSearch}
                            onChange={(e) => setModelSearch(e.target.value)}
                            placeholder="Model ara..."
                            className="flex-1 min-w-[180px] h-[32px] px-[10px] rounded-[6px] bg-newBgColor border border-newBorder text-[12px] text-newTextColor outline-none"
                          />
                          {hasFree && (
                            <button
                              type="button"
                              onClick={() => setOnlyFree((v) => !v)}
                              className={clsx(
                                'px-[8px] py-[4px] rounded-[6px] text-[11px] font-[600] border cursor-pointer',
                                onlyFree
                                  ? 'bg-[#0F3D36] border-[#14B8A6]/45 text-[#5EEAD4]'
                                  : 'border-newBorder text-textItemBlur'
                              )}
                            >
                              Sadece Ücretsiz
                            </button>
                          )}
                          {hasTools && (
                            <button
                              type="button"
                              onClick={() => setOnlyTools((v) => !v)}
                              className={clsx(
                                'px-[8px] py-[4px] rounded-[6px] text-[11px] font-[600] border cursor-pointer',
                                onlyTools
                                  ? 'bg-[#0F3D36] border-[#14B8A6]/45 text-[#5EEAD4]'
                                  : 'border-newBorder text-textItemBlur'
                              )}
                            >
                              Tool Destekli
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setModelsOpenId(null)}
                            className="text-[11px] text-textItemBlur hover:text-newTextColor cursor-pointer px-[6px]"
                          >
                            Kapat
                          </button>
                        </div>
                        <div className="max-h-[190px] overflow-y-auto flex flex-col gap-[4px]">
                          {visibleModels.slice(0, 80).map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => {
                                updateSlot(slot.localId, { model: m.id });
                                setModelsOpenId(null);
                              }}
                              className="text-start px-[8px] py-[5px] rounded-[6px] hover:bg-boxHover flex items-center justify-between gap-[8px] text-[12px] cursor-pointer"
                            >
                              <span className="font-mono text-newTextColor truncate">
                                {m.id}
                              </span>
                              <span className="text-[11px] text-textItemBlur shrink-0">
                                {[
                                  m.isFree ? 'FREE' : null,
                                  m.supportsTools ? 'tools' : null,
                                  m.contextLength
                                    ? `${Math.round(m.contextLength / 1000)}K`
                                    : null,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            </button>
                          ))}
                          {visibleModels.length === 0 && (
                            <div className="text-[12px] text-textItemBlur py-[8px] text-center">
                              Filtreye uyan model bulunamadı.
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                  <div className="flex flex-wrap items-center justify-between gap-[10px] pt-[4px]">
                    <button
                      type="button"
                      disabled={testingId === slot.localId}
                      onClick={() => handleTestSlot(slot)}
                      className="px-[12px] py-[6px] rounded-[7px] border border-newBorder hover:bg-boxHover text-[12px] font-[600] text-newTextColor cursor-pointer disabled:opacity-50"
                    >
                      {testingId === slot.localId
                        ? 'Test ediliyor...'
                        : 'Slotu Test Et'}
                    </button>
                    {testRes && (
                      <span
                        className={clsx(
                          'text-[12px] font-[500]',
                          testRes.ok ? 'text-emerald-400' : 'text-red-400'
                        )}
                      >
                        {testRes.message}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-[12px] pt-[6px] border-t border-newBorder">
            <div className="flex items-center gap-[8px]">
              <select
                value={addProvider}
                onChange={(e) =>
                  setAddProvider(e.target.value as ByokAiProviderId)
                }
                className="h-[38px] px-[10px] rounded-[8px] bg-newBgColor border border-newBorder text-[13px] text-newTextColor outline-none"
              >
                {BYOK_AI_PROVIDERS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nameKey ? t(p.nameKey, p.name) : p.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => addSingleSlot(addProvider)}
                className="h-[38px] px-[14px] rounded-[8px] border border-newBorder bg-btnSimple hover:bg-boxHover text-[13px] font-[600] text-newTextColor cursor-pointer"
              >
                + Sağlayıcı Ekle
              </button>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="h-[42px] px-[20px] rounded-[9px] bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#042F2E] text-[13.5px] font-[700] cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Kaydediliyor...' : 'Kaydet (Anında Geçerli)'}
            </button>
          </div>
        </>
      )}
    </div>
  );
};
