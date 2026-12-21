import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { en } from './dictionaries/en';
import { id } from './dictionaries/id';
import {
  formatEpochDateLocale,
  formatFixed,
  formatNumber,
  formatSignedFixed,
  formatTimeScaleLocale,
  LOCALE_STORAGE_KEY,
  resolveInitialLocale,
} from './format';
import type { Locale, TranslationDictionary } from './types';

export const DICTIONARIES: Record<Locale, TranslationDictionary> = { id, en };

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: TranslationDictionary;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
  formatFixed: (value: number, digits: number) => string;
  formatSignedFixed: (value: number, digits: number) => string;
  formatEpochDate: (offsetDays: number) => string;
  formatTimeScale: (daysPerSecond: number) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function readInitialLocale(): Locale {
  try {
    const params = new URLSearchParams(window.location.search);
    const urlLang = params.get('lang')?.trim().toLowerCase();
    if (urlLang === 'id' || urlLang === 'en') return urlLang;
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return resolveInitialLocale(stored, window.navigator.language);
  } catch {
    return resolveInitialLocale(null, typeof navigator !== 'undefined' ? navigator.language : null);
  }
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readInitialLocale);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota/privacy restrictions cleanly
    }
  }, []);

  const t = DICTIONARIES[locale];

  // Keep document language and metadata synchronized with active locale
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = t.meta.title;

    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) {
      descMeta.setAttribute('content', t.meta.description);
    }
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) {
      ogTitle.setAttribute('content', t.meta.title);
    }
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) {
      ogDesc.setAttribute('content', t.meta.description);
    }
  }, [locale, t.meta.description, t.meta.title]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      t,
      formatNumber: (v, opts) => formatNumber(v, locale, opts),
      formatFixed: (v, digits) => formatFixed(v, digits, locale),
      formatSignedFixed: (v, digits) => formatSignedFixed(v, digits, locale),
      formatEpochDate: (offsetDays) => formatEpochDateLocale(offsetDays, locale),
      formatTimeScale: (daysPerSecond) => formatTimeScaleLocale(daysPerSecond, locale, t.timeScale),
    }),
    [locale, setLocale, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return ctx;
}
