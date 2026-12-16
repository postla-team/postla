'use client';

import React, { FC, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { useVariables } from '@gitroom/react/helpers/variable.context';
import {
  BillingPeriod,
  EARLY_ACCESS_PLANS,
  FREE_PLAN_LIMITS,
  formatStorageSize,
  mbToBytes,
  PaidPlanTier,
  PLATFORM_IMAGE_LIMITS,
  PLATFORM_VIDEO_LIMITS,
} from '@gitroom/nestjs-libraries/database/prisma/subscriptions/plan-limits';
import {
  openEarlyAccessModal,
  setCurrentUserEmail,
} from '@gitroom/frontend/components/early-access/early-access.modal';
import { ProBadge } from '@gitroom/frontend/components/early-access/pro-badge';
import { POSTLA_CONTACT_EMAIL } from '@gitroom/frontend/components/legal/legal.shell';

const CheckIcon: FC<{ muted?: boolean }> = ({ muted }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="15"
    height="15"
    viewBox="0 0 24 24"
    fill="none"
    className={clsx(
      'shrink-0 mt-[3px]',
      muted ? 'text-[#64748B]' : 'text-[#14B8A6]'
    )}
    aria-hidden="true"
  >
    <path
      d="M5 13l4 4L19 7"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const PricingPage: FC<{
  userEmail?: string;
  isAuthenticated?: boolean;
  currentTier?: string;
  embedded?: boolean;
}> = ({
  userEmail,
  isAuthenticated = false,
  currentTier,
  embedded = false,
}) => {
  const t = useT();
  const { language, billingEnabled, frontEndUrl } = useVariables();
  const [period, setPeriod] = useState<BillingPeriod>('monthly');
  const [currency, setCurrency] = useState<'USD' | 'TRY'>(
    language === 'tr' ? 'TRY' : 'USD'
  );

  if (userEmail) {
    setCurrentUserEmail(userEmail);
  }

  const formatPrice = (usd: number, tryAmount: number) =>
    currency === 'TRY'
      ? `${tryAmount.toLocaleString('tr-TR')} TL`
      : `$${usd}`;

  const freePriceLabel = currency === 'TRY' ? '0 TL' : '$0';

  const freeFeatures = [
    t(
      'pricing_feat_free_channels',
      `Maksimum ${FREE_PLAN_LIMITS.maxChannels} bağlı sosyal medya kanalı`
    ),
    t(
      'pricing_feat_free_posts',
      `Aylık ${FREE_PLAN_LIMITS.maxPostsPerMonth} zamanlanabilir gönderi`
    ),
    t(
      'pricing_feat_free_horizon',
      `Maksimum ${FREE_PLAN_LIMITS.maxScheduleDaysAhead} gün ileri tarihli zamanlama`
    ),
    t(
      'pricing_feat_free_storage',
      `Dosya başına ${formatStorageSize(
        mbToBytes(FREE_PLAN_LIMITS.maxUploadSizeMb)
      )} video · ${formatStorageSize(
        mbToBytes(FREE_PLAN_LIMITS.maxStorageMb)
      )} depolama (${FREE_PLAN_LIMITS.mediaRetentionDays} gün)`
    ),
    t('pricing_feat_free_calendar', 'Görsel takvim ve canlı önizleme'),
    t(
      'pricing_feat_free_automations',
      `Aylık ${FREE_PLAN_LIMITS.maxAutomationRunsPerMonth} yorum → otomatik DM (Instagram & Facebook)`
    ),
  ];

  const handleJoinEarlyAccess = (tierId: PaidPlanTier) => {
    openEarlyAccessModal({
      trigger_source: 'pricing_page',
      defaultPlan: `${tierId}_${period}`,
      userEmail,
      isAuthenticated,
    });
  };

  // With billing on a plan opens the billing page, a visitor signs up first and
  // is sent back there. Without billing a plan joins the early access waitlist
  const billingHref = isAuthenticated
    ? '/billing'
    : frontEndUrl
    ? `/auth?returnUrl=${encodeURIComponent(`${frontEndUrl}/billing`)}`
    : '/auth';

  const content = (
    <div
      className={clsx(
        'w-full mx-auto flex flex-col gap-[32px]',
        embedded
          ? 'max-w-[1160px] py-[12px]'
          : 'max-w-[1240px] px-[20px] py-[44px]'
      )}
    >
      <div className="flex flex-col items-center text-center gap-[14px]">
        <span className="inline-flex items-center gap-[8px] px-[12px] py-[5px] rounded-full bg-[#0F3D36] border border-[#14B8A6]/35 text-[#5EEAD4] text-[11px] font-[700] tracking-[0.06em]">
          {t('pricing_badge', 'BETA · KURUCU ÜYE ERKEN ERİŞİMİ')}
        </span>
        <h1 className="text-[30px] sm:text-[42px] leading-[1.15] font-[700] tracking-[-0.03em] text-newTextColor max-w-[740px]">
          {t(
            'pricing_headline',
            'Ücretsiz başla. Ömür boyu %40 Kurucu Üye indirimini yakala.'
          )}
        </h1>
        <p className="text-[15px] leading-[1.6] text-textItemBlur max-w-[640px]">
          {billingEnabled
            ? t(
                'pricing_subheadline_billing',
                "Postla'yı ücretsiz dene, hazır olduğunda ömür boyu %40 Kurucu Üye indirimiyle istediğin pakete geç."
              )
            : t(
                'pricing_subheadline',
                "Beta sürecinde Postla'yı ücretsiz deneyimle. Ödeme sistemi açıldığında ömür boyu %40 Kurucu Üye indirimiyle geçmek istediğin paketi şimdiden seç."
              )}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-[12px] mt-[6px]">
          <div className="inline-flex p-[4px] rounded-[10px] bg-newBgColorInner border border-newBorder">
            <button
              type="button"
              onClick={() => setPeriod('monthly')}
              className={clsx(
                'px-[14px] py-[6px] rounded-[7px] text-[13px] font-[600] transition-colors cursor-pointer',
                period === 'monthly'
                  ? 'bg-[#0F3D36] text-[#5EEAD4]'
                  : 'text-textItemBlur hover:text-newTextColor'
              )}
            >
              {t('billing_monthly', 'Aylık')}
            </button>
            <button
              type="button"
              onClick={() => setPeriod('yearly')}
              className={clsx(
                'px-[14px] py-[6px] rounded-[7px] text-[13px] font-[600] transition-colors cursor-pointer flex items-center gap-[6px]',
                period === 'yearly'
                  ? 'bg-[#0F3D36] text-[#5EEAD4]'
                  : 'text-textItemBlur hover:text-newTextColor'
              )}
            >
              <span>{t('billing_yearly', 'Yıllık')}</span>
              <span className="text-[11px] px-[7px] py-[1px] rounded-full bg-[#14B8A6]/20 text-[#5EEAD4]">
                {t('billing_two_months_free', '2 Ay Bedava')}
              </span>
            </button>
          </div>

          <div className="inline-flex p-[4px] rounded-[10px] bg-newBgColorInner border border-newBorder">
            {(['TRY', 'USD'] as const).map((curr) => (
              <button
                key={curr}
                type="button"
                onClick={() => setCurrency(curr)}
                className={clsx(
                  'px-[10px] py-[6px] rounded-[7px] text-[12px] font-[700] transition-colors cursor-pointer',
                  currency === curr
                    ? 'bg-boxFocused text-textItemFocused'
                    : 'text-textItemBlur hover:text-newTextColor'
                )}
              >
                {curr === 'TRY' ? '₺ TRY' : '$ USD'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Instagram, Facebook & YouTube account limit notice */}
      <div className="rounded-[14px] bg-newBgColorInner/70 border border-newBorder px-[18px] py-[12px] flex flex-col gap-[4px] text-[12.5px]">
        <div className="font-[600] text-newTextColor">
          {t(
            'billing_meta_limit_notice_title',
            'Instagram, Facebook ve YouTube hesap sınırları hakkında bilgilendirme'
          )}
        </div>
        <div className="text-textItemBlur">
          {t(
            'billing_meta_limit_notice_body',
            'Instagram, Facebook ve YouTube kanalları için şu anda geçerli olan hesap sınırları geçicidir. İşletme kuruluşu tamamlandıktan ve ilgili platformların gerekli onayları alındıktan sonra (YouTube API incelemesi ile Instagram ve Facebook API erişimi) bu sınırlar kaldırılacaktır. Kaldırılma tarihi, söz konusu onay süreçlerinin sonuçlanmasına bağlıdır ve sitemiz üzerinden duyurulacaktır.'
          )}
        </div>
      </div>

      {/* 4 Paid Tiers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-[18px] items-stretch">
        {EARLY_ACCESS_PLANS.map((plan) => {
          const discountedPrice =
            period === 'monthly'
              ? formatPrice(plan.monthlyUsd, plan.monthlyTry)
              : formatPrice(plan.yearlyUsd, plan.yearlyTry);
          const regularPrice =
            period === 'monthly'
              ? formatPrice(plan.regularMonthlyUsd, plan.regularMonthlyTry)
              : formatPrice(plan.regularYearlyUsd, plan.regularYearlyTry);
          const ctaClassName = clsx(
            'w-full h-[44px] rounded-[10px] text-[13.5px] font-[700] flex items-center justify-center transition-colors cursor-pointer',
            plan.popular
              ? 'bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#042F2E]'
              : 'bg-[#0F3D36] hover:bg-[#134E45] border border-[#14B8A6]/40 text-[#5EEAD4]'
          );

          return (
            <div
              key={plan.id}
              className={clsx(
                'rounded-[20px] bg-newBgColorInner p-[24px] flex flex-col justify-between gap-[24px] relative',
                plan.popular
                  ? 'border border-[#14B8A6]/65 shadow-[0_24px_60px_-24px_rgba(20,184,166,0.28)]'
                  : 'border border-newBorder'
              )}
              style={
                plan.popular
                  ? {
                      backgroundImage:
                        'radial-gradient(ellipse 80% 45% at 50% 0%, rgba(20, 184, 166, 0.13), transparent 70%)',
                    }
                  : undefined
              }
            >
              <div className="flex flex-col gap-[16px]">
                <div className="flex items-center justify-between gap-[8px] flex-wrap">
                  <div className="flex items-center gap-[8px]">
                    <h2 className="text-[20px] font-[700] text-newTextColor">
                      {plan.name}
                    </h2>
                    {plan.popular && <ProBadge showLock={false} />}
                  </div>

                  <div className="flex items-center gap-[6px]">
                    {plan.popular && (
                      <span className="px-[8px] py-[3px] rounded-full bg-[#14B8A6] text-[#042F2E] text-[10.5px] font-[700]">
                        {t('pricing_popular', 'Popüler')}
                      </span>
                    )}
                    <span className="px-[8px] py-[3px] rounded-full bg-[#0F3D36] border border-[#14B8A6]/40 text-[#5EEAD4] text-[10.5px] font-[700]">
                      %40 Kurucu
                    </span>
                  </div>
                </div>

                <div className="flex items-baseline gap-[8px] flex-wrap">
                  <span className="text-[34px] leading-none font-[700] tracking-[-0.03em] text-newTextColor">
                    {discountedPrice}
                  </span>
                  <span className="text-[13px] text-textItemBlur">
                    {period === 'monthly'
                      ? t('pricing_per_month', '/ay')
                      : t('pricing_per_year', '/yıl')}
                  </span>
                  <span className="text-[14px] text-textItemBlur line-through opacity-60">
                    {regularPrice}
                  </span>
                </div>

                <p className="text-[13px] leading-[1.55] text-textItemBlur min-h-[40px]">
                  {plan.subtitle}
                </p>

                <ul className="flex flex-col gap-[10px] pt-[12px] border-t border-newBorder">
                  {plan.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-[9px] text-[13px] leading-[1.45] text-newTextColor"
                    >
                      <CheckIcon />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {billingEnabled ? (
                <Link href={billingHref} className={ctaClassName}>
                  {currentTier === plan.id.toUpperCase()
                    ? t(
                        'pricing_cta_current_plan',
                        'Mevcut Plan · Faturalamayı Yönet'
                      )
                    : t('pricing_cta_choose_plan', 'Planı Seç (%40 İndirim)')}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => handleJoinEarlyAccess(plan.id)}
                  className={ctaClassName}
                >
                  {t('pricing_pro_cta', 'Erken Erişime Katıl (%40 İndirim)')}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Free Beta Strip */}
      <div className="rounded-[18px] bg-newBgColorInner border border-newBorder p-[22px] sm:p-[26px] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-[20px]">
        <div className="flex flex-col gap-[12px] flex-1">
          <div className="flex flex-wrap items-center gap-[10px]">
            <h2 className="text-[19px] font-[700] text-newTextColor">
              {t('pricing_free_name', 'Free')}
            </h2>
            <span className="px-[9px] py-[2px] rounded-full bg-boxHover border border-newBorder text-[11px] font-[600] text-textItemBlur">
              {currentTier === 'FREE' ? 'Mevcut Plan · Beta' : 'Beta'}
            </span>
            <div className="flex items-baseline gap-[4px] ms-[4px]">
              <span className="text-[22px] font-[700] text-newTextColor">
                {freePriceLabel}
              </span>
              <span className="text-[12.5px] text-textItemBlur">
                {period === 'monthly'
                  ? t('pricing_per_month', '/ay')
                  : t('pricing_per_year', '/yıl')}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-[16px] gap-y-[8px]">
            {freeFeatures.map((feat) => (
              <div
                key={feat}
                className="flex items-start gap-[8px] text-[13px] text-textItemBlur"
              >
                <CheckIcon muted />
                <span>{feat}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="shrink-0">
          {isAuthenticated ? (
            <Link
              href="/launches"
              className="px-[20px] h-[44px] rounded-[10px] bg-btnSimple hover:bg-boxHover border border-newBorder text-btnText text-[13.5px] font-[600] inline-flex items-center justify-center transition-colors w-full lg:w-auto"
            >
              {t('pricing_free_cta_current', 'Mevcut Planın · Uygulamaya Dön')}
            </Link>
          ) : (
            <Link
              href="/auth"
              className="px-[22px] h-[44px] rounded-[10px] bg-btnSimple hover:bg-boxHover border border-newBorder text-btnText text-[13.5px] font-[600] inline-flex items-center justify-center transition-colors w-full lg:w-auto"
            >
              {t('pricing_free_cta_guest', 'Ücretsiz Başla')}
            </Link>
          )}
        </div>
      </div>

      {/* Image & video platform API limits info strip */}
      <div className="rounded-[14px] bg-newBgColorInner/70 border border-newBorder px-[18px] py-[12px] flex flex-col gap-[6px] text-[12px] text-textItemBlur">
        <div className="flex flex-wrap items-center gap-x-[10px] gap-y-[4px]">
          <span className="font-[600] text-newTextColor">
            {t('platform_video_limits_title', 'Platform Video Sınırları')}:
          </span>
          <span>
            {PLATFORM_VIDEO_LIMITS.map(
              (item) => `${item.platform}: ${item.limit}`
            ).join(' · ')}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-[10px] gap-y-[4px]">
          <span className="font-[600] text-newTextColor">
            {t(
              'pricing_image_limits_prefix',
              'Görsel yükleme limiti: Free 20 MB · Ücretli planlar 50 MB'
            )}
          </span>
          <span className="text-textItemBlur/60">·</span>
          <span>
            {t('platform_image_limits_title', 'Platform Görsel Sınırları')}:{' '}
            {PLATFORM_IMAGE_LIMITS.map(
              (item) => `${item.platform}: ${item.limit}`
            ).join(' · ')}
          </span>
        </div>
        <div className="text-[11.5px] text-textItemBlur/80">
          {t(
            'platform_image_limits_note',
            'JPEG/PNG/WebP görseller yüklenirken otomatik optimize edilir; GIF dosyaları orijinal boyutunda kalır.'
          )}
        </div>
      </div>
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <div
      className="min-h-screen w-full bg-[#090D12] text-[#F8FAFC] flex flex-col"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 65% 45% at 85% 0%, rgba(20, 184, 166, 0.14), transparent 70%)',
      }}
    >
      <header className="w-full border-b border-[#1E293B] bg-[#090D12]/80 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-[1240px] mx-auto px-[20px] py-[14px] flex flex-wrap items-center justify-between gap-[16px]">
          <Link
            href="/"
            className="flex items-center gap-[10px] text-[#F8FAFC] hover:opacity-90 transition-opacity"
          >
            <img
              src="/logo.svg"
              alt="Postla"
              width={34}
              height={34}
              className="w-[34px] h-[34px] rounded-[8px]"
            />
            <span className="text-[18px] font-[700] tracking-[-0.02em]">
              Postla
            </span>
          </Link>

          <nav className="flex flex-wrap items-center gap-[8px]">
            <Link
              href="/pricing"
              className="px-[12px] py-[6px] rounded-[8px] text-[13px] font-[500] bg-[#0F3D36] border border-[#14B8A6]/40 text-[#5EEAD4]"
            >
              {t('pricing_nav', 'Fiyatlandırma')}
            </Link>
            <Link
              href="/privacy"
              className="px-[12px] py-[6px] rounded-[8px] text-[13px] font-[500] text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#10161F] transition-colors"
            >
              Privacy Policy
            </Link>
            {isAuthenticated ? (
              <Link
                href="/launches"
                className="ml-[4px] px-[14px] py-[6px] rounded-[8px] text-[13px] font-[600] bg-[#14B8A6] text-[#042F2E] hover:bg-[#2DD4BF] transition-colors"
              >
                {t('calendar', 'Calendar')}
              </Link>
            ) : (
              <>
                <Link
                  href="/auth/login"
                  className="px-[12px] py-[6px] rounded-[8px] text-[13px] font-[500] text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#10161F] transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/auth"
                  className="ml-[4px] px-[14px] py-[6px] rounded-[8px] text-[13px] font-[600] bg-[#14B8A6] text-[#042F2E] hover:bg-[#2DD4BF] transition-colors"
                >
                  {t('pricing_free_cta_guest', 'Ücretsiz Başla')}
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1 w-full flex flex-col justify-center">
        {content}
      </main>

      <footer className="w-full border-t border-[#1E293B] bg-[#090D12]">
        <div className="max-w-[1240px] mx-auto px-[20px] py-[24px] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-[12px] text-[12px] text-[#94A3B8]">
          <div>
            Postla · Open Source (GNU AGPL-3.0) · Based on Postiz, © 2025 Nevo
            David · No warranty
          </div>
          <div className="flex flex-wrap items-center gap-[14px]">
            <Link
              href="/privacy"
              className="underline hover:text-[#34D399] transition-colors"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms"
              className="underline hover:text-[#34D399] transition-colors"
            >
              Terms of Service
            </Link>
            <Link
              href="/data-deletion"
              className="underline hover:text-[#34D399] transition-colors"
            >
              Data Deletion
            </Link>
            <a
              href={`mailto:${POSTLA_CONTACT_EMAIL}`}
              className="underline hover:text-[#34D399] transition-colors"
            >
              {POSTLA_CONTACT_EMAIL}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
