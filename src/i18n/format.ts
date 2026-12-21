import { BASE_EPOCH_MS } from '../simulation/orbitalMath';
import type { Locale, TranslationDictionary } from './types';

export const LOCALE_STORAGE_KEY = 'helios-orrery-locale';

const INTL_LOCALE: Record<Locale, string> = {
  id: 'id-ID',
  en: 'en-US',
};

export function isLocale(value: unknown): value is Locale {
  return value === 'id' || value === 'en';
}

/**
 * Resolves the initial locale from persisted preference, falling back to browser locale
 * (`id*` -> `'id'`, otherwise `'en'`).
 */
export function resolveInitialLocale(
  storedLocale: string | null | undefined,
  browserLanguage: string | null | undefined,
): Locale {
  if (isLocale(storedLocale)) {
    return storedLocale;
  }
  if (browserLanguage && browserLanguage.toLowerCase().startsWith('id')) {
    return 'id';
  }
  return 'en';
}

export function getIntlLocale(locale: Locale): string {
  return INTL_LOCALE[locale];
}

export function formatNumber(
  value: number,
  locale: Locale,
  options?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(getIntlLocale(locale), options).format(value);
}

export function formatFixed(
  value: number,
  digits: number,
  locale: Locale,
): string {
  return new Intl.NumberFormat(getIntlLocale(locale), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatSignedFixed(
  value: number,
  digits: number,
  locale: Locale,
): string {
  const formatted = formatFixed(Math.abs(value), digits, locale);
  if (value > 0) return `+${formatted}`;
  if (value < 0) return `-${formatted}`;
  return formatted;
}

export function formatEpochDateLocale(
  offsetDays: number,
  locale: Locale,
): string {
  const ms = BASE_EPOCH_MS + offsetDays * 86_400_000;
  return new Intl.DateTimeFormat(getIntlLocale(locale), {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(ms));
}

export function formatTimeScaleLocale(
  daysPerSecond: number,
  locale: Locale,
  units: TranslationDictionary['timeScale'],
): string {
  const abs = Math.abs(daysPerSecond);
  if (abs === 0) return units.paused;
  const sign = daysPerSecond < 0 ? '-' : '';
  if (abs < 0.01) {
    return `${sign}${formatFixed(abs * 86400, 0, locale)} ${units.secPerSec}`;
  }
  if (abs < 1) {
    return `${sign}${formatFixed(abs * 24, 1, locale)} ${units.hrPerSec}`;
  }
  if (abs < 10) {
    return `${sign}${formatFixed(abs, 1, locale)} ${units.dayPerSec}`;
  }
  if (abs < 365.25) {
    return `${sign}${formatFixed(Math.round(abs), 0, locale)} ${units.dayPerSec}`;
  }
  return `${sign}${formatFixed(abs / 365.25, 2, locale)} ${units.yrPerSec}`;
}
