'use client';

import React, { FC } from 'react';
import clsx from 'clsx';
import { useT } from '@gitroom/react/translation/get.transation.service.client';

export const ProBadge: FC<{
  className?: string;
  showLock?: boolean;
}> = ({ className, showLock = true }) => {
  const t = useT();

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-[4px] px-[7px] py-[2px] rounded-full text-[10px] font-[700] tracking-[0.04em] leading-none',
        'bg-[#0F3D36] text-[#5EEAD4] border border-[#14B8A6]/35',
        'light:bg-[#E6F7F4] light:text-[#0F766E] light:border-[#0F766E]/30',
        className
      )}
    >
      {showLock && (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="10"
          height="10"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="4"
            y="11"
            width="16"
            height="10"
            rx="2"
            stroke="currentColor"
            strokeWidth="2.2"
          />
          <path
            d="M8 11V7a4 4 0 1 1 8 0v4"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      )}
      <span>{t('pro_badge', 'PRO')}</span>
    </span>
  );
};
