import Link from 'next/link';
import {
  POSTLA_CONTACT_EMAIL,
  POSTLA_REPO_URL,
} from '@gitroom/frontend/components/legal/legal.shell';
import { McpClientIcon } from '@gitroom/frontend/components/public-api/mcp.client.icons';

const SUPPORTED_PLATFORMS = [
  { name: 'X', icon: '/icons/platforms/x.png' },
  { name: 'Threads', icon: '/icons/platforms/threads.png' },
  { name: 'Bluesky', icon: '/icons/platforms/bluesky.png' },
  { name: 'Mastodon', icon: '/icons/platforms/mastodon.png' },
  { name: 'Telegram', icon: '/icons/platforms/telegram.png' },
  { name: 'Discord', icon: '/icons/platforms/discord.png' },
  { name: 'YouTube', icon: '/icons/platforms/youtube.png' },
  { name: 'Instagram', icon: '/icons/platforms/instagram.png' },
  { name: 'Facebook', icon: '/icons/platforms/facebook.png' },
  { name: 'TikTok', icon: '/icons/platforms/tiktok.png' },
  { name: 'LinkedIn', icon: '/icons/platforms/linkedin.png' },
  { name: 'Pinterest', icon: '/icons/platforms/pinterest.png' },
  { name: 'Reddit', icon: '/icons/platforms/reddit.png' },
  { name: 'Google My Business', icon: '/icons/platforms/gmb.png' },
  { name: 'Slack', icon: '/icons/platforms/slack.png' },
  { name: 'Dribbble', icon: '/icons/platforms/dribbble.png' },
  { name: 'Twitch', icon: '/icons/platforms/twitch.png' },
  { name: 'Kick', icon: '/icons/platforms/kick.png' },
  { name: 'Lemmy', icon: '/icons/platforms/lemmy.png' },
  { name: 'Farcaster', icon: '/icons/platforms/wrapcast.png' },
  { name: 'Nostr', icon: '/icons/platforms/nostr.png' },
  { name: 'Medium', icon: '/icons/platforms/medium.png' },
  { name: 'Dev.to', icon: '/icons/platforms/devto.png' },
  { name: 'Hashnode', icon: '/icons/platforms/hashnode.png' },
  { name: 'WordPress', icon: '/icons/platforms/wordpress.png' },
  { name: 'ListMonk', icon: '/icons/platforms/listmonk.png' },
  { name: 'Whop', icon: '/icons/platforms/whop.png' },
  { name: 'Skool', icon: '/icons/platforms/skool.png' },
  { name: 'MeWe', icon: '/icons/platforms/mewe.png' },
  { name: 'Tumblr', icon: '/icons/platforms/tumblr.png' },
] as const;

const SHOWCASE = [
  {
    title: 'Write once, check every channel',
    description:
      'Pick your channels, write the post and see the preview before anything goes out.',
    image: '/landing/composer.webp',
    width: 1600,
    height: 965,
    alt: 'Postla post editor with three channels selected and a live preview',
  },
  {
    title: 'Your whole week at a glance',
    description:
      'Every post sits on the calendar at its publish time. Drag one to a new slot to reschedule it.',
    image: '/landing/calendar-week.webp',
    width: 1400,
    height: 1231,
    alt: 'Postla week view with scheduled and published posts',
  },
] as const;

const MORE_FEATURES = [
  {
    title: 'Analytics',
    description:
      'Post stats for X, Threads, Bluesky and Mastodon. Channel charts for X and Threads.',
  },
  {
    title: 'Köpük, your AI assistant',
    description: 'Draft posts right inside Postla with your own AI key.',
  },
  {
    title: 'Open source',
    description: 'Read the code, host it yourself or use our cloud.',
  },
] as const;

// The clients with setup instructions in Settings > Agents / Dev
const AI_AGENTS = [
  'Claude',
  'ChatGPT',
  'Claude Code',
  'Cursor',
  'Codex',
  'Gemini CLI',
  'VS Code / Copilot',
  'Windsurf',
  'OpenClaw',
  'Hermes',
  'NanoClaw',
  'Amp',
  'Warp',
] as const;

