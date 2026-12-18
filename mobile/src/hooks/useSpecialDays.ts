import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dayjs from 'dayjs';
import { postlaApi } from '@/api/client';
import { CustomSpecialDay } from '@/api/types';
import { useI18n } from '@/i18n/I18nContext';
import { TranslationKey } from '@/i18n/translations';
import {
  expandCustomSpecialDays,
  getSpecialDaysForCountries,
  resolveSpecialDayCountries,
  SpecialDay,
} from '../../../libraries/nestjs-libraries/src/special-days/special.days';

export {
  getUpcomingSpecialDay,
  resolveSpecialDayCountries,
  SPECIAL_DAY_COUNTRIES,
  SPECIAL_DAY_COUNTRY_NONE,
} from '../../../libraries/nestjs-libraries/src/special-days/special.days';
export type {
  SpecialDay,
  UpcomingSpecialDay,
} from '../../../libraries/nestjs-libraries/src/special-days/special.days';

// same window as the web calendar: a repeating own day is opened for the
// years around today
const CUSTOM_DAYS_YEARS_BEFORE = 1;
const CUSTOM_DAYS_YEARS_AHEAD = 3;

// the built-in days wait until the saved setting is loaded (with nothing saved
// the language decides, as on the web); a failed request yields no built-in
// days instead of falling back to the language guess
export function useSpecialDays(orgId: string | null) {
  const { language } = useI18n();
  const [countries, setCountries] = useState<string[] | null>(null);
  const [custom, setCustom] = useState<CustomSpecialDay[]>([]);
  // a slow reply for the previous workspace must not land after a switch
  const requestRef = useRef(0);

  const reload = useCallback(async () => {
    const request = ++requestRef.current;
    const [savedCountries, ownDays] = await Promise.all([
      postlaApi.getSpecialDayCountries().catch(() => null),
      postlaApi.getCustomSpecialDays().catch(() => []),
    ]);
    if (request !== requestRef.current) {
      return;
    }
    setCountries(savedCountries);
    setCustom(ownDays);
  }, []);

  useEffect(() => {
    reload();
  }, [reload, orgId]);

  const days = useMemo(() => {
    const year = dayjs().year();
    const own = expandCustomSpecialDays(
      custom,
      year - CUSTOM_DAYS_YEARS_BEFORE,
      year + CUSTOM_DAYS_YEARS_AHEAD
    );
    const builtIn = countries
      ? getSpecialDaysForCountries(
          resolveSpecialDayCountries(countries, language)
        )
      : [];
    // own days first: on a shared date they win the cell label and the banner
    return [...own, ...builtIn];
  }, [countries, custom, language]);

  const byDate = useMemo(() => {
    const map = new Map<string, SpecialDay>();
    for (const day of days) {
      if (!map.has(day.date)) {
        map.set(day.date, day);
      }
    }
    return map;
  }, [days]);

  return { days, byDate, reload };
}

export function useSpecialDayName() {
  const { t } = useI18n();
  return useCallback(
    // an own day carries the name the user wrote, there is nothing to translate
    (day: SpecialDay) => {
      if (day.name) {
        return day.name;
      }
      const key = `special_day_${day.key}` as TranslationKey;
      const translated = t(key);
      return translated === key ? day.key : translated;
    },
    [t]
  );
}
