'use client';

import { useCallback, useMemo } from 'react';
import i18next from 'i18next';
import { useSpecialDayCountries } from '@gitroom/frontend/components/settings/special-days-country.component';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import {
  getSpecialDaysForCountries,
  resolveSpecialDayCountries,
  SpecialDay,
} from '@gitroom/nestjs-libraries/special-days/special.days';

// nothing is shown until the organization's setting is loaded, so the calendar
// never flashes a country that was only a guess from the language; an error
// response (useFetch does not throw on non-2xx) has no saved list, so it also
// yields nothing instead of falling back to the language guess
export const useSpecialDays = () => {
  const { data } = useSpecialDayCountries();
  const language = i18next.resolvedLanguage;

  const days = useMemo(
    () =>
      Array.isArray(data?.specialDayCountries)
        ? getSpecialDaysForCountries(
            resolveSpecialDayCountries(data.specialDayCountries, language)
          )
        : [],
    [data, language]
  );

  const byDate = useMemo(
    () => new Map(days.map((day) => [day.date, day])),
    [days]
  );

  return { days, byDate };
};

export const useSpecialDayName = () => {
  const t = useT();
  return useCallback(
    (day: SpecialDay) => t(`special_day_${day.key}`, day.key),
    [t]
  );
};
