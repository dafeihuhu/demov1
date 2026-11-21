import zhHans from '../locales/zh-Hans.json';
import zhHant from '../locales/zh-Hant.json';
import en from '../locales/en.json';
import ja from '../locales/ja.json';
import de from '../locales/de.json';
import es from '../locales/es.json';
import ko from '../locales/ko.json';

export type SupportedLocale = 'zh-Hans' | 'zh-Hant' | 'en' | 'ja' | 'de' | 'es' | 'ko';
export type LangSetting = 'system' | SupportedLocale;

export const I18N_DICTIONARIES: Record<SupportedLocale, Record<string, any>> = {
  'zh-Hans': zhHans,
  'zh-Hant': zhHant,
  en,
  ja,
  de,
  es,
  ko,
};

// V8/FINAL: 8 language options in exact native order
export const LANGUAGE_OPTIONS: Array<{ code: LangSetting; label: string }> = [
  { code: 'system', label: '系统' },
  { code: 'zh-Hans', label: '简体中文' },
  { code: 'zh-Hant', label: '繁體中文' },
  { code: 'en', label: 'English' },
  { code: 'ja', label: '日本語' },
  { code: 'de', label: 'Deutsch' },
  { code: 'es', label: 'Español' },
  { code: 'ko', label: '한국어' },
];

export function resolveLocale(langSetting: LangSetting = 'system', systemLocale?: string): SupportedLocale {
  if (langSetting && langSetting !== 'system' && I18N_DICTIONARIES[langSetting]) {
    return langSetting;
  }
  const raw = (
    systemLocale ||
    (typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().locale : '') ||
    'en'
  ).toLowerCase();

  if (raw.includes('hant') || raw.includes('tw') || raw.includes('hk') || raw.includes('mo')) return 'zh-Hant';
  if (raw.startsWith('zh')) return 'zh-Hans';
  if (raw.startsWith('ja')) return 'ja';
  if (raw.startsWith('de')) return 'de';
  if (raw.startsWith('es')) return 'es';
  if (raw.startsWith('ko')) return 'ko';
  if (raw.startsWith('en')) return 'en';
  return 'en';
}

export function t(key: string, langSetting: LangSetting = 'system', systemLocale?: string): any {
  const loc = resolveLocale(langSetting, systemLocale);
  const dict = I18N_DICTIONARIES[loc] || I18N_DICTIONARIES.en;
  return dict[key] ?? I18N_DICTIONARIES.en[key] ?? I18N_DICTIONARIES['zh-Hans'][key] ?? key;
}

export function formatLocaleDate(
  dateKey: string | null | undefined,
  todayKey: string,
  yesterdayKey: string,
  langSetting: LangSetting = 'system',
  systemLocale?: string
): string {
  if (!dateKey) return '';
  if (dateKey === todayKey) return String(t('today', langSetting, systemLocale));
  if (dateKey === yesterdayKey) return String(t('yesterday', langSetting, systemLocale));
  try {
    const [y, m, d] = dateKey.split('-').map(Number);
    const loc = resolveLocale(langSetting, systemLocale);
    return new Intl.DateTimeFormat(loc, { month: 'short', day: 'numeric' }).format(new Date(y, m - 1, d));
  } catch {
    return dateKey;
  }
}
