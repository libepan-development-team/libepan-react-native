export const SUPPORTED_LOCALES = [
  'ja',
  'en',
  'zh-Hant',
  'zh-Hans',
  'ko',
  'id',
  'vi',
  'es',
  'pt',
  'it',
  'ru',
  'uk',
  'de',
  'hi',
  'bn',
  'ta',
  'te',
  'mr',
  'ur',
  'th',
  'ms',
  'fil',
  'ar',
] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

/** User preference: follow the device, or pin one supported locale. */
export type LanguagePreference = 'system' | Locale;

export interface LocaleInfo {
  locale: Locale;
  /** Name in the language itself, shown in the language picker. */
  nativeName: string;
  /** Name in English, for search keywords. */
  englishName: string;
}

export const LOCALE_INFO: LocaleInfo[] = [
  { locale: 'ja', nativeName: '日本語', englishName: 'Japanese' },
  { locale: 'en', nativeName: 'English', englishName: 'English' },
  { locale: 'zh-Hant', nativeName: '繁體中文', englishName: 'Chinese (Traditional)' },
  { locale: 'zh-Hans', nativeName: '简体中文', englishName: 'Chinese (Simplified)' },
  { locale: 'ko', nativeName: '한국어', englishName: 'Korean' },
  { locale: 'id', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian' },
  { locale: 'vi', nativeName: 'Tiếng Việt', englishName: 'Vietnamese' },
  { locale: 'es', nativeName: 'Español', englishName: 'Spanish' },
  { locale: 'pt', nativeName: 'Português', englishName: 'Portuguese' },
  { locale: 'it', nativeName: 'Italiano', englishName: 'Italian' },
  { locale: 'ru', nativeName: 'Русский', englishName: 'Russian' },
  { locale: 'uk', nativeName: 'Українська', englishName: 'Ukrainian' },
  { locale: 'de', nativeName: 'Deutsch', englishName: 'German' },
  { locale: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi' },
  { locale: 'bn', nativeName: 'বাংলা', englishName: 'Bengali' },
  { locale: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil' },
  { locale: 'te', nativeName: 'తెలుగు', englishName: 'Telugu' },
  { locale: 'mr', nativeName: 'मराठी', englishName: 'Marathi' },
  { locale: 'ur', nativeName: 'اردو', englishName: 'Urdu' },
  { locale: 'th', nativeName: 'ไทย', englishName: 'Thai' },
  { locale: 'ms', nativeName: 'Bahasa Melayu', englishName: 'Malay' },
  { locale: 'fil', nativeName: 'Filipino', englishName: 'Filipino' },
  { locale: 'ar', nativeName: 'العربية', englishName: 'Arabic' },
];

/** Locales written right-to-left. Layout is not force-flipped (see below). */
export const RTL_LOCALES: readonly Locale[] = ['ur', 'ar'];

export function isRtlLocale(locale: Locale): boolean {
  return RTL_LOCALES.includes(locale);
}

export function isSupportedLocale(value: unknown): value is Locale {
  return (
    typeof value === 'string' &&
    (SUPPORTED_LOCALES as readonly string[]).includes(value)
  );
}

export function isLanguagePreference(value: unknown): value is LanguagePreference {
  return value === 'system' || isSupportedLocale(value);
}

/**
 * Map an arbitrary BCP-47 tag (e.g. "zh-TW", "pt-BR", "en-US") to a
 * supported locale, or null when unsupported.
 */
export function matchLocale(tag: string | null | undefined): Locale | null {
  if (!tag) return null;
  const normalized = tag.replace(/_/g, '-');
  const lower = normalized.toLowerCase();
  for (const locale of SUPPORTED_LOCALES) {
    if (locale.toLowerCase() === lower) return locale;
  }
  const [language, ...rest] = lower.split('-');
  if (language === 'zh') {
    // Traditional script or TW/HK/MO regions -> zh-Hant, otherwise Simplified.
    if (rest.includes('hant') || rest.some((part) => ['tw', 'hk', 'mo'].includes(part))) {
      return 'zh-Hant';
    }
    return 'zh-Hans';
  }
  // Tagalog devices report "tl"; Filipino is the supported locale for it.
  if (language === 'tl') return 'fil';
  return isSupportedLocale(language) ? language : null;
}

/** Best-effort device locale without a native dependency. */
export function detectSystemLocale(): Locale {
  const candidates: (string | undefined)[] = [];
  if (typeof navigator !== 'undefined') {
    candidates.push(...(navigator.languages ?? []), navigator.language);
  }
  try {
    candidates.push(Intl.DateTimeFormat().resolvedOptions().locale);
  } catch {
    // Intl unavailable; fall through to the default.
  }
  for (const candidate of candidates) {
    const matched = matchLocale(candidate);
    if (matched) return matched;
  }
  // Unsupported device languages fall back to English (the widest coverage),
  // not Japanese, since the device clearly is not set to Japanese.
  return 'en';
}

export function resolveLocale(preference: LanguagePreference): Locale {
  return preference === 'system' ? detectSystemLocale() : preference;
}
