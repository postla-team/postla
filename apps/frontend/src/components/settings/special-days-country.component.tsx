'use client';

import React, { useCallback } from 'react';
import useSWR from 'swr';
import i18next from 'i18next';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { Select } from '@gitroom/react/form/select';
import CustomSpecialDaysComponent from '@gitroom/frontend/components/settings/custom-special-days.component';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import {
  resolveSpecialDayCountries,
  SPECIAL_DAY_COUNTRY_NONE,
} from '@gitroom/nestjs-libraries/special-days/special.days';

interface SpecialDayCountriesResponse {
  specialDayCountries: string[];
}

export const useSpecialDayCountries = () => {
  const fetch = useFetch();

  const load = useCallback(async () => {
    return (await fetch('/settings/special-days')).json();
  }, []);

  return useSWR<SpecialDayCountriesResponse>('special-day-countries', load, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    revalidateIfStale: false,
    revalidateOnMount: true,
    refreshWhenHidden: false,
    refreshWhenOffline: false,
  });
};

const SpecialDaysCountryComponent = () => {
  const t = useT();
  const fetch = useFetch();
  const toaster = useToaster();
  const { data, isLoading, mutate } = useSpecialDayCountries();

  const value =
    resolveSpecialDayCountries(
      data?.specialDayCountries,
      i18next.resolvedLanguage
    )[0] || SPECIAL_DAY_COUNTRY_NONE;

  const handleChange = useCallback(
    async (event: React.ChangeEvent<HTMLSelectElement>) => {
      const specialDayCountries = [event.target.value];

      const response = await fetch('/settings/special-days', {
        method: 'POST',
        body: JSON.stringify({ specialDayCountries }),
      });

      if (!response.ok) {
        toaster.show(
          t('special_days_update_failed', 'Could not update the setting'),
          'warning'
        );
        return;
      }

      mutate({ specialDayCountries });
      toaster.show(t('settings_updated', 'Settings updated'), 'success');
    },
    [fetch, mutate, toaster, t]
  );

  if (isLoading) {
    return (
      <div className="my-[16px] mt-[16px] bg-sixth border-fifth border rounded-[4px] p-[24px]">
        <div className="animate-pulse">{t('loading', 'Loading...')}</div>
      </div>
    );
  }

  return (
    <div className="my-[16px] mt-[16px] bg-sixth border-fifth border rounded-[4px] p-[24px] flex flex-col gap-[24px]">
      <div className="mt-[4px]">{t('special_days_settings', 'Special Days')}</div>
      <div className="flex items-center justify-between gap-[24px]">
        <div className="flex flex-col flex-1">
          <div className="text-[14px]">
            {t('special_days_country', 'Country')}
          </div>
          <div className="text-[12px] text-textItemBlur">
            {t(
              'special_days_country_description',
              'Special days of this country are marked on the calendar, and you get a reminder when one is close.'
            )}
          </div>
        </div>
        <div className="w-[200px]">
          <Select
            name="specialDayCountry"
            label=""
            disableForm={true}
            hideErrors={true}
            value={value}
            onChange={handleChange}
          >
            <option value="TR">{t('special_day_country_tr', 'Türkiye')}</option>
            <option value="US">
              {t('special_day_country_us', 'United States')}
            </option>
            <option value={SPECIAL_DAY_COUNTRY_NONE}>
              {t('special_day_country_none', 'Off')}
            </option>
          </Select>
        </div>
      </div>
      <CustomSpecialDaysComponent />
    </div>
  );
};

export default SpecialDaysCountryComponent;
