'use client';

import React from 'react';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import dynamic from 'next/dynamic';
import OrganizationNameComponent from '@gitroom/frontend/components/settings/organization-name.component';
import AuthenticationComponent from '@gitroom/frontend/components/settings/authentication.component';
import EmailNotificationsComponent from '@gitroom/frontend/components/settings/email-notifications.component';
import ShortlinkPreferenceComponent from '@gitroom/frontend/components/settings/shortlink-preference.component';
import SpecialDaysCountryComponent from '@gitroom/frontend/components/settings/special-days-country.component';
import DeleteAccountComponent from '@gitroom/frontend/components/settings/delete-account.component';

const MetricComponent = dynamic(
  () => import('@gitroom/frontend/components/settings/metric.component'),
  {
    ssr: false,
  }
);

export const GlobalSettings = () => {
  const t = useT();
  return (
    <div className="flex flex-col">
      <h3 className="text-[20px]">{t('global_settings', 'Global Settings')}</h3>
      <OrganizationNameComponent />
      <AuthenticationComponent />
      <MetricComponent />
      <EmailNotificationsComponent />
      <ShortlinkPreferenceComponent />
      <SpecialDaysCountryComponent />
      <DeleteAccountComponent />
      <div className="mt-[24px] p-[16px] rounded-[12px] border border-newBorder bg-newBgColorInner flex flex-col gap-[8px] text-[13px] text-textItemBlur">
        <div className="text-[14px] font-[600] text-newTextColor">
          Open Source &amp; License (GNU AGPL-3.0)
        </div>
        <div>
          Postla is modified open-source software licensed under the GNU Affero
          General Public License v3.0 (AGPL-3.0), based on Postiz (Copyright ©
          2025 Nevo David), and distributed without warranty.
        </div>
        <div className="flex flex-wrap gap-[16px] pt-[4px]">
          <a
            href="https://github.com/adam0307a/postla"
            target="_blank"
            rel="noopener noreferrer"
            className="underline text-newTextColor hover:opacity-80"
          >
            Source Code
          </a>
          <a
            href="https://github.com/adam0307a/postla/blob/main/LICENSE"
            target="_blank"
            rel="noopener noreferrer"
            className="underline text-newTextColor hover:opacity-80"
          >
            AGPL-3.0 License
          </a>
          <a
            href="https://github.com/gitroomhq/postiz-app"
            target="_blank"
            rel="noopener noreferrer"
            className="underline text-newTextColor hover:opacity-80"
          >
            Upstream Postiz
          </a>
        </div>
      </div>
    </div>
  );
};
