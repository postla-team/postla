import Link from 'next/link';
import {
  POSTLA_CONTACT_EMAIL,
  POSTLA_REPO_URL,
} from '@gitroom/frontend/components/legal/legal.shell';

const SUPPORTED_PLATFORMS = [
  { name: 'YouTube', icon: '/icons/platforms/youtube.png' },
  { name: 'Instagram', icon: '/icons/platforms/instagram.png' },
  { name: 'TikTok', icon: '/icons/platforms/tiktok.png' },
  { name: 'X (Twitter)', icon: '/icons/platforms/x.png' },
  { name: 'Facebook', icon: '/icons/platforms/facebook.png' },
  { name: 'Threads', icon: '/icons/platforms/threads.png' },
  { name: 'Pinterest', icon: '/icons/platforms/pinterest.png' },
  { name: 'LinkedIn', icon: '/icons/platforms/linkedin.png' },
  { name: 'Bluesky', icon: '/icons/platforms/bluesky.png' },
] as const;

const CAPABILITIES = [
  {
    tag: 'YOUTUBE STUDIO WORKFLOW',
    title: 'YouTube Video & Shorts Scheduling',
    description:
      'Upload videos directly from your Postla workspace, set titles, descriptions, tags, thumbnails, and visibility settings (Public, Unlisted, or Private), and schedule releases ahead of time.',
  },
  {
    tag: 'VISUAL TIMELINE',
    title: 'Multi-Channel Calendar',
    description:
      'Plan, preview, and organize campaigns across 28+ social networks from one unified calendar with real-time platform formatting previews.',
  },
  {
    tag: 'PERFORMANCE INSIGHTS',
    title: 'Channel & Post Analytics',
    description:
      'Monitor YouTube channel statistics, video views, and cross-platform engagement trends inside a single dashboard without switching tabs.',
  },
  {
    tag: 'AI & AUTOMATION',
    title: 'Comment-to-DM & AI Studio',
    description:
      'Automatically reply to Instagram & Facebook comments and send private DMs based on keywords, or connect AI assistants such as Claude via OAuth 2.0 MCP endpoints to draft and schedule approved content.',
  },
] as const;

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Create Your Workspace',
    description:
      'Sign up for free in seconds and organize your creator channels or brand accounts inside a dedicated workspace.',
  },
  {
    step: '02',
    title: 'Connect Channels via OAuth',
    description:
      'Authorize your YouTube channel and other social accounts using official OAuth 2.0 flows. Postla stores encrypted tokens and never sees your Google password.',
  },
  {
    step: '03',
    title: 'Schedule, Publish & Track',
    description:
      'Upload media, customize platform settings, schedule posts on the visual calendar, and review analytics after publication.',
  },
] as const;

const GOOGLE_SCOPE_GROUPS = [
  {
    title: 'Channel & Profile Identification',
    scopes: ['userinfo.profile', 'userinfo.email', 'youtube.readonly'],
    purpose:
      'Used to identify the Google account you sign in with and display your connected YouTube channel name, avatar, and channel metadata inside Postla.',
  },
  {
    title: 'Video Upload & Channel Management',
    scopes: ['youtube.upload', 'youtube', 'youtube.force-ssl'],
    purpose:
      'Used exclusively when you schedule or publish a video, update video metadata (title, description, tags, thumbnail, privacy status), or post comments on videos you manage.',
  },
  {
    title: 'Channel & Video Analytics',
    scopes: ['yt-analytics.readonly'],
    purpose:
      'Used to fetch read-only YouTube channel and video performance metrics (views, watch time, subscriber changes, and engagement) for your Postla Analytics dashboard.',
  },
] as const;

