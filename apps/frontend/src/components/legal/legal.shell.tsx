import Link from 'next/link';
import type { ReactNode } from 'react';
import clsx from 'clsx';

export const POSTLA_CONTACT_EMAIL =
  process.env.NEXT_PUBLIC_CONTACT_EMAIL || 'support@usepostla.com';

export const POSTLA_REPO_URL =
  process.env.NEXT_PUBLIC_REPO_URL || 'https://github.com/postla-team/postla';

const NAV_ITEMS = [
  { id: 'home', href: '/', label: 'Home' },
  { id: 'pricing', href: '/pricing', label: 'Pricing' },
  { id: 'privacy', href: '/privacy', label: 'Privacy Policy' },
  { id: 'terms', href: '/terms', label: 'Terms of Service' },
  { id: 'data-deletion', href: '/data-deletion', label: 'Data Deletion' },
] as const;

export function LegalSection({
  id,
  title,
  children,
}: {
  id?: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="flex flex-col gap-[10px]">
      <h2 className="text-[18px] font-[600] tracking-[-0.01em] text-[#F8FAFC]">
        {title}
      </h2>
      <div className="text-[14px] leading-[1.7] text-[#CBD5E1] flex flex-col gap-[10px]">
        {children}
      </div>
    </section>
  );
}

export function LegalShell({
  active,
  title,
  subtitle,
  lastUpdated,
  children,
}: {
  active: 'home' | 'pricing' | 'privacy' | 'terms' | 'data-deletion';
  title: string;
  subtitle: string;
  lastUpdated: string;
  children: ReactNode;
}) {
  return (
    <div
      className="min-h-screen w-full bg-[#090D12] text-[#F8FAFC] flex flex-col"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 65% 45% at 85% 0%, rgba(20, 184, 166, 0.12), transparent 70%)',
      }}
    >
      <header className="w-full border-b border-[#1E293B] bg-[#090D12]/80 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-[960px] mx-auto px-[20px] py-[14px] flex flex-wrap items-center justify-between gap-[16px]">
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
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className={clsx(
                  'px-[12px] py-[6px] rounded-[8px] text-[13px] font-[500] transition-colors border',
                  active === item.id
                    ? 'bg-[#0F3D36] border-[#14B8A6]/40 text-[#5EEAD4]'
                    : 'bg-transparent border-transparent text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#10161F]'
                )}
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/auth/login"
              className="ml-[4px] px-[14px] py-[6px] rounded-[8px] text-[13px] font-[600] bg-[#14B8A6] text-[#042F2E] hover:bg-[#2DD4BF] transition-colors"
            >
              Sign In
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[820px] mx-auto px-[20px] py-[40px] flex flex-col gap-[24px]">
        <div className="flex flex-col gap-[10px]">
          <span className="inline-flex self-start items-center px-[10px] py-[4px] rounded-full bg-[#0F3D36] border border-[#14B8A6]/30 text-[#5EEAD4] text-[11px] font-[600] tracking-[0.06em]">
            LEGAL · POSTLA
          </span>
          <h1 className="text-[32px] sm:text-[38px] leading-[1.15] font-[700] tracking-[-0.025em] text-[#F8FAFC]">
            {title}
          </h1>
          <p className="text-[15px] leading-[1.6] text-[#94A3B8]">{subtitle}</p>
          <p className="text-[12px] text-[#64748B]">
            Last updated: {lastUpdated}
          </p>
        </div>

        <article className="rounded-[16px] bg-[#10161F] border border-[#1E293B] p-[24px] sm:p-[32px] flex flex-col gap-[24px] shadow-[0_20px_50px_-24px_rgba(0,0,0,0.6)]">
          {children}
        </article>
      </main>

      <footer className="w-full border-t border-[#1E293B] bg-[#090D12]">
        <div className="max-w-[960px] mx-auto px-[20px] py-[24px] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-[12px] text-[12px] text-[#94A3B8]">
          <div>
            Postla · Open Source (GNU AGPL-3.0) · Based on Postiz, © 2025 Nevo
            David · No warranty
          </div>
          <div className="flex flex-wrap items-center gap-[14px]">
            <a
              href={POSTLA_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-[#34D399] transition-colors"
            >
              Source Code
            </a>
            <a
              href={`${POSTLA_REPO_URL}/blob/main/LICENSE`}
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-[#34D399] transition-colors"
            >
              License (AGPL-3.0)
            </a>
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
}
