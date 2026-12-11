export const SPECIAL_DAY_COUNTRIES = ['TR', 'US'] as const;
export const SPECIAL_DAY_COUNTRY_NONE = 'NONE';
export const SPECIAL_DAY_BANNER_WINDOW_DAYS = 3;

export interface SpecialDay {
  key: string;
  date: string;
  countries: string[];
}

export interface UpcomingSpecialDay {
  day: SpecialDay;
  daysLeft: number;
}

// Dates are written out per year on purpose: the religious holidays move every
// year (checked against Diyanet's 2027 list, vakithesaplama.diyanet.gov.tr),
// and there is no recurrence rule to get wrong. Add the next year before the
// last one ends, the data test fails when next year has no entry.
export const specialDays: SpecialDay[] = [
  { key: 'christmas', date: '2026-12-25', countries: ['US'] },
  { key: 'new_years_eve', date: '2026-12-31', countries: ['TR', 'US'] },

  { key: 'new_year', date: '2027-01-01', countries: ['TR', 'US'] },
  { key: 'valentines_day', date: '2027-02-14', countries: ['TR', 'US'] },
  { key: 'womens_day', date: '2027-03-08', countries: ['TR'] },
  { key: 'eid_al_fitr', date: '2027-03-09', countries: ['TR'] },
  { key: 'easter', date: '2027-03-28', countries: ['US'] },
  { key: 'children_day', date: '2027-04-23', countries: ['TR'] },
  { key: 'labour_day', date: '2027-05-01', countries: ['TR'] },
  { key: 'mothers_day', date: '2027-05-09', countries: ['TR', 'US'] },
  { key: 'eid_al_adha', date: '2027-05-16', countries: ['TR'] },
  { key: 'youth_sports_day', date: '2027-05-19', countries: ['TR'] },
  { key: 'memorial_day', date: '2027-05-31', countries: ['US'] },
  { key: 'fathers_day', date: '2027-06-20', countries: ['TR', 'US'] },
  { key: 'independence_day', date: '2027-07-04', countries: ['US'] },
  { key: 'victory_day', date: '2027-08-30', countries: ['TR'] },
  { key: 'republic_day', date: '2027-10-29', countries: ['TR'] },
  { key: 'halloween', date: '2027-10-31', countries: ['US'] },
  { key: 'teachers_day', date: '2027-11-24', countries: ['TR'] },
  { key: 'thanksgiving', date: '2027-11-25', countries: ['US'] },
  { key: 'black_friday', date: '2027-11-26', countries: ['TR', 'US'] },
  { key: 'cyber_monday', date: '2027-11-29', countries: ['US'] },
  { key: 'christmas', date: '2027-12-25', countries: ['US'] },
  { key: 'new_years_eve', date: '2027-12-31', countries: ['TR', 'US'] },
];

// until the organization saves a country, the interface language decides
const LANGUAGE_COUNTRY: Record<string, string> = { tr: 'TR', en: 'US' };

export const resolveSpecialDayCountries = (
  saved: string[] | undefined,
  language: string | undefined
): string[] => {
  if (saved?.includes(SPECIAL_DAY_COUNTRY_NONE)) {
    return [];
  }
  if (saved?.length) {
    return saved;
  }
  const guess = LANGUAGE_COUNTRY[language || ''];
  return guess ? [guess] : [];
};

export const getSpecialDaysForCountries = (countries: string[]) =>
  specialDays.filter((day) =>
    day.countries.some((country) => countries.includes(country))
  );

const DAY_MS = 24 * 60 * 60 * 1000;

// both are plain YYYY-MM-DD strings, so the caller decides which timezone
// "today" is in and there is no clock arithmetic to get wrong here
export const daysUntil = (date: string, today: string) =>
  Math.round((Date.parse(date) - Date.parse(today)) / DAY_MS);

export const getUpcomingSpecialDay = (
  days: SpecialDay[],
  today: string,
  windowDays = SPECIAL_DAY_BANNER_WINDOW_DAYS
): UpcomingSpecialDay | undefined =>
  days
    .map((day) => ({ day, daysLeft: daysUntil(day.date, today) }))
    .filter((item) => item.daysLeft >= 0 && item.daysLeft <= windowDays)
    .sort((a, b) => a.daysLeft - b.daysLeft)[0];
