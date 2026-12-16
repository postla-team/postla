import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { LandingPage } from '@gitroom/frontend/components/landing/landing.page';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Postla — Multi-Channel Social Media Scheduling & YouTube Publishing',
  description:
    'Open-source social media scheduling, YouTube video publishing, content preview, AI/MCP automation, and analytics workspace.',
  openGraph: {
    title: 'Postla — Schedule smarter. Publish everywhere.',
    description:
      'Plan, preview, upload YouTube videos, and schedule social media posts to X, Threads, Bluesky, Mastodon, Telegram and Discord from one workspace.',
    type: 'website',
  },
};

export default async function HomePage() {
  let isAuthenticated = false;
  try {
    const cookieStore = await cookies();
    isAuthenticated = Boolean(cookieStore.get('auth')?.value);
  } catch {
    isAuthenticated = false;
  }

  return <LandingPage isAuthenticated={isAuthenticated} />;
}
