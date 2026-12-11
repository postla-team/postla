import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import {
  SPECIAL_DAY_COUNTRIES,
  daysUntil,
  getSpecialDaysForCountries,
  getUpcomingSpecialDay,
  resolveSpecialDayCountries,
  specialDays,
} from './special.days';

const readLocale = (language: string): Record<string, string> =>
  JSON.parse(
    readFileSync(
      join(
        __dirname,
        '../../../react-shared-libraries/src/translation/locales',
        language,
        'translation.json'
      ),
      'utf8'
    )
  );

describe('specialDays data', () => {
  it('uses real YYYY-MM-DD dates', () => {
    for (const day of specialDays) {
      expect(day.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new Date(`${day.date}T00:00:00Z`).toISOString().slice(0, 10)).toBe(
        day.date
      );
    }
  });

  it('has no repeated key on the same date', () => {
    const ids = specialDays.map((day) => `${day.key}:${day.date}`);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('only uses supported countries', () => {
    for (const day of specialDays) {
      expect(day.countries.length).toBeGreaterThan(0);
      for (const country of day.countries) {
        expect(SPECIAL_DAY_COUNTRIES).toContain(country);
      }
    }
  });

  it('has at most one day per date for each country', () => {
    for (const country of SPECIAL_DAY_COUNTRIES) {
      const dates = getSpecialDaysForCountries([country]).map((d) => d.date);
      expect(new Set(dates).size).toBe(dates.length);
    }
  });

  it('has a name in en and tr for every key', () => {
    const en = readLocale('en');
    const tr = readLocale('tr');
    for (const key of new Set(specialDays.map((day) => day.key))) {
      expect(en[`special_day_${key}`], `en ${key}`).toBeTruthy();
      expect(tr[`special_day_${key}`], `tr ${key}`).toBeTruthy();
    }
  });

  it('covers next year so the feature never goes silently empty', () => {
    const nextYear = String(new Date().getUTCFullYear() + 1);
    expect(specialDays.some((day) => day.date.startsWith(nextYear))).toBe(true);
  });
});

describe('daysUntil', () => {
  it('counts whole days', () => {
    expect(daysUntil('2027-03-09', '2027-03-09')).toBe(0);
    expect(daysUntil('2027-03-10', '2027-03-09')).toBe(1);
    expect(daysUntil('2027-03-12', '2027-03-09')).toBe(3);
    expect(daysUntil('2027-03-13', '2027-03-09')).toBe(4);
    expect(daysUntil('2027-03-08', '2027-03-09')).toBe(-1);
  });

  it('crosses a year boundary', () => {
    expect(daysUntil('2027-01-01', '2026-12-31')).toBe(1);
  });

  it('counts the leap day', () => {
    expect(daysUntil('2028-03-01', '2028-02-28')).toBe(2);
  });
});

describe('getUpcomingSpecialDay', () => {
  const today = '2027-03-09';
  const day = (key: string, date: string) => ({
    key,
    date,
    countries: ['TR'],
  });
  const threeDays = day('a', '2027-03-12');
  const oneDay = day('b', '2027-03-10');
  const fourDays = day('c', '2027-03-13');
  const past = day('d', '2027-03-08');

  it('returns the nearest day inside the window', () => {
    expect(
      getUpcomingSpecialDay([threeDays, oneDay, fourDays, past], today)
    ).toEqual({ day: oneDay, daysLeft: 1 });
  });

  it('returns nothing outside the window or in the past', () => {
    expect(getUpcomingSpecialDay([fourDays, past], today)).toBeUndefined();
  });

  it('counts today as 0 days left', () => {
    expect(getUpcomingSpecialDay([day('e', today)], today)?.daysLeft).toBe(0);
  });
});

describe('resolveSpecialDayCountries', () => {
  it('guesses from the language while nothing is saved', () => {
    expect(resolveSpecialDayCountries(undefined, 'tr')).toEqual(['TR']);
    expect(resolveSpecialDayCountries([], 'en')).toEqual(['US']);
    expect(resolveSpecialDayCountries([], 'de')).toEqual([]);
  });

  it('prefers the saved country', () => {
    expect(resolveSpecialDayCountries(['US'], 'tr')).toEqual(['US']);
  });

  it('shows nothing when the user turned it off', () => {
    expect(resolveSpecialDayCountries(['NONE'], 'tr')).toEqual([]);
  });
});
