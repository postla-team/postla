'use client';

import { useCallback, useEffect } from 'react';
import useSWR from 'swr';
import { LoadingComponent } from '@gitroom/frontend/components/layout/loading';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { MainBillingComponent } from './main.billing.component';
import { useVariables } from '@gitroom/react/helpers/variable.context';
import { useUser } from '@gitroom/frontend/components/layout/user.context';
import { PricingPage } from '@gitroom/frontend/components/pricing/pricing.page';

export const BillingComponent = () => {
  const fetch = useFetch();
  const { billingEnabled } = useVariables();
  const user = useUser();
  const load = useCallback(async (path: string) => {
    return await (await fetch(path)).json();
  }, []);
  const { isLoading: isLoadingTier, data: tiers } = useSWR(
    billingEnabled ? '/user/subscription/tiers' : null,
    load
  );
  const { isLoading: isLoadingSubscription, data: subscription } = useSWR(
    billingEnabled ? '/user/subscription' : null,
    load
  );

  if (!billingEnabled) {
    return (
      <PricingPage
        embedded={true}
        userEmail={user?.email}
        isAuthenticated={Boolean(user?.email)}
        currentTier={user?.tier?.current}
      />
    );
  }

  if (isLoadingSubscription || isLoadingTier) {
    return <LoadingComponent />;
  }
  return <MainBillingComponent sub={subscription?.subscription} />;
};
