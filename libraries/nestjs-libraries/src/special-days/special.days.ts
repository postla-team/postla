export const SPECIAL_DAY_COUNTRIES = ['TR', 'US'] as const;
export const SPECIAL_DAY_COUNTRY_NONE = 'NONE';
export const SPECIAL_DAY_BANNER_WINDOW_DAYS = 3;

export interface SpecialDay {
  key: string;
  date: string;
  countries: string[];
  // only set for an organization's own days, the name is shown as written
  name?: string;
}

export interface CustomSpecialDayEntry {
  id: string;
  name: string;
  date: string;
  repeatYearly: boolean;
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

// a repeating day starts in the year it was entered and ends at toYear, so a
// date entered for 2027 never shows up in 2026; the key stays the same and
// the date changes, which keeps the dismiss id (key:date) unique per year
export const expandCustomSpecialDays = (
  custom: CustomSpecialDayEntry[],
  fromYear: number,
  toYear: number
): SpecialDay[] =>
  custom.flatMap((entry) => {
    const toDay = (date: string): SpecialDay => ({
      key: `custom:${entry.id}`,
      name: entry.name,
      date,
      countries: [],
    });

    if (!entry.repeatYearly) {
      return [toDay(entry.date)];
    }

    const [firstYear, month, day] = entry.date.split('-').map(Number);
    const days: SpecialDay[] = [];
    for (let year = Math.max(fromYear, firstYear); year <= toYear; year++) {
      // 29 February does not exist in most years, Date.UTC rolls it into March
      const probe = new Date(Date.UTC(year, month - 1, day));
      if (probe.getUTCMonth() === month - 1) {
        days.push(toDay(`${year}-${entry.date.slice(5)}`));
      }
    }
    return days;
  });

// English names for the daily e-mail, the interface names live in the locale
// files and the data test checks that the two stay equal
export const specialDayEmailNames: Record<string, string> = {
  christmas: 'Christmas',
  new_years_eve: "New Year's Eve",
  new_year: "New Year's Day",
  valentines_day: "Valentine's Day",
  womens_day: "International Women's Day",
  eid_al_fitr: 'Eid al-Fitr',
  easter: 'Easter',
  children_day: "National Sovereignty and Children's Day",
  labour_day: 'Labour and Solidarity Day',
  mothers_day: "Mother's Day",
  eid_al_adha: 'Eid al-Adha',
  youth_sports_day: 'Commemoration of Atatürk, Youth and Sports Day',
  memorial_day: 'Memorial Day',
  fathers_day: "Father's Day",
  independence_day: 'Independence Day',
  victory_day: 'Victory Day',
  republic_day: 'Republic Day',
  halloween: 'Halloween',
  teachers_day: "Teachers' Day",
  thanksgiving: 'Thanksgiving',
  black_friday: 'Black Friday',
  cyber_monday: 'Cyber Monday',
};

// the names of the days that fall on date (YYYY-MM-DD): the organization's
// own days first, then the days of its saved country. No saved country, or
// "off", gives no built-in day: the server does not know the interface language
export const getSpecialDayNamesOn = (
  date: string,
  savedCountries: string[],
  custom: CustomSpecialDayEntry[]
): string[] => {
  const year = Number(date.slice(0, 4));
  const days = [
    ...expandCustomSpecialDays(custom, year, year),
    ...getSpecialDaysForCountries(
      resolveSpecialDayCountries(savedCountries, undefined)
    ),
  ].filter((day) => day.date === date);

  return [
    ...new Set(days.map((day) => day.name ?? specialDayEmailNames[day.key])),
  ];
};

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);

// an organization's own day names are typed by its members and go into the
// mail of the other members: escaped in the body, no line breaks in the subject
export const buildSpecialDayEmail = (names: string[], calendarUrl: string) => {
  const body =
    names.length === 1
      ? `<p>Today is <b>${escapeHtml(names[0])}</b>. A good day to schedule a post.</p>`
      : `<p>Today is:</p><ul>${names
          .map((name) => `<li><b>${escapeHtml(name)}</b></li>`)
          .join('')}</ul><p>A good day to schedule a post.</p>`;

  return {
    subject: `Today: ${names
      .map((name) => name.replace(/\p{Cc}+/gu, ' '))
      .join(', ')}`,
    html: `${body}<p><a href="${escapeHtml(calendarUrl)}">Open your calendar</a></p>`,
  };
};
