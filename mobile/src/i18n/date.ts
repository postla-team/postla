import dayjs from 'dayjs';
import 'dayjs/locale/tr';
import 'dayjs/locale/en';
import 'dayjs/locale/es';
import 'dayjs/locale/de';
import 'dayjs/locale/fr';
import 'dayjs/locale/pt';
import { Language } from './translations';

function capitalizeFirst(value: string): string {
  if (!value) {
    return value;
  }
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function formatPostDate(
  value: string | Date,
  language: Language
): string {
  return dayjs(value).locale(language).format('DD MMM · HH:mm');
}

export function formatFullDate(
  value: string | Date,
  language: Language
): string {
  return dayjs(value).locale(language).format('DD MMM YYYY · HH:mm');
}

export function formatDayDate(
  value: string | Date,
  language: Language
): string {
  return dayjs(value).locale(language).format('DD MMM YYYY');
}

export function formatMonthYear(
  value: dayjs.Dayjs,
  language: Language
): string {
  return capitalizeFirst(value.locale(language).format('MMMM YYYY'));
}
