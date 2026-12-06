'use client';

import React, { FC, useCallback, useEffect, useMemo, useState } from 'react';
import EventEmitter from 'events';
import clsx from 'clsx';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useVariables } from '@gitroom/react/helpers/variable.context';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import {
  BillingPeriod,
  EARLY_ACCESS_PLAN_MAP,
  EARLY_ACCESS_PLANS,
  formatStorageSize,
  mbToBytes,
  PaidPlanTier,
  SelectedWaitlistPlan,
} from '@gitroom/nestjs-libraries/database/prisma/subscriptions/plan-limits';
import { getTierPricing } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/pricing';

export interface EarlyAccessModalPayload {
  trigger_source: string;
  defaultPlan?: SelectedWaitlistPlan;
  userEmail?: string;
  isAuthenticated?: boolean;
}

const earlyAccessEmitter = new EventEmitter();
let cachedUserEmail: string | undefined;

export const setCurrentUserEmail = (email?: string) => {
  cachedUserEmail = email || undefined;
};

export const getCurrentUserEmail = () => cachedUserEmail;

export const openEarlyAccessModal = (payload: EarlyAccessModalPayload) => {
  earlyAccessEmitter.emit('open', payload);
};

function parseWaitlistPlan(plan?: SelectedWaitlistPlan): {
  tier: PaidPlanTier;
  period: BillingPeriod;
} {
  if (!plan) {
    return { tier: 'pro', period: 'monthly' };
  }
  const [rawTier, rawPeriod] = plan.split('_');
  const tier: PaidPlanTier =
    rawTier === 'standard' ||
    rawTier === 'team' ||
    rawTier === 'pro' ||
    rawTier === 'ultimate'
      ? rawTier
      : 'pro';
  const period: BillingPeriod = rawPeriod === 'yearly' ? 'yearly' : 'monthly';
  return { tier, period };
}

export interface EarlyAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  trigger_source: string;
  defaultPlan?: SelectedWaitlistPlan;
  userEmail?: string;
  isAuthenticated?: boolean;
}

