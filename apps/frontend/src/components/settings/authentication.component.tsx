'use client';

import React, { useState } from 'react';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { useUser } from '@gitroom/frontend/components/layout/user.context';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { Button } from '@gitroom/react/form/button';

const AuthenticationComponent = () => {
  const t = useT();
  const user = useUser();
  const fetch = useFetch();
  const toast = useToaster();

  const [sendingReset, setSendingReset] = useState(false);

  const methods: Record<
    string,
    { label: string; showEmail: boolean; showId?: boolean }
  > = {
    LOCAL: {
      label: t('auth_method_local', 'Email and password'),
      showEmail: true,
    },
    GITHUB: { label: t('auth_method_github', 'GitHub'), showEmail: true },
    GOOGLE: { label: t('auth_method_google', 'Google'), showEmail: true },
    APPLE: { label: t('auth_method_apple', 'Apple'), showEmail: true },
    FARCASTER: {
      label: t('auth_method_farcaster', 'Farcaster'),
      showEmail: false,
      showId: true,
    },
    WALLET: {
      label: t('auth_method_wallet', 'Wallet'),
      showEmail: false,
      showId: true,
    },
    GENERIC: {
      label: t('auth_method_generic', 'Single sign-on'),
      showEmail: false,
      showId: true,
    },
  };

  const method = user?.providerName && methods[user.providerName];

  if (!method) {
    return null;
  }

  const handleSendResetEmail = async () => {
    if (!user?.email) return;
    setSendingReset(true);
    try {
      const res = await fetch('/auth/forgot', {
        method: 'POST',
        body: JSON.stringify({ email: user.email }),
      });
      if (!res.ok) {
        toast.show(
          t(
            'settings_reset_email_failed',
            'Could not send the password reset email.'
          ),
          'warning'
        );
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (data?.forgot === false) {
        toast.show(
          t(
            'settings_reset_email_failed',
            'Could not send the password reset email.'
          ),
          'warning'
        );
        return;
      }
      toast.show(
        t(
          'settings_reset_email_sent',
          'A password reset link has been sent to your email.'
        ),
        'success'
      );
    } catch {
      toast.show(
        t(
          'settings_reset_email_failed',
          'Could not send the password reset email.'
        ),
        'warning'
      );
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <div className="my-[16px] mt-[16px] bg-sixth border-fifth border rounded-[4px] p-[24px] flex flex-col gap-[20px]">
      <div className="mt-[4px]">{t('authentication', 'Authentication')}</div>
      <div className="flex flex-wrap items-center justify-between gap-[16px]">
        <div className="text-[14px]">{method.label}</div>
        <div className="flex flex-wrap items-center gap-[12px]">
          {method.showEmail && (
            <div className="text-[14px] text-textItemBlur">{user.email}</div>
          )}
          {method.showId && (
            <div className="text-[14px] text-textItemBlur">
              {t('user_id', 'User ID')}: {user.id}
            </div>
          )}
        </div>
      </div>

      {user?.providerName === 'LOCAL' && (
        <div className="flex items-center justify-end pt-[12px] border-t border-fifth">
          <Button
            type="button"
            loading={sendingReset}
            onClick={handleSendResetEmail}
            className="h-[36px] px-[14px] text-[13px] rounded-[6px]"
          >
            {t('settings_send_reset_email', 'Send Reset Link')}
          </Button>
        </div>
      )}
    </div>
  );
};

export default AuthenticationComponent;
