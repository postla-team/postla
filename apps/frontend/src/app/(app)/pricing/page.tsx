import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { internalFetch } from '@gitroom/helpers/utils/internal.fetch';
import { PricingPage } from '@gitroom/frontend/components/pricing/pricing.page';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Pricing | Postla',
  description:
    'Start free with Postla during beta and join the Pro Founding Member waitlist for a lifetime 40% discount.',
};

export default async function Page() {
  let userEmail: string | undefined;
  let currentTier: string | undefined;

  try {
    const cookieStore = await cookies();
    if (cookieStore.get('auth')?.value) {
      const res = await internalFetch('/user/self');
      if (res.ok) {
        const user = await res.json();
        if (user?.email) {
          userEmail = user.email;
          currentTier = user.tier;
        }
      }
    }
  } catch {
    userEmail = undefined;
    currentTier = undefined;
  }

  return (
    <PricingPage
      userEmail={userEmail}
      isAuthenticated={Boolean(userEmail)}
      currentTier={currentTier}
    />
  );
}