export function LandingPage({
  isAuthenticated = false,
}: {
  isAuthenticated?: boolean;
}) {
  return (
    <div
      className="min-h-screen w-full bg-[#090D12] text-[#F8FAFC] flex flex-col"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 65% 45% at 85% 0%, rgba(20, 184, 166, 0.14), transparent 70%)',
      }}
    >
      <header className="w-full border-b border-[#1E293B] bg-[#090D12]/85 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-[1120px] mx-auto px-[20px] py-[14px] flex flex-wrap items-center justify-between gap-[16px]">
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

          <nav
            aria-label="Primary Navigation"
            className="flex flex-wrap items-center gap-[6px] sm:gap-[8px]"
          >
            <a
              href="#features"
              className="px-[10px] py-[6px] rounded-[8px] text-[13px] font-[500] text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#10161F] transition-colors"
            >
              Features
            </a>
            <a
              href="#google-data"
              className="px-[10px] py-[6px] rounded-[8px] text-[13px] font-[500] text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#10161F] transition-colors"
            >
              Google &amp; YouTube Data
            </a>
            <Link
              href="/pricing"
              className="px-[10px] py-[6px] rounded-[8px] text-[13px] font-[500] text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#10161F] transition-colors"
            >
              Pricing
            </Link>
            <Link
              href="/privacy"
              className="px-[10px] py-[6px] rounded-[8px] text-[13px] font-[500] text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#10161F] transition-colors"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms"
              className="px-[10px] py-[6px] rounded-[8px] text-[13px] font-[500] text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#10161F] transition-colors"
            >
              Terms
            </Link>

            {isAuthenticated ? (
              <Link
                href="/launches"
                className="ml-[4px] px-[14px] py-[7px] rounded-[8px] text-[13px] font-[600] bg-[#14B8A6] text-[#042F2E] hover:bg-[#2DD4BF] transition-colors"
              >
                Open Workspace
              </Link>
            ) : (
              <>
                <Link
                  href="/auth/login"
                  className="px-[12px] py-[6px] rounded-[8px] text-[13px] font-[500] text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-[#10161F] transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/auth"
                  className="ml-[2px] px-[14px] py-[7px] rounded-[8px] text-[13px] font-[600] bg-[#14B8A6] text-[#042F2E] hover:bg-[#2DD4BF] transition-colors"
                >
                  Get Started Free
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1 w-full">
        {/* Hero */}
        <section className="max-w-[1120px] mx-auto px-[20px] pt-[56px] pb-[48px] grid grid-cols-1 lg:grid-cols-12 gap-[36px] items-center">
          <div className="lg:col-span-7 flex flex-col gap-[20px]">
            <span className="inline-flex self-start items-center gap-[8px] px-[12px] py-[5px] rounded-full bg-[#0F3D36] border border-[#14B8A6]/35 text-[#5EEAD4] text-[11px] font-[700] tracking-[0.06em]">
              OPEN SOURCE SOCIAL SCHEDULER · BETA
            </span>

            <h1 className="text-[36px] sm:text-[50px] leading-[1.1] font-[700] tracking-[-0.03em] text-[#F8FAFC]">
              Schedule smarter.{' '}
              <span className="text-[#14B8A6]">Publish everywhere.</span>
            </h1>

            <p className="text-[16px] leading-[1.65] text-[#CBD5E1] max-w-[600px]">
              Postla is an open-source social media scheduling, YouTube video
              publishing, content preview, AI/MCP automation, and analytics
              workspace. Plan content once and publish reliably across your
              channels from a single calm dashboard.
            </p>

            <div className="flex flex-wrap items-center gap-[12px] pt-[4px]">
              {isAuthenticated ? (
                <Link
                  href="/launches"
                  className="px-[20px] py-[11px] rounded-[10px] bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#042F2E] text-[14px] font-[700] transition-colors"
                >
                  Open Workspace
                </Link>
              ) : (
                <>
                  <Link
                    href="/auth"
                    className="px-[20px] py-[11px] rounded-[10px] bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#042F2E] text-[14px] font-[700] transition-colors"
                  >
                    Get Started Free
                  </Link>
                  <Link
                    href="/auth/login"
                    className="px-[18px] py-[11px] rounded-[10px] bg-[#10161F] hover:bg-[#161F2C] border border-[#1E293B] text-[#F8FAFC] text-[14px] font-[600] transition-colors"
                  >
                    Sign In
                  </Link>
                </>
              )}
              <Link
                href="/pricing"
                className="px-[18px] py-[11px] rounded-[10px] bg-transparent hover:bg-[#10161F] border border-[#1E293B] text-[#CBD5E1] text-[14px] font-[600] transition-colors"
              >
                Pricing
              </Link>
            </div>

            <div className="pt-[10px] flex flex-col gap-[10px]">
              <span className="text-[11px] font-[600] uppercase tracking-[0.08em] text-[#64748B]">
                Supported Publishing Channels
              </span>
              <div className="flex flex-wrap items-center gap-[10px]">
                {SUPPORTED_PLATFORMS.map((platform) => (
                  <div
                    key={platform.name}
                    className="inline-flex items-center gap-[7px] px-[10px] py-[6px] rounded-[9px] bg-[#10161F] border border-[#1E293B] text-[12px] font-[500] text-[#CBD5E1]"
                  >
                    <img
                      src={platform.icon}
                      alt={platform.name}
                      width={16}
                      height={16}
                      className="w-[16px] h-[16px] rounded-[3px] object-contain"
                    />
                    <span>{platform.name}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Pure HTML/Tailwind Workspace Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-[20px] bg-[#10161F] border border-[#1E293B] p-[22px] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.75)] flex flex-col gap-[16px]">
              <div className="flex items-center justify-between border-b border-[#1E293B] pb-[14px]">
                <div className="flex items-center gap-[8px]">
                  <span className="w-[9px] h-[9px] rounded-full bg-[#14B8A6]" />
                  <span className="text-[13px] font-[600] text-[#F8FAFC]">
                    Publishing Queue · Week View
                  </span>
                </div>
                <span className="px-[9px] py-[3px] rounded-full bg-[#0F3D36] border border-[#14B8A6]/30 text-[#5EEAD4] text-[11px] font-[600]">
                  3 Channels Active
                </span>
              </div>

              <div className="rounded-[12px] bg-[#090D12] border border-[#1E293B] p-[14px] flex flex-col gap-[10px]">
                <div className="flex items-center justify-between gap-[10px]">
                  <div className="flex items-center gap-[9px]">
                    <img
                      src="/icons/platforms/youtube.png"
                      alt="YouTube"
                      width={22}
                      height={22}
                      className="w-[22px] h-[22px] rounded-[4px]"
                    />
                    <div>
                      <div className="text-[13px] font-[600] text-[#F8FAFC]">
                        YouTube Video Release
                      </div>
                      <div className="text-[11px] text-[#94A3B8]">
                        1080p MP4 · Tags &amp; Thumbnail Attached
                      </div>
                    </div>
                  </div>
                  <span className="px-[8px] py-[3px] rounded-[6px] bg-[#0F3D36] text-[#5EEAD4] text-[11px] font-[600]">
                    Scheduled
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#64748B] border-t border-[#1E293B] pt-[8px]">
                  <span>Visibility: Public</span>
                  <span>Friday · 18:00 UTC</span>
                </div>
              </div>

              <div className="rounded-[12px] bg-[#090D12] border border-[#1E293B] p-[14px] flex items-center justify-between gap-[10px]">
                <div className="flex items-center gap-[9px]">
                  <img
                    src="/icons/platforms/instagram.png"
                    alt="Instagram"
                    width={20}
                    height={20}
                    className="w-[20px] h-[20px] rounded-[4px]"
                  />
                  <div>
                    <div className="text-[13px] font-[600] text-[#F8FAFC]">
                      Reels Cross-Post &amp; Caption
                    </div>
                    <div className="text-[11px] text-[#94A3B8]">
                      Synced from workspace calendar
                    </div>
                  </div>
                </div>
                <span className="px-[8px] py-[3px] rounded-[6px] bg-[#1E293B] text-[#CBD5E1] text-[11px] font-[600]">
                  Queued
                </span>
              </div>

              <div className="rounded-[12px] bg-[#090D12] border border-[#1E293B] p-[14px] flex items-center justify-between gap-[10px]">
                <div className="flex items-center gap-[9px]">
                  <img
                    src="/icons/platforms/x.png"
                    alt="X"
                    width={20}
                    height={20}
                    className="w-[20px] h-[20px] rounded-[4px]"
                  />
                  <div>
                    <div className="text-[13px] font-[600] text-[#F8FAFC]">
                      Launch Announcement Thread
                    </div>
                    <div className="text-[11px] text-[#94A3B8]">
                      Drafted via Postla MCP Connector
                    </div>
                  </div>
                </div>
                <span className="px-[8px] py-[3px] rounded-[6px] bg-[#1E293B] text-[#5EEAD4] text-[11px] font-[600]">
                  Ready
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Core Capabilities */}
        <section
          id="features"
          className="max-w-[1120px] mx-auto px-[20px] py-[44px] border-t border-[#1E293B]"
        >
          <div className="flex flex-col gap-[10px] max-w-[680px] mb-[28px]">
            <span className="text-[11px] font-[700] uppercase tracking-[0.08em] text-[#5EEAD4]">
              Core Capabilities
            </span>
            <h2 className="text-[26px] sm:text-[32px] font-[700] tracking-[-0.02em] text-[#F8FAFC]">
              Built for creators, channels, and publishing teams
            </h2>
            <p className="text-[14px] leading-[1.6] text-[#94A3B8]">
              Postla brings video uploads, cross-channel scheduling, analytics,
              and AI workflow integrations together under clear user control.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-[18px]">
            {CAPABILITIES.map((item) => (
              <div
                key={item.title}
                className="rounded-[16px] bg-[#10161F] border border-[#1E293B] p-[24px] flex flex-col gap-[10px]"
              >
                <span className="text-[11px] font-[700] tracking-[0.06em] text-[#14B8A6]">
                  {item.tag}
                </span>
                <h3 className="text-[18px] font-[600] text-[#F8FAFC]">
                  {item.title}
                </h3>
                <p className="text-[14px] leading-[1.65] text-[#CBD5E1]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* How It Works */}
        <section className="max-w-[1120px] mx-auto px-[20px] py-[44px] border-t border-[#1E293B]">
          <div className="flex flex-col gap-[10px] max-w-[680px] mb-[28px]">
            <span className="text-[11px] font-[700] uppercase tracking-[0.08em] text-[#5EEAD4]">
              How Postla Works
            </span>
            <h2 className="text-[26px] sm:text-[32px] font-[700] tracking-[-0.02em] text-[#F8FAFC]">
              From channel connection to scheduled publish in three steps
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-[18px]">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-[16px] bg-[#10161F] border border-[#1E293B] p-[24px] flex flex-col gap-[10px]"
              >
                <span className="text-[13px] font-[700] text-[#14B8A6]">
                  {item.step}
                </span>
                <h3 className="text-[17px] font-[600] text-[#F8FAFC]">
                  {item.title}
                </h3>
                <p className="text-[14px] leading-[1.65] text-[#94A3B8]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Google & YouTube API Data Transparency */}
        <section
          id="google-data"
          className="max-w-[1120px] mx-auto px-[20px] py-[48px] border-t border-[#1E293B]"
        >
          <div className="rounded-[20px] bg-[#10161F] border border-[#1E293B] p-[24px] sm:p-[34px] flex flex-col gap-[24px]">
            <div className="flex flex-col gap-[10px]">
              <span className="inline-flex self-start items-center px-[10px] py-[4px] rounded-full bg-[#0F3D36] border border-[#14B8A6]/30 text-[#5EEAD4] text-[11px] font-[600] tracking-[0.06em]">
                GOOGLE &amp; YOUTUBE API DATA TRANSPARENCY
              </span>
              <h2 className="text-[24px] sm:text-[30px] font-[700] tracking-[-0.02em] text-[#F8FAFC]">
                How Postla Uses Google &amp; YouTube Permissions
              </h2>
              <p className="text-[14px] leading-[1.65] text-[#CBD5E1] max-w-[820px]">
                When you sign in with Google or connect a YouTube channel,
                Postla requests only the permissions needed to deliver user-initiated
                YouTube publishing and analytics inside your workspace. Postla&apos;s
                use and transfer to any other app of information received from
                Google APIs adheres to the{' '}
                <a
                  href="https://developers.google.com/terms/api-services-user-data-policy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
                >
                  Google API Services User Data Policy
                </a>
                , including the Limited Use requirements.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-[16px]">
              {GOOGLE_SCOPE_GROUPS.map((group) => (
                <div
                  key={group.title}
                  className="rounded-[14px] bg-[#090D12] border border-[#1E293B] p-[18px] flex flex-col gap-[10px]"
                >
                  <h3 className="text-[15px] font-[600] text-[#F8FAFC]">
                    {group.title}
                  </h3>
                  <div className="flex flex-wrap gap-[6px]">
                    {group.scopes.map((scope) => (
                      <code
                        key={scope}
                        className="px-[7px] py-[2px] rounded-[6px] bg-[#10161F] border border-[#1E293B] text-[11px] text-[#5EEAD4]"
                      >
                        {scope}
                      </code>
                    ))}
                  </div>
                  <p className="text-[13px] leading-[1.6] text-[#94A3B8]">
                    {group.purpose}
                  </p>
                </div>
              ))}
            </div>

            <div className="rounded-[14px] bg-[#090D12] border border-[#1E293B] p-[18px] flex flex-col gap-[10px] text-[13px] leading-[1.65] text-[#CBD5E1]">
              <div>
                <strong className="text-[#F8FAFC]">
                  Security, Zero Data Selling &amp; Revocation:
                </strong>{' '}
                OAuth access and refresh tokens are encrypted at rest with
                AES-256 and transmitted exclusively over HTTPS/TLS. Postla never
                sells Google or YouTube data, never uses it for advertising,
                never shares it with third-party data brokers, and never uses it
                to train third-party AI models. You can disconnect your channel
                at any time inside Postla or revoke access directly via{' '}
                <a
                  href="https://myaccount.google.com/permissions"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
                >
                  Google Account Permissions
                </a>
                .
              </div>
              <div className="flex flex-wrap items-center gap-x-[18px] gap-y-[6px] text-[12px]">
                <Link
                  href="/privacy"
                  className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
                >
                  Postla Privacy Policy
                </Link>
                <Link
                  href="/terms"
                  className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
                >
                  Postla Terms of Service
                </Link>
                <Link
                  href="/data-deletion"
                  className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
                >
                  User Data Deletion Instructions
                </Link>
                <a
                  href="https://www.youtube.com/t/terms"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#94A3B8] underline hover:text-[#F8FAFC]"
                >
                  YouTube Terms of Service
                </a>
                <a
                  href="https://policies.google.com/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#94A3B8] underline hover:text-[#F8FAFC]"
                >
                  Google Privacy Policy
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="w-full border-t border-[#1E293B] bg-[#090D12]">
        <div className="max-w-[1120px] mx-auto px-[20px] py-[24px] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-[12px] text-[12px] text-[#94A3B8]">
          <div>
            Postla · Open Source (GNU AGPL-3.0) · Based on Postiz, © 2025 Nevo
            David · No warranty
          </div>
          <div className="flex flex-wrap items-center gap-[14px]">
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
              href={POSTLA_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-[#34D399] transition-colors"
            >
              Source Code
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
