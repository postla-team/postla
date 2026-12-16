import { getT } from '@gitroom/react/translation/get.translation.service.backend';

export const dynamic = 'force-dynamic';
import Link from 'next/link';
import { ReactNode } from 'react';
import loadDynamic from 'next/dynamic';
import { AttributionComponent } from '@gitroom/frontend/components/auth/attribution.component';
import { LogoTextComponent } from '@gitroom/frontend/components/ui/logo-text.component';
import { MantineWrapper } from '@gitroom/react/helpers/mantine.wrapper';
import { Toaster } from '@gitroom/react/toaster/toaster';
const ReturnUrlComponent = loadDynamic(() => import('./return.url.component'));
export default async function AuthLayout({
  children,
}: {
  children: ReactNode;
}) {
  const t = await getT();

  return (
    <MantineWrapper>
      <Toaster />
      <div
        className="bg-[#090D12] relative flex flex-1 min-h-screen w-screen text-[#F8FAFC] overflow-x-hidden"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 65% 55% at 85% 15%, rgba(20, 184, 166, 0.14), transparent 70%)',
        }}
      >
        <ReturnUrlComponent />
        <AttributionComponent />
        <div className="max-w-[1120px] mx-auto w-full flex flex-col lg:flex-row items-center justify-center gap-[48px] px-[24px] py-[32px]">
          <div className="w-full max-w-[460px] rounded-[20px] bg-[#10161F] border border-[#1E293B] p-[32px] sm:p-[40px] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)] flex flex-col justify-between gap-[28px]">
            <div className="flex flex-col gap-[24px]">
              <LogoTextComponent />
              <div className="flex">{children}</div>
            </div>
            <div className="pt-[16px] border-t border-[#1E293B] text-[12px] text-[#94A3B8] flex flex-col gap-[6px]">
              <div>
                Postla · Open Source (GNU AGPL-3.0) · Based on Postiz, © 2025
                Nevo David · No warranty
              </div>
              <div className="flex flex-wrap gap-x-[14px] gap-y-[6px]">
                <Link
                  href="/pricing"
                  className="underline hover:text-[#34D399] transition-colors"
                >
                  Pricing
                </Link>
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
                  href="https://github.com/postla-team/postla"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-[#34D399] transition-colors"
                >
                  Source Code
                </a>
                <a
                  href="https://github.com/postla-team/postla/blob/main/LICENSE"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-[#34D399] transition-colors"
                >
                  License (AGPL-3.0)
                </a>
              </div>
            </div>
          </div>

          <div className="hidden lg:flex flex-1 max-w-[480px] flex-col gap-[28px]">
            <div className="inline-flex self-start items-center gap-[8px] px-[12px] py-[5px] rounded-full bg-[#0F3D36] border border-[#14B8A6]/30 text-[#5EEAD4] text-[11px] font-[600] tracking-[0.06em]">
              OPEN SOURCE · GNU AGPL-3.0
            </div>
            <div className="flex flex-col gap-[12px]">
              <h2 className="text-[40px] leading-[1.15] font-[700] tracking-[-0.03em] text-[#F8FAFC]">
                Schedule smarter.{' '}
                <span className="text-[#14B8A6]">Grow everywhere.</span>
              </h2>
              <p className="text-[15px] leading-[1.6] text-[#94A3B8]">
                A calm, focused workspace to plan, preview, and publish across
                your social channels without the noise.
              </p>
            </div>
            <div className="flex flex-col border-t border-[#1E293B]">
              <div className="py-[16px] border-b border-[#1E293B] flex gap-[16px] items-start">
                <span className="text-[12px] font-[700] text-[#14B8A6] pt-[2px]">
                  01
                </span>
                <div>
                  <div className="text-[15px] font-[600] text-[#F8FAFC]">
                    Multi-Channel Calendar
                  </div>
                  <div className="text-[13px] text-[#94A3B8] mt-[3px]">
                    Plan and preview posts for X, Threads, Bluesky, Mastodon,
                    Telegram and Discord on one unified timeline.
                  </div>
                </div>
              </div>
              <div className="py-[16px] border-b border-[#1E293B] flex gap-[16px] items-start">
                <span className="text-[12px] font-[700] text-[#14B8A6] pt-[2px]">
                  02
                </span>
                <div>
                  <div className="text-[15px] font-[600] text-[#F8FAFC]">
                    AI Studio &amp; Agents
                  </div>
                  <div className="text-[13px] text-[#94A3B8] mt-[3px]">
                    Adapt copy per platform, repurpose threads, and connect your
                    workflow via MCP or CLI.
                  </div>
                </div>
              </div>
              <div className="py-[16px] border-b border-[#1E293B] flex gap-[16px] items-start">
                <span className="text-[12px] font-[700] text-[#14B8A6] pt-[2px]">
                  03
                </span>
                <div>
                  <div className="text-[15px] font-[600] text-[#F8FAFC]">
                    Team Analytics &amp; API
                  </div>
                  <div className="text-[13px] text-[#94A3B8] mt-[3px]">
                    Monitor engagement trends, collaborate with approvals, and
                    automate publishing with webhooks.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </MantineWrapper>
  );
}
