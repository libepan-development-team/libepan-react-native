import { useCallback, useMemo } from 'react';

import { useAppSettings } from '@/context/AppSettingsContext';

import { resolveLocale, type Locale } from './locales';
import { ar } from './translations/ar';
import { bn } from './translations/bn';
import { de } from './translations/de';
import { en } from './translations/en';
import { es } from './translations/es';
import { fil } from './translations/fil';
import { hi } from './translations/hi';
import { id } from './translations/id';
import { it } from './translations/it';
import { ja, type TranslationDict, type TranslationKey } from './translations/ja';
import { ko } from './translations/ko';
import { mr } from './translations/mr';
import { ms } from './translations/ms';
import { pt } from './translations/pt';
import { ru } from './translations/ru';
import { ta } from './translations/ta';
import { te } from './translations/te';
import { th } from './translations/th';
import { uk } from './translations/uk';
import { ur } from './translations/ur';
import { vi } from './translations/vi';
import { zh_Hans } from './translations/zh-Hans';
import { zh_Hant } from './translations/zh-Hant';

export {
  LOCALE_INFO,
  SUPPORTED_LOCALES,
  isLanguagePreference,
  isRtlLocale,
  RTL_LOCALES,
  isSupportedLocale,
  matchLocale,
  resolveLocale,
  type LanguagePreference,
  type Locale,
  type LocaleInfo,
} from './locales';
export type { TranslationKey } from './translations/ja';

const DICTIONARIES: Record<Locale, TranslationDict> = {
  ja,
  en,
  'zh-Hant': zh_Hant,
  'zh-Hans': zh_Hans,
  ko,
  id,
  vi,
  es,
  pt,
  it,
  ru,
  uk,
  de,
  hi,
  bn,
  ta,
  te,
  mr,
  ur,
  th,
  ms,
  fil,
  ar,
};

export type TranslationParams = Record<string, string | number>;

function interpolate(template: string, params?: TranslationParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match
  );
}

function pluralCategory(locale: Locale, count: number): string {
  try {
    return new Intl.PluralRules(locale).select(count);
  } catch {
    return count === 1 ? 'one' : 'other';
  }
}

/**
 * Translate `key` for `locale`. Lookup order: locale -> English -> Japanese
 * -> the key itself, so a missing translation never breaks the UI.
 * When `params.count` is a number, `<key>_<pluralCategory>` variants are
 * tried before the plain key.
 */
export function translate(
  locale: Locale,
  key: TranslationKey,
  params?: TranslationParams
): string {
  const candidates: string[] = [];
  if (typeof params?.count === 'number') {
    candidates.push(`${key}_${pluralCategory(locale, params.count)}`);
    if (!candidates[0].endsWith('_other')) candidates.push(`${key}_other`);
  }
  candidates.push(key);

  for (const dict of [DICTIONARIES[locale], en, ja]) {
    for (const candidate of candidates) {
      const value = dict[candidate as TranslationKey];
      if (value) return interpolate(value, params);
    }
  }
  return key;
}

export interface Translation {
  /** Resolved locale actually in use. */
  locale: Locale;
  t: (key: TranslationKey, params?: TranslationParams) => string;
}

export function useTranslation(): Translation {
  const { languagePreference } = useAppSettings();
  const locale = resolveLocale(languagePreference);
  const t = useCallback(
    (key: TranslationKey, params?: TranslationParams) => translate(locale, key, params),
    [locale]
  );
  return useMemo(() => ({ locale, t }), [locale, t]);
}
