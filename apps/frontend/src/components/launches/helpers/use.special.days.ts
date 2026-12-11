'use client';

import { useCallback, useMemo } from 'react';
import i18next from 'i18next';
import { useSpecialDayCountries } from '@gitroom/frontend/components/settings/special-days-country.component';
import { useCustomSpecialDays } from '@gitroom/frontend/components/settings/custom-special-days.component';
import { newDayjs } from '@gitroom/frontend/components/layout/set.timezone';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import {
  expandCustomSpecialDays,
  getSpecialDaysForCountries,
  resolveSpecialDayCountries,
  SpecialDay,
} from '@gitroom/nestjs-libraries/special-days/special.days';

// a repeating custom day is opened for the years around today, a calendar
// moved further than that shows only the one-off custom days
const CUSTOM_DAYS_YEARS_BEFORE = 1;
const CUSTOM_DAYS_YEARS_AHEAD = 3;

// the built-in days wait until the organization's setting is loaded, so the
// calendar never flashes a country that was only a guess from the language; an
// error response (useFetch does not throw on non-2xx) has no saved list, so it
// also yields nothing instead of falling back to the language guess. The
// organization's own days do not depend on the country, and a failed own-days
// request hides only them
export const useSpecialDays = () => {
  const { data } = useSpecialDayCountries();
  const { data: custom } = useCustomSpecialDays();
  const language = i18next.resolvedLanguage;
  const year = newDayjs().year();

  const days = useMemo(() => {
    const own = Array.isArray(custom)
      ? expandCustomSpecialDays(
          custom,
          year - CUSTOM_DAYS_YEARS_BEFORE,
          year + CUSTOM_DAYS_YEARS_AHEAD
        )
      : [];
    const builtIn = Array.isArray(data?.specialDayCountries)
      ? getSpecialDaysForCountries(
          resolveSpecialDayCountries(data.specialDayCountries, language)
        )
      : [];
    // own days first: on a shared date they win the cell label and the banner
    return [...own, ...builtIn];
  }, [data, custom, language, year]);

  const byDate = useMemo(() => {
    const map = new Map<string, SpecialDay>();
    for (const day of days) {
      if (!map.has(day.date)) {
        map.set(day.date, day);
      }
    }
    return map;
  }, [days]);

  return { days, byDate };
};

export const useSpecialDayName = () => {
  const t = useT();
  return useCallback(
    // an own day carries the name the user wrote, there is nothing to translate
    (day: SpecialDay) => day.name ?? t(`special_day_${day.key}`, day.key),
    [t]
  );
};