export const EarlyAccessModal: FC<EarlyAccessModalProps> = ({
  isOpen,
  onClose,
  trigger_source,
  defaultPlan = 'pro_monthly',
  userEmail,
  isAuthenticated,
}) => {
  const t = useT();
  const customFetch = useFetch();
  const { backendUrl } = useVariables();

  const resolvedEmail = userEmail || getCurrentUserEmail() || '';
  const authenticated = Boolean(isAuthenticated || resolvedEmail);

  const initialParsed = parseWaitlistPlan(defaultPlan);
  const [email, setEmail] = useState(resolvedEmail);
  const [selectedTier, setSelectedTier] = useState<PaidPlanTier>(
    initialParsed.tier
  );
  const [selectedPeriod, setSelectedPeriod] = useState<BillingPeriod>(
    initialParsed.period
  );
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'joined' | 'already_joined'>(
    'idle'
  );

  useEffect(() => {
    if (isOpen) {
      const parsed = parseWaitlistPlan(defaultPlan);
      setEmail(resolvedEmail);
      setSelectedTier(parsed.tier);
      setSelectedPeriod(parsed.period);
      setWebsite('');
      setError(null);
      setStatus('idle');
    }
  }, [isOpen, resolvedEmail, defaultPlan, trigger_source]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const triggerHint = useMemo(() => {
    switch (trigger_source) {
      case 'channel_limit':
        return t(
          'early_access_trigger_channel_limit',
          'Ücretsiz planda en fazla 3 sosyal medya kanalı bağlayabilirsin.'
        );
      case 'post_limit':
        return t(
          'early_access_trigger_post_limit',
          'Ücretsiz planda aylık 15 gönderi ve en fazla 7 gün ileri zamanlama sınırına ulaştın.'
        );
      case 'pro_feature_bulk_upload':
        return t(
          'early_access_trigger_bulk_upload',
          'Toplu yükleme (Bulk Upload) ücretli paket özelliğidir.'
        );
      case 'pro_feature_team_members':
        return t(
          'early_access_trigger_team_members',
          'Ekip üyesi ekleme Team, Pro ve Ultimate paketlerinde yer alır.'
        );
      case 'pro_feature_auto_first_comment':
        return t(
          'early_access_trigger_auto_first_comment',
          'Otomatik ilk yorum ücretli paket özelliğidir.'
        );
      case 'upload_size_limit':
        return t(
          'early_access_trigger_upload_size',
          'Daha yüksek dosya başına video yükleme limiti için paketini yükseltebilirsin (Pro: 4 GB, Ultimate: 5 GB).'
        );
      case 'storage_quota_limit':
        return t(
          'early_access_trigger_storage_quota',
          'Daha yüksek medya kütüphanesi depolama alanı ve saklama süresi için paketini yükseltebilirsin (25 GB – 500 GB).'
        );
      case 'ai_quota_limit':
        return t(
          'early_access_trigger_ai_quota',
          'Aylık daha yüksek yerleşik AI mesaj kotası için paketini yükseltebilir ya da Ayarlar → AI Sağlayıcı üzerinden kendi API anahtarınla sınırsız kullanabilirsin.'
        );
      case 'automation_quota_limit':
        return t(
          'early_access_trigger_automation_quota',
          'Aylık daha yüksek yorum → otomatik DM kotası için paketini yükseltebilirsin (1.000 – 30.000/ay).'
        );
      default:
        return null;
    }
  }, [trigger_source, t]);

  const activePlan = EARLY_ACCESS_PLAN_MAP[selectedTier];
  const selectedPlanValue: SelectedWaitlistPlan = `${selectedTier}_${selectedPeriod}`;

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (submitting) return;

      const trimmedEmail = (email || '').trim();
      if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        setError(
          t(
            'early_access_invalid_email',
            'Lütfen geçerli bir e-posta adresi gir.'
          )
        );
        return;
      }

      setSubmitting(true);
      setError(null);

      try {
        const payload = JSON.stringify({
          email: trimmedEmail,
          selected_plan: selectedPlanValue,
          trigger_source: trigger_source || 'pricing_page',
          ...(website ? { website } : {}),
        });

        const response = backendUrl
          ? await customFetch('/waitlist', {
              method: 'POST',
              body: payload,
            })
          : await fetch('/api/waitlist', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: payload,
            });

        if (response.status === 429) {
          setError(
            t(
              'early_access_rate_limited',
              'Çok fazla deneme yaptın. Lütfen kısa bir süre sonra tekrar dene.'
            )
          );
          return;
        }

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          setError(
            (typeof data?.message === 'string' && data.message) ||
              t(
                'early_access_generic_error',
                'Şu an listeye eklenemedi. Lütfen tekrar dene.'
              )
          );
          return;
        }

        const result = await response.json().catch(() => ({}));
        setStatus(result?.alreadyJoined ? 'already_joined' : 'joined');
      } catch {
        setError(
          t(
            'early_access_generic_error',
            'Şu an listeye eklenemedi. Lütfen tekrar dene.'
          )
        );
      } finally {
        setSubmitting(false);
      }
    },
    [
      submitting,
      email,
      selectedPlanValue,
      trigger_source,
      website,
      backendUrl,
      customFetch,
      t,
    ]
  );

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center p-[16px] bg-black/70 backdrop-blur-sm animate-fadeIn"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="early-access-modal-title"
    >
      <div
        className="relative w-full max-w-[520px] rounded-[20px] bg-newBgColorInner border border-newBorder p-[28px] sm:p-[32px] text-newTextColor shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)] flex flex-col gap-[20px]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t('early_access_close', 'Kapat')}
          className="absolute top-[18px] end-[18px] w-[32px] h-[32px] rounded-[8px] flex items-center justify-center text-textItemBlur hover:text-newTextColor hover:bg-boxHover transition-colors cursor-pointer"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
          >
            <path
              d="M18 6L6 18M6 6L18 18"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>

        <div className="flex flex-col gap-[10px]">
          <span className="inline-flex self-start items-center gap-[6px] px-[10px] py-[4px] rounded-full bg-[#0F3D36] border border-[#14B8A6]/35 text-[#5EEAD4] text-[11px] font-[700] tracking-[0.06em]">
            {t('early_access_badge', 'KURUCU ÜYE · %40 İNDİRİM')}
          </span>
          <h2
            id="early-access-modal-title"
            className="text-[24px] leading-[1.2] font-[700] tracking-[-0.02em] text-newTextColor pe-[24px]"
          >
            {t('early_access_title', 'Ücretli Planlar Çok Yakında Açılıyor 🚀')}
          </h2>
          <p className="text-[14px] leading-[1.6] text-textItemBlur">
            {t(
              'early_access_description',
              'Şu an beta sürecindeyiz. Ödeme sistemi açıldığında ömür boyu %40 Kurucu Üye indirimiyle başlamak için listeye katıl; ilk sana haber verelim.'
            )}
          </p>
        </div>

        {triggerHint && (
          <div className="rounded-[10px] bg-boxHover border border-newBorder px-[14px] py-[10px] text-[13px] text-newTextColor flex items-center gap-[10px]">
            <span className="w-[8px] h-[8px] rounded-full bg-[#14B8A6] shrink-0" />
            <span>{triggerHint}</span>
          </div>
        )}

        {status !== 'idle' ? (
          <div className="flex flex-col gap-[16px]">
            <div className="rounded-[12px] bg-[#0F3D36]/55 border border-[#14B8A6]/40 p-[16px] flex items-start gap-[12px]">
              <div className="w-[28px] h-[28px] rounded-full bg-[#14B8A6]/20 text-[#5EEAD4] flex items-center justify-center shrink-0 mt-[2px]">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <path
                    d="M5 13l4 4L19 7"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <p className="text-[14px] leading-[1.55] text-newTextColor font-[500]">
                {status === 'already_joined'
                  ? t(
                      'early_access_already_joined',
                      'Zaten listedesin, açıldığında ilk sana haber vereceğiz.'
                    )
                  : t(
                      'early_access_success',
                      'Listeye eklendin! Paketler açıldığında %40 Kurucu Üye indirim kodunla sana e-posta göndereceğiz.'
                    )}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full h-[44px] rounded-[10px] bg-btnSimple hover:bg-boxHover text-btnText text-[14px] font-[600] transition-colors cursor-pointer"
            >
              {t('early_access_close', 'Kapat')}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-[16px]">
            {/* Honeypot anti-spam field */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="hidden"
              aria-hidden="true"
            />

            <div className="flex flex-col gap-[8px]">
              <label className="text-[12px] font-[600] text-textItemBlur uppercase tracking-[0.04em]">
                {t('early_access_tier_label', 'Tercih edilen paket')}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-[8px]">
                {EARLY_ACCESS_PLANS.map((plan) => {
                  const tierPricing = getTierPricing(plan.id.toUpperCase());
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setSelectedTier(plan.id)}
                      className={clsx(
                        'px-[10px] py-[9px] rounded-[10px] border text-[12.5px] font-[600] text-center transition-colors cursor-pointer flex flex-col items-center gap-[2px]',
                        selectedTier === plan.id
                          ? 'bg-[#0F3D36]/70 border-[#14B8A6] text-[#5EEAD4]'
                          : 'bg-newBgColor border-newBorder text-textItemBlur hover:text-newTextColor'
                      )}
                    >
                      <span>{plan.name}</span>
                      <span className="text-[11px] opacity-80">
                        {plan.channels} kanal ·{' '}
                        {formatStorageSize(mbToBytes(tierPricing.max_storage_mb))}
                      </span>
                      <span className="text-[10px] opacity-70">
                        {formatStorageSize(
                          mbToBytes(tierPricing.max_upload_size_mb)
                        )}{' '}
                        video
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-[8px]">
              <label className="text-[12px] font-[600] text-textItemBlur uppercase tracking-[0.04em]">
                {t('early_access_period_label', 'Ödeme dönemi')}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[8px]">
                <button
                  type="button"
                  onClick={() => setSelectedPeriod('monthly')}
                  className={clsx(
                    'px-[12px] py-[10px] rounded-[10px] border text-[12.5px] font-[600] text-start transition-colors cursor-pointer',
                    selectedPeriod === 'monthly'
                      ? 'bg-[#0F3D36]/70 border-[#14B8A6] text-[#5EEAD4]'
                      : 'bg-newBgColor border-newBorder text-textItemBlur hover:text-newTextColor'
                  )}
                >
                  {`${activePlan.name} Aylık ($${activePlan.monthlyUsd}/ay · ${activePlan.monthlyTry.toLocaleString('tr-TR')} TL/ay)`}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPeriod('yearly')}
                  className={clsx(
                    'px-[12px] py-[10px] rounded-[10px] border text-[12.5px] font-[600] text-start transition-colors cursor-pointer',
                    selectedPeriod === 'yearly'
                      ? 'bg-[#0F3D36]/70 border-[#14B8A6] text-[#5EEAD4]'
                      : 'bg-newBgColor border-newBorder text-textItemBlur hover:text-newTextColor'
                  )}
                >
                  {`${activePlan.name} Yıllık · 2 Ay Bedava ($${activePlan.yearlyUsd}/yıl · ${activePlan.yearlyTry.toLocaleString('tr-TR')} TL/yıl)`}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-[6px]">
              <label
                htmlFor="early-access-email"
                className="text-[12px] font-[600] text-textItemBlur uppercase tracking-[0.04em]"
              >
                {t('early_access_email_label', 'E-posta adresi')}
              </label>
              <input
                id="early-access-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t(
                  'early_access_email_placeholder',
                  'ornek@sirket.com'
                )}
                className="w-full h-[44px] px-[14px] rounded-[10px] bg-newBgColor border border-newBorder focus:border-[#14B8A6] text-[14px] text-newTextColor placeholder:text-textItemBlur/60 outline-none transition-colors"
              />
            </div>

            {error && (
              <div className="text-[13px] text-[#F97066] font-[500]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-[46px] rounded-[10px] bg-[#14B8A6] hover:bg-[#2DD4BF] disabled:opacity-60 text-[#042F2E] text-[14px] font-[700] transition-colors cursor-pointer flex items-center justify-center gap-[8px]"
            >
              {submitting
                ? t('early_access_submitting', 'Kaydediliyor...')
                : authenticated
                ? t('early_access_cta_auth', 'Listeye Katıl')
                : t('early_access_cta_guest', 'Erken Erişime Katıl')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export const EarlyAccessModalHost: FC = () => {
  const [modalState, setModalState] = useState<
    (EarlyAccessModalPayload & { open: boolean }) | null
  >(null);

  useEffect(() => {
    const handler = (payload: EarlyAccessModalPayload) => {
      setModalState({
        ...payload,
        open: true,
      });
    };
    earlyAccessEmitter.on('open', handler);
    return () => {
      earlyAccessEmitter.off('open', handler);
    };
  }, []);

  return (
    <EarlyAccessModal
      isOpen={!!modalState?.open}
      onClose={() => setModalState(null)}
      trigger_source={modalState?.trigger_source || 'pricing_page'}
      defaultPlan={modalState?.defaultPlan || 'pro_monthly'}
      userEmail={modalState?.userEmail}
      isAuthenticated={modalState?.isAuthenticated}
    />
  );
};