const AGENT_PROMPTS = [
  'What is on my calendar this week?',
  "Move tomorrow's post to 18:00.",
  "How did last week's posts do?",
] as const;

const WORKFLOW_STEPS = [
  {
    step: '1',
    title: 'Create a free workspace',
    description: 'Sign up in a few seconds. No card needed.',
  },
  {
    step: '2',
    title: 'Connect your channels',
    description:
      'Approve access on the network itself, or add our bot on Telegram. For Bluesky, use an app password you can revoke any time.',
  },
  {
    step: '3',
    title: 'Schedule and track',
    description: 'Put posts on the calendar and check how they did afterwards.',
  },
] as const;

const GOOGLE_SCOPE_GROUPS = [
  {
    title: 'Channel & Profile Identification',
    scopes: ['userinfo.profile', 'userinfo.email', 'youtube.readonly'],
    purpose:
      'Used to identify the Google account you sign in with, display your connected YouTube channel name and avatar inside Postla, and read the processing status and statistics of videos you published through Postla.',
  },
  {
    title: 'Video Upload',
    scopes: ['youtube.upload'],
    purpose:
      'Used exclusively when you schedule or publish a video: Postla uploads it and sets the title, description, tags, privacy status, and thumbnail you chose. Postla does not edit or delete videos already on your channel, and does not read or post comments.',
  },
  {
    title: 'Channel & Video Analytics',
    scopes: ['yt-analytics.readonly'],
    purpose:
      'Used to fetch read-only YouTube channel and video performance metrics (views, watch time, subscriber changes, and engagement) for your Postla Analytics dashboard.',
  },
  {
    title: 'Business Profile Posts & Insights',
    scopes: ['business.manage'],
    purpose:
      'Used to list the business locations you manage so you can pick one, publish the Business Profile posts you schedule, and read that location\'s performance metrics (website clicks, calls, direction requests, Maps impressions). Postla does not change your business information or read or reply to reviews.',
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
              href="#ai-agents"
              className="px-[10px] py-[6px] rounded-[8px] text-[13px] font-[500] text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#10161F] transition-colors"
            >
              AI Agents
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
        <section className="max-w-[1120px] mx-auto px-[20px] pt-[64px] flex flex-col items-center text-center gap-[22px]">
          <span className="inline-flex items-center px-[12px] py-[5px] rounded-full bg-[#0F3D36] border border-[#14B8A6]/35 text-[#5EEAD4] text-[12px] font-[600]">
            Open-source beta
          </span>

          <h1 className="text-[38px] sm:text-[60px] leading-[1.05] font-[700] tracking-[-0.035em] text-[#F8FAFC] max-w-[820px]">
            Plan the week once. Postla posts it everywhere.
          </h1>

          <p className="text-[17px] leading-[1.6] text-[#CBD5E1] max-w-[560px]">
            One calendar for all your social channels. Write a post, pick a
            time, and it goes out on every network you choose.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-[12px] pt-[4px]">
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

          <div className="flex flex-wrap items-center justify-center gap-[10px] max-w-[800px] pt-[6px]">
            {SUPPORTED_PLATFORMS.map((platform) => (
              <img
                key={platform.name}
                src={platform.icon}
                alt={platform.name}
                title={platform.name}
                width={36}
                height={36}
                className="w-[36px] h-[36px] rounded-[8px] object-contain"
              />
            ))}
          </div>

          <div className="relative w-full mt-[28px]">
            <div
              aria-hidden="true"
              className="absolute inset-x-[8%] top-[6%] h-[70%] rounded-full bg-[#14B8A6]/20 blur-[90px]"
            />
            <img
              src="/landing/calendar-month.webp"
              alt="Postla calendar showing a month of scheduled posts for X, Bluesky and YouTube"
              width={2400}
              height={1500}
              fetchPriority="high"
              className="relative w-full h-auto rounded-[16px] border border-[#1E293B] shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9)] [mask-image:linear-gradient(to_bottom,black_70%,transparent)]"
            />
          </div>
        </section>

        {/* Showcase */}
        <section
          id="features"
          className="max-w-[1120px] mx-auto px-[20px] pb-[40px] flex flex-col gap-[72px] sm:gap-[96px]"
        >
          {SHOWCASE.map((item, index) => (
            <div
              key={item.title}
              className="grid grid-cols-1 md:grid-cols-12 gap-[28px] md:gap-[48px] items-center"
            >
              <div
                className={`md:col-span-4 flex flex-col gap-[12px] ${
                  index % 2 === 1 ? 'md:order-2' : ''
                }`}
              >
                <h2 className="text-[26px] sm:text-[32px] leading-[1.15] font-[700] tracking-[-0.02em] text-[#F8FAFC]">
                  {item.title}
                </h2>
                <p className="text-[16px] leading-[1.6] text-[#94A3B8]">
                  {item.description}
                </p>
              </div>
              <img
                src={item.image}
                alt={item.alt}
                width={item.width}
                height={item.height}
                loading="lazy"
                className="md:col-span-8 w-full h-auto rounded-[14px] border border-[#1E293B] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.85)]"
              />
            </div>
          ))}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-[24px] border-t border-[#1E293B] pt-[36px]">
            {MORE_FEATURES.map((item) => (
              <div key={item.title} className="flex flex-col gap-[6px]">
                <h3 className="text-[16px] font-[600] text-[#F8FAFC]">
                  {item.title}
                </h3>
                <p className="text-[14px] leading-[1.6] text-[#94A3B8]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* AI Agents */}
        <section
          id="ai-agents"
          className="max-w-[1120px] mx-auto px-[20px] py-[56px] scroll-mt-[150px] lg:scroll-mt-[64px] flex flex-col gap-[36px]"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-[28px] md:gap-[48px] items-center">
            <div className="md:col-span-5 flex flex-col gap-[14px]">
              <h2 className="text-[26px] sm:text-[32px] leading-[1.15] font-[700] tracking-[-0.02em] text-[#F8FAFC]">
                Let your AI agent run your calendar
              </h2>
              <p className="text-[16px] leading-[1.6] text-[#94A3B8]">
                Connect the agent you already use to Postla over MCP, then just
                ask. It schedules, moves and checks posts for you.
              </p>
              <ul className="flex flex-col gap-[8px]">
                {AGENT_PROMPTS.map((prompt) => (
                  <li
                    key={prompt}
                    className="self-start rounded-[10px] bg-[#10161F] border border-[#1E293B] px-[14px] py-[8px] text-[14px] text-[#CBD5E1]"
                  >
                    {prompt}
                  </li>
                ))}
              </ul>
              <p className="text-[13px] text-[#94A3B8]">
                Available on{' '}
                <Link
                  href="/pricing"
                  className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
                >
                  paid plans
                </Link>
                .
              </p>
            </div>

            <div className="md:col-span-7 rounded-[16px] bg-[#10161F] border border-[#1E293B] p-[20px] sm:p-[28px] flex flex-col gap-[18px] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.85)]">
              <p className="self-end max-w-[85%] rounded-[14px] bg-[#0F3D36] px-[16px] py-[11px] text-[15px] leading-[1.5] text-[#F8FAFC]">
                Schedule our launch post for Friday at 10:00 on X and LinkedIn.
              </p>
              <div className="flex items-start gap-[12px]">
                <img
                  src="/icons/postla-agent-mascot.png"
                  alt="Köpük, the Postla cat"
                  width={56}
                  height={56}
                  loading="lazy"
                  className="w-[56px] h-[56px] rounded-[14px] object-cover ring-1 ring-[#14B8A6]/45 shrink-0"
                />
                <div className="flex-1 min-w-0 flex flex-col gap-[12px]">
                  <p className="text-[15px] leading-[1.5] text-[#CBD5E1]">
                    Done. It is on your Postla calendar.
                  </p>
                  <div className="rounded-[12px] bg-[#090D12] border border-[#1E293B] border-s-[3px] border-s-[#14B8A6] p-[16px] flex flex-col gap-[10px]">
                    <div className="flex items-center justify-between gap-[12px]">
                      <span className="text-[13px] font-[600] text-[#5EEAD4]">
                        Friday, 10:00
                      </span>
                      <span className="flex gap-[6px]">
                        <img
                          src="/icons/platforms/x.png"
                          alt="X"
                          width={22}
                          height={22}
                          className="w-[22px] h-[22px] rounded-[6px] object-contain"
                        />
                        <img
                          src="/icons/platforms/linkedin.png"
                          alt="LinkedIn"
                          width={22}
                          height={22}
                          className="w-[22px] h-[22px] rounded-[6px] object-contain"
                        />
                      </span>
                    </div>
                    <p className="text-[15px] leading-[1.5] text-[#F8FAFC]">
                      We are live! Here is what we built and why.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-[16px]">
            <ul className="flex flex-wrap gap-[10px]">
              {AI_AGENTS.map((agent) => (
                <li
                  key={agent}
                  className="flex items-center gap-[8px] rounded-[10px] bg-[#10161F] border border-[#1E293B] px-[12px] py-[8px] text-[14px] font-[500] text-[#F8FAFC]"
                >
                  <McpClientIcon client={agent} size={18} />
                  {agent}
                </li>
              ))}
            </ul>
            <p className="text-[14px] text-[#94A3B8]">
              And any other agent that supports MCP.
            </p>
          </div>
        </section>

        {/* How It Works */}
        <section className="max-w-[1120px] mx-auto px-[20px] py-[56px]">
          <h2 className="text-[26px] sm:text-[32px] font-[700] tracking-[-0.02em] text-[#F8FAFC] mb-[28px]">
            Up and running in three steps
          </h2>
          <ol className="grid grid-cols-1 md:grid-cols-3 gap-[18px]">
            {WORKFLOW_STEPS.map((item) => (
              <li
                key={item.step}
                className="rounded-[16px] bg-[#10161F] border border-[#1E293B] p-[24px] flex flex-col gap-[8px]"
              >
                <span className="w-[30px] h-[30px] rounded-full bg-[#0F3D36] text-[#5EEAD4] text-[14px] font-[700] flex items-center justify-center">
                  {item.step}
                </span>
                <h3 className="text-[17px] font-[600] text-[#F8FAFC]">
                  {item.title}
                </h3>
                <p className="text-[14px] leading-[1.6] text-[#94A3B8]">
                  {item.description}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* Google & YouTube API Data Transparency */}
        <section
          id="google-data"
          className="max-w-[1120px] mx-auto px-[20px] py-[48px] border-t border-[#1E293B]"
        >
          <div className="rounded-[20px] bg-[#10161F] border border-[#1E293B] p-[24px] sm:p-[34px] flex flex-col gap-[24px]">
            <div className="flex flex-col gap-[10px]">
              <span className="inline-flex self-start items-center px-[10px] py-[4px] rounded-full bg-[#0F3D36] border border-[#14B8A6]/30 text-[#5EEAD4] text-[11px] font-[600] tracking-[0.06em]">
                GOOGLE, YOUTUBE &amp; BUSINESS PROFILE API DATA TRANSPARENCY
              </span>
              <h2 className="text-[24px] sm:text-[30px] font-[700] tracking-[-0.02em] text-[#F8FAFC]">
                How Postla Uses Google, YouTube &amp; Business Profile Permissions
              </h2>
              <p className="text-[14px] leading-[1.65] text-[#CBD5E1] max-w-[820px]">
                When you sign in with Google, connect a YouTube channel, or
                connect a Google Business Profile location, Postla requests only
                the permissions needed to deliver user-initiated publishing and
                analytics inside your workspace. Postla&apos;s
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

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-[16px]">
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
