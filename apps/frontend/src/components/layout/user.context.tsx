'use client';

import { createContext, FC, ReactNode, useContext } from 'react';
import { User } from '@prisma/client';
import {
  pricing,
  PricingInnerInterface,
} from '@gitroom/nestjs-libraries/database/prisma/subscriptions/pricing';
import { setCurrentUserEmail } from '@gitroom/frontend/components/early-access/early-access.modal';
export const UserContext = createContext<
  | undefined
  | (User & {
      orgId: string;
      tier: PricingInnerInterface;
      publicApi: string;
      role: 'USER' | 'ADMIN' | 'SUPERADMIN';
      totalChannels: number;
      extraMetaChannels?: number;
      metaChannelsLimit?: number;
      metaChannelsUsed?: number;
      monthlyPostsUsed?: number;
      isLifetime?: boolean;
      hasStripeCustomer?: boolean;
      adminGrantedSubscription?: boolean;
      hasAiProvider?: boolean;
      impersonate: boolean;
      allowTrial: boolean;
      isTrailing: boolean;
      streakSince: string | null;
    })
>(undefined);
export const ContextWrapper: FC<{
  user: User & {
    orgId: string;
    tier: 'FREE' | 'STANDARD' | 'PRO' | 'ULTIMATE' | 'TEAM';
    role: 'USER' | 'ADMIN' | 'SUPERADMIN';
    publicApi: string;
    totalChannels: number;
    extraMetaChannels?: number;
    metaChannelsLimit?: number;
    metaChannelsUsed?: number;
    monthlyPostsUsed?: number;
  };
  children: ReactNode;
}> = ({ user, children }) => {
  setCurrentUserEmail(user?.email);
  const values = user
    ? {
        ...user,
        tier: pricing[user.tier],
      }
    : ({} as any);
  return <UserContext.Provider value={values}>{children}</UserContext.Provider>;
};
export const useUser = () => useContext(UserContext);
