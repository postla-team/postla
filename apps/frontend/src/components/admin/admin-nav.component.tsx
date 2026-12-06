'use client';

import React, { FC } from 'react';
import Link from 'next/link';
import clsx from 'clsx';

const ADMIN_TABS = [
  { id: 'users', href: '/admin/users', label: 'Kullanıcılar' },
  { id: 'waitlist', href: '/admin/waitlist', label: 'Bekleme Listesi' },
  { id: 'stats', href: '/admin/stats', label: 'İstatistikler' },
  { id: 'errors', href: '/admin/errors', label: 'Hatalar' },
  { id: 'ai', href: '/admin/ai', label: 'Yerleşik AI' },
] as const;

export const AdminNav: FC<{
  active: 'users' | 'waitlist' | 'stats' | 'errors' | 'ai';
}> = ({ active }) => {
  return (
    <nav className="flex flex-wrap items-center gap-[8px] border-b border-newTableBorder pb-[12px]">
      {ADMIN_TABS.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          className={clsx(
            'px-[12px] py-[6px] rounded-[8px] text-[13px] font-[600] border transition-colors',
            active === tab.id
              ? 'bg-[#0F3D36] border-[#14B8A6]/45 text-[#5EEAD4]'
              : 'bg-newBgColor border-newTableBorder text-textColor/75 hover:text-textColor hover:bg-boxHover'
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
};
